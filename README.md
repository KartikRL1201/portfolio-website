# Kartik Latthe — Portfolio

**Live Site:** [kartiklatthe.vercel.app](https://kartiklatthe.vercel.app/)

Personal engineering portfolio and interactive project showcase for Kartik Latthe — Computer Science student in Bengaluru focused on backend engineering, APIs, and machine learning.

Built as a static, dependency-free web application with all fonts, styles, and motion libraries self-hosted for instant loads and consistent rendering.

## Highlights

- **Hero & Masthead Navigation:** Adaptive contrast header (`cover`, `light`, `dark`), expanding navigation index with reduced-motion toggle, and scroll-linked orbital parallax.
- **Notebook & 3D `KL` Mark:** Sticky architectural spread paired with a custom-extruded interactive WebGL monogram (`assets/motion/kl-stamp.js`) synced to study, stack, and DSA practice sheets.
- **Selected Work Exhibition:** Asymmetric 3D parallax showcases with continuous pointer reactivity across standalone case studies (`projects/`):
  - **TerraSentinel** — Geospatial landslide susceptibility pipeline & interactive relief terrain (`FastAPI`, `XGBoost`, `PostGIS`)
  - **IntelliType** — Bayesian touchscreen key decoder (`Python`, `NumPy`, `Trie`)
  - **College Admission System** — Concurrency-safe admissions workflow backed by ACID MySQL triggers (`React`, `Express`, `MySQL`)
- **Credentials Deck:** 3D fanned certificate stack driven by structured data (`assets/data/certificates.json`), keyboard navigation, and FLIP fullscreen viewer (`assets/motion/certificates.js`).
- **Performance & Accessibility:** Unified adaptive smooth scroll (`Lenis` + `GSAP`), IntersectionObserver-gated animations, self-hosted `.woff2` typography (`Bricolage Grotesque`, `Onest`, `JetBrains Mono`), full keyboard focus parity, and `prefers-reduced-motion` support.

## Project Structure

```text
.
├── index.html                   # Main portfolio entry & synced sections
├── styles.css                   # Core layout, design tokens & responsive rules
├── portfolio.js                 # Navigation index, tab sync & clipboard interactions
├── projects/                    # Standalone interactive case study pages
│   ├── terrasentinel.html
│   ├── intellitype.html
│   └── admissions.html
├── assets/
│   ├── data/                    # JSON catalogs for projects & certificates
│   ├── motion/                  # GSAP scroll choreography, WebGL & FLIP viewers
│   ├── vendor/                  # Vendored GSAP, Lenis & custom Three.js subset
│   ├── fonts/                   # Self-hosted .woff2 fonts & OFL licenses
│   └── certs/                   # Certificate scans (.webp)
├── scripts/
│   └── sync-content.mjs         # Deterministic JSON -> HTML catalog sync
├── 404.html                     # Custom not-found page
├── robots.txt                   # Search engine crawl configuration
└── _headers                     # Static security & cache headers (Cloudflare / Netlify)
```

## Local Development & Content Updates

Preview locally from the repository root:

```sh
python3 -m http.server 4173 --bind 127.0.0.1
```

To preview the current branch on a phone, connect both devices to the same Wi-Fi and run this from the repository root:

```sh
python3 -m http.server 4173 --bind 0.0.0.0
```

Open `http://<computer-wifi-IP>:4173/` on the phone (on Linux, `ip -brief -4 addr` lists the addresses). At the top of the page, swipe up to open the 3D workstation. Try rotating partway through, scrolling back, and tapping **Skip intro**. With reduced motion enabled or WebGL unavailable, the portrait appears directly. Stop the server with `Ctrl+C`.

Projects (`assets/data/projects.json`) and credentials (`assets/data/certificates.json`) sync directly into `index.html` with zero runtime overhead:

```sh
node scripts/sync-content.mjs          # Apply JSON changes to index.html
node scripts/sync-content.mjs --check  # Verify HTML matches JSON catalogs
```

## Links

- **Portfolio:** [kartiklatthe.vercel.app](https://kartiklatthe.vercel.app/)
- **GitHub:** [github.com/KartikRL1201](https://github.com/KartikRL1201)
- **LinkedIn:** [linkedin.com/in/kartik-latthe-02568632b](https://www.linkedin.com/in/kartik-latthe-02568632b/)
- **LeetCode:** [leetcode.com/u/KartikRL1201](https://leetcode.com/u/KartikRL1201/)
- **Email:** [kartiklatthe9@gmail.com](mailto:kartiklatthe9@gmail.com)
