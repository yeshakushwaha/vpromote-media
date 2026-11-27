# VPromote Media Blog CMS

This update adds a static HTML/CSS/JavaScript CMS backed by Supabase. Existing homepage styling and pages are retained.

## Included
- `admin/login.html`: Supabase email/password login
- `admin/dashboard.html`: content overview
- `admin/blogs.html`: article management and delete
- `admin/create-blog.html`: create/edit with a rich-text editor (H2/H3, paragraphs, bold, italic, underline, lists, quotes, links and inline image uploads), live preview, draft/publish, category, featured image upload and SEO fields
- `blog.html`: public listing and category filter
- `blog-detail.html`: public article detail
- Homepage latest-blog cards and Blogs navigation link

## Supabase configuration
The browser client uses the project's URL and `sb_publishable_` key in `assets/js/cms/supabase.js`. Publishable keys are designed for browser use. Do not add a Supabase secret/service-role key to this repository. Keep RLS enabled and review policies before production.

## Login / post-login troubleshooting
- The admin pages now query only `id`, `email`, and `role` from `profiles`. This avoids a redirect loop caused by an optional/missing `full_name` column.
- If sign-in succeeds but the profile cannot be read, run `SUPABASE-CMS-FIX.sql` in Supabase Dashboard → SQL Editor. It adds a self-read RLS policy; it does not expose other users' profiles.
- If the login message says no profile row exists, add the authenticated user's UUID to `public.profiles` with role `admin`, `editor`, or `author`. A commented SQL template is included at the bottom of `SUPABASE-CMS-FIX.sql`.
- If the dashboard loads but blog queries fail, check the `blogs` table's SELECT/INSERT/UPDATE/DELETE RLS policies separately. Do not disable RLS as a workaround.

## Before deploying
1. Confirm the SQL schema and policies from the setup process are present.
2. Confirm the `blog-images` bucket exists and the four storage policies are present.
3. In Supabase Authentication > URL Configuration, set the Site URL to the deployed website URL and add the local/dev and production redirect URLs if needed.
4. Ensure the admin user can sign in at `/admin/login.html` and its `profiles.role` is `admin`.
5. Test creating a draft, uploading an image, publishing, and opening the public article page.

## Rich-text editor notes
- Article body HTML is stored in the existing `blogs.content` TEXT column, so no database schema change is needed.
- Inline images and featured images use the existing public `blog-images` Supabase Storage bucket. The bucket and its upload policies must already be configured for authenticated CMS users.
- Public article rendering sanitizes saved HTML with DOMPurify before displaying it.
- Existing plain-text articles remain supported and continue to render as paragraphs.
- Scheduled posts can be saved with a future date, but automatic publication requires a scheduled server-side job/Edge Function and must be configured separately. Do not rely on the scheduled status alone to publish posts automatically.
- The dashboard's summary counters currently use the latest eight articles returned by the query; the full article list is available under All Blogs.
- Team member invitations/management and automatic revision snapshots are not included yet.

## Local preview
Because the pages use JavaScript ES modules, preview using a local web server rather than opening HTML files directly. For example, from this folder run `python -m http.server 8000` and visit `http://localhost:8000/admin/login.html`.
