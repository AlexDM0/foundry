# Context pipeline: the run's notes

This folder holds the run that builds forge's context pipeline: its design notes, one file per design package, and this
status page. The behaviour is decided in [`../context-pipeline.md`](../context-pipeline.md), section 2; the plan, the
packages and their owners are in [`../context-pipeline-handoff.md`](../context-pipeline-handoff.md), section 7. Where a
note here and those two differ, they are right, and the note is corrected.

A design package writes its note here as `<package>-<subject>.md` (for example `1A-pipeline-record.md`) before any code
of it is written. A file of the repository that no package of a stage names gets its owner here, under that stage,
before a package changes it.

## Next

The third workflow of the handoff's section 10: the designs of 1.A and 2.A and the plan of 0.C. The prompt that
starts it is in the handoff's section 10.

## Status

One line per package. "Open" is not started; "Waits" names the questions of the handoff's section 9 it waits for.

### Stage 0. Base, baseline and the owner's answers

- 0.A Baseline and drift: done on 1 December 2026. `bun install --frozen-lockfile` and `bun run verify` green at
  `feb77846d` (19 of 19 tasks); the drift is corrected in the handoff.
- 0.B The owner's answers: done for what blocks stages 1 and 2 (decisions 132 to 154); the rest of
  [`owner-questions.md`](owner-questions.md) waits for its stage.
- 0.C The frozen table of decision 47: its plan is designed in the third workflow; it leaves out the moves decisions
  124 and 147 change.
- 0.D The run's notes: done, this folder.
- 0.E Take today's entities out (decision 139): open, after 0.C and before stage 1's build.

Commits: User gave a standing yes on 1 December 2026 for commits on this run's branch
(`claude/forge-context-pipeline-6348af`) and on its package branches; never `main`, never a push.

### Stage 1. The pipeline record, its versions and its draft

- 1.A The record: open, the next design.
- 1.B Model and validation: open, after 1.A.
- 1.C Store: versions and the draft: open, after 1.A.
- 1.D The draft's moves, the commands and the CLI: open.
- 1.E The readers of the pipeline: open, after 1.A.
- 1.F Contract and forge's mappers: open.
- 1.G Gaia's server: open, after 1.F.
- 1.H The shared parts and the tokens: waits for D19.
- 1.I View mode, an earlier version, the rollback, the help panel: open, after 1.G and 1.H.
- 1.J Edit mode's frame: open, after 1.I.

### Stage 2. Artifact storage and delivered artifacts

- 2.A Storage and artifacts: open, the next design; rewinding parked (decision 154).
- 2.B The storage port and the adapter on files: open, after 2.A.
- 2.C The board's artifacts, `forge/`: open, after 2.A.
- 2.D Artifacts in the model: open, after 2.A.
- 2.E The job folder and the hand-over: open.
- 2.F Forge's own steps deliver and receive: open, after 2.A.
- 2.G Contract and Gaia's server: open.
- 2.H Gaia, a ticket's artifacts, the Artifacts panel, the storage dialog: waits for D9 and A4.

### Stage 3. Hook points

- 3.A The state of a ticket at a hook point: open.
- 3.B The state on every path, with empty lists: open, after 3.A.

### Stage 4. Hooks done by a script and by an agent

- 4.A Hooks in the record: waits for D15.
- 4.B A script hook: open.
- 4.C An agent hook: open.
- 4.D Outcomes and counts: waits for D3, D5, D15.
- 4.E "May change the code": waits for D7 and B2.
- 4.F Contract and Gaia's server: open.
- 4.G Gaia, hooks in edit mode: waits for A2.

### Stage 5. Approvals and sign-offs

- 5.A Approvals in the record: open.
- 5.B Sign-offs in the flow: open.
- 5.G The approval of the code: waits for B15, B16 and D21 to D25.
- 5.H The commits of a ticket: waits for B17, B19, B20, D26.
- 5.C Halts for you, and the move by hand: open.
- 5.D The edit session, pins and findings: waits for D11.
- 5.E Contract and Gaia's server: open.
- 5.F Gaia, approvals: open.

### Stage 6. Forge's own steps, instructions and gates

- 6.A Instructions: open.
- 6.B Agent steps: waits for B5, A3, D20.
- 6.C Gate steps and prepare steps: waits for D12.
- 6.D Board artifacts in the draft: open.
- 6.E Contract and Gaia's server: open.
- 6.F Gaia, steps, gates, panels, editors: open.

### Stage 7. Reopening

Not built in this run (decision 127).

### Stage 8. Setting up a board

- 8.A The setup record: waits for D11.
- 8.B The pipeline agent: waits for D20.
- 8.C Apply: open.
- 8.D Contract and Gaia's server: open.
- 8.E Gaia, the setup: open; five steps, no Entities step (decision 139).

### Stage 9. Closing

- 9.A Remove what was replaced: open.
- 9.B Documents and rules: open.
- 9.C Versions and recordings: open.
- 9.D The by-eye pass: open.
