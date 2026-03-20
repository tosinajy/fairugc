# Static Deployment Notes

This project is a static Eleventy site. There is no server runtime requirement.

## Assumptions

- Build command: `npm run build`
- Output directory: `_site`
- Node.js is the only runtime dependency

## Netlify

- Build command: `npm run build`
- Publish directory: `_site`

## Vercel

- Framework preset: Eleventy (or Other)
- Build command: `npm run build`
- Output directory: `_site`

## GitHub Pages

- Build locally or in CI using `npm run build`
- Publish `_site` contents to `gh-pages` branch (or configure Pages source accordingly)
