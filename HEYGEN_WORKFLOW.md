# HeyGen Product Video Workflow

Dedicated path when D-ID is unavailable or when you want the HeyGen avatar + realistic b-roll style.

## Workflow

**File:** `.github/workflows/heygen-product-video.yml`

**Trigger:** Manual (`workflow_dispatch`)

**What it does:**
1. Checks out the repo
2. Authenticates to Google Cloud (for Secret Manager)
3. Runs `npm run one:video` (`scripts/one-good-video.ts`)
4. Generates a script with OpenAI
5. Builds a 3-scene HeyGen payload using:
   - Product image (if present in the sheet)
   - Pexels portrait b-roll (lawn, soil, application, recovery)
   - HeyGen avatar + voice
6. Polls until the video is ready and prints the URL

## Requirements

Secrets (GitHub secrets or Google Secret Manager):
- `HEYGEN_API_KEY`
- `HEYGEN_DEFAULT_AVATAR` (optional)
- `HEYGEN_DEFAULT_VOICE` (optional)
- `OPENAI_API_KEY`
- `PEXELS_API_KEY` (recommended for realistic b-roll)
- Google credentials for Secret Manager / sheet access

## How to run

1. Go to **Actions → HeyGen Product Video → Run workflow**
2. Optionally set a custom CSV URL or enable dry run
3. Watch the logs for the final HeyGen video URL

## Style notes

The visual direction in `src/heygen-adapter.ts` and the seed bank favor:
- Realistic outdoor lawn / garden / soil footage
- Problem → application → root/soil close-up → healthier result
- Product bottle visible
- No green-screen or blank backgrounds

This matches the more realistic outdoor clips generated earlier.

## Fallback

If HeyGen is unavailable, the main `sheet-row-posting.yml` workflow still uses the FFmpeg b-roll compositor path (no D-ID or HeyGen required).
