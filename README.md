# Kartik Latthe — Portfolio

Static, zero-dependency portfolio featuring interactive Three.js / Canvas / SVG engineering visualizations, an asymmetric 3D parallax project exhibition, a 3D fanned certificate deck with fullscreen FLIP inspection, and standalone project case studies.

## Local Preview

```sh
python3 -m http.server 4173 --bind 127.0.0.1
```

Open <http://127.0.0.1:4173/> in your browser (all assets, fonts, and libraries are self-hosted locally).

## Updating Content (Projects & Credentials)

Both sections are maintained from clean JSON catalogs in `assets/data/` and synced directly into static HTML inside `index.html`:

- **Projects:** Edit `assets/data/projects.json` (add/remove/reorder entries, edit summaries, stack tags, links, or themes). Each new entry automatically inherits alternating asymmetric layout rules from `styles.css` and dynamic route-transition styling.
- **Credentials / Certificates:** Edit `assets/data/certificates.json` (add `.webp` certificate files under `assets/certs/`, metadata, and verification URLs). The 3D card stack, tab strip (`01`..`0N`), ledger, and fullscreen viewer scale dynamically with array length.
- **Apply changes to `index.html`:**

```sh
node scripts/sync-content.mjs
node scripts/sync-content.mjs --check
```

## Production Deployment

The repository deploys directly to any static host (Cloudflare Pages, Netlify, Vercel, GitHub Pages, or S3) with no build runtime required.

Included deployment artifacts:
- `_headers` — Long-lived immutable caching for self-hosted `.woff2` fonts, `.webp` images, and vendored libraries, plus security headers.
- `404.html` — Styled editorial fallback route.
- `robots.txt` — Crawler directive.
- `.gitignore` — Excludes local dev/inspection folders (`.impeccable/`).
