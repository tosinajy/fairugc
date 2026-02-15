/**
 * FairUGC - UI
 * Handles DOM manipulation, rendering, and UI-specific interactions.
 */

FairUGC.ui = {
    
    initTheme: function() {
        const saved = localStorage.getItem('fairugc-theme');
        if (saved === 'dark') document.body.classList.add('dark-mode');
        
        if (FairUGC.els.themeToggle) {
            FairUGC.els.themeToggle.addEventListener('click', () => {
                document.body.classList.toggle('dark-mode');
                const isDark = document.body.classList.contains('dark-mode');
                localStorage.setItem('fairugc-theme', isDark ? 'dark' : 'light');
                FairUGC.els.themeToggle.innerHTML = isDark ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
            });
        }
    },

    renderUsageCards: function() {
        const data = window.usageRightsData || [];
        const adsTargets = ['ads_30', 'ads_90', 'ads_365', 'perpetual'];
        const whitelistTargets = ['whitelist_30', 'whitelist_90', 'whitelist_365'];
        
        const makeCard = (u) => {
            const isPremium = !!u.is_premium;
            const badge = u.flat_fee > 0
                ? `$${Math.round(u.flat_fee)} Flat`
                : `+${Math.round((u.multiplier || 0) * 100)}%`;
            return `
                <div class="usage-card ${isPremium ? 'premium-border' : ''}"
                     data-target-slug="${u.slug}"
                     data-is-perpetual="${u.slug === 'perpetual' ? 'true' : 'false'}">
                    <div class="row-info" style="margin-bottom: 5px;">
                        <span class="row-title" style="font-size: 0.8rem; display: block; line-height: 1.2;">${u.name}</span>
                        <span class="row-badge ${isPremium ? 'premium' : ''}" style="font-size: 0.7rem; margin-top: 4px; display: inline-block;">
                            ${badge}
                        </span>
                    </div>
                    <div class="switch">
                        <input type="checkbox" name="usage" value="${u.slug}" id="cb_${u.slug}">
                        <span class="slider round"></span>
                    </div>
                </div>
            `;
        };
        
        const adsGrid = document.getElementById('usageGridAds');
        if (adsGrid && adsGrid.children.length === 0) {
            const adsCards = data.filter(u => adsTargets.includes(u.slug)).map(makeCard).join('');
            adsGrid.innerHTML = adsCards;
        }
        
        const whitelistGrid = document.getElementById('usageGridWhitelist');
        if (whitelistGrid && whitelistGrid.children.length === 0) {
            const wlCards = data.filter(u => whitelistTargets.includes(u.slug)).map(makeCard).join('');
            whitelistGrid.innerHTML = wlCards;
        }
    },

    initTomSelect: function() {
        if (FairUGC.els.nicheSelect) {
            new TomSelect('#nicheSelect', {
                create: false,
                sortField: { field: "text", direction: "asc" },
                onChange: (val) => { FairUGC.state.niche = val; FairUGC.logic.triggerCalc(); },
                render: {
                    option: function(data, escape) { return '<div>' + escape(data.text) + '</div>'; },
                    item: function(data, escape) { return '<div>' + escape(data.text) + '</div>'; }
                }
            });
        }
    },

    handleUsageExclusivity: function(target) {
        const isPerpetual = target.value === 'perpetual';
        const isAds = target.value.startsWith('ads_');
        const isWhitelist = target.value.startsWith('whitelist_');
        
        if (target.checked) {
            if (isPerpetual) {
                FairUGC.els.usageCheckboxes.forEach(cb => {
                    if (cb.value.startsWith('ads_')) {
                        cb.checked = false;
                        const card = cb.closest('.usage-card');
                        if (card) card.classList.add('disabled');
                    }
                });
            } else if (isAds) {
                FairUGC.els.usageCheckboxes.forEach(cb => {
                    if (cb.value === 'perpetual') {
                        cb.checked = false;
                    } else if (cb.value.startsWith('ads_') && cb !== target) {
                        cb.checked = false;
                    }
                });
            } else if (isWhitelist) {
                FairUGC.els.usageCheckboxes.forEach(cb => {
                    if (cb.value.startsWith('whitelist_') && cb !== target) {
                        cb.checked = false;
                    }
                });
            }
        } else {
            if (isPerpetual) {
                FairUGC.els.usageCheckboxes.forEach(cb => {
                    const card = cb.closest('.usage-card');
                    if (card) card.classList.remove('disabled');
                });
            }
        }
        
        FairUGC.els.usageCheckboxes.forEach(cb => {
            const card = cb.closest('.usage-card');
            if(card) {
                if(cb.checked) card.classList.add('active');
                else card.classList.remove('active');
            }
        });
    },

    addItemRow: function() {
        const div = document.createElement('div');
        div.className = 'item-card'; 
        
        const contentItems = window.baseRatesData.filter(r => r.category !== 'pass_through');
        let contentOpts = contentItems.map(r => `<option value="${r.slug}" data-cat="${r.category}">${r.name}</option>`).join('');
        let platOpts = window.platformsData.map(p => `<option value="${p.slug}">${p.name}</option>`).join('');
        let compOpts = window.complexitiesData.map(c => `<option value="${c.slug}">${c.name}</option>`).join('');
        
        // Find Hook Price
        const hookItem = window.baseRatesData.find(r => r.slug === 'hook_variation');
        const hookPrice = hookItem ? hookItem.price : 50;

        const uniqueId = Date.now() + Math.floor(Math.random() * 10000); 

        const isFirst = FairUGC.els.itemsContainer.children.length === 0;
        const deleteBtn = isFirst ? '' : '<button class="btn-remove-item" title="Remove Item"><i class="fas fa-times"></i></button>';

        // UPDATED: Added Hook Price to label and Tooltips to labels
        div.innerHTML = `
            <div class="item-card-header">
                <div class="item-title-row">
                    <select class="item-content ui dropdown fluid">${contentOpts}</select>
                    ${deleteBtn}
                </div>
            </div>
            
            <div class="item-card-body">
                <div class="item-grid-row">
                    <div class="field-group">
                        <label>Platform</label>
                        <select class="item-platform ui dropdown fluid">${platOpts}</select>
                    </div>
                    <div class="field-group">
                        <label>Complexity</label>
                        <select class="item-complexity ui dropdown fluid">${compOpts}</select>
                    </div>
                    <div class="field-group small">
                        <label>Qty</label>
                        <input type="number" class="item-qty" value="1" min="1" placeholder="1">
                    </div>
                </div>

                <div class="hook-section hook-input-wrapper" style="display:none;">
                    <div class="hook-control">
                        <span class="hook-label" data-tooltip="Alternative openings to test ad performance." data-variation="mini inverted">
                            <i class="fas fa-cut"></i> Add Hook Variations ($${hookPrice})
                        </span>
                        <input type="number" class="item-hooks" placeholder="0" min="0" title="Number of hook variations">
                    </div>
                </div>

                <div class="item-extras-toggles">
                    <div class="toggle-pill" data-type="extra">
                        <input type="checkbox" class="add-resize" id="resize_${uniqueId}">
                        <label for="resize_${uniqueId}" data-tooltip="Reformat for different aspect ratios." data-variation="mini inverted">Resize (+25%)</label>
                    </div>
                    <div class="toggle-pill" data-type="extra">
                        <input type="checkbox" class="add-raw" value="raw_item" id="raw_${uniqueId}">
                        <label for="raw_${uniqueId}" data-tooltip="Deliver unedited source footage." data-variation="mini inverted">Raw Files (+50%)</label>
                    </div>
                    <div class="rate-override">
                        <input type="number" class="item-custom-rate" placeholder="Custom Price ($)">
                    </div>
                </div>
            </div>
        `;
        
        FairUGC.els.itemsContainer.appendChild(div);
        
        const select = div.querySelector('.item-content');
        const hookWrapper = div.querySelector('.hook-input-wrapper');
        const extrasWrapper = div.querySelectorAll('.toggle-pill[data-type="extra"]');
        
        const updateItemOptions = () => {
            const selectedOpt = select.options[select.selectedIndex];
            const cat = selectedOpt.getAttribute('data-cat');
            
            hookWrapper.style.display = (cat === 'video_asset') ? 'block' : 'none';
            
            const showExtras = (cat === 'video_asset' || cat === 'static_asset');
            extrasWrapper.forEach(el => {
                el.style.display = showExtras ? 'inline-block' : 'none';
                if (!showExtras) {
                    const cb = el.querySelector('input');
                    if(cb) cb.checked = false; 
                }
            });
        };
        
        select.addEventListener('change', updateItemOptions);
        updateItemOptions();
        
        const rawCb = div.querySelector('.add-raw');
        if(rawCb) {
            rawCb.addEventListener('change', function() {
                if(this.checked) FairUGC.ui.showNotification("Note: 'Raw Files' provides source footage but typically does NOT transfer full copyright unless 'Perpetual Buyout' is also selected.");
                FairUGC.logic.triggerCalc();
            });
        }

        const btnRemove = div.querySelector('.btn-remove-item');
        if(btnRemove) {
            btnRemove.addEventListener('click', () => { 
                div.remove(); 
                FairUGC.ui.updateDeleteButtons(); 
                FairUGC.logic.triggerCalc(); 
            });
        }
        div.querySelectorAll('select, input').forEach(el => {
            el.addEventListener('change', FairUGC.logic.triggerCalc);
            el.addEventListener('input', FairUGC.logic.triggerCalc);
        });
        
        FairUGC.logic.triggerCalc();
    },

    updateDeleteButtons: function() {
        const rows = FairUGC.els.itemsContainer.querySelectorAll('.item-card:not(.expense-card)');
        rows.forEach((row, index) => {
            const btn = row.querySelector('.btn-remove-item');
            if (rows.length === 1 && btn) {
                btn.style.display = 'none';
            } else if (btn) {
                btn.style.display = 'block';
            }
        });
    },

    addExpenseRow: function() {
        const div = document.createElement('div');
        div.className = 'item-card expense-card'; 
        
        div.innerHTML = `
            <div class="item-card-header expense-header">
                <div class="item-title-row">
                    <span class="expense-label"><i class="fas fa-receipt"></i> Reimbursable Expense</span>
                    <button class="btn-remove-item" title="Remove Expense"><i class="fas fa-times"></i></button>
                </div>
            </div>
            <div class="item-card-body">
                <div class="item-grid-row expense-grid">
                    <div class="field-group flex-grow">
                        <label>Description</label>
                        <input type="text" class="item-content-text" placeholder="e.g. Props, Shipping, Travel" required>
                    </div>
                    <div class="field-group">
                        <label>Cost ($)</label>
                        <input type="number" class="item-custom-rate" placeholder="0.00" required>
                    </div>
                    <div class="field-group small">
                        <label>Qty</label>
                        <input type="number" class="item-qty" value="1" min="1" placeholder="1">
                    </div>
                </div>
                <div class="expense-note">
                    * Pass-through expenses are excluded from multipliers.
                </div>
            </div>
        `;
        
        FairUGC.els.itemsContainer.appendChild(div);
        
        div.querySelector('.btn-remove-item').addEventListener('click', () => { div.remove(); FairUGC.logic.triggerCalc(); });
        div.querySelectorAll('input').forEach(el => {
            el.addEventListener('change', FairUGC.logic.triggerCalc);
            el.addEventListener('input', FairUGC.logic.triggerCalc);
        });
        FairUGC.logic.triggerCalc();
    },

    resetUI: function() {
        FairUGC.els.itemsContainer.innerHTML = '';
        FairUGC.ui.addItemRow();
        
        if(FairUGC.els.retainerToggle) {
            FairUGC.els.retainerToggle.checked = false;
            FairUGC.els.retainerToggle.dispatchEvent(new Event('change'));
        }
        if(FairUGC.els.manualAdjInput) {
            FairUGC.els.manualAdjInput.value = '';
            FairUGC.state.manualAdjustment = 0;
        }
        
        // Reset Usage
        FairUGC.els.usageCheckboxes.forEach(cb => {
            cb.checked = false;
            FairUGC.ui.handleUsageExclusivity(cb); 
        });
        
        // Reset Niche/Exp
        if(FairUGC.els.nicheSelect) {
            const tom = FairUGC.els.nicheSelect.tomselect;
            if(tom) tom.setValue('lifestyle');
        }
        if(FairUGC.els.expSegmentBtns) {
            FairUGC.els.expSegmentBtns.forEach(b => b.classList.remove('active'));
            if(FairUGC.els.expSegmentBtns[0]) FairUGC.els.expSegmentBtns[0].classList.add('active');
        }
        
        FairUGC.state.niche = 'lifestyle';
        FairUGC.state.experience = 'beginner';
    },

    getItemsState: function() {
        const rows = document.querySelectorAll('.item-card'); 
        const items = [];
        rows.forEach(row => {
            const isExpense = row.classList.contains('expense-card');
            
            let slug = null;
            let name = null;

            if (isExpense) {
                const textInput = row.querySelector('.item-content-text');
                name = textInput ? textInput.value : 'Expense';
                slug = 'expense_misc'; 
            } else {
                const slugEl = row.querySelector('.item-content');
                slug = slugEl ? slugEl.value : null;
            }
            
            if (slug) {
                const itemData = {
                    slug: slug,
                    platform: !isExpense ? row.querySelector('.item-platform').value : 'vertical',
                    complexity: !isExpense ? row.querySelector('.item-complexity').value : 'simple',
                    quantity: parseInt(row.querySelector('.item-qty').value) || 0,
                    custom_rate: row.querySelector('.item-custom-rate').value || null,
                    add_resize: !isExpense ? row.querySelector('.add-resize').checked : false,
                    add_raw: !isExpense ? row.querySelector('.add-raw').checked : false,
                    hook_quantity: !isExpense && row.querySelector('.item-hooks') ? (parseInt(row.querySelector('.item-hooks').value) || 0) : 0
                };
                
                if (isExpense && name) {
                    itemData.name_override = name;
                }
                
                items.push(itemData);
            }
        });
        return items;
    },


    updateBreakdownUI: function(bd) {
        if(!bd) return;
        const fmt = (n) => n.toLocaleString();
        const els = FairUGC.els;
        
        if(els.bdItemsContainer) {
            els.bdItemsContainer.innerHTML = '';
            bd.items.forEach(item => {
                const div = document.createElement('div');
                div.className = 'breakdown-row';
                div.innerHTML = `
                    <span>${item.quantity} x ${item.name} <br>
                    <small style="color:#666">${item.details}</small>
                    </span>
                    <span>$${fmt(item.total)}</span>
                `;
                els.bdItemsContainer.appendChild(div);
            });
        }

        if(els.bdDiscountRow) {
            if(bd.discount_amount > 0) {
                els.bdDiscountRow.style.display = 'flex';
                const label = bd.active_bundle_name ? bd.active_bundle_name : `Discount (${Math.round(bd.discount_percent*100)}%)`;
                if(els.bdDiscountName) els.bdDiscountName.innerText = label;
                els.bdDiscountVal.innerText = `-$${fmt(bd.discount_amount)}`;
            } else { els.bdDiscountRow.style.display = 'none'; }
        }

        if(els.bdRetainerRow) {
            if(bd.retainer_discount_amount > 0) {
                els.bdRetainerRow.style.display = 'flex';
                els.bdRetainerName.innerText = `Long Term Discount (10% off ${bd.retainer_months}mo)`;
                els.bdRetainerVal.innerText = `-$${fmt(bd.retainer_discount_amount)}`;
            } else { els.bdRetainerRow.style.display = 'none'; }
        }
        
        if(els.bdNiche) els.bdNiche.innerText = `x${bd.niche_factor}`;
        if(els.bdExp) els.bdExp.innerText = `x${bd.exp_factor}`;
        
        if(els.bdOrganicRow) {
            if(bd.organic_factor > 1.0) {
                els.bdOrganicRow.style.display = 'flex';
                els.bdOrganicVal.innerText = `x${bd.organic_factor}`;
            } else els.bdOrganicRow.style.display = 'none';
        }
        
        if(els.bdTATRow) {
            if(bd.tat_factor > 1.0) {
                els.bdTATRow.style.display = 'flex';
                const tatLabel = bd.turnaround_time === 'rush' ? 'Rush (48h)' : 'Expedited';
                els.bdTATVal.innerText = `${tatLabel} (+${Math.round((bd.tat_factor-1)*100)}%)`;
            } else els.bdTATRow.style.display = 'none';
        }
        
        if(els.totalLabel) els.totalLabel.innerText = bd.is_retainer ? `Total (${bd.retainer_months} Months)` : 'Calculated Total';
        if(els.bdTotal) els.bdTotal.innerText = `$${fmt(bd.contract_total)}`;
        
        if(els.bdManualRow) {
            if (bd.manual_adjustment !== 0) {
                els.bdManualRow.style.display = 'flex';
                els.bdManualVal.innerText = (bd.manual_adjustment > 0 ? '+' : '') + `$${fmt(bd.manual_adjustment)}`;
            } else {
                els.bdManualRow.style.display = 'none';
            }
        }

        if(els.bdUsageContainer) {
            els.bdUsageContainer.innerHTML = '';
            if (bd.usage_items && bd.usage_items.length > 0) {
                bd.usage_items.forEach(item => {
                    const div = document.createElement('div');
                    div.className = 'breakdown-row sub';
                    const rateText = item.is_flat ? 'Flat Fee' : `+${Math.round(item.rate*100)}%`;
                    div.innerHTML = `<span>+ ${item.name} (${rateText})</span><span>$${fmt(item.cost)}</span>`;
                    els.bdUsageContainer.appendChild(div);
                });
            } else {
                const div = document.createElement('div');
                div.className = 'breakdown-row sub';
                div.innerHTML = `<span>No Usage Rights</span><span>$0</span>`;
                els.bdUsageContainer.appendChild(div);
            }
            if (bd.addons_items && bd.addons_items.length > 0) {
                bd.addons_items.forEach(item => {
                    const div = document.createElement('div');
                    div.className = 'breakdown-row sub';
                    div.style.color = '#e11d48';
                    div.innerHTML = `<span>+ ${item.name}</span><span>$${fmt(item.price)}</span>`;
                    els.bdUsageContainer.appendChild(div);
                });
            }
        }
    },

    showNotification: function(message, type = 'info') {
        let container = document.getElementById('notification-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'notification-container';
            document.body.appendChild(container);
        }

        const notif = document.createElement('div');
        notif.className = `ui message ${type} notification-toast`;
        notif.innerHTML = `
            <i class="close icon"></i>
            <div class="content">
                <div class="header">${type === 'error' ? 'Error' : 'Notification'}</div>
                <p>${message}</p>
            </div>
        `;

        container.appendChild(notif);

        notif.querySelector('.close').addEventListener('click', () => {
            notif.remove();
        });

        setTimeout(() => {
            if (notif.parentNode) {
                notif.style.opacity = '0';
                setTimeout(() => notif.remove(), 300);
            }
        }, 4000);
    }
};
