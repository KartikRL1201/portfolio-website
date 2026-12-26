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

## Next design passes

3. **Profile and credentials.** Connect the KL sculpture’s selected part to the matching skill group. Test longer certificate titles and portrait scans with one hand. Keep the academic disclosure quiet.
4. **Content and performance.** Collect real project evidence, dates and measurement context before adding results. Review the portrait edge and type at device resolution. Profile GPU frame time, long tasks and image delivery on an ordinary Android phone and iOS Safari.

## Review gates

- Read the introduction and reach a project without waiting for playback.
- Verify keyboard focus, tap targets, rapid section changes, reduced motion and text reflow at 200%.
- Check the smallest phone, landscape, tablet and wide desktop before changing a motion curve.
- Add one project and one credential in a test copy. Run the [catalog and bundle checks](../README.md) before publishing.
