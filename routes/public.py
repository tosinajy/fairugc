from flask import render_template, request, jsonify, current_app, make_response, url_for
from extensions import db, limiter
from models import (
    PitchTemplate, BaseRate, PlatformFormat, 
    NicheMultiplier, ComplexityMultiplier, ExperienceMultiplier, UsageRight, 
    BundleDiscount, SystemSetting
) # Removed AddOnService
from schemas import CalculationSchema
from marshmallow import ValidationError
import random
from datetime import datetime

# --- HELPER FUNCTION ---
def calculate_price_data(data):
    """
    Core pricing logic:
    - Item-level Complexity
    - Custom Base Rates
    - Granular Add-ons (Resize, Raw)
    - Flat Fee Usage Rights
    - Retainer Logic
    - Phase 2: Hook Variations (Decoupled), Pass-Throughs, Advanced Usage Logic, Manual Adj.
    - Phase 3: Organic Multiplier, TAT Multiplier
    
    REFACTORED FOR PRODUCTION:
    - Fixed Multiplicative Explosion (Additive Logic for Effort)
    - Fixed Tax-on-Tax for Add-ons
    - Organic Usage moved to Usage Rights
    - Safeguarded against negative totals
    - Adjusted discount stacking (Retainer vs Bundle)
    """
    items_list = data.get('items', [])
    exp_slug = data.get('experience_level')
    niche_slug = data.get('niche')
    usage_slugs = data.get('usage_rights', [])
    addon_slugs = data.get('addons', [])
    apply_discounts = data.get('apply_discounts', True)
    is_retainer = data.get('is_retainer', False)
    retainer_months = int(data.get('retainer_months', 1)) if is_retainer else 1
    manual_adjustment = float(data.get('manual_adjustment', 0.0))
    
    # Phase 3 Inputs
    turnaround_time = data.get('turnaround_time', 'standard')
    organic_usage = data.get('organic_usage', 'drive')

    # 1. Fetch Global Multipliers
    exp_obj = ExperienceMultiplier.query.filter_by(slug=exp_slug).first()
    niche_obj = NicheMultiplier.query.filter_by(slug=niche_slug).first()
    
    exp_factor = exp_obj.multiplier if exp_obj else 1.0
    niche_factor = niche_obj.multiplier if niche_obj else 1.0
    
    # Refactor Organic Usage: Removed from line multiplier. 
    # Handled as a specific usage right later.
    # We set organic_factor to 1.0 here for the breakdown UI compatibility (to hide the multiplier row)
    organic_factor = 1.0 
    
    # TAT Multiplier
    tat_factor = 1.0
    if turnaround_time == 'expedited': tat_factor = 1.25
    elif turnaround_time == 'rush': tat_factor = 1.50
    
    # Cache queries
    platform_cache = {p.slug: p for p in PlatformFormat.query.all()}
    complexity_cache = {c.slug: c for c in ComplexityMultiplier.query.all()}
    
    # Fetch Hook Base Rate for child calculations
    hook_base_obj = BaseRate.query.filter_by(slug='hook_var').first()
    hook_base_price = hook_base_obj.base_price if hook_base_obj else 50.0

    item_breakdown = []
    
    # Tracking totals
    cat_totals = {
        'video_asset': 0.0,
        'static_asset': 0.0,
        'service_fee': 0.0,
        # 'hook_asset' tracked as video_asset for usage rights, but line item separate
    }
    pass_through_total = 0.0
    
    # 2. Iterate Items (Granular Calculation)
    for item in items_list:
        slug = item.get('slug')
        qty = int(item.get('quantity', 0))
        plat_slug = item.get('platform', 'vertical')
        comp_slug = item.get('complexity', 'simple')
        custom_rate = item.get('custom_rate')
        
        # Item Add-ons
        add_resize = item.get('add_resize', False)
        add_raw = item.get('add_raw', False)
        hook_qty = int(item.get('hook_quantity', 0))
        
        if qty > 0:
            base_obj = BaseRate.query.filter_by(slug=slug).first()
            
            # --- LOGIC UPDATE FOR FREE TEXT EXPENSES ---
            category = None
            unit_base = 0.0
            name = "Unknown Item"
            
            if base_obj:
                category = base_obj.category
                name = base_obj.name
                unit_base = float(custom_rate) if custom_rate is not None and custom_rate != '' else base_obj.base_price
            elif slug == 'expense_misc':
                # Virtual BaseRate for free-text expenses
                category = 'pass_through'
                name = item.get('name_override', 'Miscellaneous Expense')
                unit_base = float(custom_rate) if custom_rate is not None and custom_rate != '' else 0.0
            
            if category:
                # Multipliers
                plat_obj = platform_cache.get(plat_slug)
                comp_obj = complexity_cache.get(comp_slug)
                
                plat_mult = plat_obj.multiplier if plat_obj else 1.0
                comp_factor = comp_obj.multiplier if comp_obj else 1.0
                
                line_mult = 1.0
                
                if category == 'pass_through':
                    # No multipliers apply to pass-throughs
                    line_mult = 1.0
                elif category == 'video_asset':
                    # REFACTOR: Fix Multiplier Logic (Additive vs Multiplicative)
                    # Core Value = Niche * Experience
                    # Effort = Platform + Complexity (Additive on top of base)
                    core_value = niche_factor * exp_factor
                    effort_mult = 1.0 + (plat_mult - 1.0) + (comp_factor - 1.0)
                    
                    line_mult = core_value * effort_mult
                    
                elif category == 'static_asset':
                    line_mult = niche_factor * exp_factor
                elif category == 'service_fee':
                    line_mult = 1.0

                # Base Line Total
                base_line_total = unit_base * qty * line_mult
                
                # Calculate Extras
                extras_cost = 0.0
                extras_text = []
                
                # Feature 2 Update: Only allow resize/raw for Video/Static
                if category in ['video_asset', 'static_asset']:
                    # REFACTOR: Fix Add-on Calculations ("Tax on Tax")
                    # Calculate based on Unit Base Price (unit_base * qty), not inflated base_line_total
                    
                    # Resize Logic
                    if add_resize:
                        resize_cost = (unit_base * qty) * 0.25
                        extras_cost += resize_cost
                        extras_text.append("Resize (+25%)")
                        
                    # Raw Files Logic
                    if add_raw:
                        raw_cost = (unit_base * qty) * 0.50
                        extras_cost += raw_cost
                        extras_text.append("Raw (+50%)")

                final_line_total = base_line_total + extras_cost
                
                if category == 'pass_through':
                    pass_through_total += final_line_total
                else:
                    if category in cat_totals:
                        cat_totals[category] += final_line_total
                
                details_str = f"Qty: {qty} | {plat_obj.name if plat_obj else ''} | {comp_obj.name if comp_obj else ''}"
                if extras_text:
                    details_str += f" | {', '.join(extras_text)}"

                item_breakdown.append({
                    'name': name,
                    'quantity': qty,
                    'category': category,
                    'unit_price': unit_base,
                    'details': details_str,
                    'total': final_line_total
                })
                
                # Feature 1: Decoupled Hooks Logic
                if hook_qty > 0 and category == 'video_asset':
                    # REFACTOR: Fix Hook Variation Pricing
                    # Hooks only inherit niche and exp (Core Value). Not platform/complexity.
                    hook_line_mult = niche_factor * exp_factor
                    hook_total = hook_base_price * hook_qty * hook_line_mult
                    
                    cat_totals['video_asset'] += hook_total
                    
                    item_breakdown.append({
                        'name': "Hook Variations",
                        'quantity': hook_qty,
                        'category': 'video_asset', # Keep category for usage calcs
                        'unit_price': hook_base_price,
                        'details': f"Qty: {hook_qty} | Derived from {base_obj.name}",
                        'total': hook_total
                    })

    # 3. Calculate Production Subtotal (Excludes Pass-throughs)
    production_total = sum(cat_totals.values())
    usage_base = cat_totals['video_asset'] + cat_totals['static_asset'] 

    if production_total == 0 and len(items_list) == 0:
        production_total = 150
        usage_base = 150
        item_breakdown.append({'name': 'Default Estimate', 'quantity': 1, 'total': 150, 'details': 'No items selected'})

    # Feature 2: Apply TAT Multiplier to Production Total
    if tat_factor > 1.0:
        # TAT applies to the creative fee total
        production_total = production_total * tat_factor

    # 4. Bundle Discounts (Applies to production_total only)
    discount_percent = 0.0
    active_bundle_name = None
    
    if apply_discounts:
        qty_by_slug = {}
        for item in items_list:
            s = item.get('slug')
            q = int(item.get('quantity', 0))
            qty_by_slug[s] = qty_by_slug.get(s, 0) + q

        bundles = BundleDiscount.query.filter_by(is_active=True).all()
        for bundle in bundles:
            met = True
            for r_slug, r_qty in bundle.requirements.items():
                if qty_by_slug.get(r_slug, 0) < r_qty:
                    met = False
                    break
            if met and bundle.discount_percent > discount_percent:
                discount_percent = bundle.discount_percent
                active_bundle_name = bundle.name

    discount_amount = production_total * discount_percent
    production_discounted = production_total - discount_amount

    # 5. Usage Rights & Conditions
    total_usage_cost = 0.0
    total_condition_cost = 0.0
    usage_breakdown = []
    
    # REFACTOR: Handle Organic Usage Logic Here
    if organic_usage == 'posted':
        # Apply 30% fee to usage_base (Video + Photo assets)
        organic_cost = usage_base * 0.30
        usage_breakdown.append({
            'name': 'Organic Posting Rights',
            'type': 'Usage',
            'rate': 0.30,
            'is_flat': False,
            'cost': int(organic_cost)
        })
        total_usage_cost += organic_cost

    for u_slug in usage_slugs:
        u_obj = UsageRight.query.filter_by(slug=u_slug).first()
        if u_obj:
            cost = 0.0
            is_condition = u_slug in ['raw_footage', 'exclusivity'] # rush_fee removed from here as handled by TAT
            
            if u_obj.flat_fee > 0:
                cost = u_obj.flat_fee
                usage_breakdown.append({
                    'name': u_obj.name,
                    'type': 'Condition' if is_condition else 'Usage',
                    'rate': 0,
                    'is_flat': True,
                    'cost': int(cost)
                })
                if is_condition: total_condition_cost += cost
                else: total_usage_cost += cost
            else:
                # Determine Base for Percentage
                # If apply_to_production_total is True, use production_discounted
                # Otherwise, use usage_base (Video + Photo assets only)
                base_amount = production_discounted if u_obj.apply_to_production_total else usage_base
                
                cost = base_amount * u_obj.multiplier
                
                usage_breakdown.append({
                    'name': u_obj.name,
                    'type': 'Condition' if is_condition else 'Usage',
                    'rate': u_obj.multiplier,
                    'is_flat': False,
                    'cost': int(cost)
                })
                
                if is_condition: total_condition_cost += cost
                else: total_usage_cost += cost

    # 6. Global Add-ons
    total_addons_cost = 0
    addons_breakdown = []
    for a_slug in addon_slugs:
        # removed AddOnService
        pass

    # 7. Monthly Total & Retainer Logic
    # Pass-throughs are added here (not subject to retainer discount usually, but simplifying to include in contract total)
    
    monthly_creative_total = production_discounted + total_usage_cost + total_condition_cost + total_addons_cost
    monthly_total = monthly_creative_total + pass_through_total
    
    contract_total = monthly_total
    retainer_discount_amount = 0.0
    
    if is_retainer and retainer_months > 1:
        # Calculate discount on CREATIVE portion only
        contract_creative = monthly_creative_total * retainer_months
        contract_expenses = pass_through_total * retainer_months
        
        # FIX DISCOUNT STACKING: Only apply retainer discount if NO bundle discount is active
        # Or if bundle discount is active, do not apply retainer discount to prevent double dipping on margins
        if retainer_months >= 3 and discount_percent == 0:
            retainer_discount_amount = contract_creative * 0.10
            contract_creative -= retainer_discount_amount
            
        contract_total = contract_creative + contract_expenses
    
    # 8. Manual Adjustment
    contract_total += manual_adjustment
    
    # SAFEGUARD: Ensure contract total never goes below zero
    contract_total = max(0.0, contract_total)
    
    return {
        'min_price': int(contract_total),
        'max_price': int(contract_total * 1.2),
        'breakdown': {
            'items': item_breakdown,
            'production_total': int(production_total),
            'pass_through_total': int(pass_through_total),
            'discount_percent': discount_percent,
            'discount_amount': int(discount_amount),
            'production_discounted': int(production_discounted),
            'active_bundle_name': active_bundle_name,
            'niche_factor': niche_factor,
            'exp_factor': exp_factor,
            'organic_factor': organic_factor, # Kept for UI compatibility, but effectively 1.0 (handled in usage)
            'tat_factor': tat_factor, 
            'turnaround_time': turnaround_time,
            'usage_items': usage_breakdown,
            'total_usage_cost': int(total_usage_cost),
            'total_condition_cost': int(total_condition_cost),
            'addons_items': addons_breakdown,
            'total_addons_cost': int(total_addons_cost),
            'is_retainer': is_retainer,
            'retainer_months': retainer_months,
            'monthly_total': int(monthly_total),
            'retainer_discount_amount': int(retainer_discount_amount),
            'manual_adjustment': manual_adjustment,
            'contract_total': int(contract_total)
        }
    }


