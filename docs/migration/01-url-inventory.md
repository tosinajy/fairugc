# URL Inventory

Inventory (public, auth, admin, and API routes):

| Route                                                                      | Template or Response              |
| -------------------------------------------------------------------------- | --------------------------------- |
| `/`                                                                        | `templates/index.html`            |
| `/about`                                                                   | `templates/about.html`            |
| `/privacy`                                                                 | `templates/privacy.html`          |
| `/terms`                                                                   | `templates/terms.html`            |
| `/robots.txt`                                                              | text response                     |
| `/sitemap.xml`                                                             | `templates/sitemap.xml`           |
| `/resources`                                                               | `templates/resources.html`        |
| `/resources/<slug>`                                                        | `templates/article.html`          |
| `/calculate` (POST)                                                        | JSON                              |
| `/api/pitch/generate` (POST)                                               | JSON                              |
| `/api/lead` (POST)                                                         | JSON                              |
| `/api/benchmark` (POST)                                                    | JSON                              |
| `/api/track/click/<int:partner_id>`                                        | redirect                          |
| `/api/track/event` (POST)                                                  | JSON                              |
| `/login` (GET, POST)                                                       | `templates/login.html`            |
| `/logout`                                                                  | redirect                          |
| `/administer/fix-permissions-reset`                                        | HTML string                       |
| `/administer`                                                              | `templates/admin/index.html`      |
| `/administer/users`                                                        | `templates/admin/users.html`      |
| `/administer/users/add` (POST)                                             | redirect                          |
| `/administer/users/delete/<int:user_id>`                                   | redirect                          |
| `/administer/roles`                                                        | `templates/admin/roles.html`      |
| `/administer/roles/add` (POST)                                             | redirect                          |
| `/administer/roles/delete/<int:role_id>`                                   | redirect                          |
| `/administer/roles/toggle_perm` (POST)                                     | JSON                              |
| `/administer/pitches`                                                      | `templates/admin/pitches.html`    |
| `/administer/pitches/add` (POST)                                           | redirect                          |
| `/administer/pitches/update/<int:pitch_id>` (POST)                         | redirect                          |
| `/administer/pitches/delete/<int:pitch_id>`                                | redirect                          |
| `/administer/leads`                                                        | `templates/admin/leads.html`      |
| `/administer/leads/delete/<int:lead_id>`                                   | redirect                          |
| `/administer/leads/restore/<int:lead_id>`                                  | redirect                          |
| `/administer/leads/csv`                                                    | CSV response                      |
| `/administer/blog`                                                         | `templates/admin/blog.html`       |
| `/administer/blog/save` (POST)                                             | redirect                          |
| `/administer/blog/delete/<int:article_id>`                                 | redirect                          |
| `/administer/audit`                                                        | `templates/admin/audit.html`      |
| `/administer/benchmarks`                                                   | `templates/admin/benchmarks.html` |
| `/administer/affiliates`                                                   | `templates/admin/affiliates.html` |
| `/administer/affiliates/save` (POST)                                       | redirect                          |
| `/administer/affiliates/delete/<int:partner_id>`                           | redirect                          |
| `/administer/settings`                                                     | `templates/admin/settings.html`   |
| `/administer/settings/save` (POST)                                         | redirect                          |
| `/administer/pricing`                                                      | `templates/admin/pricing.html`    |
| `/administer/pricing/upload` (POST)                                        | JSON                              |
| `/administer/pricing/bulk-save` (POST)                                     | JSON                              |
| `/administer/bundles/add` (POST)                                           | redirect                          |
| `/administer/bundles/update/<int:bundle_id>` (POST)                        | redirect                          |
| `/administer/bundles/delete/<int:bundle_id>`                               | redirect                          |
| `/administer/pricing/add/<string:table_type>` (POST)                       | redirect                          |
| `/administer/pricing/update_item/<string:table_type>/<int:item_id>` (POST) | redirect                          |
| `/administer/pricing/delete/<string:table_type>/<int:item_id>`             | redirect                          |
