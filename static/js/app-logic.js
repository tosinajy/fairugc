/**
 * FairUGC - Logic
 * Handles business logic, API calls, event binding, and initialization.
 */

FairUGC.logic = {
    
    triggerCalc: function() {
        clearTimeout(FairUGC.state.timer);
        FairUGC.state.timer = setTimeout(FairUGC.logic.calculate, FairUGC.config.debounceTime);
    },

    resetCalculator: function() {
        if(confirm("Are you sure you want to reset the calculator?")) {
            FairUGC.ui.resetUI();
            FairUGC.state.niche = 'lifestyle'; 
            FairUGC.state.experience = 'beginner'; 
            FairUGC.state.clientName = '';
            FairUGC.state.projectTitle = '';
            
            // Reset Organic Usage and TAT
            if (window.fairUgcApp) {
                window.fairUgcApp.setOrganic('drive');
                window.fairUgcApp.setTat('standard');
            }

            FairUGC.logic.triggerCalc();
        }
    },

    trackEvent: async function(eventName) {
        try {
            await fetch('/api/track/event', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ event: eventName })
            });
        } catch(e) { console.warn("Tracking failed", e); }
    },

    calculate: async function() {
        const items = FairUGC.ui.getItemsState();
        FairUGC.state.items = items; 
        
        const usage = Array.from(FairUGC.els.usageCheckboxes).filter(c => c.checked).map(c => c.value);
        const applyDiscounts = FairUGC.els.applyDiscounts ? FairUGC.els.applyDiscounts.checked : true;
        
        let data = null;
        try {
            const res = await fetch('/calculate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    items: items, 
                    niche: FairUGC.state.niche,
                    experience_level: FairUGC.state.experience,
                    usage_rights: usage,
                    apply_discounts: applyDiscounts,
                    is_retainer: FairUGC.state.isRetainer,
                    retainer_months: FairUGC.state.retainerMonths,
                    manual_adjustment: FairUGC.state.manualAdjustment,
                    turnaround_time: FairUGC.state.turnaroundTime,
                    organic_usage: FairUGC.state.organicUsage
                })
            });
            
            if (res.ok) {
                data = await res.json();
            }
        } catch (e) { console.error(e); }
        
        if (!data || typeof data?.min_price !== 'number' || typeof data?.max_price !== 'number') {
            data = FairUGC.logic.calculateLocal(items, usage, applyDiscounts);
        }
        
        if (!data) return;
        const fmt = (n) => Number(n ?? 0).toLocaleString();
        
        if(FairUGC.els.minPrice) FairUGC.utils.animateNum(FairUGC.els.minPrice, data.min_price);
        if(FairUGC.els.maxPrice) FairUGC.utils.animateNum(FairUGC.els.maxPrice, data.max_price);
        if(FairUGC.els.mobileMin) FairUGC.els.mobileMin.textContent = fmt(data.min_price);
        if(FairUGC.els.mobileMax) FairUGC.els.mobileMax.textContent = fmt(data.max_price);

        if (data.breakdown) {
            FairUGC.state.currentBreakdown = data.breakdown;
            FairUGC.ui.updateBreakdownUI(data.breakdown);
        }
    },

    calculateLocal: function(items, usage, applyDiscounts) {
        const dataList = {
            baseRates: window.baseRatesData || [],
            platforms: window.platformsData || [],
            complexities: window.complexitiesData || [],
            niches: window.nichesData || [],
            experiences: window.experiencesData || [],
            usageRights: window.usageRightsData || [],
            bundles: window.bundlesData || []
        };
        
        const findBySlug = (list, slug) => list.find(i => i.slug === slug);
        const niche = findBySlug(dataList.niches, FairUGC.state.niche) || { multiplier: 1.0 };
        const exp = findBySlug(dataList.experiences, FairUGC.state.experience) || { multiplier: 1.0 };
        const organicFactor = FairUGC.state.organicUsage === 'posted' ? 1.3 : 1.0;
        const tatFactor = FairUGC.state.turnaroundTime === 'rush' ? 1.5 : (FairUGC.state.turnaroundTime === 'expedited' ? 1.25 : 1.0);
        const globalFactor = niche.multiplier * exp.multiplier * organicFactor * tatFactor;

        let baseCreativeTotal = 0;
        let passThroughTotal = 0;
        const breakdownItems = [];
        
        items.forEach(item => {
            if (!item.slug) return;
            const isExpense = item.slug === 'expense_misc';
            const qty = Number(item.quantity || 0);
            const customRate = item.custom_rate !== null && item.custom_rate !== '' ? Number(item.custom_rate) : null;
            
            if (isExpense) {
                const unit = customRate || 0;
                const total = unit * qty;
                passThroughTotal += total;
                breakdownItems.push({
                    name: item.name_override || 'Expense',
                    quantity: qty || 1,
                    unit_price: unit,
                    total: total,
                    category: 'pass_through',
                    details: 'Pass-Through Cost'
                });
                return;
            }
            
            const base = findBySlug(dataList.baseRates, item.slug);
            if (!base) return;
            const platform = findBySlug(dataList.platforms, item.platform) || { multiplier: 1.0, name: 'Standard' };
            const complexity = findBySlug(dataList.complexities, item.complexity) || { multiplier: 1.0, name: 'Standard' };
            
            let unitBase = customRate !== null ? customRate : Number(base.price || 0);
            let itemMultiplier = platform.multiplier * complexity.multiplier;
            if (item.add_resize) itemMultiplier *= 1.25;
            if (item.add_raw) itemMultiplier *= 1.5;
            
            let itemTotal = unitBase * qty * itemMultiplier;
            
            // Hook variations (flat add-on)
            if (item.hook_quantity && item.hook_quantity > 0) {
                itemTotal += item.hook_quantity * 50;
            }
            
            baseCreativeTotal += itemTotal;
            
            const detailsParts = [
                `${platform.name} x${platform.multiplier}`,
                `${complexity.name} x${complexity.multiplier}`
            ];
            if (item.add_resize) detailsParts.push('Resize +25%');
            if (item.add_raw) detailsParts.push('Raw Files +50%');
            if (item.hook_quantity && item.hook_quantity > 0) detailsParts.push(`Hooks x${item.hook_quantity}`);
            
            breakdownItems.push({
                name: base.name,
                quantity: qty,
                unit_price: unitBase,
                total: itemTotal * globalFactor,
                category: base.category,
                details: detailsParts.join(', ')
            });
        });
        
        const productionTotal = baseCreativeTotal * globalFactor;
        
        // Bundle discounts
        let discountAmount = 0;
        let activeBundleName = null;
        let discountPercent = 0;
        if (applyDiscounts && dataList.bundles.length > 0) {
            const qtyBySlug = items.reduce((acc, i) => {
                if (i.slug) acc[i.slug] = (acc[i.slug] || 0) + (Number(i.quantity || 0));
                return acc;
            }, {});
            
            dataList.bundles.forEach(b => {
                if (!b.is_active) return;
                const reqs = b.requirements || {};
                const meets = Object.keys(reqs).every(slug => (qtyBySlug[slug] || 0) >= reqs[slug]);
                if (meets) {
                    const amt = productionTotal * b.discount_percent;
                    if (amt > discountAmount) {
                        discountAmount = amt;
                        discountPercent = b.discount_percent;
                        activeBundleName = b.name;
                    }
                }
            });
        }
        
        // Usage rights
        const usageItems = [];
        let usageTotal = 0;
        usage.forEach(slug => {
            const u = findBySlug(dataList.usageRights, slug);
            if (!u) return;
            const flatFee = Number(u.flat_fee || 0);
            const isFlat = flatFee > 0;
            const cost = isFlat ? flatFee : productionTotal * Number(u.multiplier || 0);
            usageTotal += cost;
            usageItems.push({
                name: u.name,
                rate: Number(u.multiplier || 0),
                cost: cost,
                is_flat: isFlat
            });
        });
        
        let subtotal = productionTotal + usageTotal - discountAmount;
        
        let isRetainer = !!FairUGC.state.isRetainer;
        let retainerMonths = Number(FairUGC.state.retainerMonths || 1);
        let retainerDiscountAmount = 0;
        let monthlyTotal = subtotal;
        let totalBeforeDiscount = productionTotal + usageTotal + passThroughTotal + Number(FairUGC.state.manualAdjustment || 0);
        if (isRetainer) {
            totalBeforeDiscount = (productionTotal + usageTotal) * retainerMonths + passThroughTotal + Number(FairUGC.state.manualAdjustment || 0);
            const total = subtotal * retainerMonths;
            if (retainerMonths >= 3) {
                retainerDiscountAmount = total * 0.1;
            }
            subtotal = total - retainerDiscountAmount;
        }
        
        const manualAdj = Number(FairUGC.state.manualAdjustment || 0);
        const contractTotal = subtotal + passThroughTotal + manualAdj;
        let minPrice = Math.round(contractTotal);
        let maxPrice = Math.round(totalBeforeDiscount - (discountAmount || 0) - (retainerDiscountAmount || 0));
        if (maxPrice < minPrice) maxPrice = minPrice;
        
        return {
            min_price: minPrice,
            max_price: maxPrice,
            breakdown: {
                items: breakdownItems,
                discount_amount: discountAmount,
                active_bundle_name: activeBundleName,
                discount_percent: discountPercent,
                retainer_discount_amount: retainerDiscountAmount,
                retainer_months: retainerMonths,
                niche_factor: niche.multiplier,
                exp_factor: exp.multiplier,
                organic_factor: organicFactor,
                tat_factor: tatFactor,
                turnaround_time: FairUGC.state.turnaroundTime || 'standard',
                usage_items: usageItems,
                addons_items: [],
                pass_through_total: passThroughTotal,
                manual_adjustment: manualAdj,
                contract_total: contractTotal,
                production_total: productionTotal,
                is_retainer: isRetainer,
                monthly_total: monthlyTotal
            }
        };
    },

        handleUnifiedSubmit: function(e) {
        e.preventDefault();
        FairUGC.state.clientName = FairUGC.els.qsClientName.value;
        FairUGC.state.projectTitle = FairUGC.els.qsProjectTitle.value;
        const email = FairUGC.els.qsEmail.value;
        if (!email) { FairUGC.ui.showNotification("Email is required.", "error"); return; }

        FairUGC.state.emailCaptured = true;
        if ($) $(FairUGC.els.quoteModal).modal('hide');

        if (FairUGC.els.breakdownContent) {
            FairUGC.els.breakdownContent.classList.remove('blur-content');
            FairUGC.els.breakdownContent.style.display = 'block';
        }
        if (FairUGC.els.breakdownOverlay) {
            FairUGC.els.breakdownOverlay.style.opacity = '0';
            setTimeout(() => FairUGC.els.breakdownOverlay.style.display = 'none', 300);
        }

        FairUGC.logic.generatePDF();
    },

    generatePitch: async function() {
        const panel = document.getElementById('pitchPanel');
        if (panel) {
            panel.classList.remove('hidden');
            panel.scrollIntoView({ behavior: 'smooth' });
            
            const text = document.getElementById('pitchText');
            if(text) {
                const niche = FairUGC.els.nicheSelect ? FairUGC.els.nicheSelect.value : 'lifestyle';
                const mood = document.getElementById('pitchMood') ? document.getElementById('pitchMood').value : 'professional';
                
                const min = FairUGC.els.minPrice.innerText;
                const max = FairUGC.els.maxPrice.innerText;
                const estimated_price = `$${min} - $${max}`;
                
                const items = FairUGC.ui.getItemsState();
                const totalQty = items.reduce((acc, i) => acc + i.quantity, 0);
                const uniqueTypes = [...new Set(items.map(i => i.slug))];
                const itemSummary = `${totalQty} pieces of content (${uniqueTypes.join(', ')})`;

                try {
                    const res = await fetch('/api/pitch/generate', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ 
                            mood: mood, 
                            niche: niche, 
                            estimated_price: estimated_price,
                            item_summary: itemSummary
                        })
                    });
                    if(res.ok) {
                        const data = await res.json();
                        const clientName = FairUGC.els.qsClientName.value || '[Brand Name]';
                        const template = data && typeof data.content === 'string'
                            ? data.content
                            : "Hi {brand_name},\n\nThanks for reaching out. Based on the scope, the estimated range is " + estimated_price + ". This includes " + itemSummary + ".\n\nIf you want to proceed, I can share a formal scope of work and timeline.\n\nBest,\n[Your Name]";
                        document.getElementById('pitchText').value = template.replace('{brand_name}', clientName);
                    }
                } catch(e) { console.error("Pitch Error", e); }
            }
        }
    },

    generatePDF: function() {
        if (!FairUGC.state.emailCaptured) { if ($) $(FairUGC.els.quoteModal).modal('show'); return; }
        
        FairUGC.logic.trackEvent('download_quote');

        if (!window.jspdf) return;
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();
        const bd = FairUGC.state.currentBreakdown;
        const simplify = FairUGC.els.qsSimpleView ? FairUGC.els.qsSimpleView.checked : false;
        
        const colPrimary = [79, 70, 229];
        const colDark = [15, 23, 42];
        const colGray = [100, 116, 139];

        // UPDATED: Dynamic Logo Scaling
        if (FairUGC.state.userLogo) { 
            try {
                const imgProps = doc.getImageProperties(FairUGC.state.userLogo);
                const maxW = 35;
                const maxH = 25;
                const ratio = imgProps.width / imgProps.height;
                let w = maxW;
                let h = maxW / ratio;
                
                if (h > maxH) {
                    h = maxH;
                    w = maxH * ratio;
                }
                doc.addImage(FairUGC.state.userLogo, 'PNG', 15, 15, w, h);
            } catch(e) {
                // Fallback if image prop fails
                doc.addImage(FairUGC.state.userLogo, 'PNG', 15, 15, 30, 30);
            }
        } else { 
            const img = new Image(); img.src = '/static/fair-ugc.png'; 
            doc.setFontSize(20); doc.setTextColor(...colPrimary); doc.text("CREATOR QUOTE", 15, 25); 
        }

        doc.setFontSize(24); doc.setTextColor(...colDark); doc.setFont("helvetica", "bold"); doc.text("SCOPE OF WORK", 195, 25, { align: "right" });
        doc.setFontSize(10); doc.setFont("helvetica", "normal"); doc.setTextColor(...colGray);
        
        const dateStr = new Date().toLocaleDateString();
        const expDate = new Date();
        expDate.setDate(expDate.getDate() + 30);
        const expDateStr = expDate.toLocaleDateString();
        
        const quoteId = "QT-" + Date.now().toString().slice(-6);
        doc.text(`Date: ${dateStr}`, 195, 33, { align: "right" });
        doc.text(`Valid Until: ${expDateStr}`, 195, 38, { align: "right" });
        doc.text(`Quote ID: ${quoteId}`, 195, 43, { align: "right" });

        let y = 60;
        doc.setDrawColor(200, 200, 200); doc.setLineWidth(0.5); doc.line(15, y, 195, y);
        y += 10;
        
        doc.setFontSize(11); doc.setTextColor(...colDark);
        doc.setFont("helvetica", "bold"); doc.text("PREPARED FOR:", 15, y);
        doc.setFont("helvetica", "normal"); doc.text(FairUGC.state.clientName || "[Client Name]", 15, y + 6);
        doc.setFont("helvetica", "bold"); doc.text("PROJECT:", 110, y);
        doc.setFont("helvetica", "normal"); doc.text(FairUGC.state.projectTitle || "Content Campaign", 110, y + 6);
        y += 20;

        const tableBody = [];
        const fmt = (n) => "$" + n.toLocaleString();

        if (bd && bd.items) {
            const creativeItems = bd.items.filter(i => i.category !== 'pass_through');
            
            creativeItems.forEach(item => {
                let desc = item.name;
                if (item.details.includes('Raw (+50%)')) {
                    desc += "\n*Includes unedited source files. Does not transfer copyright ownership unless 'Perpetual Buyout' is selected.";
                }
                
                if (simplify) {
                    const unitPrice = item.total / item.quantity;
                    tableBody.push([desc, item.quantity, fmt(unitPrice), fmt(item.total)]);
                } else {
                    tableBody.push([desc, item.details, fmt(item.total)]);
                }
            });
        }
        
        if (bd && bd.discount_amount > 0) {
            const label = bd.active_bundle_name ? bd.active_bundle_name : `Discount`;
            const row = simplify 
                ? [{ content: label, styles: { textColor: [22, 163, 74] } }, "", "", { content: `-${fmt(bd.discount_amount)}`, styles: { textColor: [22, 163, 74] } }]
                : [{ content: label, styles: { textColor: [22, 163, 74] } }, "", { content: `-${fmt(bd.discount_amount)}`, styles: { textColor: [22, 163, 74] } }];
            tableBody.push(row);
        }

        if (!simplify) {
            const mults = [];
            if (bd) {
                if (bd.niche_factor !== 1) mults.push(`Niche x${bd.niche_factor}`);
                if (bd.exp_factor !== 1) mults.push(`Exp x${bd.exp_factor}`);
                if (bd.organic_factor !== 1) mults.push(`Organic x${bd.organic_factor}`);
            }
            if (mults.length > 0) { tableBody.push(["Global Multipliers", mults.join(", "), "Included above"]); }
        }

        if (bd && bd.usage_items) {
            bd.usage_items.forEach(u => {
                const rateText = u.is_flat ? 'Flat Fee' : `+${Math.round(u.rate*100)}%`;
                const row = simplify
                    ? [`Usage: ${u.name}`, "-", "-", fmt(u.cost)]
                    : [`Usage: ${u.name}`, rateText, fmt(u.cost)];
                tableBody.push(row);
            });
        }
        
        if (bd && bd.tat_factor > 1.0) {
            const tatLabel = bd.turnaround_time === 'rush' ? 'Rush (48h)' : 'Expedited (3-4 Days)';
            const costDiff = bd.production_total - (bd.production_total / bd.tat_factor); 
            const row = simplify
                ? [`Rush Fee: ${tatLabel}`, "-", "-", fmt(costDiff)]
                : [`Rush Fee: ${tatLabel}`, `+${Math.round((bd.tat_factor-1)*100)}%`, "Included in Prod."];
            tableBody.push(row);
        }

        if (bd && bd.addons_items) {
            bd.addons_items.forEach(a => {
                const row = simplify
                    ? [`Add-on: ${a.name}`, "1", fmt(a.price), fmt(a.price)]
                    : [`Add-on: ${a.name}`, "Flat Fee", fmt(a.price)];
                tableBody.push(row); 
            });
        }

        if (bd && bd.is_retainer) {
            const label = "Monthly Creative Subtotal";
            const row = simplify
                ? [{ content: label, styles: { fontStyle: 'bold' } }, "", "", { content: fmt(bd.monthly_total), styles: { fontStyle: 'bold' } }]
                : [{ content: label, styles: { fontStyle: 'bold' } }, "", { content: fmt(bd.monthly_total), styles: { fontStyle: 'bold' } }];
            tableBody.push(row);
            
            const descRow = simplify
                ? [`Retainer Duration: ${bd.retainer_months} Months`, "", "", ""]
                : [`Retainer Duration: ${bd.retainer_months} Months`, "", ""];
            tableBody.push(descRow);
            
            if(bd.retainer_discount_amount > 0) {
                 const dRow = simplify
                    ? [{ content: "Long Term Discount (10%)", styles: { textColor: [22, 163, 74] } }, "", "", { content: `-${fmt(bd.retainer_discount_amount)}`, styles: { textColor: [22, 163, 74] } }]
                    : [{ content: "Long Term Discount (10%)", styles: { textColor: [22, 163, 74] } }, "", { content: `-${fmt(bd.retainer_discount_amount)}`, styles: { textColor: [22, 163, 74] } }];
                 tableBody.push(dRow);
            }
        }
        
        if (bd && bd.pass_through_total > 0) {
            tableBody.push([{ content: "REIMBURSABLE EXPENSES", styles: { fontStyle: 'bold', fillColor: [240, 240, 240], textColor: colDark }, colSpan: simplify ? 4 : 3 }]);
            
            const expenses = bd.items.filter(i => i.category === 'pass_through');
            expenses.forEach(item => {
                const row = simplify
                    ? [item.name, item.quantity, fmt(item.unit_price), fmt(item.total)]
                    : [item.name, "Pass-Through Cost", fmt(item.total)];
                tableBody.push(row);
            });
        }
        
        if (bd && bd.manual_adjustment !== 0) {
            const val = bd.manual_adjustment;
            const style = val < 0 ? { textColor: [22, 163, 74] } : { textColor: [0, 0, 0] };
            const txt = val < 0 ? `-${fmt(Math.abs(val))}` : `+${fmt(val)}`;
            const row = simplify
                ? [{ content: "Manual Adjustment", styles: style }, "", "", { content: txt, styles: style }]
                : [{ content: "Manual Adjustment", styles: style }, "", { content: txt, styles: style }];
            tableBody.push(row);
        }

        if (bd) {
            const cols = simplify ? 4 : 3;
            const span = simplify ? 3 : 2;
            const row = [];
            row.push({ content: "TOTAL CONTRACT VALUE", styles: { fillColor: colPrimary, textColor: 255, fontStyle: 'bold', halign: 'right' }, colSpan: span });
            row.push({ content: fmt(bd.contract_total), styles: { fillColor: colPrimary, textColor: 255, fontStyle: 'bold' } });
            tableBody.push(row);
        }

        const head = simplify 
            ? [['Item / Description', 'Qty', 'Unit Price', 'Total']]
            : [['Item / Description', 'Details / Multiplier', 'Amount']];
            
        doc.autoTable({
            startY: y, head: head, body: tableBody,
            theme: 'grid', headStyles: { fillColor: colDark, textColor: 255, fontStyle: 'bold' },
            columnStyles: simplify 
                ? { 0: { cellWidth: 80 }, 3: { halign: 'right', fontStyle: 'bold' } }
                : { 0: { cellWidth: 100 }, 2: { halign: 'right', fontStyle: 'bold' } }, 
            styles: { fontSize: 10, cellPadding: 4 },
        });

        let finalY = doc.lastAutoTable.finalY + 20;
        
        if (bd && bd.contract_total > 0) {
            if (finalY > 220) { doc.addPage(); finalY = 20; }
            
            const deposit = bd.contract_total * 0.5;
            const balance = bd.contract_total * 0.5;
            
            doc.setFontSize(10); doc.setFont("helvetica", "bold"); doc.setTextColor(...colDark);
            doc.text("PAYMENT SCHEDULE:", 15, finalY);
            finalY += 6;
            
            doc.setFontSize(10); doc.setFont("helvetica", "normal");
            doc.text(`Deposit Due Now (50%): ${fmt(deposit)}`, 15, finalY);
            finalY += 6;
            doc.text(`Balance Due Upon Approval (50%): ${fmt(balance)}`, 15, finalY);
            finalY += 15;
        }

        if (finalY > 230) { doc.addPage(); finalY = 20; }
        
        doc.setFontSize(8); doc.setTextColor(100, 116, 139); doc.setFont("helvetica", "bold"); doc.text("TERMS & CONDITIONS:", 15, finalY);
        doc.setFont("helvetica", "normal"); finalY += 5;
        
        const terms = [
            `Turnaround Time: ${bd.turnaround_time === 'rush' ? '48 Hours' : (bd.turnaround_time === 'expedited' ? '3-4 Days' : 'Standard 7 Days')}`,
            FairUGC.els.qsTermsRevisions.value,
            FairUGC.els.qsTermsPayment.value,
            FairUGC.els.qsTermsRights.value
        ].filter(t => t && t.length > 0);

        terms.forEach(term => {
            const splitText = doc.splitTextToSize(`• ${term}`, 180);
            doc.text(splitText, 15, finalY); finalY += (splitText.length * 4);
        });

        finalY += 15;
        if (finalY > 270) { doc.addPage(); finalY = 30; }
        doc.setLineWidth(0.5); doc.line(15, finalY, 85, finalY);
        doc.setFontSize(10); doc.setTextColor(...colDark); doc.text("Authorized Signature", 15, finalY + 5);
        doc.save(`SOW_${FairUGC.state.clientName || 'Draft'}_${dateStr}.pdf`);
    },

    bindEvents: function() {
        const els = FairUGC.els;
        
        // Add Item
        els.addItemBtn.addEventListener('click', () => FairUGC.ui.addItemRow());
        if(els.addExpenseBtn) els.addExpenseBtn.addEventListener('click', () => FairUGC.ui.addExpenseRow());

        // Experience Buttons
        els.expSegmentBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                els.expSegmentBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                FairUGC.state.experience = btn.dataset.value;
                FairUGC.logic.triggerCalc();
            });
        });

        // Retainer Logic
        if (els.retainerToggle) {
            els.retainerToggle.addEventListener('change', function() {
                FairUGC.state.isRetainer = this.checked;
                
                // Ensure the state captures the UI's month value when toggled ON
                if (this.checked && els.retainerMonths) {
                    FairUGC.state.retainerMonths = parseInt(els.retainerMonths.value) || 1;
                }
                
                els.retainerInputWrapper.style.display = this.checked ? 'flex' : 'none';
                els.priceLabelText.innerText = this.checked ? "ESTIMATED CONTRACT VALUE" : "ESTIMATED TOTAL";
                FairUGC.logic.triggerCalc();
            });
        }
        if (els.retainerMonths) {
            els.retainerMonths.addEventListener('input', function() {
                FairUGC.state.retainerMonths = parseInt(this.value) || 1;
                FairUGC.logic.triggerCalc();
            });
        }
        
        // Manual Adjustment
        if (els.manualAdjInput) {
            els.manualAdjInput.addEventListener('input', function() {
                FairUGC.state.manualAdjustment = parseFloat(this.value) || 0.0;
                FairUGC.logic.triggerCalc();
            });
        }

        // Usage Checkboxes with Exclusivity
        els.usageCheckboxes.forEach(cb => {
            cb.addEventListener('change', (e) => {
                FairUGC.ui.handleUsageExclusivity(e.target);
                if (e.target.value === 'raw_footage' && e.target.checked) {
                    FairUGC.ui.showNotification("Note: 'Raw Footage Ownership' provides source files but typically does NOT transfer full copyright unless 'Perpetual Buyout' is also selected.");
                }
                FairUGC.logic.triggerCalc();
            });
        });

        // Usage Cards Click Handler
        if (els.usageCards) {
            els.usageCards.forEach(card => {
                card.addEventListener('click', (e) => {
                    if (e.target.tagName === 'INPUT') return;
                    
                    const checkbox = card.querySelector('input[type="checkbox"]');
                    if (checkbox && !card.classList.contains('disabled')) {
                        checkbox.checked = !checkbox.checked;
                        if (checkbox.value === 'raw_footage' && checkbox.checked) {
                             FairUGC.ui.showNotification("Note: 'Raw Footage Ownership' provides source files but typically does NOT transfer full copyright unless 'Perpetual Buyout' is also selected.");
                        }
                        checkbox.dispatchEvent(new Event('change'));
                    }
                });
            });
        }
        
        // ADDED: Discount Toggle Handler
        if (els.applyDiscounts) {
            els.applyDiscounts.addEventListener('change', FairUGC.logic.triggerCalc);
        }

        // Pitch & Modal events
        if(els.generatePitchBtn) els.generatePitchBtn.addEventListener('click', FairUGC.logic.generatePitch);
        if(els.mobileGeneratePitchBtn) els.mobileGeneratePitchBtn.addEventListener('click', FairUGC.logic.generatePitch);
        
        if(els.refreshPitchBtn) els.refreshPitchBtn.addEventListener('click', FairUGC.logic.generatePitch);
        
        if(els.closePitchBtns) {
            els.closePitchBtns.forEach(btn => {
                btn.addEventListener('click', () => {
                    els.pitchPanel.classList.add('hidden');
                });
            });
        }
        if(els.copyPitchBtn) {
            els.copyPitchBtn.addEventListener('click', () => {
                navigator.clipboard.writeText(els.pitchText.value);
                els.copyPitchBtn.textContent = "Copied!";
                
                FairUGC.logic.trackEvent('copy_pitch');
                
                setTimeout(() => els.copyPitchBtn.textContent = "Copy to Clipboard", 2000);
            });
        }
        
        if (els.modalTriggers) {
            els.modalTriggers.forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.preventDefault();
                    if ($) $(els.quoteModal).modal('show');
                });
            });
        }
        if(els.saveDownloadBtn) els.saveDownloadBtn.addEventListener('click', FairUGC.logic.handleUnifiedSubmit);
        
        if(els.qsUserLogo) {
            els.qsUserLogo.addEventListener('change', function() {
                if (this.files && this.files[0]) {
                    const reader = new FileReader();
                    reader.onload = function(e) { FairUGC.state.userLogo = e.target.result; };
                    reader.readAsDataURL(this.files[0]);
                }
            });
        }
        
    },

    init: function() {
        const $ = window.jQuery;
        
        FairUGC.ui.renderUsageCards();

        // Cache Elements in FairUGC.els
        FairUGC.els = {
            itemsContainer: document.getElementById('itemsContainer'),
            addItemBtn: document.getElementById('addItemBtn'),
            addExpenseBtn: document.getElementById('addExpenseBtn'),
            nicheSelect: document.getElementById('nicheSelect'),
            expSegmentBtns: document.querySelectorAll('.exp-segment-btn'),
            usageCheckboxes: document.querySelectorAll('input[name="usage"]'),
            usageCards: document.querySelectorAll('.usage-card'),
            applyDiscounts: document.getElementById('applyDiscounts'),
            retainerToggle: document.getElementById('retainerToggle'),
            retainerInputWrapper: document.getElementById('retainerInputWrapper'),
            retainerMonths: document.getElementById('retainerMonths'),
            priceLabelText: document.getElementById('priceLabelText'),
            minPrice: document.getElementById('minPrice'),
            maxPrice: document.getElementById('maxPrice'),
            mobileMin: document.getElementById('mobileMin'),
            mobileMax: document.getElementById('mobileMax'),
            manualAdjInput: document.getElementById('manualAdjInput'),
            bdItemsContainer: document.getElementById('bdItemsContainer'),
            bdDiscountRow: document.getElementById('bdDiscountRow'),
            bdDiscountName: document.getElementById('bdDiscountName'),
            bdDiscountVal: document.getElementById('bdDiscountVal'),
            bdRetainerRow: document.getElementById('bdRetainerRow'),
            bdRetainerName: document.getElementById('bdRetainerName'),
            bdRetainerVal: document.getElementById('bdRetainerVal'),
            bdManualRow: document.getElementById('bdManualRow'),
            bdManualVal: document.getElementById('bdManualVal'),
            bdNiche: document.getElementById('bdNiche'),
            bdExp: document.getElementById('bdExp'),
            bdOrganicRow: document.getElementById('bdOrganicRow'),
            bdOrganicVal: document.getElementById('bdOrganicVal'),
            bdTATRow: document.getElementById('bdTATRow'),
            bdTATVal: document.getElementById('bdTATVal'),
            bdTotal: document.getElementById('bdTotal'),
            totalLabel: document.getElementById('totalLabel'),
            bdUsageContainer: document.getElementById('bdUsageContainer'),
            breakdownContent: document.getElementById('breakdownContent'),
            breakdownOverlay: document.getElementById('breakdownOverlay'),
            quoteModal: document.getElementById('quoteModal'),
            modalTriggers: document.querySelectorAll('.trigger-modal'),
            qsClientName: document.getElementById('qsClientName'),
            qsProjectTitle: document.getElementById('qsProjectTitle'),
            qsEmail: document.getElementById('qsEmail'),
            qsUserLogo: document.getElementById('qsUserLogo'),
            qsSimpleView: document.getElementById('qsSimpleView'),
            qsTermsRevisions: document.getElementById('qsTermsRevisions'),
            qsTermsPayment: document.getElementById('qsTermsPayment'),
            qsTermsRights: document.getElementById('qsTermsRights'),
            saveDownloadBtn: document.getElementById('saveDownloadBtn'),
            pitchPanel: document.getElementById('pitchPanel'),
            pitchText: document.getElementById('pitchText'),
            pitchMood: document.getElementById('pitchMood'),
            generatePitchBtn: document.getElementById('generatePitchBtn'),
            mobileGeneratePitchBtn: document.getElementById('mobileGeneratePitchBtn'),
            refreshPitchBtn: document.getElementById('refreshPitchBtn'),
            downloadQuoteBtn: document.getElementById('downloadQuoteBtn'),
            copyPitchBtn: document.getElementById('copyPitchBtn'),
            closePitchBtns: document.querySelectorAll('.close-pitch, #dismissPitchBtn'), 
            orgDriveBtn: document.getElementById('orgDriveBtn'),
            orgPostedBtn: document.getElementById('orgPostedBtn'),
            tatOpts: document.querySelectorAll('.tat-opt'),
            moodDropdown: document.getElementById('moodDropdown')
        };

        // Initialize Semantic UI components
        if (FairUGC.els.moodDropdown && $) {
            $(FairUGC.els.moodDropdown).dropdown();
        }

        FairUGC.ui.initTomSelect();
        FairUGC.logic.bindEvents();
        
        FairUGC.ui.addItemRow(); 
        FairUGC.logic.triggerCalc(); 
        
        // Public API for HTML onclicks
        window.fairUgcApp = {
            setOrganic: (val) => {
                FairUGC.state.organicUsage = val;
                if(FairUGC.els.orgDriveBtn && FairUGC.els.orgPostedBtn) {
                    if(val === 'drive') { FairUGC.els.orgDriveBtn.classList.add('active'); FairUGC.els.orgPostedBtn.classList.remove('active'); }
                    else { FairUGC.els.orgPostedBtn.classList.add('active'); FairUGC.els.orgDriveBtn.classList.remove('active'); }
                }
                FairUGC.logic.triggerCalc();
            },
            setTat: (val) => {
                FairUGC.state.turnaroundTime = val;
                if(FairUGC.els.tatOpts) {
                    FairUGC.els.tatOpts.forEach(el => el.classList.remove('active'));
                    const active = document.getElementById('tat_' + val);
                    if(active) active.classList.add('active');
                }
                FairUGC.logic.triggerCalc();
            },
            reset: FairUGC.logic.resetCalculator
        };
    }
};

document.addEventListener('DOMContentLoaded', () => {
    FairUGC.logic.init();
});





