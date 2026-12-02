# Lines from 1.I for files it does not own

Gaia's paths are from `apps/gaia/`. 1.I changed none of these files; each waits for an owner the workflow gives in cut section 5.

1. **An owner change for cut section 5:** `page/shell/GaiaApp.tsx` (the brand bar) and a new help request in `page/shared/`. "Help"
   with the "?" glyph before the word, `aria-keyshortcuts="?"` and `aria-expanded`, opening the pipeline's help panel (decision 111;
   specification, "The help panel"; the View mode table's "Help" row). The board's view cannot reach the shell, so the bar asks the
   board through the request, which `useHelpPanel` (`page/board/views/pipeline/view/PipelineHelpPanel.tsx`, mounted in
   `PipelineView.tsx`) listens to as it listens to the key "?". 1.J's "Owns" names neither file, so the cut must give them: proposed
   owner 1.J, with both files added to its entry in section 4 and listed in section 5. Until then this control of PV8 is open; the key
   "?" and the panel are built.
2. `page/styles/board/conversation.css`, `.board-key-hint kbd`: `background: var(--raised)` beside its 1px `--line-strong` edge and
   `--ink-muted` text, the dark mapping's class rule for the key cap (`lines/1-H-to-1-I.md`, item 6). The help panel's own key caps
   have it already (`.board-pipeline-help-key kbd` in `pipeline.css`). Proposed owner: 9.B, or the package that next changes the
   conversation's styles.
3. `page/lib/design-system/molecules/Menu.tsx` and `Menu.css`: a placement above the trigger, for a menu in a bottom bar. View mode
   draws its own popover until then (`view/MoreForThisPipelineMenu.tsx`); edit mode's footer needs the same. Proposed owner: 1.J,
   under the library's `CONSTITUTION.md`.
4. `page/board/shell/BoardApp.dom.tsx` ("a readable pipeline's Pipeline tab is drawn by its view, the live flow in its main area") and
   the boards built from `pipelineBoardStateOf('A5')` in `page/testing/fixtures/storefront-board.ts`: the board shell's spec expects the
   old live flow, which shows only while a board carries no record. With the record (`pipelineBoardStateOf('view-mode')`) it would see
   `data-screen="view"`. Proposed owner: 9.A, which removes the live flow (`views/pipeline/live/`) once no reader is left.
