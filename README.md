# Kartik Latthe — Portfolio

**Live Site:** [kartiklatthe.vercel.app](https://kartiklatthe.vercel.app/)

Personal engineering portfolio and interactive project showcase for Kartik Latthe — Computer Science student in Bengaluru focused on backend engineering, APIs, and machine learning.

Built as a static, dependency-free web application with all fonts, styles, and motion libraries self-hosted for instant loads and consistent rendering.

## Experience

The portfolio opens on Kartik’s portrait and work, followed by Profile, Credentials and Contact. Scroll or swipe to open the live 3D laptop. Scroll back to reverse the camera or use **Skip intro** to jump to the portrait. The portfolio starts at the portrait if motion is off or WebGL is unavailable.

Open a project title to follow its illustration into the working demo. Use **Selected work** to return to that project.

The [overhaul plan](docs/phase-1.md) tracks the design decisions, interaction rules and next steps. The site uses the same content on phones and desktops. Find **Motion** in **Index** to change the system default.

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
│   ├── cover.css                # Opening composition, orbital artwork and transitions
│   ├── data/                    # JSON catalogs for projects & certificates
│   ├── motion/                  # GSAP scroll choreography, WebGL & FLIP viewers
│   ├── vendor/                  # Vendored GSAP, Lenis & custom Three.js subset
│   ├── fonts/                   # Self-hosted .woff2 fonts & OFL licenses
│   └── certs/                   # Certificate scans (.webp)
├── scripts/
│   ├── build-bundles.mjs        # Minify and validate versioned JS and CSS
│   └── sync-content.mjs         # Deterministic JSON -> HTML catalog sync
├── 404.html                     # Custom not-found page
├── robots.txt                   # Search engine crawl configuration
└── _headers                     # Static security & cache headers (Cloudflare / Netlify)
```

## Local Development & Content Updates

Use Node.js and Python 3. All browser libraries are vendored.

```sh
npm run build
npm run check
npm run preview
```

Visit [the local preview](http://127.0.0.1:4173/). Rebuild after editing source or catalogs. The HTML pages reference versioned bundles. The check command compares both catalog output and minified bundles without changing files. When releasing new bundles, update the version in `scripts/build-bundles.mjs` and the HTML references together because the hosting headers cache versioned URLs for a year.

### Add or reorder a project

1. Add a record to `assets/data/projects.json`. Supply a unique slug, title, domain, summary, tools, caseStudyUrl, githubUrl, image, width, height and alt. A plain illustration works. The existing three custom illustrations have optional interactive captions in `scripts/sync-content.mjs`. Theme colors and curtainSub are optional. For a custom social preview, set shareImage to a local 1200 × 630 JPEG under assets/share. It defaults to the portfolio preview.
2. For a local case study, add the page under `projects/`. Keep the `data-arrival` script, the body’s `data-case`, the links’ `data-return-slug` attributes and the `SHARE` and `NEXT` comment pairs. The build fills these from the catalog. Put the demo inside `.cs-stage-visual` for the artwork transition. Write the project’s own title, description, narrative and demo in that page.
3. Run the build and check commands. Catalog order sets the work list, search results, case numbers and next links. The final case returns to the portfolio.

### Add a certificate

Add the image under `assets/certs/` and one object to `assets/data/certificates.json`. Include a unique id, title, issuedDetail, credentialId, skills, image, width, height and alt. Supply merit only for additional information and verifyUrl only for an actual verification page. Rebuild and check the new tab and full-screen viewer. Avoid hand edits inside generated comment pairs.

## Links

- **Portfolio:** [kartiklatthe.vercel.app](https://kartiklatthe.vercel.app/)
- **GitHub:** [github.com/KartikRL1201](https://github.com/KartikRL1201)
- **LinkedIn:** [linkedin.com/in/kartik-latthe-02568632b](https://www.linkedin.com/in/kartik-latthe-02568632b/)
- **LeetCode:** [leetcode.com/u/KartikRL1201](https://leetcode.com/u/KartikRL1201/)
- **Email:** [kartiklatthe9@gmail.com](mailto:kartiklatthe9@gmail.com)
