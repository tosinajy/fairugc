from app import app
from extensions import db
from models import BaseRate, PlatformFormat, NicheMultiplier, ComplexityMultiplier, ExperienceMultiplier, UsageRight, PitchTemplate, SystemSetting, BundleDiscount

def seed_database():
    with app.app_context():
        print("Refreshing database schema...")
        db.drop_all()
        db.create_all()

        # 1. Pricing Engine Data
        print("Seeding Pricing Data...")
        
        # Base Rates (Categorized)
        base_rates = [
            # Type: Video Asset
            BaseRate(slug='video', name='UGC Video', category='video_asset', description='Single video unit', base_price=150, icon_class='fas fa-video', sort_order=1),
            # BaseRate(slug='hook_var', name='Hook Variation (3-5s)', category='video_asset', description='Alternative opening hook only', base_price=50, icon_class='fas fa-cut', sort_order=2),
            
            # Type: Static Asset
            BaseRate(slug='photo', name='UGC Photo', category='static_asset', description='Single photo asset', base_price=25, icon_class='fas fa-camera', sort_order=3),
            
            # Type: Service Fee
            BaseRate(slug='scripting', name='Scripting/Concept', category='service_fee', description='Concept and script text only', base_price=100, icon_class='fas fa-pen', sort_order=4),
        ]
        db.session.add_all(base_rates)

        # Platform Formats
        formats = [
            PlatformFormat(slug='vertical', name='Vertical (9:16) - TikTok/Reels', multiplier=1.0, icon_class='fas fa-mobile-alt', sort_order=1),
            PlatformFormat(slug='horizontal', name='Horizontal (16:9) - YouTube', multiplier=1.5, icon_class='fas fa-desktop', sort_order=2),
            PlatformFormat(slug='square', name='Square (1:1) - LinkedIn/Feed', multiplier=1.2, icon_class='far fa-square', sort_order=3),
        ]
        db.session.add_all(formats)

        # Niches
        niches = [
            NicheMultiplier(slug='lifestyle', name='☕ General Lifestyle / Vlogs', multiplier=1.0, logic_note='Standard Baseline', sort_order=1),
            NicheMultiplier(slug='beauty', name='💄 Beauty, Skincare & Fashion', multiplier=1.1, logic_note='High competition', sort_order=2),
            NicheMultiplier(slug='health', name='🧘‍♀️ Health & Wellness', multiplier=1.25, logic_note='Regulated industry', sort_order=3),
            NicheMultiplier(slug='home', name='🏠 Home, Kitchen & Pets', multiplier=1.3, logic_note='Prop intensive', sort_order=4),
            NicheMultiplier(slug='tech', name='💻 Tech, Apps & SaaS', multiplier=1.5, logic_note='Specialized knowledge', sort_order=5),
            NicheMultiplier(slug='finance', name='📈 Finance & Business', multiplier=1.6, logic_note='High value conversions', sort_order=6),
        ]
        db.session.add_all(niches)

        # Complexity
        comps = [
            ComplexityMultiplier(slug='simple', name='Talking Head / Testimonial', multiplier=1.0, sort_order=1),
            ComplexityMultiplier(slug='broll', name='B-Roll / Voiceover', multiplier=1.25, sort_order=2),
            ComplexityMultiplier(slug='trends', name='Trends / Transitions', multiplier=1.5, sort_order=3),
            ComplexityMultiplier(slug='skit', name='Skit / Acting', multiplier=1.75, sort_order=4),
        ]
        db.session.add_all(comps)

        # Experience
        exps = [
            ExperienceMultiplier(slug='beginner', name='Beginner', years_range='< 1 Year', multiplier=0.8, 
                               description='Best for creators building their initial portfolio.', sort_order=1),
            ExperienceMultiplier(slug='intermediate', name='Intermediate', years_range='1-3 Years', multiplier=1.0, 
                               description='For creators with consistent quality and proven ROI.', sort_order=2),
            ExperienceMultiplier(slug='pro', name='Pro', years_range='3+ Years', multiplier=1.5, 
                               description='For strategists with premium equipment and high demand.', sort_order=3),
        ]
        db.session.add_all(exps)

        # Usage Rights & Project Conditions
        rights = [
            # Paid Ads (Dark Posting)
            UsageRight(slug='ads_30', name='Paid Ads (30 Days)', multiplier=0.30, sort_order=1),
            UsageRight(slug='ads_90', name='Paid Ads (90 Days)', multiplier=0.50, sort_order=2),
            UsageRight(slug='ads_365', name='Paid Ads (1 Year)', multiplier=1.00, sort_order=3),
            UsageRight(slug='perpetual', name='Perpetual Buyout', multiplier=3.00, is_premium=True, sort_order=4),
            
            # Whitelisting (Spark Ads) - Treat as Usage Rights
            UsageRight(slug='whitelist_30', name='Whitelisting (30 Days)', multiplier=0.50, sort_order=10),
            UsageRight(slug='whitelist_90', name='Whitelisting (90 Days)', multiplier=0.75, sort_order=11),
            UsageRight(slug='whitelist_365', name='Whitelisting (1 Year)', multiplier=1.50, sort_order=12),

            # Project Conditions (Percentage Add-ons)
            UsageRight(slug='raw_footage', name='Raw Footage Ownership', multiplier=0.50, sort_order=20),
            UsageRight(slug='rush_fee', name='Rush Delivery (48h)', multiplier=0.50, sort_order=21),
            UsageRight(slug='exclusivity', name='Exclusivity (Industry)', multiplier=1.00, sort_order=22),
        ]
        db.session.add_all(rights)

        # Bundles
        bundles = [
            BundleDiscount(name="3 Video Starter Pack", requirements={'video': 3}, discount_percent=0.10, is_active=True, updated_by='system'),
            BundleDiscount(name="5 Video Scaling Pack", requirements={'video': 5}, discount_percent=0.20, is_active=True, updated_by='system'),
        ]
        db.session.add_all(bundles)

        # 2. Content (Pitches)
        print("Seeding Content...")
        pitches = [
            PitchTemplate(name="Standard Professional", mood="professional", updated_by="system", content="Hi {brand_name},\n\nI’ve been following your brand and love your approach to the market. I’m a content creator specializing in {product_type} and would love to help tell your story with high-converting creative.\n\nBased on your needs, I can offer a package around {estimated_price} which includes concepting, filming, and editing.\n\nAttached is my portfolio.\n\nBest,\n[Your Name]"),
            PitchTemplate(name="Friendly Fan", mood="casual", updated_by="system", content="Hey {brand_name}! 👋\n\nHuge fan of your {product_type}! I actually use it daily. I create authentic UGC that feels just like a friend recommending a product. Let's chat about how we can make some viral content together!\n\nI'm thinking a budget of {estimated_price} would work great for a pilot campaign.\n\nCheers,\n[Your Name]"),
            PitchTemplate(name="The Hook Master", mood="bold", updated_by="system", content="What's up {brand_name}!\n\nYour {product_type} is a game changer, but I think we can make it pop even more on TikTok. I specialize in high-energy, fast-paced edits that stop the scroll.\n\nFor {estimated_price}, I'll deliver scroll-stopping creatives that convert.\n\nLet's crush Q4 together.\n\n- [Your Name]"),
        ]
        db.session.add_all(pitches)

        # 3. System Settings
        settings = [
            SystemSetting(key="ad_code_top", value="<!-- Top Ad Placeholder -->", description="Ad code for top of public pages", updated_by="system"),
            SystemSetting(key="ad_code_bottom", value="<!-- Bottom Ad Placeholder -->", description="Ad code below pricing card", updated_by="system"),
            SystemSetting(key="analytics_code", value="<!-- Analytics Placeholder -->", description="Google Analytics / Tag Manager Code", updated_by="system"),
            # Quote Terms
            SystemSetting(key="quote_terms_revisions", value="Includes 1 round of creative edits. Technical errors fixed free.", description="Quote Term: Revisions", updated_by="system", is_enabled=True),
            SystemSetting(key="quote_terms_payment", value="50% Deposit required to start scripting. Balance due upon delivery.", description="Quote Term: Payment", updated_by="system", is_enabled=True),
            SystemSetting(key="quote_terms_rights", value="Raw footage not included unless purchased as an add-on.", description="Quote Term: Usage Rights", updated_by="system", is_enabled=True),
        ]
        db.session.add_all(settings)

        db.session.commit()
        print("Database reseeded successfully.")

if __name__ == '__main__':
    seed_database()
