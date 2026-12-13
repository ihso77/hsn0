# HSN — Premium FROM Streaming Platform

A Netflix-inspired, premium streaming platform dedicated exclusively to the TV series **FROM**, built with Next.js App Router, TypeScript, Tailwind CSS, Framer Motion, Supabase, and Cloudflare R2.

Arabic (RTL) is the default language; English is supported.

## Tech Stack

- **Framework:** Next.js 16 (App Router), TypeScript
- **Styling:** Tailwind CSS v4, Framer Motion
- **Icons:** Lucide React
- **Auth & Database:** Supabase (Auth + PostgreSQL, Row Level Security)
- **Video Storage:** Cloudflare R2 (S3-compatible, AWS SDK v3)
- **Media Analysis:** FFmpeg / FFprobe (local file scanning, metadata, intro/recap detection)
- **Player:** HTML5 Video (HTTP Range Requests via signed R2 URLs)

## Project Structure

```
app/                    # Next.js App Router pages
  page.tsx              # /          Homepage (cinematic hero + continue watching)
  from/page.tsx         # /from      FROM series overview
  from/season/[season]/ # /from/season/4  Season episodes
  watch/[episodeId]/    # /watch/[id]  Video player
  login/page.tsx        # /login
  register/page.tsx     # /register
  profile/page.tsx      # /profile
  continue-watching/    # /continue-watching
components/             # UI primitives, player, nav, carousels
lib/
  supabase/             # Supabase server & browser clients
  r2.ts                 # Cloudflare R2 S3 client + signed URLs
  queries.ts            # Server-side data access
  utils.ts              # Helpers (duration, bytes, completion)
  media/                # Media scanning & analysis
    parse.ts            # Filename parser (SxxEyy)
    scan.ts             # Recursive scan + duplicate detection
    ffprobe.ts          # Metadata extraction
    sha.ts              # Streaming SHA-256
    markers.ts          # Intro/recap detection
scripts/                # CLI scripts
  media-scan.ts         # npm run media:scan
  media-upload.ts       # npm run media:upload
  media-markers.ts      # npm run media:markers
supabase/migrations/    # SQL schema
tests/                  # Vitest tests
.env.example            # Environment variables template
```

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Environment variables

Copy `.env.example` to `.env.local` and fill in your values:

```bash
cp .env.example .env.local
```

**Never commit `.env.local`.**

Required variables:

| Variable | Description |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon (public) key |
| `NEXT_PUBLIC_SITE_URL` | (Recommended) public site URL for metadata; defaults to the Vercel deployment URL on Vercel |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key used to read private video metadata and sign playback URLs; never expose it to the browser |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare account ID |
| `R2_ACCESS_KEY_ID` | R2 access key |
| `R2_SECRET_ACCESS_KEY` | R2 secret key |
| `R2_BUCKET_NAME` | R2 bucket name (e.g. `hsn-videos`) |
| `R2_ENDPOINT` | `https://<account-id>.r2.cloudflarestorage.com` |
| `TMDB_API_KEY` | (Optional) TMDB API key for metadata |

### 3. Create the Supabase project

