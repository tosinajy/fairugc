# Implementation Notes

## Repo Discovery

- Pricing logic
  - Pure math module: `static/js/lib/calc/pricing.js` (`calculateQuote`)
  - UI orchestration/wiring: `static/js/app-logic.js` (`calculateLocal`, `buildScenarioQuote`, UI update flow)
- CSV pricing config
  - `src/_data/csv/pricing.csv`
  - loader: `src/_data/pricing.js`
- Pitch templates
  - Tone + pushback variants: `src/_data/csv/pitch/templates.csv`
  - loaders: `src/_data/pitchTemplates.js`, `src/_data/pushbackTemplates.js`
  - Deterministic generator: `static/js/lib/pitch/generator.js`
- PDF generation
  - Active path: `FairUGC.logic.generatePDFV2()` in `static/js/app-logic.js`
  - terms source: `src/_data/pdfTerms.json` via `src/_data/pdfTerms.js`

## Refactor Summary

- Centralized quote math into `calculateQuote(inputs, config)` in `static/js/lib/calc/pricing.js`.
- Preserved calculator behavior and output shape used by UI:
  - pricing output: `min_price`, `max_price`, `breakdown`
  - module output: `total`, `baseRate`, `multipliers`, `lineItems`, `warnings`
- Removed dead code:
  - deleted unreachable legacy `generatePDF` implementation, retained a thin alias that delegates to `generatePDFV2`
  - removed unused endpoint stub `src/api/pitch/generate.njk`
- Kept all deterministic features in local code and JSON (no AI/API dependency for pitch generation).

## Test Coverage

Test framework: Vitest (`npm test`).

- `tests/calculateQuote.unit.test.js`
  - base rate integrity
  - experience multiplier
  - usage multiplier
  - rush fee math
  - compound multiplier behavior
  - floor/cap guardrails
  - invalid input guardrails
- `tests/quote-fixtures.test.js`
  - golden fixture validation from `tests/fixtures/quote-cases.json`
  - validates totals and expected line items for stable regression checks
- `tests/pitch-snapshots.test.js`
  - snapshots for pitch output by tone
  - snapshots for pushback replies by scenario

## SEO Architecture

- pSEO data sources:
  - `src/_data/pseoPages.js`
- Aggregation:
  - `src/_data/pseoPages.js` merges all page records
- Generation:
  - `src/pseo.njk` uses Eleventy pagination over `pseoPages`
  - `.eleventy.js` exposes `collections.pseo` for listing pages
- Metadata and indexing:
  - canonical tags from layout/per-page front matter
  - `src/sitemap.xml.njk`
  - `src/robots.txt.njk`
  - Open Graph + Twitter cards in `src/_includes/layouts/base.njk`
  - JSON-LD:
    - SoftwareApplication + HowTo on calculator page (`src/index.njk`)
    - FAQPage + HowTo on pSEO pages (`src/pseo.njk`)
