const { calculateQuote } = require('../static/js/lib/calc/pricing.js');
const pricing = require('../src/_data/pricing.js');

const baseConfig = {
  baseRates: pricing.baseRates.map((b) => ({
    slug: b.slug,
    name: b.name,
    price: b.base_price,
    category: b.category
  })),
  platforms: pricing.platformFormats,
  complexities: pricing.complexities,
  niches: pricing.niches,
  experiences: pricing.experiences,
  usageRights: pricing.usageRights,
  bundles: pricing.bundles,
  hookUnitPrice: 50,
  guardrails: {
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

function q(inputs, config = baseConfig) {
  return calculateQuote(inputs, config);
}

describe('calculateQuote unit math', () => {
  it('base rate integrity', () => {
    const quote = q({
      items: [
        {
          slug: 'video',
          platform: 'vertical',
          complexity: 'simple',
          quantity: 2,
          custom_rate: null,
          add_resize: false,
          add_raw: false,
          hook_quantity: 0
        }
      ],
      usage: [],
      applyDiscounts: false,
      niche: 'lifestyle',
      experience: 'intermediate',
      organicUsage: 'drive',
      turnaroundTime: 'standard',
      isRetainer: false,
      retainerMonths: 1,
      manualAdjustment: 0
    });
    expect(quote.baseRate).toBe(300);
    expect(quote.total).toBe(300);
    expect(quote.min_price).toBe(300);
    expect(quote.max_price).toBe(300);
  });

  it('experience multiplier', () => {
    const quote = q({
      items: [
        {
          slug: 'video',
          platform: 'vertical',
          complexity: 'simple',
          quantity: 1,
          custom_rate: null,
          add_resize: false,
          add_raw: false,
          hook_quantity: 0
        }
      ],
      usage: [],
      applyDiscounts: false,
      niche: 'lifestyle',
      experience: 'pro',
      organicUsage: 'drive',
      turnaroundTime: 'standard',
      isRetainer: false,
      retainerMonths: 1,
      manualAdjustment: 0
    });
    expect(quote.breakdown.exp_factor).toBe(1.5);
    expect(quote.total).toBe(225);
  });

  it('usage multiplier', () => {
    const quote = q({
      items: [
        {
          slug: 'video',
          platform: 'vertical',
          complexity: 'simple',
          quantity: 1,
          custom_rate: null,
          add_resize: false,
          add_raw: false,
          hook_quantity: 0
        }
      ],
      usage: ['ads_30'],
      applyDiscounts: false,
      niche: 'lifestyle',
      experience: 'intermediate',
      organicUsage: 'drive',
      turnaroundTime: 'standard',
      isRetainer: false,
      retainerMonths: 1,
      manualAdjustment: 0
    });
    expect(quote.breakdown.usage_items[0].cost).toBe(45);
    expect(quote.total).toBe(195);
  });

  it('all usage slugs map to expected totals', () => {
    const expectedTotals = {
      ads_30: 195,
      ads_90: 225,
      ads_365: 300,
      perpetual: 600,
      whitelist_30: 225,
      whitelist_90: 262.5,
      whitelist_365: 375,
      raw_footage: 225,
      exclusivity: 300
    };

    Object.entries(expectedTotals).forEach(([slug, total]) => {
      const quote = q({
        items: [
          {
            slug: 'video',
            platform: 'vertical',
            complexity: 'simple',
            quantity: 1,
            custom_rate: null,
            add_resize: false,
            add_raw: false,
            hook_quantity: 0
          }
        ],
        usage: [slug],
        applyDiscounts: false,
        niche: 'lifestyle',
        experience: 'intermediate',
        organicUsage: 'drive',
        turnaroundTime: 'standard',
        isRetainer: false,
        retainerMonths: 1,
        manualAdjustment: 0
      });
      expect(quote.total).toBe(total);
    });
  });

  it('rush fee', () => {
    const standard = q({
      items: [
        {
          slug: 'video',
          platform: 'vertical',
          complexity: 'simple',
          quantity: 2,
          custom_rate: null,
          add_resize: false,
          add_raw: false,
          hook_quantity: 0
        }
      ],
      usage: [],
      applyDiscounts: false,
      niche: 'lifestyle',
      experience: 'intermediate',
      organicUsage: 'drive',
      turnaroundTime: 'standard',
      isRetainer: false,
      retainerMonths: 1,
      manualAdjustment: 0
    });
    const rush = q({
      items: [
        {
          slug: 'video',
          platform: 'vertical',
          complexity: 'simple',
          quantity: 2,
          custom_rate: null,
          add_resize: false,
          add_raw: false,
          hook_quantity: 0
        }
      ],
      usage: [],
      applyDiscounts: false,
      niche: 'lifestyle',
      experience: 'intermediate',
      organicUsage: 'drive',
      turnaroundTime: 'rush',
      isRetainer: false,
      retainerMonths: 1,
      manualAdjustment: 0
    });
    expect(rush.summary.rushFee).toBe(150);
    expect(rush.total).toBeGreaterThan(standard.total);
  });

  it('compound multiplier math', () => {
    const quote = q({
      items: [
        {
          slug: 'video',
          platform: 'horizontal',
          complexity: 'broll',
          quantity: 1,
          custom_rate: null,
          add_resize: true,
          add_raw: true,
          hook_quantity: 1
        }
      ],
      usage: [],
      applyDiscounts: false,
      niche: 'finance',
      experience: 'pro',
      organicUsage: 'posted',
      turnaroundTime: 'expedited',
      isRetainer: false,
      retainerMonths: 1,
      manualAdjustment: 0
    });
    const expectedBase = 150 * 1 * 1.5 * 1.25 * 1.25 * 1.5 + 50;
    const expectedGlobalFactor = 1.6 * 1.5 * 1.3 * 1.25;
    expect(quote.baseRate).toBeCloseTo(expectedBase, 10);
    expect(quote.breakdown.production_total).toBeCloseTo(expectedBase * expectedGlobalFactor, 10);
  });

  it('floor/cap behavior', () => {
    const quote = q(
      {
        items: [
          {
            slug: 'video',
            platform: 'vertical',
            complexity: 'simple',
            quantity: 1,
            custom_rate: null,
            add_resize: false,
            add_raw: false,
            hook_quantity: 0
          }
        ],
        usage: ['ads_30'],
        applyDiscounts: false,
        niche: 'lifestyle',
        experience: 'beginner',
        organicUsage: 'drive',
        turnaroundTime: 'standard',
        isRetainer: false,
        retainerMonths: 1,
        manualAdjustment: 0
      },
      {
        ...baseConfig,
        guardrails: {
          ...baseConfig.guardrails,
          minimumFloor: 500,
          maximumCap: 520
        }
      }
    );
    expect(quote.total).toBe(500);
    expect(quote.guardrailsApplied.floor).toBe(true);
    expect(quote.warnings).toContain('Minimum pricing floor applied.');
    expect(quote.max_price).toBe(500);
  });

  it('bundle thresholds select highest valid discount', () => {
    const threeVideos = q({
      items: [
        {
          slug: 'video',
          platform: 'vertical',
          complexity: 'simple',
          quantity: 3,
          custom_rate: null,
          add_resize: false,
          add_raw: false,
          hook_quantity: 0
        }
      ],
      usage: [],
      applyDiscounts: true,
      niche: 'lifestyle',
      experience: 'intermediate',
      organicUsage: 'drive',
      turnaroundTime: 'standard',
      isRetainer: false,
      retainerMonths: 1,
      manualAdjustment: 0
    });
    const fiveVideos = q({
      items: [
        {
          slug: 'video',
          platform: 'vertical',
          complexity: 'simple',
          quantity: 5,
          custom_rate: null,
          add_resize: false,
          add_raw: false,
          hook_quantity: 0
        }
      ],
      usage: [],
      applyDiscounts: true,
      niche: 'lifestyle',
      experience: 'intermediate',
      organicUsage: 'drive',
      turnaroundTime: 'standard',
      isRetainer: false,
      retainerMonths: 1,
      manualAdjustment: 0
    });

    expect(threeVideos.total).toBe(405);
    expect(fiveVideos.total).toBe(600);
    expect(
      fiveVideos.lineItems.find((item) => item.type === 'discount' && item.name.includes('5 Video'))
    ).toBeTruthy();
  });

  it('invalid input guardrails', () => {
    const quote = q({
      items: [
        {
          slug: 'video',
          platform: 'vertical',
          complexity: 'simple',
          quantity: -5,
          custom_rate: -100,
          add_resize: false,
          add_raw: false,
          hook_quantity: -2
        },
        { slug: null, quantity: 1 }
      ],
      usage: ['unknown_slug'],
      applyDiscounts: false,
      niche: 'lifestyle',
      experience: 'beginner',
      organicUsage: 'drive',
      turnaroundTime: 'standard',
      isRetainer: false,
      retainerMonths: 0,
      manualAdjustment: 0
    });
    expect(quote.total).toBeGreaterThanOrEqual(0);
    expect(quote.warnings.some((w) => w.includes('Negative quantity'))).toBe(true);
    expect(quote.warnings.some((w) => w.includes('Unknown usage right slug'))).toBe(true);
  });
});
