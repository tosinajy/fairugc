# UI Parity Checklist

Pages migrated from Flask to Eleventy:

- [x] `/` -> `src/index.njk`
- [x] `/about` -> `src/about/index.njk`
- [x] `/privacy` -> `src/privacy/index.njk`
- [x] `/terms` -> `src/terms/index.njk`

Shared templates/partials:

- [x] Base layout -> `src/_includes/layouts/base.njk`
- [x] Nav -> `src/_includes/partials/nav.njk`
- [x] Footer -> `src/_includes/partials/footer.njk`
- [x] Home details -> `src/_includes/partials/home_details.njk`

TODOs for dynamic data:

- [ ] Provide `site.url` for canonical/OG URLs.
- [ ] Provide `sys_settings` data (ads, analytics, quote terms, blur preview).
- [ ] Provide pricing data arrays (`base_rates`, `platforms`, `complexities`, `niches`, `experiences`, `usage_rights`).
