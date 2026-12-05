# Lines from 8.B for files no row of the cut gives it

Paths are from `apps/forge/`.

1. **A message to the pipeline agent when a benchmark of the setup's draft ends.** The skill tells the agent to ask
   about a gate that did not finish within the benchmark's limit (SU5's `e2e` question), but no `SetupMessage` tells
   it a profile ended: today it learns it only from User. A `profile-ended` message (gate id, phase, ending, time)
   sent from the hold that ends a profile run of the open setup, worded in `cli/PipelineAgentWording.ts`, would let it
   ask unprompted. Files: `src/shared/@types/ControlContext.ts`, `src/services/hephaestus/GateProfiling.ts`. Proposed
   owner: 9.A.
2. **`docs/cli.md`, "The pipeline agent".** It says the agent's first message holds its current step's instructions
   and the record's facts; beside a board document it now holds `resources/prompts/PipelineAgentDocumentPrompt.md`, no
   setup facts and no step, after the skill's line. The facts of a setup also name the next gate, prepare step and hook
   id. Proposed owner: 8.C, which owns `docs/cli.md` after 8.A.
3. **The `advise` verb** can now go: no file installed at INSTALL_VERSION 58 names it (`lines/8-A-unowned.md` item 4).
   Proposed owner: 9.A.
