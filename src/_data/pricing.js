const { readCsv, toBool, toNumber } = require('./csv-utils');

function parseRequirements(value) {
  const out = {};
  const parts = String(value || '')
    .split('|')
    .map((p) => p.trim())
    .filter(Boolean);
  parts.forEach((part) => {
    const [slug, qty] = part.split(':');
    if (!slug) return;
    out[slug.trim()] = toNumber(qty, 0);
  });
  return out;
}

const rows = readCsv('csv/pricing.csv');

const baseRates = rows
  .filter((row) => row.type === 'base_rate')
  .map((row) => ({
    slug: row.slug,
    name: row.name,
    category: row.category,
    description: row.description,
    base_price: toNumber(row.base_price, 0),
    icon_class: row.icon_class,
    sort_order: toNumber(row.sort_order, 0)
  }));

const platformFormats = rows
  .filter((row) => row.type === 'platform')
  .map((row) => ({
    slug: row.slug,
    name: row.name,
    multiplier: toNumber(row.multiplier, 1),
    icon_class: row.icon_class,
    sort_order: toNumber(row.sort_order, 0)
  }));

const niches = rows
  .filter((row) => row.type === 'niche')
  .map((row) => ({
    slug: row.slug,
    name: row.name,
    multiplier: toNumber(row.multiplier, 1),
    logic_note: row.logic_note,
    sort_order: toNumber(row.sort_order, 0)
  }));

const complexities = rows
  .filter((row) => row.type === 'complexity')
  .map((row) => ({
    slug: row.slug,
    name: row.name,
    multiplier: toNumber(row.multiplier, 1),
    sort_order: toNumber(row.sort_order, 0)
  }));

const experiences = rows
  .filter((row) => row.type === 'experience')
  .map((row) => ({
    slug: row.slug,
    name: row.name,
    years_range: row.years_range,
    multiplier: toNumber(row.multiplier, 1),
    description: row.description,
    sort_order: toNumber(row.sort_order, 0)
  }));

const usageRights = rows
  .filter((row) => row.type === 'usage_right')
  .map((row) => ({
    slug: row.slug,
    name: row.name,
    multiplier: toNumber(row.multiplier, 0),
    flat_fee: toNumber(row.flat_fee, 0),
    is_premium: toBool(row.is_premium, false),
    sort_order: toNumber(row.sort_order, 0)
  }));

const bundles = rows
  .filter((row) => row.type === 'bundle')
  .map((row) => ({
    name: row.name,
    requirements: parseRequirements(row.requirements),
    discount_percent: toNumber(row.discount_percent, 0),
    is_active: toBool(row.is_active, true)
  }));

module.exports = {
  baseRates,
  platformFormats,
  niches,
  complexities,
  experiences,
  usageRights,
  bundles
};