1. Create a project at [supabase.com](https://supabase.com).
2. Go to **Authentication → Sign In / Providers → Email** and **disable Confirm Email** (so users sign in immediately after registration, no OTP).
3. Run the migration in your Supabase SQL Editor:

```bash
# Or paste the contents of this file into the SQL Editor
cat supabase/migrations/001_initial.sql
```

This creates: `profiles`, `series`, `seasons`, `episodes`, `video_assets`, `watch_progress`, `episode_markers` with RLS enabled.

### 4. Create the R2 bucket

1. In the Cloudflare dashboard, create an **R2 bucket** (e.g. `your-media-bucket`). Keep it **private** (not public).
2. Create R2 API credentials (Access Key ID + Secret Access Key).
3. Get your Account ID and endpoint: `https://<account-id>.r2.cloudflarestorage.com`.
4. Configure **CORS** on the bucket (required for browser video playback + range requests):

```json
[
  {
    "AllowedOrigins": ["https://your-domain.com", "https://your-project.vercel.app", "http://localhost:3001"],
    "AllowedMethods": ["GET", "HEAD"],
    "AllowedHeaders": ["Range", "Content-Range"],
    "ExposeHeaders": ["Accept-Ranges", "Content-Range", "Content-Length"],
    "MaxAgeSeconds": 3600
  }
]
```

### 5. Scan your local videos

Your videos live in `%USERPROFILE%\Downloads\hsn`. The scanner walks all subdirectories:

```bash
npm run media:scan
```

It produces a detailed JSON report (`media/scan-report.json`) showing:
- Recognized episodes (season + episode parsed from filename)
- Duration, resolution, codecs, file size
- Unrecognized filenames
- Duplicates (by SHA-256)

Original files are **never renamed, moved, or deleted**.

### 6. Upload videos to R2

```bash
npm run media:upload
```

Before uploading, a summary is printed and you must confirm explicitly (or set `CONFIRM_UPLOAD=1` to skip the prompt).

- Uses streaming multipart uploads (8 MB parts, concurrency 3) — **never loads whole files into RAM**.
- Shows progress: current filename, uploaded bytes, percentage, errors.
- Persists resume state (`media/upload-state.json`) so interrupted large uploads resume.
- Object keys organized as `from/season-04/s04e01.mp4`.
- Loads R2 and Supabase credentials from `.env.local`; do not put credentials in `run-upload.bat`.
- Uploading a file to R2 does not add it to the site's catalogue. The uploader also registers episode and video metadata in Supabase. If a previous run says `supabase_not_configured`, run `npm run media:upload` again; verified R2 objects are skipped while metadata registration is retried.

If the videos are already in R2 and `media/registration-data.json` has their metadata, run `npm run media:register` to register them in Supabase without uploading or accessing R2.

### 7. (Optional) Intro/Recap detection

```bash
npm run media:markers
```

Analyzes local episodes with ffmpeg/ffprobe and writes suggested timestamp ranges to `media/markers/from/s04eXX.json`. Results are heuristic, include confidence scores, and flag uncertain detections for review. You may correct timestamps by editing these JSON files.

### 8. Run the application

```bash
npm run dev
```

Open [http://localhost:3001](http://localhost:3001).

Browsing is available to guests. Sign up / log in to sync watch progress to Supabase.

### 9. Build & Deploy

```bash
npm run build
npm start
```

**Deploy to Vercel:** connect the Git repository and use the detected Next.js settings (`npm run build`). Add the Supabase URL and publishable key, service-role key, and all R2 settings in the Vercel project environment variables for every environment that needs them. Set `NEXT_PUBLIC_SITE_URL` to the production domain; if omitted, the app uses Vercel's deployment URL. Add the production and any preview origins to the R2 bucket CORS allowlist. R2 credentials and the Supabase service-role key must **only** be set in server-side environment variables (never in `NEXT_PUBLIC_*`).

## Key Features

- **Authentication:** Register (display name, email, password), login, logout, persistent sessions. Immediate sign-in after registration (no email confirmation).
- **Continue Watching:** Playback position saved every ~10s, on pause, on end, and on tab change. Authenticated users sync to Supabase; guests use `localStorage`. Merges intelligently on sign-in.
- **Video Player:** Play/pause, seek, volume, fullscreen, playback speed, subtitles, next/previous episode, resume-from-position, **Skip Intro** and **Skip Recap** buttons (Arabic labels) that appear only during detected segments.
- **Local Importer:** Recursive scan, robust `SxxEyy` filename parsing, SHA-256 duplicate detection, streaming multipart R2 upload with resume.

## Testing

```bash
npm test
```

Covers filename parsing, season ordering, progress merge logic, and duration/timestamp calculations.

## Credentials Checklist (supply these)

1. Supabase: Project URL, Anon key, (service role key — server only).
2. Disable email confirmation in Supabase Auth settings.
3. Cloudflare R2: Account ID, Access Key ID, Secret Access Key, Bucket name, Endpoint.
4. R2 CORS configured for your domain.
5. (Optional) TMDB API key.

## Notes

- Arabic is the default (RTL). Use the language toggle / browser preference for English.
- No administration dashboard is included, per project requirements.
- R2 secrets are never exposed to the browser; video playback uses short-lived server-generated signed URLs.
