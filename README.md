# Kartik Latthe’s portfolio

[Live portfolio](https://kartiklatthe.vercel.app/) for Kartik Latthe, a computer science student in Bengaluru working on backend systems, APIs and machine learning.

The site uses static HTML, CSS and JavaScript. GSAP, ScrollTrigger, Lenis, a custom Three.js bundle and the fonts are served locally. The build has no npm dependencies.

## Explore the site

- Scroll or swipe to open the laptop and reveal the live portrait. **Skip intro** opens the portrait directly. Scroll back to reverse the sequence. Hover over the portrait or focus its orbit control to reveal the photo’s color.
- **Index** shows the current chapter and previews destinations with abstract ribbons that fold into a different shape for each chapter. Use the section links to jump, **Escape** to close, or **Ctrl/Command + K** to search. The **Motion** setting in Index can override the system preference.
- Open a title or illustration in **Selected work** to see the corresponding interactive case study. **Selected work** on the case page returns to the originating entry. **Next case study** follows the catalog order.
- The particle KL flies into the Profile gyroscope and becomes its gold center. Scroll through **Study**, **Build** and **Practice**, or select a Profile tab. In **Credentials**, use the arrows, tabs or a swipe to browse scans. Open a scan for zoom and pan.

See the [design notes](docs/design.md) for the visual system and the [interaction and performance notes](docs/phase-1.md) for test coverage and measurements.

## Develop locally

Use Node.js and Python 3.

```sh
npm run build
npm run check
npm run preview
```

Open [the local preview](http://127.0.0.1:4173/). Rebuild after editing sources or catalogs. `npm run check` verifies the generated HTML and bundles without rewriting them.

Pushes to `main` trigger a production build on Vercel. The last step of `npm run build` recreates the ignored `public/` directory with the deployable pages, bundles and media. To preview exactly what ships, run `python3 -m http.server 4174 --bind 127.0.0.1 --directory public`. Add any new asset directories to `scripts/prepare-public.mjs`.

| Path | What to edit |
| --- | --- |
| `index.html`, `styles.css`, `portfolio.js` | Homepage structure, shared layout, Index and navigation |
| `assets/cover.css`, `assets/typography.css` | Opening composition and shared typography |
| `assets/motion/` | Scroll choreography, artwork transitions, WebGL scenes and scan viewer |
| `projects/` | Case-study pages and shared case styles and interactions |
| `assets/data/` | Project and certificate catalogs |
| `scripts/sync-content.mjs` | Templates for generated catalog sections |
| `scripts/build-bundles.mjs` | Bundle manifests, minification and version pins |

The HTML currently references homepage bundles at **v30** and case-study bundles at **v26**. Publishing changed assets requires new version suffixes. Update the build pins and corresponding HTML references together so visitors with cached assets get the new files. Commit the generated files with their sources.

### Add, replace or reorder a project

1. Edit `assets/data/projects.json`. Include a unique `slug`, `title`, `domain`, `summary`, `tools`, `caseStudyUrl`, `githubUrl`, `image`, `width`, `height` and `alt`. Custom demos are optional. A plain illustration works. Optional `shareImage` points to a local 1200 × 630 JPEG.
2. For a local case, add an HTML page under `projects/`. Keep the `data-arrival` script, `data-case` on the body, return links with `data-return-slug`, and the generated `SHARE` and `NEXT` comment pairs. Place the artwork or demo in `.cs-stage-visual` for the page transition. Write the case narrative and any demo controls in the page.
3. Run the build and check commands. Catalog order sets the Work list, search results, case numbers and next links. The last case points back to Work.

### Add a certificate

Put the scan under `assets/certs/` and add a record to `assets/data/certificates.json` with a unique `id`, `title`, `issuedDetail`, `credentialId`, `skills`, `image`, `width`, `height` and `alt`. Add `merit` if it applies and `verifyUrl` if a verification page exists. Rebuild and check the record and fullscreen scan. Edits inside generated comment pairs are overwritten by the build.

[Kartik on GitHub](https://github.com/KartikRL1201) · [LinkedIn](https://www.linkedin.com/in/kartik-latthe-02568632b/) · [LeetCode](https://leetcode.com/u/KartikRL1201/) · [Email](mailto:kartiklatthe9@gmail.com)
