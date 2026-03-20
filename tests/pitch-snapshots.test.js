const { generatePitch, generatePushbackReply } = require('../static/js/lib/pitch/generator.js');
const pitchTemplates = require('../src/_data/pitchTemplates.js');
const pushbackTemplates = require('../src/_data/pushbackTemplates.js');

describe('template counts', () => {
  it('has 24 pitch templates', () => {
    expect(pitchTemplates.tones.length).toBe(24);
  });

  it('has 24 pushback templates', () => {
    expect(pushbackTemplates.scenarios.length).toBe(24);
  });
});

describe('pitch snapshots', () => {
  const toneInputs = {
    brand_name: 'Acme Labs',
    product_type: 'Health & Wellness',
    estimated_price: '$2,400',
    item_summary: '3 videos and 2 photos'
  };

  for (const tone of ['friendly', 'confident', 'corporate', 'negotiation']) {
    it(`tone_${tone}`, () => {
      const output = generatePitch({ ...toneInputs, tone, variant: 1 }, pitchTemplates);
      expect(output).toMatchSnapshot();
    });
  }
});

describe('pushback snapshots', () => {
  const replyInputs = {
    brand_name: 'Acme Labs',
    calculated_total: '$3,100',
    client_budget: '$1,500',
    scope_adjustments: [
      'Remove paid usage rights from phase one (saves about $700).',
      'Switch turnaround from rush to standard (saves about $300).',
      'Reduce deliverable count in the pilot month.'
    ]
  };

  for (const scenario of ['rate_too_high', 'budget_limit', 'exposure_only']) {
    it(`scenario_${scenario}`, () => {
      const output = generatePushbackReply(
        { ...replyInputs, scenario, variant: 1 },
        pushbackTemplates
      );
      expect(output).toMatchSnapshot();
    });
  }
});
