# Data Extraction Notes

Source: `reseed_v2.py`

Mapping decisions:

- Only extracted settings, pitch templates, and pricing-related seed data.
- Excluded roles/permissions/users, blog articles, audit logs, affiliates, leads, benchmarks, admin/auth items.
- Preserved stable identifiers (e.g., `slug` for pricing entities, `key` for settings).
- Settings stored as a flat key/value map for direct template access.
- Bundles modeled with `requirements` keyed by `baseRates.slug` values.
- Pitch templates preserved with `{brand_name}`, `{product_type}`, `{estimated_price}` placeholders.

Notes:

- Emoji/encoding artifacts in names were copied as-is from `reseed_v2.py`.
- `rush_fee` remains in usage rights data even though UI may surface it differently.
