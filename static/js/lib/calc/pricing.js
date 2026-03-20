(function (global) {
  'use strict';

  function findBySlug(list, slug) {
    return (list || []).find(function (item) {
      return item && item.slug === slug;
    });
  }

  function toNumber(value, fallback) {
    var n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function calculateQuote(inputs, config) {
    var safeInputs = inputs || {};
    var safeConfig = config || {};
    var guardrails = safeConfig.guardrails || {};

    var items = Array.isArray(safeInputs.items) ? safeInputs.items : [];
    var usage = Array.isArray(safeInputs.usage) ? safeInputs.usage : [];
    var applyDiscounts = safeInputs.applyDiscounts !== false;
    var nicheSlug = safeInputs.niche;
    var experienceSlug = safeInputs.experience;
    var organicUsage = safeInputs.organicUsage || 'drive';
    var turnaroundTime = safeInputs.turnaroundTime || 'standard';
    var isRetainer = !!safeInputs.isRetainer;
    var retainerMonths = toNumber(safeInputs.retainerMonths, 1);
    var manualAdjustment = toNumber(safeInputs.manualAdjustment, 0);
    var hookUnitPrice = toNumber(safeConfig.hookUnitPrice, 50);
    var minimumFloor =
      guardrails.minimumFloor === null ? null : toNumber(guardrails.minimumFloor, null);
    var maximumCap = guardrails.maximumCap === null ? null : toNumber(guardrails.maximumCap, null);
    var maxItems = toNumber(guardrails.maxItems, 25);
    var maxQuantityPerItem = toNumber(guardrails.maxQuantityPerItem, 100);
    var maxHookQuantity = toNumber(guardrails.maxHookQuantity, 50);
    var maxCustomRate = toNumber(guardrails.maxCustomRate, 50000);
    var maxRetainerMonths = toNumber(guardrails.maxRetainerMonths, 24);
    var maxManualAdjustment = toNumber(guardrails.maxManualAdjustment, 25000);

    var baseRates = Array.isArray(safeConfig.baseRates) ? safeConfig.baseRates : [];
    var platforms = Array.isArray(safeConfig.platforms) ? safeConfig.platforms : [];
    var complexities = Array.isArray(safeConfig.complexities) ? safeConfig.complexities : [];
    var niches = Array.isArray(safeConfig.niches) ? safeConfig.niches : [];
    var experiences = Array.isArray(safeConfig.experiences) ? safeConfig.experiences : [];
    var usageRights = Array.isArray(safeConfig.usageRights) ? safeConfig.usageRights : [];
    var bundles = Array.isArray(safeConfig.bundles) ? safeConfig.bundles : [];

    var warnings = [];
    var guardrailMessages = [];

    var niche = findBySlug(niches, nicheSlug) || { multiplier: 1.0, name: 'Default Niche' };
    var experience = findBySlug(experiences, experienceSlug) || {
      multiplier: 1.0,
      name: 'Default Experience'
    };
    var organicFactor = organicUsage === 'posted' ? 1.3 : 1.0;
    var tatFactor = turnaroundTime === 'rush' ? 1.5 : turnaroundTime === 'expedited' ? 1.25 : 1.0;
    var globalFactor =
      toNumber(niche.multiplier, 1.0) *
      toNumber(experience.multiplier, 1.0) *
      organicFactor *
      tatFactor;

    var baseCreativeTotal = 0;
    var passThroughTotal = 0;
    var breakdownItems = [];
    var lineItems = [];
    var usageRateTotal = 0;

    if (items.length > maxItems) {
      warnings.push('Item count exceeded recommended range. Extra items were ignored.');
      items = items.slice(0, maxItems);
    }

    if (retainerMonths < 1) {
      retainerMonths = 1;
      warnings.push('Retainer duration must be at least 1 month.');
    }
    if (retainerMonths > maxRetainerMonths) {
      retainerMonths = maxRetainerMonths;
      warnings.push('Retainer duration exceeded maximum. Value was clamped.');
    }

    if (manualAdjustment < -maxManualAdjustment || manualAdjustment > maxManualAdjustment) {
      manualAdjustment = clamp(manualAdjustment, -maxManualAdjustment, maxManualAdjustment);
      warnings.push('Manual adjustment exceeded allowed range and was clamped.');
    }

    var validItemCount = 0;
    items.forEach(function (item, index) {
      if (!item || !item.slug) {
        warnings.push('Skipped item at index ' + index + ' due to missing required slug.');
        return;
      }
      validItemCount += 1;

      var isExpense = item.slug === 'expense_misc';
      var qty = toNumber(item.quantity, 0);
      var hasCustomRate = item.custom_rate !== null && item.custom_rate !== '';
      var customRate = hasCustomRate ? toNumber(item.custom_rate, 0) : null;
      var hookQty = toNumber(item.hook_quantity, 0);

      if (qty < 0) {
        qty = 0;
        warnings.push('Negative quantity was adjusted to 0 for item ' + item.slug + '.');
      }
      if (qty > maxQuantityPerItem) {
        qty = maxQuantityPerItem;
        warnings.push('Quantity exceeded range and was clamped for item ' + item.slug + '.');
      }
      if (hookQty < 0) {
        hookQty = 0;
        warnings.push('Negative hook variation count was adjusted to 0.');
      }
      if (hookQty > maxHookQuantity) {
        hookQty = maxHookQuantity;
        warnings.push('Hook variation count exceeded range and was clamped.');
      }
      if (customRate !== null) {
        if (customRate < 0) {
          customRate = 0;
          warnings.push('Negative custom rate was adjusted to 0 for item ' + item.slug + '.');
        }
        if (customRate > maxCustomRate) {
          customRate = maxCustomRate;
          warnings.push('Custom rate exceeded range and was clamped for item ' + item.slug + '.');
        }
      }

      if (isExpense) {
        var unit = customRate || 0;
        var passThroughItemTotal = unit * qty;
        passThroughTotal += passThroughItemTotal;

        var expenseName = item.name_override || 'Expense';
        var expenseLine = {
          type: 'pass_through',
          name: expenseName,
          quantity: qty || 1,
          unitPrice: unit,
          total: passThroughItemTotal,
          details: 'Pass-Through Cost'
        };

        breakdownItems.push({
          name: expenseName,
          quantity: qty || 1,
          unit_price: unit,
          total: passThroughItemTotal,
          category: 'pass_through',
          details: 'Pass-Through Cost'
        });
        lineItems.push(expenseLine);
        return;
      }

      var base = findBySlug(baseRates, item.slug);
      if (!base) {
        warnings.push('Unknown base rate slug: ' + String(item.slug));
        return;
      }

      var platform = findBySlug(platforms, item.platform) || { multiplier: 1.0, name: 'Standard' };
      var complexity = findBySlug(complexities, item.complexity) || {
        multiplier: 1.0,
        name: 'Standard'
      };

      var unitBase = customRate !== null ? customRate : toNumber(base.price, 0);
      var itemMultiplier =
        toNumber(platform.multiplier, 1.0) * toNumber(complexity.multiplier, 1.0);
      if (item.add_resize) itemMultiplier *= 1.25;
      if (item.add_raw) itemMultiplier *= 1.5;

      var itemTotal = unitBase * qty * itemMultiplier;
      if (hookQty > 0) {
        itemTotal += hookQty * hookUnitPrice;
      }

      baseCreativeTotal += itemTotal;

      var detailsParts = [
        platform.name + ' x' + toNumber(platform.multiplier, 1.0),
        complexity.name + ' x' + toNumber(complexity.multiplier, 1.0)
      ];
      if (item.add_resize) detailsParts.push('Resize +25%');
      if (item.add_raw) detailsParts.push('Raw Files +50%');
      if (hookQty > 0) detailsParts.push('Hooks x' + hookQty);

      var creativeTotal = itemTotal * globalFactor;
      breakdownItems.push({
        name: base.name,
        quantity: qty,
        unit_price: unitBase,
        total: creativeTotal,
        category: base.category,
        details: detailsParts.join(', ')
      });
      lineItems.push({
        type: 'creative',
        slug: item.slug,
        name: base.name,
        quantity: qty,
        unitPrice: unitBase,
        baseTotal: itemTotal,
        total: creativeTotal,
        details: detailsParts.slice()
      });
    });

    if (validItemCount === 0) {
      warnings.push('Add at least one content item to generate a meaningful quote.');
    }

    var productionTotal = baseCreativeTotal * globalFactor;

    var discountAmount = 0;
    var activeBundleName = null;
    var discountPercent = 0;
    if (applyDiscounts && bundles.length > 0) {
      var qtyBySlug = items.reduce(function (acc, item) {
        if (item && item.slug) {
          acc[item.slug] = (acc[item.slug] || 0) + toNumber(item.quantity, 0);
        }
        return acc;
      }, {});

      bundles.forEach(function (bundle) {
        if (!bundle || !bundle.is_active) return;
        var requirements = bundle.requirements || {};
        var meets = Object.keys(requirements).every(function (slug) {
          return (qtyBySlug[slug] || 0) >= toNumber(requirements[slug], 0);
        });
        if (meets) {
          var amount = productionTotal * toNumber(bundle.discount_percent, 0);
          if (amount > discountAmount) {
            discountAmount = amount;
            discountPercent = toNumber(bundle.discount_percent, 0);
            activeBundleName = bundle.name || null;
          }
        }
      });
    }
    if (discountAmount > 0) {
      lineItems.push({
        type: 'discount',
        name: activeBundleName || 'Discount',
        rate: discountPercent,
        total: -discountAmount
      });
    }

    var usageItems = [];
    var usageTotal = 0;
    usage.forEach(function (slug) {
      var u = findBySlug(usageRights, slug);
      if (!u) {
        warnings.push('Unknown usage right slug: ' + String(slug));
        return;
      }
      var flatFee = toNumber(u.flat_fee, 0);
      var isFlat = flatFee > 0;
      var rate = toNumber(u.multiplier, 0);
      var cost = isFlat ? flatFee : productionTotal * rate;
      usageTotal += cost;
      usageRateTotal += rate;

      var usageItem = {
        name: u.name,
        rate: rate,
        cost: cost,
        is_flat: isFlat
      };
      usageItems.push(usageItem);
      lineItems.push({
        type: 'usage',
        name: u.name,
        rate: rate,
        isFlat: isFlat,
        total: cost
      });
    });

    if (
      usage.some(function (slug) {
        return (
          typeof slug === 'string' &&
          (slug.indexOf('ads_') === 0 || slug.indexOf('whitelist_') === 0 || slug === 'perpetual')
        );
      })
    ) {
      warnings.push('Paid ads usage selected. Ensure licensing terms are clear.');
    }
    if (usage.indexOf('raw_footage') >= 0) {
      warnings.push('Raw footage selected. Clarify ownership and usage boundaries in writing.');
    }
    if (usage.indexOf('exclusivity') >= 0) {
      warnings.push('Exclusivity selected. Define category, term length, and carve-outs clearly.');
    }

    var subtotal = productionTotal + usageTotal - discountAmount;
    var retainerDiscountAmount = 0;
    var monthlyTotal = subtotal;
    var totalBeforeDiscount = productionTotal + usageTotal + passThroughTotal + manualAdjustment;

    if (isRetainer) {
      totalBeforeDiscount =
        (productionTotal + usageTotal) * retainerMonths + passThroughTotal + manualAdjustment;
      var retainerTotal = subtotal * retainerMonths;
      if (retainerMonths >= 3) {
        retainerDiscountAmount = retainerTotal * 0.1;
      }
      subtotal = retainerTotal - retainerDiscountAmount;
    }

    var contractTotal = subtotal + passThroughTotal + manualAdjustment;

    if (minimumFloor !== null && contractTotal < minimumFloor) {
      contractTotal = minimumFloor;
      guardrailMessages.push('Minimum pricing floor applied.');
    }
    if (maximumCap !== null && contractTotal > maximumCap) {
      contractTotal = maximumCap;
      guardrailMessages.push('Maximum pricing cap applied.');
    }

    var minPrice = Math.round(contractTotal);
    var maxPrice = Math.round(
      totalBeforeDiscount - (discountAmount || 0) - (retainerDiscountAmount || 0)
    );
    if (maxPrice < minPrice) maxPrice = minPrice;
    if (minimumFloor !== null && minPrice < minimumFloor) minPrice = Math.round(minimumFloor);
    if (maximumCap !== null && minPrice > maximumCap) minPrice = Math.round(maximumCap);
    if (minimumFloor !== null && maxPrice < minimumFloor) maxPrice = Math.round(minimumFloor);
    if (maximumCap !== null && maxPrice > maximumCap) maxPrice = Math.round(maximumCap);

    var multipliers = [
      { name: 'niche', value: toNumber(niche.multiplier, 1.0) },
      { name: 'experience', value: toNumber(experience.multiplier, 1.0) },
      { name: 'organic', value: organicFactor },
      { name: 'turnaround', value: tatFactor }
    ];

    if (retainerDiscountAmount > 0) {
      lineItems.push({
        type: 'retainer_discount',
        name: 'Long Term Discount',
        rate: 0.1,
        total: -retainerDiscountAmount
      });
    }
    if (manualAdjustment !== 0) {
      lineItems.push({
        type: 'manual_adjustment',
        name: 'Manual Adjustment',
        total: manualAdjustment
      });
    }

    var rushFee = tatFactor > 1.0 ? productionTotal - productionTotal / tatFactor : 0;
    var usageMultiplier = productionTotal > 0 ? usageTotal / productionTotal : 0;
    if (guardrailMessages.length > 0) {
      warnings = warnings.concat(guardrailMessages);
    }

    return {
      total: contractTotal,
      baseRate: baseCreativeTotal,
      multipliers: multipliers,
      lineItems: lineItems,
      warnings: warnings,
      guardrailsApplied: {
        floor: guardrailMessages.indexOf('Minimum pricing floor applied.') >= 0,
        cap: guardrailMessages.indexOf('Maximum pricing cap applied.') >= 0,
        messages: guardrailMessages
      },
      summary: {
        baseRate: baseCreativeTotal,
        experienceMultiplier: toNumber(experience.multiplier, 1.0),
        nicheMultiplier: toNumber(niche.multiplier, 1.0),
        usageRightsMultiplier: usageMultiplier,
        usageRightsRateTotal: usageRateTotal,
        rushFee: rushFee,
        finalTotal: contractTotal
      },

      min_price: minPrice,
      max_price: maxPrice,
      breakdown: {
        items: breakdownItems,
        discount_amount: discountAmount,
        active_bundle_name: activeBundleName,
        discount_percent: discountPercent,
        retainer_discount_amount: retainerDiscountAmount,
        retainer_months: retainerMonths,
        niche_factor: toNumber(niche.multiplier, 1.0),
        exp_factor: toNumber(experience.multiplier, 1.0),
        organic_factor: organicFactor,
        tat_factor: tatFactor,
        turnaround_time: turnaroundTime,
        usage_items: usageItems,
        addons_items: [],
        pass_through_total: passThroughTotal,
        manual_adjustment: manualAdjustment,
        contract_total: contractTotal,
        production_total: productionTotal,
        is_retainer: isRetainer,
        monthly_total: monthlyTotal
      }
    };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { calculateQuote: calculateQuote };
  }

  global.FairUGCPricing = global.FairUGCPricing || {};
  global.FairUGCPricing.calculateQuote = calculateQuote;
})(typeof window !== 'undefined' ? window : globalThis);
