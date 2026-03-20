const { calculateQuote } = require('../static/js/lib/calc/pricing.js');
const pricing = require('../src/_data/pricing.js');
const cases = require('./fixtures/quote-cases.json');

const config = {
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

describe('golden quote fixtures', () => {
  for (const fixture of cases) {
    it(fixture.name, () => {
      const input = { ...fixture.inputs };
      let runConfig = config;
      if (input._guardrailCase === 'floor') {
        runConfig = {
          ...config,
          guardrails: { ...config.guardrails, minimumFloor: 200, maximumCap: null }
        };
      }
      if (input._guardrailCase === 'cap') {
        runConfig = {
          ...config,
          guardrails: { ...config.guardrails, minimumFloor: null, maximumCap: 500 }
        };
      }
      delete input._guardrailCase;
      const quote = calculateQuote(input, runConfig);
      expect(quote.total).toBeCloseTo(fixture.expectedTotal, 10);

      const normalized = quote.lineItems.map((i) => ({
        type: i.type,
        name: i.name,
        total: i.total
      }));

      for (const expectedItem of fixture.expectedLineItems) {
        expect(normalized).toContainEqual(expectedItem);
      }
    });
  }
});
