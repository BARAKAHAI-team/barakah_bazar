# Barakah Bazaar Journal with Cloudinary

This release installs the Journal on the original store. Use only the files in this release. There is one database migration and no earlier Journal setup to run.

- **Readers** can open `/journal` to browse blog posts and industry news, search, filter by category or tag, read articles and share links. Signed-in customers can submit comments for review.
- **Editors** can open `/admin/journal` to write articles, insert photos directly from their device, preview drafts, schedule publication, manage categories and tags, and moderate comments.
- **Cloudinary** stores all new Journal image files under `barakah_journal`. Supabase stores articles, comments, topics and image references. Product, category and banner uploads keep their existing configuration.

## 1. Apply the update to your Git clone

Use the installer if your goal is to push a branch to your existing repository. Keep the ZIP as a complete source copy. You only need one installation method.

1. Keep your existing working `.env.local` in the project root. Do not replace it with a copy containing blank keys.
2. Save `apply-barakah-journal-cloudinary.cjs` one directory **above** the clone. For example, if the clone is `C:\Projects\barakah_bazar`, save the script in `C:\Projects`.
3. Stop any local dev server. Open the clone in your terminal, in the directory containing `package.json`. Use Git and Node.js 22 or 24 with npm. Review your current branch and working tree.

```sh
git status --short
git branch --show-current
git remote -v
node ../apply-barakah-journal-cloudinary.cjs --check
```

Start from your usual base branch. Commit or safely set aside unrelated changes before proceeding. The check compares the paths to be updated with the supplied snapshot and the final code. It does not write files.

```sh
node ../apply-barakah-journal-cloudinary.cjs --branch feature/journal-cloudinary --stage
git branch --show-current
git diff --cached --stat
npm ci
```

The installer creates and checks out the new branch from your current commit, updates the source, includes the SQL and tests, and stages the affected files. It leaves your environment file alone. These commands do not commit, push, access Cloudinary or run SQL. Running the same installer twice on the same branch skips files already up to date.

If that branch already exists somewhere else, choose a fresh branch name and use that name throughout. If the check reports a conflict, it lists the paths and stops before applying files. Preserve your edits and compare those paths with the ZIP. The supplied source snapshot is `958b88a6de2ee62bd02619b549e4ed8c60646408`. If that commit is available locally, you can apply the installer in a separate worktree created with `git worktree add --detach ../barakah-journal-work 958b88a6de2ee62bd02619b549e4ed8c60646408` and review the result before merging.

**ZIP option.** Extract `Barakah-Bazaar-Journal-Cloudinary.zip`, open the inner project directory, supply your store's local environment privately and run `npm ci`. Continue with steps 2–5. The ZIP contains the full source and public assets, excluding Git history, dependencies, credentials and generated build output. Use the clone method for step 6.

## 2. Check your existing environment

No new environment variable or upload preset is required. Check the real values locally and in your deployment settings. Keep the server secrets off the client and out of Git.

| Existing variable | How the Journal uses it |
| --- | --- |
| `CLOUDINARY_CLOUD_NAME` | The Cloudinary account for uploads. Set it to the same cloud name already used by the shop. |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | Public cloud name and fallback if the server name is absent. |
| `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Server credentials used to sign image uploads. Both must be populated. |
| `CLOUDINARY_UPLOAD_PRESET` | Leave `barakah_products` unchanged. Journal uploads use their own signed parameters. |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Existing store project and public key. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only access to Journal database functions. |
| `OTP_HMAC_SECRET` | A stable, private secret for the existing OTP flow and signed Journal session. |
| `ADMIN_PHONE_NUMBERS` | Existing comma-separated administrator numbers in +91 format. Admin profiles are also supported. |
| `NEXT_PUBLIC_SITE_URL` | Use the actual local origin for local testing, for example `http://localhost:3000`. Keep `https://www.barakahbazaar.in` for production. |

Keep the rest of your existing SMS, payment and delivery settings. Keep `DEV_OTP_MODE=false` in production. Restart the local server after changing environment values. Redeploy after changing hosted values.

## 3. Run the single Supabase migration

Use the existing Barakah Bazaar project. Check the selected environment and take a backup before a production release. If you have staging, test there first.

