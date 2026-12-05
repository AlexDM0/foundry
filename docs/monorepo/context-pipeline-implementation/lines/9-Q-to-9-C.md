# Lines from 9.Q to 9.C

Paths are from `apps/forge/`.

1. **The skill's sentence on an ended benchmark (installed text).** The pipeline agent of an open setup now gets a message when a
   benchmark of a gate of the setup's draft ends by itself (`cli/PipelineAgentWording.ts`, `profile-ended`). Add one sentence in
   ASD-STE100 to the pipeline step's part of the `forge-pipeline` skill: "When a benchmark ends, you get a message with its result.
   If a gate is slow, red or does not finish, ask User about it. Do not start a benchmark yourself."
2. **`docs/glossary.md`, "pipeline-step-ran"** (9.B's at C9, closed before this line could reach it): the record also names a gate's
   id, so a renamed gate keeps its runs; its ending may be `cannot-run`.
