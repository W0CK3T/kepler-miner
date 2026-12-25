# Kepler System: Colony Miner

Mobile-friendly idle planet mining game with 4 distinct worlds, clean orbital mining visuals, and a 23-node single-purchase Skill Tree.

## Files
- `index.html` — Game markup, logic, non-destructive save migration, and live update checker
- `styles.css` — Standalone CSS with dark/light theme tokens and iOS/Android safe-area insets (no CDN needed)
- `_headers` — HTTP `Cache-Control` rules for **Cloudflare Pages** / **Netlify**
- `version.json` — Version manifest checked on load & resume so players see a safe refresh banner
- `manifest.json` & `icon.svg` — PWA support ("Add to Home Screen" on iOS & Android)
- `.github/workflows/pages.yml` — Automatic GitHub Pages deploy on every push to `main`

## Recommended Free Hosting: Cloudflare Pages (via GitHub)
1. Push this folder to a GitHub repository (`main` branch).
2. Sign in to Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
3. Pick your repository and use:
   - Framework preset: **None**
   - Build command: *(leave empty)*
   - Build output directory: `/`
4. Click **Save and Deploy**. You get a permanent HTTPS URL (`https://<project>.pages.dev`).
5. Every future `git push` to `main` automatically deploys to that exact same URL—players never re-download anything.

> **Alternative (zero extra accounts):** Enable **GitHub Pages** in repo **Settings → Pages → Source: GitHub Actions**. The included `.github/workflows/pages.yml` publishes automatically to `https://<username>.github.io/<repo>/`. Note that GitHub Pages uses a fixed 10-minute HTML cache and ignores `_headers`.

## Publishing an Update Safely
1. Edit `index.html` (and `styles.css` if styling changed).
2. If you changed `styles.css`, bump `?v=1.0.0` in `index.html` (e.g., `?v=1.0.1`).
3. Bump `"version"` in `version.json` and `APP_VERSION` in `index.html` to match.
4. **Never rename `SAVE_KEY` (`kepler_system_v7`)** — add new fields inside `defaultState()` and handle changes inside `migrateSave()` so existing player saves stay intact forever.
5. Commit and push to `main`. The live URL updates automatically.
