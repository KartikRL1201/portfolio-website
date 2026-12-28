# Portfolio design notes

## Visual system

| Element | Use |
| --- | --- |
| Ink `#0b0e16` | Portrait, Selected Work, Index and Contact |
| Cobalt `#244fe4` | The opening and Profile instruments |
| Paper `#f5f4ef` | Credentials and the case-study reading surface |
| Gold `#facc15` | Focus on dark surfaces, orbit markers and the current Index chapter |
| Bricolage Grotesque | Display headings and chapter titles |
| Onest | Body copy, controls and navigation |
| JetBrains Mono | Numbers, labels, measurements and evidence |

The shared color and type variables live in `styles.css`. Type definitions and editorial overrides live in `assets/typography.css`. Case studies carry their own accent colors and illustration through the transition, while sharing the reading layout in `projects/case-study.css`.

## Space and motion

Depth comes from perspective, curved boundaries and the visible edge of the next section. Use the live content as the handoff. The portrait orbit becomes a catalog frame, the last project frame winds into the particle gyroscope, and the KL seats in the center of the Study dial. The dial itself lands beneath the certificate scans. The plinth’s outline then lifts toward the closing orbit. Each path follows scroll in either direction.

The Index is a compact version of that experience. Keep the current chapter numerically and visually marked when the visitor previews another. Five abstract ribbons fold into distinct shapes with shaded cobalt faces, silver edges and fine brass rails. Gold marks the route. On phones, stack the map above the sections. On short landscape screens, keep the links beside it.

Use smaller motions for state changes. Project arrows acknowledge focus and hover, a rule follows the active Work entry, and case section rules progress as the evidence enters view. Keep prose still while it is being read. Motion-off layouts keep the same controls and content.

## Review

Check the portrait, Work, Profile, Credentials and Contact in order and in reverse. Open the Index from a later chapter, try a different preview, then dismiss it with Escape. Leave enough space around the text and controls at narrow widths. Review every case at its own accent color and confirm that project evidence and demo limitations remain legible.

See the [interaction and performance notes](phase-1.md) for the implementation and test coverage.
