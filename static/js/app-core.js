/**
 * FairUGC - Core
 * Handles global state, configuration, and shared utilities.
 */

window.FairUGC = window.FairUGC || {};

FairUGC.config = {
  debounceTime: 300,
  pricingGuardrails: {
    minimumFloor: null,
    maximumCap: null,
    maxItems: 25,
    maxQuantityPerItem: 100,
    maxHookQuantity: 50,
    maxCustomRate: 50000,
    maxRetainerMonths: 24,
    maxManualAdjustment: 25000
  }
};

FairUGC.state = {
  items: [],
  niche: 'lifestyle',
  experience: 'beginner',
  timer: null,
  emailCaptured: false,
  currentBreakdown: null,
  // Quote Data
  clientName: '',
  projectTitle: '',
  userLogo: null,
  // Retainer Logic
  isRetainer: false,
  retainerMonths: 1,
  // Phase 3: Manual Adj
  manualAdjustment: 0.0,
  // Phase 4: Business Logic
  turnaroundTime: 'standard',
  organicUsage: 'drive',
  latestQuote: null,
  previousQuote: null,
  validationErrors: [],
  pitchVariantCount: 1,
  pushbackVariantCount: 1
};

// Cached DOM Elements container
FairUGC.els = {};

// Utilities
FairUGC.utils = {
  animateNum: function (obj, end) {
    if (!obj) return;
    const start = parseInt(obj.innerText.replace(/,/g, '').replace('$', '')) || 0;
    if (start === end) return;
    const duration = 500;
    let startTime = null;
    const step = (timestamp) => {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / duration, 1);
      const val = Math.floor(progress * (end - start) + start);
      obj.innerHTML = val.toLocaleString();
      if (progress < 1) window.requestAnimationFrame(step);
    };
    window.requestAnimationFrame(step);
  }
};