1. Verify the store already has `public.profiles` with `id` (UUID), `phone` and `role`. The new storefront route reserves the collection slug `journal`, so check this slug is available.
2. In **Supabase Dashboard → SQL Editor → New query**, paste the entire contents of `supabase/migrations/20270102000001_journal_cloudinary.sql`. The separately supplied SQL file is identical.
3. Click **Run** once. The migration runs in a transaction. It creates only Journal tables, indexes, a view, restricted functions and starter categories. It leaves the existing store tables and storage buckets alone. Skip the base setup, old SQL and seed scripts.
4. Check **Table Editor** for `journal_posts`, `journal_categories`, `journal_tags`, `journal_media`, `journal_post_media`, `journal_post_tags`, `journal_comments` and `journal_audit`. The starter categories are Bridal collections, Barakah Naturals and Coconut oil. There are no sample articles.

If your team uses automated migrations, deploy this same migration through that process once instead of also running it manually. A manual SQL Editor run does not record a Supabase CLI migration. Coordinate migration history before using both tools. No Supabase Storage setup is needed for the Journal.

## 4. Build and test locally

```sh
npm run typecheck
npm test
npm run build
npm run dev
```

Open [the local Journal](http://localhost:3000/journal) and [the admin editor](http://localhost:3000/admin/journal). The build uses the store's existing Google fonts. After installation, sign out and sign back in through OTP with an admin account. The sign-in sets an additional HTTP-only Journal cookie. A real Supabase profile is required for writes.

## 5. Test an article and both photo types

1. In **Admin → Journal → Articles → New article**, enter a title, author, summary and category. Choose **Blog** or **Industry news**. The slug follows the title until you edit it. Keep published slugs stable. You can create categories and tags inline.
2. Choose **Add cover**, select a file from your device, add alternative text and click **Use as cover**. Place the cursor in the article, choose **Article image**, select a second photo, add alternative text and click **Insert image**. Edit captions and widths as needed. No prior upload step is needed.
3. Open **Preview** and save a draft. Verify both images appear under `barakah_journal` in the Cloudinary Media Library. In Supabase, `journal_media.url` should start with `https://res.cloudinary.com/`. The `object_key` is a Cloudinary public ID. Neither field contains the image bytes.
4. Confirm the draft stays hidden when signed out. On staging, publish it and open the public article in a private window. Check the cover, inline photo, article link, search, category and tags. The homepage shows up to three stories once content is live. Its normal refresh interval is 60 seconds.
5. For a future release select **Scheduled** and a future date and time in IST. Publication uses the database clock when a page is requested. No cron job is needed. To hide a story again, return it to draft.
6. Submit a comment as a customer. Approve it under **Admin → Journal → Comments** and verify it appears publicly. Unapproved comments stay hidden. Check a collection, a product, the cart and your normal test checkout before release.

**Photo limits.** The picker accepts JPEG, PNG and WebP files up to 6 MB and 32 megapixels. Larger files within that limit are resized in the browser when needed. The server validates the image, strips metadata and creates a WebP up to 2,400 pixels on its longest edge. Cloudinary serves responsive variants. If a transformation is restricted, the reader retries the original WebP. Upload errors appear in the editor without saving an invalid URL.

**Privacy and retention.** Cloudinary delivery URLs are public to anyone who has them, even for an unpublished article. Only insert photos suitable for public use. Removing an image or deleting an article leaves the Cloudinary file in place to protect other references. A cancelled draft or failed database registration can also leave an unused file. Confirm the public ID is unused and no editor is working with it before any manual cleanup.

## 6. Commit and push the feature branch

Stop the development server with Ctrl+C. Check that the active branch is `feature/journal-cloudinary`. Review staged changes and ensure no environment files or unrelated work appear. The installer has already staged the intended files.

```sh
git branch --show-current
git status --short
git diff --cached --check
git diff --cached --stat
git commit -m "Add Barakah Journal with admin publishing and Cloudinary photos"
git push -u origin feature/journal-cloudinary
```

Open a pull request from `feature/journal-cloudinary` into your usual base branch. Apply the migration once in each target environment before deploying the new application. A Git push by itself does not execute SQL. If you need to roll back the application, redeploy the previous version and leave the Journal data and Cloudinary assets intact for recovery.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Journal unavailable | Verify the migration ran on the same Supabase project used by the server. Check the service role key and restart. |
| Sign-in prompt or access denied | Sign out and back in with an authorized OTP login. Confirm the profile, phone allowlist or admin role and the shared OTP secret. |
| Upload rejected | Check the server cloud name, key and secret belong to the same Cloudinary account. Check size, supported image type and permissions. |
| Article changed in another session | Copy any unsaved edits before reloading. The version check protects a newer save. |
| Branch preflight conflict | Keep your edits, review the named files against the ZIP and start from the matching source revision if necessary. |
