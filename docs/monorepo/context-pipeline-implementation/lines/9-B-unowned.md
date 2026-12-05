# Lines from 9.B for files no later package of stage 9 owns

Paths are from `apps/forge/` unless they start at the root.

1. **`docs/glossary.md`, sentences 9.A's removal makes untrue.** The glossary is 9.B's alone in this stage, and 9.B ran
   at C9, before 9.A. The entry "pipeline" says "Today's readers still read it in the shape of the retired
   `pipeline.json` (`Pipeline`)", and the entry "prepare step" names `PipelineStep` "to today's readers"; the entry
   "Words that mean several things" names `DISPATCH_PROTOCOL` among surviving names. Once 9.A removes the old record,
   those clauses go. Proposed owner: 9.A, with its removal, as a one-sentence change of each (section 2 of the cut lets a
   package rewrite a sentence its change makes untrue).
2. **`docs/concepts/ticket-lifecycle.md` and `docs/figures/ticket-lifecycle/variants.png`**: the variants figure and its
   alt text still draw a group ticket and a release ticket, which tracks replaced in forge 5.0; the text beside it is
   right. No decision of the run names it. Proposed owner: whoever next renders the docs' figures.
3. **Three figures that still draw the status `pending`**, which is `committed` since the rework:
   `docs/figures/getting-started/draft-ticket-to-ready.png`, `docs/figures/runbook/unhold-outcomes.png` and
   `docs/figures/running-a-board/status-to-lane.png`, with no source beside them. Their alt texts in
   `operations/getting-started.md`, `runbook.md` and `running-a-board.md` (9.B's) follow the pictures, so they change with
   the redrawn figures, not before. Proposed owner: whoever next renders the docs' figures, with item 2.
