# FairUGC

Static Eleventy site for UGC pricing, pitch generation, quote PDF export, and programmatic SEO pages.

## Requirements

- Node.js 18+
- npm 9+

## Local Development

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

Build output directory: `_site`

## Quality Checks

```bash
npm run format:check
npm run lint
npm test
npm run build
npm run verify
```

Optional auto-format:

```bash
npm run format
```

## Testing

- Unit tests for deterministic quote math: `tests/calculateQuote.unit.test.js`
- Golden fixtures for quote regression checks: `tests/quote-fixtures.test.js`
- Snapshot tests for deterministic pitch/pushback generation: `tests/pitch-snapshots.test.js`

Run all tests:

```bash
npm test
```

## Pricing Configuration

Primary pricing config lives in `src/_data/csv/pricing.csv` and pitch/pushback templates live in `src/_data/csv/pitch/templates.csv`.
Other site data (for example pSEO page content and PDF terms) remains non-CSV in JS/JSON data files.

- `baseRates`: creative and pass-through line item defaults
- `platformFormats`: per-platform multipliers
- `complexities`: per-complexity multipliers
- `niches`: niche multipliers
- `experiences`: creator-level multipliers
- `usageRights`: usage fees (percent or flat)
- `bundles`: optional discounts when quantity requirements are met

Runtime pricing math is centralized in `static/js/lib/calc/pricing.js` (`calculateQuote`).
UI code in `static/js/app-logic.js` only maps state to inputs/config and renders output.

## Adding a New pSEO Page

1. Add a record in `src/_data/pseoPages.js`.
2. Include:
   - `slug`
   - `route` (final URL slug)
   - `seoTitle`
   - `intent`
   - `primaryKeyword`
   - `relatedKeywords` array
   - `topicLabel`
   - `faq` array (3-6 Q/A items)
3. Build and verify:
   - `npm run build`
   - confirm generated page at `/<route>/`

pSEO pages are composed by `src/_data/pseoPages.js` and rendered via `src/pseo.njk`.

## Cloudflare Pages

- Build command: `npm run build`
- Output directory: `_site`
