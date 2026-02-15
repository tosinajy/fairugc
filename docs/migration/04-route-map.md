# Flask Route Map (KEEP/DELETE)

Scope: all routes defined in `routes/` modules.

| Route | Methods | Template rendered | Data dependencies (DB tables/seed objects) | KEEP/DELETE | Notes |
| --- | --- | --- | --- | --- | --- |
| `/` | GET | `templates/index.html` | `BaseRate`, `PlatformFormat`, `NicheMultiplier`, `ComplexityMultiplier`, `ExperienceMultiplier`, `UsageRight` | KEEP | Core public pricing UI. |
| `/about` | GET | `templates/about.html` | None | KEEP | Public marketing page. |
| `/privacy` | GET | `templates/privacy.html` | None | KEEP | Public marketing page. |
| `/terms` | GET | `templates/terms.html` | None | KEEP | Public marketing page. |
| `/robots.txt` | GET | text response | None | KEEP | Public crawler config. |
| `/sitemap.xml` | GET | `templates/sitemap.xml` | `Article` (best-effort) | KEEP | Public sitemap; currently includes articles. If blog is removed, update sitemap generation. |
| `/resources` | GET | `templates/resources.html` | `Article` | DELETE | Blog resources (explicitly removed). |
| `/resources/<slug>` | GET | `templates/article.html` | `Article` | DELETE | Blog resources (explicitly removed). |
| `/calculate` | POST | JSON | `BaseRate`, `PlatformFormat`, `NicheMultiplier`, `ComplexityMultiplier`, `ExperienceMultiplier`, `UsageRight`, `BundleDiscount`, `AffiliatePartner` | KEEP | Pricing calculator API; includes affiliate recommendations (affiliates to be removed). Needs refactor. |
| `/api/pitch/generate` | POST | JSON | `PitchTemplate`, `NicheMultiplier` | KEEP | Pitch templates used by public UI. |
| `/api/lead` | POST | JSON | `Lead` | DELETE | Leads are removed. |
| `/api/benchmark` | POST | JSON | `BenchmarkSubmission` | DELETE | Crowdsourced benchmark removed. |
| `/api/track/click/<int:partner_id>` | GET | redirect | `AffiliatePartner` | DELETE | Affiliates removed. |
| `/api/track/event` | POST | JSON | `SystemSetting` | KEEP | Tracks UI events; uses settings. |
| `/login` | GET, POST | `templates/login.html` | `User` | DELETE | Login/logout removed. |
| `/logout` | GET | redirect | `User` | DELETE | Login/logout removed. |
| `/administer/fix-permissions-reset` | GET | HTML string | `Role`, `Permission`, `User` | DELETE | Admin/roles removed. |
| `/administer` | GET | `templates/admin/index.html` | `Calculation`, `Lead`, `SystemSetting` | DELETE | Admin dashboard removed. |
| `/administer/users` | GET | `templates/admin/users.html` | `User`, `Role` | DELETE | Users removed. |
| `/administer/users/add` | POST | redirect | `User` | DELETE | Users removed. |
| `/administer/users/delete/<int:user_id>` | GET | redirect | `User` | DELETE | Users removed. |
| `/administer/roles` | GET | `templates/admin/roles.html` | `Role`, `Permission` | DELETE | Roles/permissions removed. |
| `/administer/roles/add` | POST | redirect | `Role` | DELETE | Roles/permissions removed. |
| `/administer/roles/delete/<int:role_id>` | GET | redirect | `Role` | DELETE | Roles/permissions removed. |
| `/administer/roles/toggle_perm` | POST | JSON | `Role`, `Permission` | DELETE | Roles/permissions removed. |
| `/administer/pitches` | GET | `templates/admin/pitches.html` | `PitchTemplate` | DELETE | Admin removed (even though pitch templates remain). |
| `/administer/pitches/add` | POST | redirect | `PitchTemplate` | DELETE | Admin removed. |
| `/administer/pitches/update/<int:pitch_id>` | POST | redirect | `PitchTemplate` | DELETE | Admin removed. |
| `/administer/pitches/delete/<int:pitch_id>` | GET | redirect | `PitchTemplate` | DELETE | Admin removed. |
| `/administer/leads` | GET | `templates/admin/leads.html` | `Lead` | DELETE | Leads removed. |
| `/administer/leads/delete/<int:lead_id>` | GET | redirect | `Lead` | DELETE | Leads removed. |
| `/administer/leads/restore/<int:lead_id>` | GET | redirect | `Lead` | DELETE | Leads removed. |
| `/administer/leads/csv` | GET | CSV response | `Lead` | DELETE | Leads removed. |
| `/administer/blog` | GET | `templates/admin/blog.html` | `Article` | DELETE | Blog resources removed. |
| `/administer/blog/save` | POST | redirect | `Article` | DELETE | Blog resources removed. |
| `/administer/blog/delete/<int:article_id>` | GET | redirect | `Article` | DELETE | Blog resources removed. |
| `/administer/audit` | GET | `templates/admin/audit.html` | `AuditLog` | DELETE | Audit log removed. |
| `/administer/benchmarks` | GET | `templates/admin/benchmarks.html` | `BenchmarkSubmission` | DELETE | Crowdsourced benchmark removed. |
| `/administer/affiliates` | GET | `templates/admin/affiliates.html` | `AffiliatePartner` | DELETE | Affiliates removed. |
| `/administer/affiliates/save` | POST | redirect | `AffiliatePartner` | DELETE | Affiliates removed. |
| `/administer/affiliates/delete/<int:partner_id>` | GET | redirect | `AffiliatePartner` | DELETE | Affiliates removed. |
| `/administer/settings` | GET | `templates/admin/settings.html` | `SystemSetting` | DELETE | Admin removed. |
| `/administer/settings/save` | POST | redirect | `SystemSetting` | DELETE | Admin removed. |
| `/administer/pricing` | GET | `templates/admin/pricing.html` | `BaseRate`, `PlatformFormat`, `NicheMultiplier`, `ComplexityMultiplier`, `ExperienceMultiplier`, `UsageRight`, `BundleDiscount` | DELETE | Admin removed (pricing remains public only). |
| `/administer/pricing/upload` | POST | JSON | `BaseRate`, `PlatformFormat`, `NicheMultiplier`, `ComplexityMultiplier`, `ExperienceMultiplier`, `UsageRight`, `AuditLog` | DELETE | Admin removed; audit log removed. |
| `/administer/pricing/bulk-save` | POST | JSON | `BaseRate`, `PlatformFormat`, `NicheMultiplier`, `ComplexityMultiplier`, `ExperienceMultiplier`, `UsageRight` | DELETE | Admin removed. |
| `/administer/bundles/add` | POST | redirect | `BundleDiscount`, `BaseRate` | DELETE | Admin removed. |
| `/administer/bundles/update/<int:bundle_id>` | POST | redirect | `BundleDiscount`, `BaseRate` | DELETE | Admin removed. |
| `/administer/bundles/delete/<int:bundle_id>` | GET | redirect | `BundleDiscount` | DELETE | Admin removed. |
| `/administer/pricing/add/<string:table_type>` | POST | redirect | `BaseRate`, `PlatformFormat`, `NicheMultiplier`, `ComplexityMultiplier`, `ExperienceMultiplier`, `UsageRight` | DELETE | Admin removed. |
| `/administer/pricing/update_item/<string:table_type>/<int:item_id>` | POST | redirect | `BaseRate`, `PlatformFormat`, `NicheMultiplier`, `ComplexityMultiplier`, `ExperienceMultiplier`, `UsageRight` | DELETE | Admin removed. |
| `/administer/pricing/delete/<string:table_type>/<int:item_id>` | GET | redirect | `BaseRate`, `PlatformFormat`, `NicheMultiplier`, `ComplexityMultiplier`, `ExperienceMultiplier`, `UsageRight` | DELETE | Admin removed. |