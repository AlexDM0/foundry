# Lines from 9.F for files the cut names for no package, or for another

Paths are from `apps/gaia/` unless they start at the root. Readings are in `run-readings.md`, "9.F".

1. **`docs/design/dark-mapping.md`, "Held for the owner"**: its four points E2, E6, E8 and E9 still read as held, and its table still
   gives `--link` `#ff7a2e`, `--err` `#de4670 (held, E9)` and the failure tint and edge as alpha values. Decisions 163 and 171 settle
   them as `pipeline.md`'s "Open, for the owner" now says, and the library's `tokens.css` holds `--err-fill` `#ec4274`, `--err-tint`
   `#483238`, `--err-edge` `#8f3c53`, `--button` `#e15306` and `--link` `#ff914c`. The section should say each point's answer, or go
   with the values written into the table. Proposed owner: 9.D, which compares every painted screen against `pipeline.md` with
   `dark-mapping.md`.
2. **`docs/monorepo/context-pipeline.md`, decision 58**: it words edit mode's tag "Editing a copy of version N", where the specification
   (PE1, PE2) and Gaia draw "Draft · from version N" (`lines/1-J-unowned.md` item 1). `pipeline.md`'s Edit mode now notes the
   difference. Proposed owner: the workflow, which keeps section 2.
3. **`page/board/sandboxed-html/SandboxedHtmlFrame.tsx`, the placement `constitution`**: no caller hands it since the setup's
   Constitution step opens the markdown editor; `docs/design/board.md` no longer lists the constitution's preview. Proposed owner: 9.A,
   with the removals of what nothing reads.
4. **`docs/design/screens.md`, A1's kind pills and C2's notification kinds**: they are true at C9, with the pill "Approve" of
   `merge-accept` and the kind `reviews-and-merge-accepts` ("Reviews and merge accepts"). 9.L renames the setting and removes the
   waiting list's words of `merge-accept`, and 9.E retires the kind; neither owns `screens.md`, and the cut names no owner of it after
   9.F. Proposed owner: 9.M, the by-eye pass of the shell and the fleet, which takes 9.L's files after it.
5. **`docs/design/board.md`, "The pipeline artboards and their fixtures"**: it says the fixtures of `page/board/testing/PipelineFixture.ts`
   keep their old names (`A0b-at-billing`, `A2-question-open`, `view-mode-…`, `flow-…`), as they are at C9. A package that renames or
   removes them (9.G with the old view, 9.D with the fixtures after 9.E) words the sentence again in the same change. Proposed owner:
   9.D, the last package to take `PipelineFixture.ts` before 9.P.