def register(app):
    @app.route('/')
    def index():
        base_rates = BaseRate.query.order_by(BaseRate.sort_order).all()
        platforms = PlatformFormat.query.order_by(PlatformFormat.sort_order).all()
        niches = NicheMultiplier.query.order_by(NicheMultiplier.sort_order).all()
        complexities = ComplexityMultiplier.query.order_by(ComplexityMultiplier.sort_order).all()
        experiences = ExperienceMultiplier.query.order_by(ExperienceMultiplier.sort_order).all()
        usage_rights = UsageRight.query.order_by(UsageRight.sort_order).all()
        
        return render_template('index.html', 
                               base_rates=base_rates, 
                               platforms=platforms,
                               niches=niches, 
                               complexities=complexities,
                               experiences=experiences, 
                               usage_rights=usage_rights)

    @app.route('/about')
    def about():
        return render_template('about.html')

    @app.route('/privacy')
    def privacy():
        return render_template('privacy.html')

    @app.route('/terms')
    def terms():
        return render_template('terms.html')

    @app.route('/robots.txt')
    def robots():
        txt = "User-agent: *\nAllow: /\nSitemap: " + url_for('sitemap', _external=True)
        resp = make_response(txt)
        resp.headers['Content-Type'] = 'text/plain'
        return resp

    @app.route('/sitemap.xml')
    def sitemap():
        pages = []
        static_endpoints = ['index', 'about', 'privacy', 'terms']
        for endpoint in static_endpoints:
            url = url_for(endpoint, _external=True)
            date = datetime.now().strftime('%Y-%m-%d')
            pages.append([url, date])

        sitemap_xml = render_template('sitemap.xml', pages=pages)
        resp = make_response(sitemap_xml)
        resp.headers['Content-Type'] = 'application/xml'
        return resp

    # --- CALCULATOR API (SECURE) ---
    @app.route('/calculate', methods=['POST'])
    @limiter.limit("20 per minute") 
    def calculate():
        json_data = request.get_json()
        if not json_data: return jsonify({"error": "No input"}), 400
        
        try:
            result = calculate_price_data(json_data)

            return jsonify({
                'min_price': result['min_price'],
                'max_price': result['max_price'],
                'breakdown': result['breakdown'], # Added breakdown for UI updates
                'breakdown_locked': True
            })
        except Exception as e:
            current_app.logger.error(f"Calc Error: {e}")
            return jsonify({"error": "Internal error"}), 500

    @app.route('/api/pitch/generate', methods=['POST'])
    @limiter.limit("10 per minute")
    def generate_pitch():
        try:
            data = request.get_json() or {}
            mood = data.get('mood', 'professional')
            niche_slug = data.get('niche', 'lifestyle')
            estimated_price = data.get('estimated_price', 'a fair rate')
            item_summary = data.get('item_summary', 'high-quality content')
            
            niche_obj = NicheMultiplier.query.filter_by(slug=niche_slug).first()
            niche_name = niche_obj.name if niche_obj else "our industry"
            clean_niche = niche_name.split(' ', 1)[1] if ' ' in niche_name else niche_name

            templates = PitchTemplate.query.filter_by(mood=mood).all()
            if not templates: templates = PitchTemplate.query.all()
            
            selected = random.choice(templates)
            content = selected.content.replace('{product_type}', f"{clean_niche} products")
            content = content.replace('{estimated_price}', estimated_price)
            
            if '{deliverables}' in content:
                content = content.replace('{deliverables}', item_summary)
            else:
                content = content.replace('a package', f"a package of {item_summary}")
            
            return jsonify({"content": content})
        except Exception:
            return jsonify({"error": "Error"}), 500

    # --- FEATURE 7: Track Counts ---
    @app.route('/api/track/event', methods=['POST'])
    @limiter.limit("20 per minute")
    def track_event():
        data = request.get_json()
        event = data.get('event')
        
        if event in ['download_quote', 'copy_pitch']:
            key = f"metric_{event}"
            try:
                setting = SystemSetting.query.get(key)
                if not setting:
                    setting = SystemSetting(key=key, value="0", description=f"Count of {event}", is_enabled=True, updated_by="system")
                    db.session.add(setting)
                
                current_val = int(setting.value) if setting.value.isdigit() else 0
                setting.value = str(current_val + 1)
                setting.updated_at = datetime.utcnow()
                db.session.commit()
                return jsonify({'status': 'success'})
            except Exception as e:
                db.session.rollback()
                return jsonify({'error': str(e)}), 500
        return jsonify({'error': 'Invalid event'}), 400
