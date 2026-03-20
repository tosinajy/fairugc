(function (global) {
  'use strict';

  function applyTemplate(content, context) {
    var template = String(content || '');
    return template.replace(/\{([a-z_]+)\}/g, function (match, key) {
      if (Object.prototype.hasOwnProperty.call(context, key)) {
        return String(context[key]);
      }
      return match;
    });
  }

  function getToneTemplates(templates, tone) {
    var tones = templates && Array.isArray(templates.tones) ? templates.tones : [];
    var filtered = tones.filter(function (item) {
      if (!item) return false;
      if (item.tone) return item.tone === tone;
      return item.slug === tone;
    });
    return filtered.length > 0 ? filtered : tones;
  }

  function getPushbackTemplates(templates, scenario) {
    var scenarios = templates && Array.isArray(templates.scenarios) ? templates.scenarios : [];
    var filtered = scenarios.filter(function (item) {
      if (!item) return false;
      if (item.scenario) return item.scenario === scenario;
      return item.slug === scenario;
    });
    return filtered.length > 0 ? filtered : scenarios;
  }

  function pickByVariant(items, variant) {
    if (!Array.isArray(items) || items.length === 0) return null;
    var n = Number(variant);
    var index = Number.isFinite(n) && n > 0 ? n - 1 : 0;
    if (index >= items.length) index = items.length - 1;
    return items[index];
  }

  function generatePitch(input, templates) {
    var toneTemplate = pickByVariant(getToneTemplates(templates, input.tone), input.variant);
    if (!toneTemplate || !toneTemplate.content) return '';
    return applyTemplate(toneTemplate.content, {
      brand_name: input.brand_name || '[Brand Name]',
      product_type: input.product_type || 'product',
      estimated_price: input.estimated_price || '$0',
      item_summary: input.item_summary || 'deliverables'
    });
  }

  function normalizeScopeAdjustments(items) {
    var list = Array.isArray(items) ? items.filter(Boolean) : [];
    if (list.length === 0) {
      return '- Remove paid usage rights from the first phase.\n- Move turnaround from rush to standard.\n- Reduce initial deliverable count and scale after results.';
    }
    return list
      .map(function (item) {
        return '- ' + item;
      })
      .join('\n');
  }

  function generatePushbackReply(input, templates) {
    var scenarioTemplate = pickByVariant(
      getPushbackTemplates(templates, input.scenario),
      input.variant
    );
    if (!scenarioTemplate || !scenarioTemplate.content) return '';
    return applyTemplate(scenarioTemplate.content, {
      brand_name: input.brand_name || '[Brand Name]',
      calculated_total: input.calculated_total || '$0',
      client_budget: input.client_budget || 'their target budget',
      scope_adjustments: normalizeScopeAdjustments(input.scope_adjustments)
    });
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      generatePitch: generatePitch,
      generatePushbackReply: generatePushbackReply
    };
  }

  global.FairUGCPitch = global.FairUGCPitch || {};
  global.FairUGCPitch.generatePitch = generatePitch;
  global.FairUGCPitch.generatePushbackReply = generatePushbackReply;
})(typeof window !== 'undefined' ? window : globalThis);
