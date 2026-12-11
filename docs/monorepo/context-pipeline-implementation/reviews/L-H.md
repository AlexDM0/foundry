# Review findings of L-H

| Id | Severity | Claim | Outcome | How answered |
| --- | --- | --- | --- | --- |
| L-H-D1 | minor | Item 25: the redrawn `status-to-lane` figure's In progress pill read "Paused if its row is", a cut-off line | fixed | The SVG says "Paused if its row is paused", rendered again through `render-diagrams.py` |
| L-H-D2 | minor | The reading "Where a draft ticket stands" claimed the operations documents now say In draft, but `running-a-board.md` still put the drafts and the tickets ready for review under heads at the top of Ready, gave the Kanban's dashed cards draft colours, put a submit's ticket in "the Ready for review group" in the three-doors alt text and linked the inbox's foot to "the drafts on the Kanban", against the redrawn figure beside them and Gaia's Kanban (`board-menu.md`, "The Kanban without drafts") | fixed | The four sentences say the Tickets tab's In draft; the dashed cards are paused, awaiting review or abandoned, as `KanbanModel.ts` draws them |

The review of the code and the rules (the two architecture specs, `render-diagrams.py`, `turbo.json`, `.gitignore`, the rule and testing document rows) found no defect; `bun run verify` is green.
