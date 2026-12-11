# Lines from 9.M to 9.P

Paths are from `apps/gaia/`. Readings are in `run-readings.md`, "9.M". Evidence of the pass is in the main checkout's
`.claude/.evidence/stage-9-9M/` (`now/` holds the last painting, `now/artboards/` the artboards it was compared with).

1. **Correct one deviation of `docs/design/pipeline.md`, "Deviations from the guidelines".** "A ticket's form lists its hook points
   under "Hooks"" ends: "On the form a hook point it passed reads from the applied version, the one list the board carries outside a
   wait". Since 9.M the form reads the ticket's own lists with its artifacts (`views/detail-panel/TicketPipelineRead.ts` through
   `api/TicketArtifactsClient.ts`), again each time the ticket moves on, and falls back to the applied version only until that read
   answers, when it fails, or where the board has no reader. Say so, and drop "the one list the board carries outside a wait".
2. **Add these deviations of 9.M** to the same list, after 9.D's (`lines/9-D-to-9-P.md` item 4):
   - **"Open" on a row of a ticket's artifacts has no trailing chevron,** where the artboards draw "Open ›": the library's `Icon` holds no
     right-pointing chevron, and a glyph of the board's own would be a second icon set beside the library's.
   - **"Move past <hook>" is a ghost button, not underlined link text,** where TK8 draws a link: it opens the "Why" row in place and
     sends a command, so it is a button, as every move by hand on the board is.
   - **"Being brought up to date" takes the accent tone of a ticket under way,** where TK10 draws a neutral tag: the ticket's state pill
     reads the board's state tones on every screen, and the work runs now.
   - **"Changes since" shows a changed line whole, the old struck through and the new underlined,** where TK1 and TK3 draw the
     unchanged words once: the page compares lines, not words, so a changed line is never read as part of another.
   - **The ticket's screens stand under the board's own head** (the forge's bar, "Agents at work" and the tab row, as B1 and
     `Forge.dc.html` draw it), where TK1 to TK13 draw a one-line head with the tabs beside the forge's name: the board's head is one part
     on every tab, and the ticket's artboards do not redraw it.
   - **The ticket's form at a hook wait keeps forge's display state on its state pill and card** ("Awaiting merge" for a reviewed ticket
     whose hook after Approve the code said no), where the artifacts page heads the same ticket "Waiting on you": the form shows the
     ticket's state, and its "Hooks" block says "Waiting here" at the hook point; no artboard draws the form.
