# Lines from 1.H to 6.F

Two class rules of the dark mapping (`apps/gaia/docs/design/dark-mapping.md`, "Class rules") fall to the editors and the Gates panel.
Both use tokens the library already has; no new token is needed.

1. **The answering state of a comment, in the markdown editor** (the mapping's `.document-editor-*[data-state="answering"]`): ink
   text, a `--ink-4` edge, a `--wash` quote ground and a solid 2px `--ink-4` underline. Answering is a state, not a link, and no state
   is orange: today `apps/gaia/page/styles/board/documents.css` draws `.board-document-anchor[data-answering]` with `--accent-edge`
   and its name in `--link`; both become the ink and `--ink-4` above. 2.H, which builds the artifact editors, takes the same look
   (`lines/1-H-to-2-H.md`); whichever lands first writes the rule and the other reads it.
2. **The Gates panel's "not placed" dash** (the mapping's `.gate-cell-absent`): `color: var(--ink-4)`, 6.2:1 on the step, so the
   dash reads as absent, not as disabled.
