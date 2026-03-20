/**
 * FairUGC - UI
 * Handles DOM manipulation, rendering, and UI-specific interactions.
 */

FairUGC.ui = {
  setFieldFeedback: function (row, selector, message) {
    const input = row.querySelector(selector);
    if (!input) return;
    input.classList.toggle('is-invalid', !!message);
    const fieldGroup =
      input.closest('.field-group') || input.closest('.hook-section') || input.closest('.rate-override') || row;
    if (!fieldGroup) return;
    const feedback = fieldGroup.querySelector('.field-feedback');
    if (feedback) {
      feedback.textContent = message || '';
      feedback.style.display = message ? 'block' : 'none';
    }
  },

  clearItemFeedback: function (row) {
    row.querySelectorAll('.is-invalid').forEach((el) => el.classList.remove('is-invalid'));
    row.querySelectorAll('.field-feedback').forEach((el) => {
      el.style.display = 'none';
      el.textContent = '';
    });
  },

  applyTypeDefaults: function (row, slug, force) {
    const defaults = {
      video: { platform: 'vertical', complexity: 'simple', qty: 1, hooks: 0 },
      photo: { platform: 'square', complexity: 'simple', qty: 1, hooks: 0 },
      story_set: { platform: 'vertical', complexity: 'simple', qty: 1, hooks: 0 },
      expense_misc: { qty: 1 }
    };
    const next = defaults[slug];
    if (!next) return;
    const setIf = function (selector, value) {
      const el = row.querySelector(selector);
      if (!el || value === undefined || value === null) return;
      if (force || !el.value || Number(el.value) <= 0) el.value = String(value);
    };
    setIf('.item-platform', next.platform);
    setIf('.item-complexity', next.complexity);
    setIf('.item-qty', next.qty);
    setIf('.item-hooks', next.hooks);
  },

  renderPdfReadinessChecklist: function () {
    const el = FairUGC.els.pdfReadinessChecklist;
    if (!el) return;
    const hasClient = !!(FairUGC.els.qsClientName && FairUGC.els.qsClientName.value.trim());
    const hasEmail = !!(FairUGC.els.qsEmail && FairUGC.els.qsEmail.value.trim());
    el.innerHTML = [
      `<div class="readiness-item ${hasClient ? 'ok' : ''}">Client name ${hasClient ? 'ready' : 'missing'}</div>`,
      `<div class="readiness-item ${hasEmail ? 'ok' : ''}">Email ${hasEmail ? 'ready' : 'required before PDF'}</div>`
    ].join('');
  },

  renderUsageCards: function () {
    const data = window.usageRightsData || [];
    const adsTargets = ['ads_30', 'ads_90', 'ads_365', 'perpetual'];
    const whitelistTargets = ['whitelist_30', 'whitelist_90', 'whitelist_365'];

    const makeCard = (u) => {
      const isPremium = !!u.is_premium;
      const badge =
        u.flat_fee > 0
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
      const adsCards = data
        .filter((u) => adsTargets.includes(u.slug))
        .map(makeCard)
        .join('');
      adsGrid.innerHTML = adsCards;
    }

    const whitelistGrid = document.getElementById('usageGridWhitelist');
    if (whitelistGrid && whitelistGrid.children.length === 0) {
      const wlCards = data
        .filter((u) => whitelistTargets.includes(u.slug))
        .map(makeCard)
        .join('');
      whitelistGrid.innerHTML = wlCards;
    }
  },

  initTomSelect: function () {
    if (FairUGC.els.nicheSelect) {
      new TomSelect('#nicheSelect', {
        create: false,
        sortField: { field: 'text', direction: 'asc' },
        onChange: (val) => {
          FairUGC.state.niche = val;
          FairUGC.logic.triggerCalc();
        },
        render: {
          option: function (data, escape) {
            return '<div>' + escape(data.text) + '</div>';
          },
          item: function (data, escape) {
            return '<div>' + escape(data.text) + '</div>';
          }
        }
      });
    }
  },

  handleUsageExclusivity: function (target) {
    const isPerpetual = target.value === 'perpetual';
    const isAds = target.value.startsWith('ads_');
    const isWhitelist = target.value.startsWith('whitelist_');

    if (target.checked) {
      if (isPerpetual) {
        FairUGC.els.usageCheckboxes.forEach((cb) => {
          if (cb.value.startsWith('ads_')) {
            cb.checked = false;
            const card = cb.closest('.usage-card');
            if (card) card.classList.add('disabled');
          }
        });
      } else if (isAds) {
        FairUGC.els.usageCheckboxes.forEach((cb) => {
          if (cb.value === 'perpetual') {
            cb.checked = false;
          } else if (cb.value.startsWith('ads_') && cb !== target) {
            cb.checked = false;
          }
        });
      } else if (isWhitelist) {
        FairUGC.els.usageCheckboxes.forEach((cb) => {
          if (cb.value.startsWith('whitelist_') && cb !== target) {
            cb.checked = false;
          }
        });
      }
    } else {
      if (isPerpetual) {
        FairUGC.els.usageCheckboxes.forEach((cb) => {
          const card = cb.closest('.usage-card');
          if (card) card.classList.remove('disabled');
        });
      }
    }

    FairUGC.els.usageCheckboxes.forEach((cb) => {
      const card = cb.closest('.usage-card');
      if (card) {
        if (cb.checked) card.classList.add('active');
        else card.classList.remove('active');
      }
    });
  },

  addItemRow: function () {
    const div = document.createElement('div');
    div.className = 'item-card';

    const contentItems = window.baseRatesData.filter((r) => r.category !== 'pass_through');
    let contentOpts = contentItems
      .map((r) => `<option value="${r.slug}" data-cat="${r.category}">${r.name}</option>`)
      .join('');
    let platOpts = window.platformsData
      .map((p) => `<option value="${p.slug}">${p.name}</option>`)
      .join('');
    let compOpts = window.complexitiesData
      .map((c) => `<option value="${c.slug}">${c.name}</option>`)
      .join('');

    // Find Hook Price
    const hookItem = window.baseRatesData.find((r) => r.slug === 'hook_variation');
    const hookPrice = hookItem ? hookItem.price : 50;

    const uniqueId = Date.now() + Math.floor(Math.random() * 10000);

    const isFirst = FairUGC.els.itemsContainer.children.length === 0;
    const deleteBtn = isFirst
      ? ''
      : '<button class="btn-remove-item" title="Remove Item"><i class="fas fa-times"></i></button>';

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
                        <div class="field-feedback" style="display:none;"></div>
                    </div>
                    <div class="field-group">
                        <label>Complexity</label>
                        <select class="item-complexity ui dropdown fluid">${compOpts}</select>
                        <div class="field-feedback" style="display:none;"></div>
                    </div>
                    <div class="field-group small">
                        <label>Qty</label>
                        <input type="number" class="item-qty" value="1" min="1" placeholder="1">
                        <div class="field-feedback" style="display:none;"></div>
                    </div>
                </div>

                <div class="hook-section hook-input-wrapper" style="display:none;">
                    <div class="hook-control">
                        <span class="hook-label" data-tooltip="Alternative openings to test ad performance." data-variation="mini inverted">
                            <i class="fas fa-cut"></i> Add Hook Variations ($${hookPrice})
                        </span>
                        <input type="number" class="item-hooks" placeholder="0" min="0" title="Number of hook variations">
                    </div>
                    <div class="field-feedback" style="display:none;"></div>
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
                        <div class="field-feedback" style="display:none;"></div>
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
      const selectedSlug = selectedOpt.value;

      hookWrapper.style.display = cat === 'video_asset' ? 'block' : 'none';

      const showExtras = cat === 'video_asset' || cat === 'static_asset';
      extrasWrapper.forEach((el) => {
        el.style.display = showExtras ? 'inline-block' : 'none';
        if (!showExtras) {
          const cb = el.querySelector('input');
          if (cb) cb.checked = false;
        }
      });

      FairUGC.ui.applyTypeDefaults(div, selectedSlug, false);
    };

    select.addEventListener('change', updateItemOptions);
    FairUGC.ui.applyTypeDefaults(div, select.value, true);
    updateItemOptions();

    const rawCb = div.querySelector('.add-raw');
    if (rawCb) {
      rawCb.addEventListener('change', function () {
        if (this.checked)
          FairUGC.ui.showNotification(
            "Note: 'Raw Files' provides source footage but typically does NOT transfer full copyright unless 'Perpetual Buyout' is also selected."
          );
        FairUGC.logic.triggerCalc();
      });
    }

    const btnRemove = div.querySelector('.btn-remove-item');
    if (btnRemove) {
      btnRemove.addEventListener('click', () => {
        div.remove();
        FairUGC.ui.updateDeleteButtons();
        FairUGC.logic.triggerCalc();
      });
    }
    div.querySelectorAll('select, input').forEach((el) => {
      el.addEventListener('change', FairUGC.logic.triggerCalc);
      el.addEventListener('input', FairUGC.logic.triggerCalc);
    });

    FairUGC.logic.triggerCalc();
  },

  updateDeleteButtons: function () {
    const rows = FairUGC.els.itemsContainer.querySelectorAll('.item-card:not(.expense-card)');
    rows.forEach((row) => {
      const btn = row.querySelector('.btn-remove-item');
      if (rows.length === 1 && btn) {
        btn.style.display = 'none';
      } else if (btn) {
        btn.style.display = 'block';
      }
    });
  },

  addExpenseRow: function () {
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
                        <div class="field-feedback" style="display:none;"></div>
                    </div>
                    <div class="field-group">
                        <label>Cost ($)</label>
                        <input type="number" class="item-custom-rate" placeholder="0.00" required>
                        <div class="field-feedback" style="display:none;"></div>
                    </div>
                    <div class="field-group small">
                        <label>Qty</label>
                        <input type="number" class="item-qty" value="1" min="1" placeholder="1">
                        <div class="field-feedback" style="display:none;"></div>
                    </div>
                </div>
                <div class="expense-note">
                    * Pass-through expenses are excluded from multipliers.
                </div>
            </div>
        `;

    FairUGC.els.itemsContainer.appendChild(div);

    div.querySelector('.btn-remove-item').addEventListener('click', () => {
      div.remove();
      FairUGC.logic.triggerCalc();
    });
    div.querySelectorAll('input').forEach((el) => {
      el.addEventListener('change', FairUGC.logic.triggerCalc);
      el.addEventListener('input', FairUGC.logic.triggerCalc);
    });
    FairUGC.logic.triggerCalc();
  },

  resetUI: function () {
    FairUGC.els.itemsContainer.innerHTML = '';
    FairUGC.ui.addItemRow();

    if (FairUGC.els.retainerToggle) {
      FairUGC.els.retainerToggle.checked = false;
      FairUGC.els.retainerToggle.dispatchEvent(new Event('change'));
    }
    if (FairUGC.els.manualAdjInput) {
      FairUGC.els.manualAdjInput.value = '';
      FairUGC.state.manualAdjustment = 0;
    }

    // Reset Usage
    FairUGC.els.usageCheckboxes.forEach((cb) => {
      cb.checked = false;
      FairUGC.ui.handleUsageExclusivity(cb);
    });

    // Reset Niche/Exp
    if (FairUGC.els.nicheSelect) {
      const tom = FairUGC.els.nicheSelect.tomselect;
      if (tom) tom.setValue('lifestyle');
    }
    if (FairUGC.els.expSegmentBtns) {
      FairUGC.els.expSegmentBtns.forEach((b) => b.classList.remove('active'));
      if (FairUGC.els.expSegmentBtns[0]) FairUGC.els.expSegmentBtns[0].classList.add('active');
    }

    FairUGC.state.niche = 'lifestyle';
    FairUGC.state.experience = 'beginner';
  },

  getItemsState: function () {
    const rows = document.querySelectorAll('.item-card');
    const items = [];
    const guardrails = (FairUGC.config && FairUGC.config.pricingGuardrails) || {};
    const maxQty = Number(guardrails.maxQuantityPerItem || 100);
    const maxHooks = Number(guardrails.maxHookQuantity || 50);
    const maxCustomRate = Number(guardrails.maxCustomRate || 50000);

    const sanitizeNumber = (value, min, max) => {
      const n = Number(value);
      if (!Number.isFinite(n)) return min;
      return Math.min(Math.max(n, min), max);
    };
    const errors = [];

    rows.forEach((row) => {
      FairUGC.ui.clearItemFeedback(row);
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
        const qtyInput = row.querySelector('.item-qty');
        const qtyRaw = qtyInput ? Number(qtyInput.value) : 0;
        if (!Number.isFinite(qtyRaw) || qtyRaw <= 0) {
          FairUGC.ui.setFieldFeedback(row, '.item-qty', 'Quantity must be greater than 0.');
          errors.push('Quantity must be greater than 0.');
        } else if (qtyRaw > maxQty) {
          FairUGC.ui.setFieldFeedback(row, '.item-qty', `Quantity capped at ${maxQty}.`);
        }

        const customRateInput = row.querySelector('.item-custom-rate');
        if (customRateInput && customRateInput.value !== '') {
          const customRaw = Number(customRateInput.value);
          if (!Number.isFinite(customRaw) || customRaw < 0) {
            FairUGC.ui.setFieldFeedback(row, '.item-custom-rate', 'Custom rate cannot be negative.');
            errors.push('Custom rate cannot be negative.');
          } else if (customRaw > maxCustomRate) {
            FairUGC.ui.setFieldFeedback(
              row,
              '.item-custom-rate',
              `Custom rate capped at ${maxCustomRate.toLocaleString()}.`
            );
          }
        }

        const hooksInput = row.querySelector('.item-hooks');
        if (hooksInput && hooksInput.value !== '') {
          const hooksRaw = Number(hooksInput.value);
          if (!Number.isFinite(hooksRaw) || hooksRaw < 0) {
            FairUGC.ui.setFieldFeedback(row, '.item-hooks', 'Hooks cannot be negative.');
            errors.push('Hook variations cannot be negative.');
          } else if (hooksRaw > maxHooks) {
            FairUGC.ui.setFieldFeedback(row, '.item-hooks', `Hooks capped at ${maxHooks}.`);
          }
        }

        if (isExpense) {
          const textInput = row.querySelector('.item-content-text');
          if (!textInput || !textInput.value.trim()) {
            FairUGC.ui.setFieldFeedback(row, '.item-content-text', 'Expense description is required.');
            errors.push('Expense description is required.');
          }
          const costInput = row.querySelector('.item-custom-rate');
          const costRaw = costInput ? Number(costInput.value) : NaN;
          if (!Number.isFinite(costRaw) || costRaw < 0) {
            FairUGC.ui.setFieldFeedback(row, '.item-custom-rate', 'Expense cost is required.');
            errors.push('Expense cost is required.');
          }
        }

        const itemData = {
          slug: slug,
          platform: !isExpense ? row.querySelector('.item-platform').value : 'vertical',
          complexity: !isExpense ? row.querySelector('.item-complexity').value : 'simple',
          quantity: sanitizeNumber(parseInt(row.querySelector('.item-qty').value, 10), 0, maxQty),
          custom_rate:
            row.querySelector('.item-custom-rate').value === ''
              ? null
              : sanitizeNumber(row.querySelector('.item-custom-rate').value, 0, maxCustomRate),
          add_resize: !isExpense ? row.querySelector('.add-resize').checked : false,
          add_raw: !isExpense ? row.querySelector('.add-raw').checked : false,
          hook_quantity:
            !isExpense && row.querySelector('.item-hooks')
              ? sanitizeNumber(parseInt(row.querySelector('.item-hooks').value, 10), 0, maxHooks)
              : 0
        };

        if (isExpense && name) {
          itemData.name_override = name;
        }

        items.push(itemData);
      }
    });
    FairUGC.state.validationErrors = errors;
    return items;
  },

  updateQuoteWarnings: function (warnings, guardrailsApplied) {
    const els = FairUGC.els;
    if (els.quoteWarnings) {
      const warningList = Array.isArray(warnings) ? warnings : [];
      if (warningList.length === 0) {
        els.quoteWarnings.innerHTML = '';
        els.quoteWarnings.style.display = 'none';
      } else {
        els.quoteWarnings.style.display = 'block';
        els.quoteWarnings.innerHTML = warningList
          .map((w) => `<div class="quote-warning-item">${w}</div>`)
          .join('');
      }
    }

    if (els.guardrailNotice) {
      const applied =
        guardrailsApplied && Array.isArray(guardrailsApplied.messages)
          ? guardrailsApplied.messages
          : [];
      if (applied.length > 0) {
        els.guardrailNotice.textContent = applied.join(' ');
        els.guardrailNotice.style.display = 'block';
      } else {
        els.guardrailNotice.style.display = 'none';
      }
    }
  },

  updateScenarioComparisonUI: function (rows, notes) {
    const els = FairUGC.els;
    if (!els.compareScenarioBody) return;
    const fmt = (n) => `$${Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

    els.compareScenarioBody.innerHTML = (rows || [])
      .map(
        (row) => `
            <div class="compare-row">
                <div class="compare-title">${row.label}</div>
                <div class="compare-values">
                    <div class="compare-card">
                        <div class="compare-label">${row.leftLabel}</div>
                        <div class="compare-total">${fmt(row.leftValue)}</div>
                        <button class="compare-apply-btn" data-scenario="${row.id}" data-side="left" type="button">Apply</button>
                    </div>
                    <div class="compare-card">
                        <div class="compare-label">${row.rightLabel}</div>
                        <div class="compare-total">${fmt(row.rightValue)}</div>
                        <button class="compare-apply-btn" data-scenario="${row.id}" data-side="right" type="button">Apply</button>
                    </div>
                </div>
            </div>
        `
      )
      .join('');

    if (els.compareScenarioNotes) {
      if (notes && notes.length > 0) {
        els.compareScenarioNotes.style.display = 'block';
        els.compareScenarioNotes.innerHTML = notes.map((n) => `<div>${n}</div>`).join('');
      } else {
        els.compareScenarioNotes.style.display = 'none';
        els.compareScenarioNotes.innerHTML = '';
      }
    }
  },

  updateBreakdownUI: function (bd) {
    if (!bd) return;
    const fmt = (n) => n.toLocaleString();
    const els = FairUGC.els;

    if (els.bdItemsContainer) {
      els.bdItemsContainer.innerHTML = '';
      bd.items.forEach((item) => {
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

    if (els.bdDiscountRow) {
      if (bd.discount_amount > 0) {
        els.bdDiscountRow.style.display = 'flex';
        const label = bd.active_bundle_name
          ? bd.active_bundle_name
          : `Discount (${Math.round(bd.discount_percent * 100)}%)`;
        if (els.bdDiscountName) els.bdDiscountName.innerText = label;
        els.bdDiscountVal.innerText = `-$${fmt(bd.discount_amount)}`;
      } else {
        els.bdDiscountRow.style.display = 'none';
      }
    }

    if (els.bdRetainerRow) {
      if (bd.retainer_discount_amount > 0) {
        els.bdRetainerRow.style.display = 'flex';
        els.bdRetainerName.innerText = `Long Term Discount (10% off ${bd.retainer_months}mo)`;
        els.bdRetainerVal.innerText = `-$${fmt(bd.retainer_discount_amount)}`;
      } else {
        els.bdRetainerRow.style.display = 'none';
      }
    }

    if (els.bdNiche) els.bdNiche.innerText = `x${bd.niche_factor}`;
    if (els.bdExp) els.bdExp.innerText = `x${bd.exp_factor}`;
    if (els.bdBaseRate) {
      const globalFactor =
        Number(bd.niche_factor || 1) *
        Number(bd.exp_factor || 1) *
        Number(bd.organic_factor || 1) *
        Number(bd.tat_factor || 1);
      const baseRate = globalFactor > 0 ? Number(bd.production_total || 0) / globalFactor : 0;
      els.bdBaseRate.innerText = `$${fmt(Math.round(baseRate))}`;
    }
    if (els.bdUsageMultiplier) {
      const usageRateTotal = (bd.usage_items || []).reduce(
        (acc, item) => acc + Number(item.rate || 0),
        0
      );
      els.bdUsageMultiplier.innerText =
        usageRateTotal > 0 ? `+${Math.round(usageRateTotal * 100)}%` : 'None';
    }
    if (els.bdRushRow && els.bdRushFee) {
      const rushFee =
        bd.tat_factor > 1 ? bd.production_total - bd.production_total / bd.tat_factor : 0;
      els.bdRushRow.style.display = rushFee > 0 ? 'flex' : 'none';
      els.bdRushFee.innerText = `$${fmt(rushFee)}`;
    }

    if (els.bdOrganicRow) {
      if (bd.organic_factor > 1.0) {
        els.bdOrganicRow.style.display = 'flex';
        els.bdOrganicVal.innerText = `x${bd.organic_factor}`;
      } else els.bdOrganicRow.style.display = 'none';
    }

    if (els.bdTATRow) {
      if (bd.tat_factor > 1.0) {
        els.bdTATRow.style.display = 'flex';
        const tatLabel = bd.turnaround_time === 'rush' ? 'Rush (48h)' : 'Expedited';
        els.bdTATVal.innerText = `${tatLabel} (+${Math.round((bd.tat_factor - 1) * 100)}%)`;
      } else els.bdTATRow.style.display = 'none';
    }

    if (els.totalLabel)
      els.totalLabel.innerText = bd.is_retainer
        ? `Total (${bd.retainer_months} Months)`
        : 'Calculated Total';
    if (els.bdTotal) els.bdTotal.innerText = `$${fmt(bd.contract_total)}`;

    if (els.bdManualRow) {
      if (bd.manual_adjustment !== 0) {
        els.bdManualRow.style.display = 'flex';
        els.bdManualVal.innerText =
          (bd.manual_adjustment > 0 ? '+' : '') + `$${fmt(bd.manual_adjustment)}`;
      } else {
        els.bdManualRow.style.display = 'none';
      }
    }

    if (els.bdUsageContainer) {
      els.bdUsageContainer.innerHTML = '';
      if (bd.usage_items && bd.usage_items.length > 0) {
        bd.usage_items.forEach((item) => {
          const div = document.createElement('div');
          div.className = 'breakdown-row sub';
          const rateText = item.is_flat ? 'Flat Fee' : `+${Math.round(item.rate * 100)}%`;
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
        bd.addons_items.forEach((item) => {
          const div = document.createElement('div');
          div.className = 'breakdown-row sub';
          div.style.color = '#e11d48';
          div.innerHTML = `<span>+ ${item.name}</span><span>$${fmt(item.price)}</span>`;
          els.bdUsageContainer.appendChild(div);
        });
      }
    }
  },

  updateBreakdownDeltaUI: function (deltas) {
    const container = FairUGC.els.bdDeltaContainer;
    if (!container) return;
    if (!Array.isArray(deltas) || deltas.length === 0) {
      container.innerHTML = '';
      container.style.display = 'none';
      return;
    }
    const fmt = (n) => `$${Math.abs(Number(n || 0)).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
    container.innerHTML = deltas
      .map((delta) => {
        const direction = Number(delta.amount || 0) >= 0 ? 'up' : 'down';
        const sign = direction === 'up' ? '+' : '-';
        return `<div class="breakdown-row sub delta ${direction}"><span>${delta.label}</span><span>${sign}${fmt(delta.amount)}</span></div>`;
      })
      .join('');
    container.style.display = 'block';
  },

  showNotification: function (message, type = 'info') {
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
