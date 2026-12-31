# THEDIT.STUDIO — Netlify + Supabase Deployment Guide

THEDIT.STUDIO uses **Supabase Storage** (private bucket) and **Supabase PostgreSQL** for permanent, cross-device media and project persistence, with **Netlify Functions** powering `/api/*`. Local preview inside Google AI Studio automatically falls back to local storage when Supabase environment variables are not set.

## 1. Set Up Supabase (Database & Private Storage)

1. Create a new project in [Supabase](https://supabase.com/).
2. Open **SQL Editor** in your Supabase project dashboard.
3. Copy and run the entire contents of `supabase/schema.sql`.
   - Creates the tables: `studio_admin`, `studio_settings`, `studio_categories`, `studio_media`, `studio_projects`, and `studio_analytics`.
   - Enables Row Level Security (RLS) on every table with no anonymous/public access (all access flows through your server-side API).
   - Creates the private Storage bucket `thedit-private-media` (`public = false`, 150 MB file size limit).
4. Open **Project Settings → API** and note:
   - **Project URL** (`SUPABASE_URL`)
   - **service_role secret key** (`SUPABASE_SERVICE_ROLE_KEY`) — keep this strictly server-side; never prefix with `VITE_`.

## 2. Configure Netlify Environment Variables

In your Netlify site dashboard go to **Site configuration → Environment variables** and add:

| Variable | Value | Notes |
| --- | --- | --- |
| `SUPABASE_URL` | `https://<your-project>.supabase.co` | From Supabase API settings |
| `SUPABASE_SERVICE_ROLE_KEY` | `<your-service-role-key>` | **Secret** — server-side only |
| `SUPABASE_STORAGE_BUCKET` | `thedit-private-media` | Matches `supabase/schema.sql` |
| `ADMIN_USERNAME` | `<your-admin-username>` | Admin dashboard login username |
| `ADMIN_PASSWORD` | `<strong-password>` | **Secret** — admin dashboard login password |
| `SESSION_SECRET` | `<random-64-char-hex>` | Optional; recommended for stable signing tokens across serverless instances |

Generate a strong `SESSION_SECRET` locally with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## 3. Deploy to Netlify

1. Push this repository to GitHub (or connect it in Netlify).
2. Netlify will automatically detect `netlify.toml`:
   - Build command: `npm run build:web`
   - Publish directory: `dist`
   - Functions directory: `netlify/functions`
   - Native image watermarking module `sharp` is bundled as an external node module.
   - `/api/*` requests proxy to `/.netlify/functions/api/:splat`.
   - All other routes fall back to `index.html` for React Router.
3. Trigger a deploy and wait for the build to complete.

## 4. Migrate Existing Local Files (Optional)

If you have existing projects and media in `data/studio.json` and `private_storage/`:

- **Option A — CLI (recommended for deploying from your local machine):**
  Set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPABASE_STORAGE_BUCKET=thedit-private-media` in your shell, then run:
  ```bash
  npm run migrate:supabase
  ```
  The script uploads original videos (untouched with original stereo audio) and images plus watermarked previews, skips items already in Supabase, and reports any missing files honestly.

- **Option B — Admin Dashboard:**
  If local files are present on the server runtime, sign in to `/admin/login`, open **Overview**, and click **Migrate Local Files**. Missing files are flagged in the **Projects** tab so you can re-upload the originals directly.

## 5. Verify After Deployment

1. Visit your live Netlify URL and confirm the portfolio loads without requiring visitor login.
2. Sign in at `/admin/login` using your `ADMIN_USERNAME` and `ADMIN_PASSWORD`.
3. Confirm **Overview** displays **Permanent Cloud Storage — Supabase (thedit-private-media)**.
4. Upload an image and an MP4 video with audio:
   - Browser uploads directly to Supabase via a signed URL (bypassing Netlify's 6 MB function body limit).
   - Live upload progress (`0% → 100%`) completes and confirms storage before showing success.
   - Refresh the page and open the project on a phone/second device to verify media persists and videos play with audio and seeking.

## Notes on Verification & Limitations

- Local development preview inside AI Studio uses local disk storage when Supabase credentials are absent.
- Live Netlify Functions execution (including `sharp` native binary compatibility and real Supabase signed URL uploads/streaming) should be verified directly on your deployed Netlify URL once your Supabase environment variables are configured.
