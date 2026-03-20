# Data Schema

## settings.json

Type: object (flat key/value map)
Purpose: system-level copy/settings used by public UI.
Keys:

- `ad_code_top` (string)
- `ad_code_bottom` (string)
- `analytics_code` (string)
- `quote_terms_revisions` (string)
- `quote_terms_payment` (string)
- `quote_terms_rights` (string)

## pitchTemplates.json

Type: array of objects
Fields:

- `name` (string)
- `mood` (string: `professional` | `casual` | `bold`)
- `content` (string with `{brand_name}`, `{product_type}`, `{estimated_price}` placeholders)

## pricing.json

Type: object with lists
Top-level keys:

- `baseRates` (array)
- `platformFormats` (array)
- `niches` (array)
- `complexities` (array)
- `experiences` (array)
- `usageRights` (array)
- `bundles` (array)

Common fields:

- `slug` (string, stable ID)
- `name` (string)
- `multiplier` (number, where applicable)
- `sort_order` (number, where applicable)

baseRates fields:

- `slug`, `name`, `category`, `description`, `base_price`, `icon_class`, `sort_order`

platformFormats fields:

- `slug`, `name`, `multiplier`, `icon_class`, `sort_order`

niches fields:

- `slug`, `name`, `multiplier`, `logic_note`, `sort_order`

complexities fields:

- `slug`, `name`, `multiplier`, `sort_order`

experiences fields:

- `slug`, `name`, `years_range`, `multiplier`, `description`, `sort_order`

usageRights fields:

- `slug`, `name`, `multiplier`, `sort_order`, optional `is_premium` (boolean)

bundles fields:

- `name`, `requirements` (object keyed by `baseRates.slug`), `discount_percent` (number), `is_active` (boolean)
