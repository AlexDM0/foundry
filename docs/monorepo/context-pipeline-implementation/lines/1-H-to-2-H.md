# Lines from 1.H to 2.H

Two class rules of the dark mapping (`apps/gaia/docs/design/dark-mapping.md`, "Class rules") fall to the artifact screens.

1. **The answering state of a comment, in an artifact's editor** (the mapping's `.document-editor-*[data-state="answering"]`): ink
   text, a `--ink-4` edge, a `--wash` quote ground and a solid 2px `--ink-4` underline; no orange, as answering is a state, not a
   link. Today `apps/gaia/page/styles/board/documents.css` draws `.board-document-anchor[data-answering]` with `--accent-edge` and
   `--link`. 6.F has the same line for the markdown editor; whichever lands first writes the rule and the other reads it.
2. **The HTML artifact's frame** (the mapping's `.html-frame`): the artifact's own page stays white in both themes. Add a board token
   `--artifact-frame-ground` in `apps/gaia/page/styles/board/tokens.css`, `#ffffff` set once in the light block (the same in both
   themes), and read it from the frame's rule only.
