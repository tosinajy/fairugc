# Removal Report

## Deleted Files

- `auth_utils.py`
- `reset_admin.py`
- `routes/admin.py`
- `routes/admin_pricing.py`
- `routes/auth.py`
- `templates/login.html`
- `templates/resources.html`
- `templates/article.html`
- `templates/admin/` (entire directory)

## Remaining Public Pages/Endpoints

- `/` (home/calculator)
- `/about`
- `/privacy`
- `/terms`
- `/robots.txt`
- `/sitemap.xml`
- `/calculate` (POST API)
- `/api/pitch/generate` (POST API)
- `/api/track/event` (POST API)

## Intentionally Retained Shared Utilities

- Pricing engine logic in `routes/public.py`
- Rate calculation schemas in `schemas.py`
- Shared pricing/models in `models.py`
- Rate limiting via `flask-limiter` in `extensions.py`
