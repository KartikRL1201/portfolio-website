# Portfolio overhaul

## Phase 1 · Reading order and motion

The first screen introduces Kartik even if next month’s projects are completely different. The existing KL mark, portrait, locally hosted type, project illustrations, profile sculpture and certificate deck are the visual anchors.

| Section | Desktop and phone | Motion off |
| --- | --- | --- |
| Portrait | The name has two lines beside the portrait on wide screens and one above it on phones. Press the portrait to send the point around its orbit. Scroll or swipe to open the laptop. Reverse the gesture to close it. | The portrait and cobalt drawing stay visible. Work, CV, contact and profile are immediately available. |
| Selected work | One project at a time, with the original art beside the title or above it on narrow screens. Scroll draws the yellow point along the curve. Open a title for its case study. | The same text and illustrations are visible. Title links and case navigation remain functional. |
| Case studies | Project colors carry into the page transition. Each page names the problem, contribution and decision. The demo labels explain their limits. | The range input, word samples, text input and race button work without the animation timelines. |
| Profile | Choose Study, Build or Practice using the tabs, keyboard or sculpture. Degree details and grades are under Academic record. Reading speed never determines which tab is selected. | Tabs provide the same content, with a fallback monogram when WebGL is unavailable. |
| Credentials | One record and its scan are active. The arrows, tabs, swipe and viewer share the same selection. | The record and viewer change directly. |
| Contact | A second contour drawing surrounds the existing KL mark. Email, CV and social links remain plain controls. | Contact actions remain available. Decorative interactions are disabled. |

The cobalt contours are drawn at display size when needed. Scroll and pointer movement transform the rendered layers. The large 3D bundle is shared between the laptop and the profile sculpture. The animation controls respect the system preference and the visitor’s saved choice.

## Design references

The [Awwwards annual winners](https://www.awwwards.com/annual-awards/winners) and the local motion studies informed how long to hold an image and how to connect adjacent sections. The orbit belongs to this portfolio. The contour geometry and transitions were built here. [Impeccable](https://impeccable.style/) informed the review for generic card grids, repeated labels, decorative accents and low-contrast copy.

## Phase 2 · Motion across pages

- **Portrait.** The cobalt drawing splits into three independently moving ribbons. Press the portrait to send a wave through them. Scroll to follow the yellow point from the orbit to the work heading. The path is measured again when the layout changes.
- **Laptop.** The original Three.js scene projects the live portrait onto the screen. Scroll position controls the hinge and camera, and the laptop follows the pointer. Skip intro goes to the full-size portrait. Scrolling back up reopens the scene. Motion off and the WebGL fallback leave the cover directly accessible.
- **Scrolling.** Lenis handles desktop wheel input and anchor links. The browser handles finger scrolling and touch-screen jumps. The project illustrations stay visible while interactive effects wait for scrolling to settle.
- **Work.** Open a project title or arrow. Its illustration expands from the current position and settles over the live demo. The project facts follow the demo. Next case study starts from the next thumbnail. Selected work reverses the transition when the demo is in view. The last footer returns to the initial reading position.
- **Fallbacks.** A curved transition handles offscreen sources and missing shared artwork. With motion off, navigation is immediate. The browser controls Back, Forward and opening a new tab.
- **Profile and contact.** Contours follow each curved boundary as it flattens. The closing monogram reuses the opening drawing.

The drawing lives in `assets/motion/orbit.js`, the scroll path and paper edges in `continuity.js`, and the shared illustration in `artwork.js`. The route logic in `transition.js` passes the art URL through session storage for six seconds at most. Each page measures its own destination, so a phone does not inherit desktop dimensions.

## Phase 3 · Direct interaction on desktop and phone

- **Profile.** Select Study, Build or Practice with the tabs or arrow keys. Build and Practice pair each selectable row with a point on the sculpture. Tap a point or activate a row to hold the selection. Repeat to release it. Mouse hover and keyboard focus preview a row. The rows still work when WebGL is unavailable.
- **Selected work.** Use the terrain slider, Next typo and Run again to try the examples in place. The title and arrow still open each case study. The controls live in the project templates in `scripts/sync-content.mjs`, with behavior in `assets/motion/project-controls.js` and `terrain.js`.
- **Case studies.** Change the terrain slice and rainfall independently. In IntelliType, activate a key with a tap, Enter or Space. The onscreen spacebar accepts the suggested word. The admissions simulation alternates which request gets the seat.
- **Certificates.** Swipe, use the arrows or select a title. Enter or Space on the stack opens the scan. Tap the scan or use the zoom button. While enlarged, drag or use the arrow keys to pan. Press 0 to fit, then use left and right to change scans. Escape restores focus. `assets/motion/scan-viewer.js` handles sizing and gestures. Verification links come from each record.
- **Index and Contact.** Open search from Index with the command button, Ctrl/Command + K or /. Escape returns to the Index button. With motion on, press the closing KL seal to send the yellow point around the orbit and drop two tokens. The email and CV links remain available with motion off.

## Phase 4 · Evidence and release checks

The yellow point follows the project illustrations, meets the Profile sculpture and joins the closing orbit. The line follows the catalog order and reverses with scrolling. Motion off removes the travelling point.

Each case links to its supporting source. Check the [local review](../.unslop-anything/visits/2026-12-27-2355-portfolio.md) for test results and open checks. Confirm availability, project attribution and wording with Kartik before release. Physical Android and iOS Safari testing remains open.

## Review gates

- Read the introduction and reach a project without waiting for playback.
- Verify keyboard focus, tap targets, rapid section changes, reduced motion and text reflow at 200%.
- Check the smallest phone, landscape, tablet and wide desktop before changing a motion curve.
- Add one project and one credential in a test copy. Run the [catalog and bundle checks](../README.md) before publishing.
