# Lines from 8.B for files no row of the cut gives it

Paths are from `apps/forge/`.

1. **A message to the pipeline agent when a benchmark of the setup's draft ends.** The skill tells the agent to ask
   about a gate that did not finish within the benchmark's limit (SU5's `e2e` question), but no `SetupMessage` tells
   it a profile ended: today it learns it only from User. A `profile-ended` message (gate id, phase, ending, time)
   sent from the hold that ends a profile run of the open setup, worded in `cli/PipelineAgentWording.ts`, would let it
   ask unprompted. Files: `src/shared/@types/ControlContext.ts`, `src/services/hephaestus/GateProfiling.ts`. Proposed
   owner: 9.A.
   The start is missing too: [90] and the Gates panel in setup show "the pipeline agent's benchmark", but the Bouncer
   refuses `gate-profile-start` to the pipeline agent (`src/services/control/Bouncer.ts`, `PIPELINE_AGENT_KINDS`), so
   a gate of the setup's draft has a benchmark only when User presses it, one gate and one phase at a time. Either the
   Bouncer admits `pipeline profile <gate> <phase>` from the draft for the job of the open setup, or Hephaestus
   benchmarks each gate a proposal defines; with the first, the skill tells the agent to run it. Proposed owner: 9.A.
2. **`docs/cli.md`, "The pipeline agent".** It says the agent's first message holds its current step's instructions
   and the record's facts; beside a board document it now holds `resources/prompts/PipelineAgentDocumentPrompt.md`, no
   setup facts and no step, after the skill's line. The facts of a setup also name the next gate, prepare step and hook
   id. Proposed owner: 9.B, the file's next owner after 8.C, which runs beside 8.B (`cut-stage-8.md`, "Lines between
   packages").
3. **The `advise` verb** can now go: no file installed at INSTALL_VERSION 58 names it (`lines/8-A-unowned.md` item 4).
   Proposed owner: 9.A.
