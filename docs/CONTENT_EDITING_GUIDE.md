# Content Editing Guide

Short, practical notes for editing the JSON data files that drive the site.

## `src/_data/settings.json`

Use this for global site text and settings (SEO, ad snippets, quote terms).

Example:

```json
{
  "site_name": "FairUGC",
  "site_title": "FairUGC | The #1 UGC & Creator Rate Calculator",
  "site_description": "Instantly calculate fair rates for UGC.",
  "show_blurred_preview": true,
  "quote_terms_payment": "50% deposit required. Balance due upon delivery."
}
```

Notes:

- Strings must be in double quotes.
- Boolean values are `true`/`false` (no quotes).

## `src/_data/csv/pricing.csv`

Controls all calculator pricing logic and dropdown options.

Example (one base rate and one usage right):

```json
{
  "baseRates": [
    {
      "slug": "video",
      "name": "UGC Video",
      "category": "video_asset",
      "description": "Single video unit",
      "base_price": 150,
      "icon_class": "fas fa-video",
      "sort_order": 1
    }
  ],
  "usageRights": [
    {
      "slug": "ads_30",
      "name": "Paid Ads (30 Days)",
      "multiplier": 0.3,
      "sort_order": 1
    }
  ]
}
```

Notes:

- Keep `slug` values stable; JS logic depends on them.
- Numbers must not be in quotes.
- Each object in a list needs commas **between** items, not after the last item.

## `src/_data/csv/pitch/templates.csv`

Controls the pitch generator defaults.

Example:

```json
{
  "templates": [
    {
      "id": "professional",
      "label": "Professional",
      "content": "Hi {brand_name},\n\nThanks for reaching out..."
    }
  ]
}
```

Notes:

- Use `\n` for line breaks.
- Keep `{brand_name}` in the content so it can be replaced.

## Common Pitfalls

- Trailing commas at the end of arrays/objects.
- Using single quotes instead of double quotes.
- Putting numbers/booleans in quotes (e.g., `"1.5"` or `"true"`).
- Changing or deleting `slug` values that are referenced in JS/HTML.
