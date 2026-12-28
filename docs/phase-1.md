# Portfolio interactions and verification

## Homepage

| Section | Motion and interaction |
| --- | --- |
| Laptop and portrait | The laptop projects the real portrait layout onto the lid. Wheel, swipe and Skip intro open it. Reverse scrolling closes it. The photo is monochrome at rest and shows its original color on hover or keyboard focus. The orbit responds to activation. |
| Selected Work | The moving portrait contour joins the catalog frame. A small point traces the illustrations in catalog order. Each case opens from either its illustration or title. |
| KL and Profile | The last project frame turns into the KL particle bezel before the camera reaches the Profile dial. Study, Build and Practice have scroll stops and direct tabs. Academic record opens under Study. Build and Practice rows respond to focus, hover and activation. |
| Credentials | The same Profile instrument travels to the plinth beneath the certificate scans. Arrows, tabs, swipe and the viewer share the active record. In the viewer, tap or use the zoom button to magnify. Drag or use arrow keys to pan, press 0 to fit, or press Escape to close. |
| Contact | A contour from the departing plinth joins the closing orbit. Activating the closing KL drops two tokens. Email, CV and social links stay available with motion disabled. |

The Index keeps the current chapter marked in gold while hover and keyboard focus move the marker toward a preview. Shaded, folded ribbons morph with the selection. The map draws entirely on the existing canvas and needs no preview images. On selection, the Index closes toward the destination. Escape restores focus to the Index trigger. Motion off skips the opening and closing animations, leaves jumps and search available and shows the portrait without the laptop.

Scroll choreography lives in `assets/motion/motion.js`, `continuity.js` and `room.js`. `profile-scroll.js` handles the Profile scroll stops. `archive.js` carries the dial into Credentials and `nav-fx.js` draws the Index. Lenis handles desktop wheel smoothing. The browser handles touch scrolling.

## Case studies

The artwork flight carries an image URL between pages through a short-lived session storage token. Each document measures its own destination. When artwork is out of view, a curtain covers navigation. With reduced motion, the link opens directly. The return link restores the original entry and focus. If viewport size or the layout has changed, it aligns to the entry in the new layout.

- **TerraSentinel** uses buttons to step through terrain slices and choose rainfall presets. The rainfall scores are illustrative. The published v2 model uses terrain and soil features.
- **IntelliType** accepts sample typos, typed text and onscreen keys. The onscreen spacebar accepts the suggested word.
- **College Admission System** demonstrates two concurrent requests competing for the last seat. Repeating the simulation alternates the winning request.

## Performance

The relief preview uses a 1898 × 882 WebP captured from the terrain. This avoids repeatedly rasterizing the former SVG during the flight. The interactive terrain still renders on the homepage and case page. The room reuses contour samples and buffers and measures canvas size when layout changes. Fully covered scenes pause behind the Index and resume for its exit. Startup avoids a second room measurement and reuses identical catalog contours across refreshes. The particle effects and 3D scene resolution were retained.

The v27 homepage and v25 case study were profiled in GPU-enabled Chromium at a 1280 × 800 viewport on Intel Iris Plus graphics. Clicks on the TerraSentinel title opened the case twice before a direct visit. Arrival statistics cover the first 900 ms. Departure runs from pointer down to page hide. Values are frame times in milliseconds. The older measurements come from the v25 homepage and v23 case study before the terrain artwork change.

| Phase | Previous median | Current median | Current p95 | Current worst frame | Current main-thread tasks ≥ 50 ms |
| --- | ---: | ---: | ---: | ---: | --- |
| First departure from Work | 50.0 | 16.7 | 16.7 | 16.8 | None |
| First case arrival | 83.5 | 16.7 | 33.4 | 66.6 | None |
| Repeat departure from Work | 33.3 | 16.7 | 16.7 | 16.7 | None |
| Repeat case arrival | 16.8 | 16.7 | 16.7 | 33.3 | None |
| Direct case load | 16.7 | 16.7 | 16.7 | 33.3 | None |
| First return to Work | 16.7 | 16.7 | 66.6 | 316.6 | 285 |
| Repeat return to Work | 16.7 | 16.7 | 300.0 | 300.0 | 280 |

Disabling the terrain canvas alone left the original first departure median at 50 ms. Replacing the flight artwork produced the largest measured improvement. Those return runs included a visible startup hitch. In v28 the KL field begins warming when a return places Work close to its turn, so continuous scrolling can no longer postpone it. In the reproduction, the fallback appeared for 10 desktop animation frames before the fix and zero after. Chromium also showed zero fallback frames on a phone-sized return and on desktop browser Back.

Two final wheel runs across the room and back had 16.7 ms medians and 50 ms at p95. The three runs before the latest optimizations varied from 16.7 to 33.3 ms at the median and 33.3 to 66.6 ms at p95. That variance prevents a claim of higher overall scroll FPS. Index hover previews measured 16.8 ms at p95 in both v27 runs and in a v28 run with the folded ribbons. The v28 wheel pass still reached 50 ms at p95, so consistent 60 fps remains unverified.

## Verification

- Inspected the homepage, Index and all three case studies at 1280 × 800, 390 × 844, 320 × 568 and 844 × 390 in Chromium. Phone sizes used touch emulation.
- Inspected the particle crest seating into the Study dial on desktop and phone, including reversing the turn.
- Checked Index bounds across 12 viewport sizes, including 568 × 320, 768 × 1024 and 1440 × 900.
- Exercised wheel reversal, touch scrolling, certificate swipe, focus, search, motion toggling and case-study entry and return. Physical Android and iOS devices were not tested.
- Confirmed Contact token labels are centered in desktop and phone layouts. Reordered projects and added a generic project and a certificate in a disposable copy, then verified the generated links and records.
- Earlier review notes live in [the visit log](../.unslop-anything/visits/2026-12-27-2355-portfolio.md). Design references include the [Awwwards annual winners](https://www.awwwards.com/annual-awards/winners) and local recordings. The portfolio uses its own artwork and choreography.
