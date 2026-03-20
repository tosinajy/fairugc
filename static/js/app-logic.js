/**
 * FairUGC - Logic
 * Handles business logic, API calls, event binding, and initialization.
 */

FairUGC.logic = {
  getVariantCount: function (templates, groupKey, groupValue) {
    const rows = templates && Array.isArray(templates[groupKey]) ? templates[groupKey] : [];
    return rows.filter((row) => row && row[groupKey === 'tones' ? 'tone' : 'scenario'] === groupValue)
      .length;
  },

  buildBreakdownDeltas: function (prevQuote, nextQuote) {
    if (!prevQuote || !nextQuote || !prevQuote.breakdown || !nextQuote.breakdown) return [];
    const prev = prevQuote.breakdown;
    const next = nextQuote.breakdown;
    const deltas = [];

    const usageDelta =
      (next.usage_items || []).reduce((acc, item) => acc + Number(item.cost || 0), 0) -
      (prev.usage_items || []).reduce((acc, item) => acc + Number(item.cost || 0), 0);
    if (Math.abs(usageDelta) >= 1) {
      deltas.push({ label: 'Usage rights change', amount: usageDelta });
    }

    const prevRush = prev.tat_factor > 1 ? prev.production_total - prev.production_total / prev.tat_factor : 0;
    const nextRush = next.tat_factor > 1 ? next.production_total - next.production_total / next.tat_factor : 0;
    const rushDelta = nextRush - prevRush;
    if (Math.abs(rushDelta) >= 1) {
      deltas.push({ label: 'Rush/turnaround change', amount: rushDelta });
    }

    const retainerDelta = Number(next.retainer_discount_amount || 0) - Number(prev.retainer_discount_amount || 0);
    if (Math.abs(retainerDelta) >= 1) {
      deltas.push({ label: 'Retainer discount change', amount: retainerDelta });
    }
    return deltas;
  },

  updateVariantMeta: function () {
    if (FairUGC.els.pitchVariantMeta && FairUGC.els.pitchMood && FairUGC.els.pitchVariant) {
      const tone = FairUGC.els.pitchMood.value || 'friendly';
      const count = FairUGC.logic.getVariantCount(window.pitchTemplatesData || {}, 'tones', tone) || 1;
      FairUGC.state.pitchVariantCount = count;
      const current = Number(FairUGC.els.pitchVariant.value || 1);
      FairUGC.els.pitchVariantMeta.textContent = `${tone} tone · variant ${current} of ${count}`;
    }

    if (
      FairUGC.els.pushbackVariantMeta &&
      FairUGC.els.pushbackScenario &&
      FairUGC.els.pushbackVariant
    ) {
      const scenario = FairUGC.els.pushbackScenario.value || 'rate_too_high';
      const count =
        FairUGC.logic.getVariantCount(window.pushbackTemplatesData || {}, 'scenarios', scenario) || 1;
      FairUGC.state.pushbackVariantCount = count;
      const current = Number(FairUGC.els.pushbackVariant.value || 1);
      FairUGC.els.pushbackVariantMeta.textContent = `${scenario.replace(/_/g, ' ')} · reply ${current} of ${count}`;
    }
  },

  cyclePitchVariant: function () {
    if (!FairUGC.els.pitchVariant) return;
    const max = FairUGC.state.pitchVariantCount || 1;
    const current = Number(FairUGC.els.pitchVariant.value || 1);
    FairUGC.els.pitchVariant.value = String(current >= max ? 1 : current + 1);
    FairUGC.logic.generatePitch();
  },

  cyclePushbackVariant: function () {
    if (!FairUGC.els.pushbackVariant) return;
    const max = FairUGC.state.pushbackVariantCount || 1;
    const current = Number(FairUGC.els.pushbackVariant.value || 1);
    FairUGC.els.pushbackVariant.value = String(current >= max ? 1 : current + 1);
    FairUGC.logic.generatePushbackReply();
  },

  triggerCalc: function () {
    clearTimeout(FairUGC.state.timer);
    FairUGC.state.timer = setTimeout(FairUGC.logic.calculate, FairUGC.config.debounceTime);
  },

  resetCalculator: function () {
    if (confirm('Are you sure you want to reset the calculator?')) {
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

  trackEvent: async function (eventName) {
    try {
      await fetch('/api/track/event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: eventName })
      });
    } catch (e) {
      console.warn('Tracking failed', e);
    }
  },

  calculate: async function () {
    const items = FairUGC.ui.getItemsState();
    FairUGC.state.items = items;

    const usage = Array.from(FairUGC.els.usageCheckboxes)
      .filter((c) => c.checked)
      .map((c) => c.value);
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
    } catch (e) {
      console.error(e);
    }

    if (!data || typeof data?.min_price !== 'number' || typeof data?.max_price !== 'number') {
      data = FairUGC.logic.calculateLocal(items, usage, applyDiscounts);
    }

    if (!data) return;
    const uiData =
      data && data.summary
        ? data
        : FairUGC.logic.calculateLocal(items, usage, applyDiscounts) || data;
    const previousQuote = FairUGC.state.latestQuote;
    FairUGC.state.previousQuote = previousQuote;
    FairUGC.state.latestQuote = uiData;
    const fmt = (n) => Number(n ?? 0).toLocaleString();

    if (FairUGC.els.minPrice) FairUGC.utils.animateNum(FairUGC.els.minPrice, data.min_price);
    if (FairUGC.els.maxPrice) FairUGC.utils.animateNum(FairUGC.els.maxPrice, data.max_price);
    if (FairUGC.els.mobileMin) FairUGC.els.mobileMin.textContent = fmt(data.min_price);
    if (FairUGC.els.mobileMax) FairUGC.els.mobileMax.textContent = fmt(data.max_price);

    if (data.breakdown) {
      FairUGC.state.currentBreakdown = data.breakdown;
      FairUGC.ui.updateBreakdownUI(data.breakdown);
    }
    FairUGC.ui.updateBreakdownDeltaUI(FairUGC.logic.buildBreakdownDeltas(previousQuote, uiData));
    FairUGC.ui.updateQuoteWarnings(uiData.warnings || [], uiData.guardrailsApplied || null);
    FairUGC.ui.renderPdfReadinessChecklist();
    if (
      FairUGC.els.compareScenarioPanel &&
      !FairUGC.els.compareScenarioPanel.classList.contains('hidden')
    ) {
      FairUGC.logic.renderScenarioComparison();
    }
  },

  calculateLocal: function (items, usage, applyDiscounts) {
    const calculateQuote = window.FairUGCPricing && window.FairUGCPricing.calculateQuote;
    if (typeof calculateQuote !== 'function') return null;

    return calculateQuote(
      {
        items: items,
        usage: usage,
        applyDiscounts: applyDiscounts,
        niche: FairUGC.state.niche,
        experience: FairUGC.state.experience,
        organicUsage: FairUGC.state.organicUsage,
        turnaroundTime: FairUGC.state.turnaroundTime,
        isRetainer: FairUGC.state.isRetainer,
        retainerMonths: FairUGC.state.retainerMonths,
        manualAdjustment: FairUGC.state.manualAdjustment
      },
      {
        baseRates: window.baseRatesData || [],
        platforms: window.platformsData || [],
        complexities: window.complexitiesData || [],
        niches: window.nichesData || [],
        experiences: window.experiencesData || [],
        usageRights: window.usageRightsData || [],
        bundles: window.bundlesData || [],
        hookUnitPrice: 50,
        guardrails: FairUGC.config.pricingGuardrails || {}
      }
    );
  },

  buildScenarioQuote: function (overrides) {
    const calculateQuote = window.FairUGCPricing && window.FairUGCPricing.calculateQuote;
    if (typeof calculateQuote !== 'function') return null;
    const items = FairUGC.ui.getItemsState();
    const usage = Array.from(FairUGC.els.usageCheckboxes)
      .filter((c) => c.checked)
      .map((c) => c.value);
    const applyDiscounts = FairUGC.els.applyDiscounts ? FairUGC.els.applyDiscounts.checked : true;
    const stateOverrides = overrides || {};

    return calculateQuote(
      {
        items: items,
        usage: stateOverrides.usage || usage,
        applyDiscounts: applyDiscounts,
        niche: FairUGC.state.niche,
        experience: FairUGC.state.experience,
        organicUsage: stateOverrides.organicUsage || FairUGC.state.organicUsage,
        turnaroundTime: stateOverrides.turnaroundTime || FairUGC.state.turnaroundTime,
        isRetainer: FairUGC.state.isRetainer,
        retainerMonths: FairUGC.state.retainerMonths,
        manualAdjustment: FairUGC.state.manualAdjustment
      },
      {
        baseRates: window.baseRatesData || [],
        platforms: window.platformsData || [],
        complexities: window.complexitiesData || [],
        niches: window.nichesData || [],
        experiences: window.experiencesData || [],
        usageRights: window.usageRightsData || [],
        bundles: window.bundlesData || [],
        hookUnitPrice: 50,
        guardrails: FairUGC.config.pricingGuardrails || {}
      }
    );
  },

  pickUsageSlug: function (preferred, fallback) {
    const usageRights = window.usageRightsData || [];
    const hasPreferred = usageRights.some((u) => u.slug === preferred);
    if (hasPreferred) return preferred;
    return usageRights.some((u) => u.slug === fallback) ? fallback : null;
  },

  renderScenarioComparison: function () {
    const base = FairUGC.state.latestQuote || FairUGC.logic.buildScenarioQuote();
    if (!base) return;

    const baseUsage = Array.from(FairUGC.els.usageCheckboxes)
      .filter((c) => c.checked)
      .map((c) => c.value);
    const usage30 = FairUGC.logic.pickUsageSlug('ads_30', 'ads_90');
    const usage180 = FairUGC.logic.pickUsageSlug('ads_180', 'ads_365');

    const organic = FairUGC.logic.buildScenarioQuote({ organicUsage: 'drive' });
    const paid = FairUGC.logic.buildScenarioQuote({
      organicUsage: 'posted',
      usage: usage30 ? Array.from(new Set(baseUsage.concat([usage30]))) : baseUsage
    });
    const usageShort = FairUGC.logic.buildScenarioQuote({ usage: usage30 ? [usage30] : baseUsage });
    const usageLong = FairUGC.logic.buildScenarioQuote({
      usage: usage180 ? [usage180] : baseUsage
    });
    const standard = FairUGC.logic.buildScenarioQuote({ turnaroundTime: 'standard' });
    const rush = FairUGC.logic.buildScenarioQuote({ turnaroundTime: 'rush' });

    const rows = [
      {
        id: 'organic_vs_paid',
        label: 'Organic vs Paid',
        leftLabel: 'Organic',
        rightLabel: 'Paid',
        leftValue: organic ? organic.total : null,
        rightValue: paid ? paid.total : null
      },
      {
        id: 'usage_short_vs_long',
        label: '30-day vs 6-month Usage',
        leftLabel: usage30 === 'ads_90' ? '30-day*' : '30-day',
        rightLabel: usage180 === 'ads_365' ? '6-month*' : '6-month',
        leftValue: usageShort ? usageShort.total : null,
        rightValue: usageLong ? usageLong.total : null
      },
      {
        id: 'standard_vs_rush',
        label: 'Rush vs Standard',
        leftLabel: 'Standard',
        rightLabel: 'Rush',
        leftValue: standard ? standard.total : null,
        rightValue: rush ? rush.total : null
      }
    ];

    const notes = [];
    if (usage30 === 'ads_90' || usage180 === 'ads_365') {
      notes.push(
        '* Proxy usage terms were used because exact 30-day/6-month options are not in config.'
      );
    }
    FairUGC.ui.updateScenarioComparisonUI(rows, notes);
  },

  applyScenario: function (scenarioId, side) {
    const setUsageSingle = (slug) => {
      if (!slug) return;
      (FairUGC.els.usageCheckboxes || []).forEach((cb) => {
        if (cb.value.startsWith('ads_')) cb.checked = cb.value === slug;
      });
    };

    if (scenarioId === 'organic_vs_paid') {
      if (side === 'left') {
        FairUGC.state.organicUsage = 'drive';
      } else {
        FairUGC.state.organicUsage = 'posted';
        const usage30 = FairUGC.logic.pickUsageSlug('ads_30', 'ads_90');
        if (usage30) setUsageSingle(usage30);
      }
    }
    if (scenarioId === 'usage_short_vs_long') {
      const shortSlug = FairUGC.logic.pickUsageSlug('ads_30', 'ads_90');
      const longSlug = FairUGC.logic.pickUsageSlug('ads_180', 'ads_365');
      setUsageSingle(side === 'left' ? shortSlug : longSlug);
    }
    if (scenarioId === 'standard_vs_rush') {
      FairUGC.state.turnaroundTime = side === 'right' ? 'rush' : 'standard';
    }

    if (window.fairUgcApp) {
      window.fairUgcApp.setOrganic(FairUGC.state.organicUsage);
      window.fairUgcApp.setTat(FairUGC.state.turnaroundTime);
    } else {
      FairUGC.logic.triggerCalc();
    }
  },

  handleUnifiedSubmit: function (e) {
    e.preventDefault();
    FairUGC.state.clientName = FairUGC.els.qsClientName.value;
    FairUGC.state.projectTitle = FairUGC.els.qsProjectTitle.value;
    const email = FairUGC.els.qsEmail.value;
    if (!email) {
      FairUGC.ui.showNotification('Email is required.', 'error');
      return;
    }
    if (Array.isArray(FairUGC.state.validationErrors) && FairUGC.state.validationErrors.length > 0) {
      FairUGC.ui.showNotification('Fix highlighted calculator fields before exporting.', 'error');
      return;
    }

    FairUGC.state.emailCaptured = true;
    if ($) $(FairUGC.els.quoteModal).modal('hide');

    FairUGC.logic.generatePDFV2();
  },

  formatCurrency: function (n) {
    return `$${Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
  },

  getSelectedUsage: function () {
    return Array.from(FairUGC.els.usageCheckboxes || [])
      .filter((c) => c.checked)
      .map((c) => c.value);
  },

  getScopeAdjustmentSuggestions: function () {
    const suggestions = [];
    const current =
      FairUGC.state.latestQuote ||
      FairUGC.logic.calculateLocal(
        FairUGC.ui.getItemsState(),
        FairUGC.logic.getSelectedUsage(),
        FairUGC.els.applyDiscounts ? FairUGC.els.applyDiscounts.checked : true
      );
    if (!current) return suggestions;

    const usage = FairUGC.logic.getSelectedUsage();
    const paidUsage = usage.filter(
      (u) => u.startsWith('ads_') || u.startsWith('whitelist_') || u === 'perpetual'
    );
    if (paidUsage.length > 0) {
      const noPaid = FairUGC.logic.buildScenarioQuote({
        usage: usage.filter(
          (u) => !u.startsWith('ads_') && !u.startsWith('whitelist_') && u !== 'perpetual'
        )
      });
      if (noPaid && current.total > noPaid.total) {
        suggestions.push(
          `Remove paid usage rights from this phase (saves about ${FairUGC.logic.formatCurrency(current.total - noPaid.total)}).`
        );
      }
    }

    if (FairUGC.state.turnaroundTime !== 'standard') {
      const standard = FairUGC.logic.buildScenarioQuote({ turnaroundTime: 'standard' });
      if (standard && current.total > standard.total) {
        suggestions.push(
          `Move delivery to standard turnaround (saves about ${FairUGC.logic.formatCurrency(current.total - standard.total)}).`
        );
      }
    }

    if (FairUGC.state.organicUsage === 'posted') {
      const organic = FairUGC.logic.buildScenarioQuote({ organicUsage: 'drive' });
      if (organic && current.total > organic.total) {
        suggestions.push(
          `Start with organic-only posting first, then expand paid placements (saves about ${FairUGC.logic.formatCurrency(current.total - organic.total)}).`
        );
      }
    }

    if (suggestions.length === 0) {
      suggestions.push(
        'Reduce initial deliverable count and scale after first performance results.'
      );
      suggestions.push(
        'Split the work into Phase 1 (test creatives) and Phase 2 (usage expansion).'
      );
    }
    return suggestions;
  },

  generatePitch: function () {
    const panel = document.getElementById('pitchPanel');
    if (panel) {
      panel.classList.remove('hidden');
      panel.scrollIntoView({ behavior: 'smooth' });

      const text = document.getElementById('pitchText');
      if (text) {
        const niche = FairUGC.els.nicheSelect ? FairUGC.els.nicheSelect.value : 'lifestyle';
        const tone = document.getElementById('pitchMood')
          ? document.getElementById('pitchMood').value
          : 'friendly';

        const items = FairUGC.ui.getItemsState();
        const totalQty = items.reduce((acc, i) => acc + i.quantity, 0);
        const uniqueTypes = [...new Set(items.map((i) => i.slug))];
        const itemSummary = `${totalQty} pieces of content (${uniqueTypes.join(', ')})`;
        const quote =
          FairUGC.state.latestQuote ||
          FairUGC.logic.calculateLocal(
            items,
            FairUGC.logic.getSelectedUsage(),
            FairUGC.els.applyDiscounts ? FairUGC.els.applyDiscounts.checked : true
          );
        const estimatedPrice = quote
          ? FairUGC.logic.formatCurrency(quote.total)
          : `$${FairUGC.els.minPrice.innerText} - $${FairUGC.els.maxPrice.innerText}`;
        const clientName = FairUGC.els.qsClientName.value || '[Brand Name]';
        const nicheName = (window.nichesData || []).find((n) => n.slug === niche);
        const productType = nicheName ? nicheName.name : niche;
        const generator = window.FairUGCPitch && window.FairUGCPitch.generatePitch;

        if (typeof generator === 'function') {
          const variant =
            FairUGC.els.pitchVariant && FairUGC.els.pitchVariant.value
              ? Number(FairUGC.els.pitchVariant.value)
              : 1;
          text.value = generator(
            {
              tone: tone,
              variant: variant,
              brand_name: clientName,
              product_type: productType,
              estimated_price: estimatedPrice,
              item_summary: itemSummary
            },
            window.pitchTemplatesData || {}
          );
        }
        FairUGC.logic.updateVariantMeta();
        if (!text.value) {
          text.value = `Hi ${clientName},\n\nBased on your requested scope (${itemSummary}), my estimate is ${estimatedPrice}.\n\nIf this works for your goals, I can share final scope and timeline.\n\nBest,\n[Your Name]`;
        }
      }
    }
  },

  generatePushbackReply: function () {
    const generator = window.FairUGCPitch && window.FairUGCPitch.generatePushbackReply;
    if (typeof generator !== 'function') return;

    const scenario = FairUGC.els.pushbackScenario
      ? FairUGC.els.pushbackScenario.value
      : 'rate_too_high';
    const variant =
      FairUGC.els.pushbackVariant && FairUGC.els.pushbackVariant.value
        ? Number(FairUGC.els.pushbackVariant.value)
        : 1;
    const budget =
      FairUGC.els.pushbackBudget && FairUGC.els.pushbackBudget.value
        ? FairUGC.logic.formatCurrency(FairUGC.els.pushbackBudget.value)
        : 'their target budget';
    const quote =
      FairUGC.state.latestQuote ||
      FairUGC.logic.calculateLocal(
        FairUGC.ui.getItemsState(),
        FairUGC.logic.getSelectedUsage(),
        FairUGC.els.applyDiscounts ? FairUGC.els.applyDiscounts.checked : true
      );
    const total = quote
      ? FairUGC.logic.formatCurrency(quote.total)
      : FairUGC.logic.formatCurrency(0);
    const brandName =
      FairUGC.els.qsClientName && FairUGC.els.qsClientName.value
        ? FairUGC.els.qsClientName.value
        : '[Brand Name]';
    const suggestions = FairUGC.logic.getScopeAdjustmentSuggestions();

    if (FairUGC.els.pushbackText) {
      FairUGC.els.pushbackText.value = generator(
        {
          scenario: scenario,
          variant: variant,
          brand_name: brandName,
          calculated_total: total,
          client_budget: budget,
          scope_adjustments: suggestions
        },
        window.pushbackTemplatesData || {}
      );
      FairUGC.logic.updateVariantMeta();
      if (!FairUGC.els.pushbackText.value) {
        FairUGC.els.pushbackText.value = `Hi ${brandName},\n\nThanks for sharing this. The current scope is ${total}. If needed, we can revise scope by removing paid usage and/or moving to standard turnaround.\n\nBest,\n[Your Name]`;
      }
    }
  },

  generatePDF: function () {
    return FairUGC.logic.generatePDFV2();
  },

  generatePDFV2: function () {
    if (!FairUGC.state.emailCaptured) {
      if ($) $(FairUGC.els.quoteModal).modal('show');
      return;
    }

    FairUGC.logic.trackEvent('download_quote');

    if (!window.jspdf) return;
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const bd = FairUGC.state.currentBreakdown;
    const simplify = FairUGC.els.qsSimpleView ? FairUGC.els.qsSimpleView.checked : false;

    const colPrimary = [79, 70, 229];
    const colDark = [15, 23, 42];
    const colGray = [100, 116, 139];
    const marginX = 14;
    const pageH = doc.internal.pageSize.getHeight();
    const usableW = 210 - marginX * 2;
    const fmt = (n) => '$' + Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 0 });
    const ensureSpace = (cursorY, needed) => {
      if (cursorY + needed <= pageH - 14) return cursorY;
      doc.addPage();
      return 18;
    };
    const visibleTotal = FairUGC.els.bdTotal
      ? Number(String(FairUGC.els.bdTotal.textContent || '').replace(/[^0-9.-]/g, ''))
      : null;
    const computedTotal = Number((bd && bd.contract_total) || 0);
    if (visibleTotal !== null && Number.isFinite(visibleTotal) && Math.abs(visibleTotal - computedTotal) > 1) {
      FairUGC.ui.showNotification('Quote total changed. Recalculate before exporting PDF.', 'error');
      return;
    }

    if (FairUGC.state.userLogo) {
      try {
        const imgProps = doc.getImageProperties(FairUGC.state.userLogo);
        const maxW = 28;
        const maxH = 18;
        const ratio = imgProps.width / imgProps.height;
        let w = maxW;
        let h = maxW / ratio;
        if (h > maxH) {
          h = maxH;
          w = maxH * ratio;
        }
        doc.addImage(FairUGC.state.userLogo, 'PNG', marginX, 12, w, h);
      } catch (e) {
        // Ignore logo rendering errors and continue.
      }
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.setTextColor(...colDark);
    doc.text('UGC QUOTE', 195, 20, { align: 'right' });

    const dateStr = new Date().toLocaleDateString();
    const quoteId = 'Q-' + Math.random().toString(36).slice(2, 8).toUpperCase();
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...colGray);
    doc.text(`Date: ${dateStr}`, 195, 26, { align: 'right' });
    doc.text(`Quote ID: ${quoteId}`, 195, 31, { align: 'right' });

    let y = 38;
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.4);
    doc.line(marginX, y, 210 - marginX, y);
    y += 7;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...colDark);
    doc.text('Prepared For', marginX, y);
    doc.text('Project', 110, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(FairUGC.state.clientName || '[Client Name]', marginX, y + 5);
    doc.text(FairUGC.state.projectTitle || 'Content Campaign', 110, y + 5);
    y += 11;

    const usageSummary = (bd && Array.isArray(bd.usage_items) && bd.usage_items.length > 0)
      ? bd.usage_items.map((u) => u.name).join(', ')
      : 'None selected';
    const assumptions = [
      `Usage: ${usageSummary}`,
      `Turnaround: ${FairUGC.state.turnaroundTime}`,
      `Retainer: ${FairUGC.state.isRetainer ? `${FairUGC.state.retainerMonths} months` : 'No'}`
    ];
    y = ensureSpace(y, 15);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...colDark);
    doc.text('Quote Assumptions', marginX, y);
    y += 3.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(...colGray);
    assumptions.forEach((line) => {
      doc.text(`- ${line}`, marginX, y + 3);
      y += 3.1;
    });
    y += 1.5;

    const lineItems = [];
    if (bd && Array.isArray(bd.items)) {
      const creative = bd.items.filter((i) => i.category !== 'pass_through');
      creative.forEach((item) => {
        if (simplify) {
          const unitPrice = item.quantity > 0 ? item.total / item.quantity : item.total;
          lineItems.push([item.name, String(item.quantity), fmt(unitPrice), fmt(item.total)]);
        } else {
          lineItems.push([item.name, item.details || '-', fmt(item.total)]);
        }
      });
    }
    if (bd && bd.discount_amount > 0) {
      const label = bd.active_bundle_name || 'Bundle Discount';
      if (simplify)
        lineItems.push([
          { content: label, styles: { textColor: [22, 163, 74] } },
          '',
          '',
          { content: `-${fmt(bd.discount_amount)}`, styles: { textColor: [22, 163, 74] } }
        ]);
      else
        lineItems.push([
          { content: label, styles: { textColor: [22, 163, 74] } },
          '',
          { content: `-${fmt(bd.discount_amount)}`, styles: { textColor: [22, 163, 74] } }
        ]);
    }
    if (bd && bd.pass_through_total > 0 && Array.isArray(bd.items)) {
      bd.items
        .filter((i) => i.category === 'pass_through')
        .forEach((item) => {
          if (simplify)
            lineItems.push([
              item.name,
              String(item.quantity || 1),
              fmt(item.unit_price || 0),
              fmt(item.total)
            ]);
          else lineItems.push([item.name, 'Pass-Through', fmt(item.total)]);
        });
    }
    if (bd && bd.manual_adjustment !== 0) {
      const adj =
        bd.manual_adjustment < 0
          ? `-${fmt(Math.abs(bd.manual_adjustment))}`
          : `+${fmt(bd.manual_adjustment)}`;
      if (simplify) lineItems.push(['Manual Adjustment', '', '', adj]);
      else lineItems.push(['Manual Adjustment', '', adj]);
    }

    const head = simplify
      ? [['Line Item', 'Qty', 'Unit', 'Amount']]
      : [['Line Item', 'Details', 'Amount']];
    doc.autoTable({
      startY: y,
      head: head,
      body:
        lineItems.length > 0
          ? lineItems
          : [
              [
                simplify ? 'No line items' : 'No line items',
                simplify ? '' : '',
                simplify ? '' : '',
                '$0'
              ].slice(0, simplify ? 4 : 3)
            ],
      theme: 'grid',
      margin: { left: marginX, right: marginX },
      styles: { fontSize: 8.5, cellPadding: 2.8, overflow: 'linebreak' },
      headStyles: { fillColor: colDark, textColor: 255, fontStyle: 'bold' },
      columnStyles: simplify
        ? { 0: { cellWidth: 90 }, 3: { halign: 'right' } }
        : { 0: { cellWidth: 88 }, 2: { halign: 'right' } },
      pageBreak: 'auto',
      rowPageBreak: 'avoid'
    });

    y = (doc.lastAutoTable ? doc.lastAutoTable.finalY : y) + 6;
    y = ensureSpace(y, 24);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...colDark);
    doc.text('Usage Rights Summary', marginX, y);
    y += 4;

    const usageRows =
      bd && Array.isArray(bd.usage_items) && bd.usage_items.length > 0
        ? bd.usage_items.map((u) => [
            u.name,
            u.is_flat ? 'Flat Fee' : `+${Math.round((u.rate || 0) * 100)}%`,
            fmt(u.cost || 0)
          ])
        : [['No usage rights selected', '-', '$0']];

    doc.autoTable({
      startY: y,
      head: [['Usage', 'Rate', 'Amount']],
      body: usageRows,
      theme: 'grid',
      margin: { left: marginX, right: marginX },
      styles: { fontSize: 8.3, cellPadding: 2.5 },
      headStyles: { fillColor: [241, 245, 249], textColor: colDark, fontStyle: 'bold' },
      columnStyles: { 2: { halign: 'right' } },
      pageBreak: 'auto',
      rowPageBreak: 'avoid'
    });

    y = (doc.lastAutoTable ? doc.lastAutoTable.finalY : y) + 5;
    y = ensureSpace(y, 24);

    const defaultTerms = Array.isArray(window.pdfTermsData) ? window.pdfTermsData : [];
    const modalTerms = [
      FairUGC.els.qsTermsRevisions && FairUGC.els.qsTermsRevisions.value,
      FairUGC.els.qsTermsPayment && FairUGC.els.qsTermsPayment.value,
      FairUGC.els.qsTermsRights && FairUGC.els.qsTermsRights.value
    ].filter(Boolean);
    const terms = (defaultTerms.length > 0 ? defaultTerms : modalTerms).slice(0, 4);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...colDark);
    doc.text('Basic Terms', marginX, y);
    y += 4;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(...colGray);
    terms.forEach((term) => {
      const wrapped = doc.splitTextToSize(`- ${term}`, usableW);
      y = ensureSpace(y, wrapped.length * 3.3 + 1.5);
      doc.text(wrapped, marginX, y);
      y += wrapped.length * 3.3 + 1.2;
    });

    y = ensureSpace(y + 3, 14);
    doc.setFillColor(...colPrimary);
    doc.roundedRect(marginX, y, usableW, 11, 1.8, 1.8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(255, 255, 255);
    doc.text('FINAL TOTAL', marginX + 3, y + 7.2);
    doc.text(fmt((bd && bd.contract_total) || 0), 210 - marginX - 3, y + 7.2, { align: 'right' });

    doc.save(`UGC_Quote_${FairUGC.state.clientName || 'Draft'}_${dateStr}.pdf`);
  },

  bindEvents: function () {
    const els = FairUGC.els;

    // Add Item
    els.addItemBtn.addEventListener('click', () => FairUGC.ui.addItemRow());
    if (els.addExpenseBtn)
      els.addExpenseBtn.addEventListener('click', () => FairUGC.ui.addExpenseRow());

    // Experience Buttons
    els.expSegmentBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        els.expSegmentBtns.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        FairUGC.state.experience = btn.dataset.value;
        FairUGC.logic.triggerCalc();
      });
    });

    // Retainer Logic
    if (els.retainerToggle) {
      els.retainerToggle.addEventListener('change', function () {
        FairUGC.state.isRetainer = this.checked;

        // Ensure the state captures the UI's month value when toggled ON
        if (this.checked && els.retainerMonths) {
          FairUGC.state.retainerMonths = parseInt(els.retainerMonths.value) || 1;
        }

        els.retainerInputWrapper.style.display = this.checked ? 'flex' : 'none';
        els.priceLabelText.innerText = this.checked
          ? 'ESTIMATED CONTRACT VALUE'
          : 'ESTIMATED TOTAL';
        FairUGC.logic.triggerCalc();
      });
    }
    if (els.retainerMonths) {
      els.retainerMonths.addEventListener('input', function () {
        FairUGC.state.retainerMonths = parseInt(this.value) || 1;
        FairUGC.logic.triggerCalc();
      });
    }

    // Manual Adjustment
    if (els.manualAdjInput) {
      els.manualAdjInput.addEventListener('input', function () {
        FairUGC.state.manualAdjustment = parseFloat(this.value) || 0.0;
        FairUGC.logic.triggerCalc();
      });
    }

    // Usage Checkboxes with Exclusivity
    els.usageCheckboxes.forEach((cb) => {
      cb.addEventListener('change', (e) => {
        FairUGC.ui.handleUsageExclusivity(e.target);
        if (e.target.value === 'raw_footage' && e.target.checked) {
          FairUGC.ui.showNotification(
            "Note: 'Raw Footage Ownership' provides source files but typically does NOT transfer full copyright unless 'Perpetual Buyout' is also selected."
          );
        }
        FairUGC.logic.triggerCalc();
      });
    });

    // Usage Cards Click Handler
    if (els.usageCards) {
      els.usageCards.forEach((card) => {
        card.addEventListener('click', (e) => {
          if (e.target.tagName === 'INPUT') return;

          const checkbox = card.querySelector('input[type="checkbox"]');
          if (checkbox && !card.classList.contains('disabled')) {
            checkbox.checked = !checkbox.checked;
            if (checkbox.value === 'raw_footage' && checkbox.checked) {
              FairUGC.ui.showNotification(
                "Note: 'Raw Footage Ownership' provides source files but typically does NOT transfer full copyright unless 'Perpetual Buyout' is also selected."
              );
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
    if (els.generatePitchBtn)
      els.generatePitchBtn.addEventListener('click', FairUGC.logic.generatePitch);
    if (els.mobileGeneratePitchBtn)
      els.mobileGeneratePitchBtn.addEventListener('click', FairUGC.logic.generatePitch);

    if (els.refreshPitchBtn)
      els.refreshPitchBtn.addEventListener('click', FairUGC.logic.generatePitch);
    if (els.pitchMood) els.pitchMood.addEventListener('change', FairUGC.logic.generatePitch);
    if (els.pitchVariant) els.pitchVariant.addEventListener('change', FairUGC.logic.generatePitch);
    if (els.nextPitchVariantBtn)
      els.nextPitchVariantBtn.addEventListener('click', FairUGC.logic.cyclePitchVariant);
    if (els.generatePushbackBtn)
      els.generatePushbackBtn.addEventListener('click', FairUGC.logic.generatePushbackReply);
    if (els.pushbackScenario)
      els.pushbackScenario.addEventListener('change', FairUGC.logic.generatePushbackReply);
    if (els.pushbackVariant)
      els.pushbackVariant.addEventListener('change', FairUGC.logic.generatePushbackReply);
    if (els.nextPushbackVariantBtn)
      els.nextPushbackVariantBtn.addEventListener('click', FairUGC.logic.cyclePushbackVariant);
    if (els.pushbackBudget)
      els.pushbackBudget.addEventListener('input', FairUGC.logic.generatePushbackReply);

    if (els.closePitchBtns) {
      els.closePitchBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          els.pitchPanel.classList.add('hidden');
        });
      });
    }
    if (els.copyPitchBtn) {
      els.copyPitchBtn.addEventListener('click', () => {
        navigator.clipboard.writeText(els.pitchText.value);
        els.copyPitchBtn.textContent = 'Copied!';

        FairUGC.logic.trackEvent('copy_pitch');

        setTimeout(() => (els.copyPitchBtn.textContent = 'Copy to Clipboard'), 2000);
      });
    }
    if (els.copyPushbackBtn) {
      els.copyPushbackBtn.addEventListener('click', () => {
        navigator.clipboard.writeText(els.pushbackText.value || '');
        els.copyPushbackBtn.textContent = 'Copied!';
        setTimeout(() => (els.copyPushbackBtn.textContent = 'Copy Reply'), 2000);
      });
    }

    if (els.modalTriggers) {
      els.modalTriggers.forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          if ($) $(els.quoteModal).modal('show');
        });
      });
    }
    if (els.saveDownloadBtn)
      els.saveDownloadBtn.addEventListener('click', FairUGC.logic.handleUnifiedSubmit);
    if (els.compareScenarioBtn) {
      els.compareScenarioBtn.addEventListener('click', () => {
        if (els.compareScenarioPanel) {
          els.compareScenarioPanel.classList.toggle('hidden');
          if (!els.compareScenarioPanel.classList.contains('hidden')) {
            FairUGC.logic.renderScenarioComparison();
          }
        }
      });
    }
    if (els.compareScenarioBody) {
      els.compareScenarioBody.addEventListener('click', (e) => {
        const btn = e.target.closest('.compare-apply-btn');
        if (!btn) return;
        FairUGC.logic.applyScenario(btn.dataset.scenario, btn.dataset.side);
      });
    }

    [els.qsClientName, els.qsEmail].forEach((input) => {
      if (input) input.addEventListener('input', FairUGC.ui.renderPdfReadinessChecklist);
    });

    if (els.qsUserLogo) {
      els.qsUserLogo.addEventListener('change', function () {
        if (this.files && this.files[0]) {
          const reader = new FileReader();
          reader.onload = function (e) {
            FairUGC.state.userLogo = e.target.result;
          };
          reader.readAsDataURL(this.files[0]);
        }
      });
    }
  },

  init: function () {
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
      bdBaseRate: document.getElementById('bdBaseRate'),
      bdUsageMultiplier: document.getElementById('bdUsageMultiplier'),
      bdRushRow: document.getElementById('bdRushRow'),
      bdRushFee: document.getElementById('bdRushFee'),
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
      guardrailNotice: document.getElementById('guardrailNotice'),
      quoteWarnings: document.getElementById('quoteWarnings'),
      compareScenarioBtn: document.getElementById('compareScenarioBtn'),
      compareScenarioPanel: document.getElementById('compareScenarioPanel'),
      compareScenarioBody: document.getElementById('compareScenarioBody'),
      compareScenarioNotes: document.getElementById('compareScenarioNotes'),
      pdfReadinessChecklist: document.getElementById('pdfReadinessChecklist'),
      bdDeltaContainer: document.getElementById('bdDeltaContainer'),
      pitchPanel: document.getElementById('pitchPanel'),
      pitchText: document.getElementById('pitchText'),
      pitchMood: document.getElementById('pitchMood'),
      pitchVariant: document.getElementById('pitchVariant'),
      pitchVariantMeta: document.getElementById('pitchVariantMeta'),
      nextPitchVariantBtn: document.getElementById('nextPitchVariantBtn'),
      generatePitchBtn: document.getElementById('generatePitchBtn'),
      mobileGeneratePitchBtn: document.getElementById('mobileGeneratePitchBtn'),
      refreshPitchBtn: document.getElementById('refreshPitchBtn'),
      downloadQuoteBtn: document.getElementById('downloadQuoteBtn'),
      copyPitchBtn: document.getElementById('copyPitchBtn'),
      pushbackScenario: document.getElementById('pushbackScenario'),
      pushbackVariant: document.getElementById('pushbackVariant'),
      pushbackVariantMeta: document.getElementById('pushbackVariantMeta'),
      nextPushbackVariantBtn: document.getElementById('nextPushbackVariantBtn'),
      pushbackBudget: document.getElementById('pushbackBudget'),
      generatePushbackBtn: document.getElementById('generatePushbackBtn'),
      pushbackText: document.getElementById('pushbackText'),
      copyPushbackBtn: document.getElementById('copyPushbackBtn'),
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
    FairUGC.ui.renderPdfReadinessChecklist();
    FairUGC.logic.triggerCalc();

    // Public API for HTML onclicks
    window.fairUgcApp = {
      setOrganic: (val) => {
        FairUGC.state.organicUsage = val;
        if (FairUGC.els.orgDriveBtn && FairUGC.els.orgPostedBtn) {
          if (val === 'drive') {
            FairUGC.els.orgDriveBtn.classList.add('active');
            FairUGC.els.orgPostedBtn.classList.remove('active');
          } else {
            FairUGC.els.orgPostedBtn.classList.add('active');
            FairUGC.els.orgDriveBtn.classList.remove('active');
          }
        }
        FairUGC.logic.triggerCalc();
      },
      setTat: (val) => {
        FairUGC.state.turnaroundTime = val;
        if (FairUGC.els.tatOpts) {
          FairUGC.els.tatOpts.forEach((el) => el.classList.remove('active'));
          const active = document.getElementById('tat_' + val);
          if (active) active.classList.add('active');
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
