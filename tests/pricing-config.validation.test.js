const { readCsv, toNumber } = require('../src/_data/csv-utils');

function isPositiveNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0;
}

describe('pricing csv configuration integrity', () => {
  const rows = readCsv('csv/pricing.csv');

  it('has required columns for each row type', () => {
    const requiredByType = {
      base_rate: ['slug', 'name', 'base_price', 'category'],
      platform: ['slug', 'name', 'multiplier'],
      niche: ['slug', 'name', 'multiplier'],
      complexity: ['slug', 'name', 'multiplier'],
      experience: ['slug', 'name', 'multiplier'],
      usage_right: ['slug', 'name'],
      bundle: ['name', 'requirements', 'discount_percent', 'is_active']
    };

    rows.forEach((row) => {
      const required = requiredByType[row.type];
      expect(required, `Unknown row type: ${row.type}`).toBeTruthy();
      required.forEach((field) => {
        expect(String(row[field] || '').trim().length).toBeGreaterThan(0);
      });
    });
  });

  it('enforces unique slug per non-bundle type', () => {
    const seen = new Set();
    rows
      .filter((row) => row.type !== 'bundle')
      .forEach((row) => {
        const key = `${row.type}:${row.slug}`;
        expect(seen.has(key), `Duplicate slug key ${key}`).toBe(false);
        seen.add(key);
      });
  });

  it('keeps numeric values in reasonable ranges', () => {
    rows.forEach((row) => {
      if (row.base_price) expect(isPositiveNumber(row.base_price)).toBe(true);
      if (row.multiplier) expect(toNumber(row.multiplier, -1)).toBeGreaterThanOrEqual(0);
      if (row.flat_fee) expect(toNumber(row.flat_fee, -1)).toBeGreaterThanOrEqual(0);
      if (row.discount_percent) {
        const value = toNumber(row.discount_percent, -1);
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(0.9);
      }
    });
  });

  it('parses bundle requirements in slug:quantity format', () => {
    rows
      .filter((row) => row.type === 'bundle')
      .forEach((row) => {
        const parts = String(row.requirements || '')
          .split('|')
          .map((part) => part.trim())
          .filter(Boolean);
        expect(parts.length).toBeGreaterThan(0);
        parts.forEach((part) => {
          const pair = part.split(':');
          expect(pair.length).toBe(2);
          expect(pair[0]).toMatch(/^[a-z0-9_]+$/);
          expect(toNumber(pair[1], -1)).toBeGreaterThan(0);
        });
      });
  });
});
