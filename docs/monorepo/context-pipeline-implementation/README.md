# Context pipeline: the run's notes

This folder holds the run that builds forge's context pipeline: its design notes, one file per design package, and this
status page. The behaviour is decided in [`../context-pipeline.md`](../context-pipeline.md), section 2; the plan, the
packages and their owners are in [`../context-pipeline-handoff.md`](../context-pipeline-handoff.md), section 7. Where a
note here and those two differ, they are right, and the note is corrected.

A design package writes its note here as `<package>-<subject>.md` (for example `1A-pipeline-record.md`) before any code
of it is written. A file of the repository that no package of a stage names gets its owner here, under that stage,
before a package changes it.

## Next

The run is done: every package of stages 0 to 6, 8 and 9 is merged on the run's branch, and stage 9 closed on
11 December 2026 with `bun run verify` and `verify:integration` green. What the run leaves open, each item with the later
round that owns it, is [`stage-9-leftovers.md`](stage-9-leftovers.md). The leftovers round (L-A to L-H and L-S, merged
`bee685d6b` to `fad8511d9`) is done too: it built items 1 to 14 and 16 to 25, items 10, 13 and 14 partly, and its close
checked `bun run verify` and `verify:integration` green. The second leftovers round (M-26, M-27, M-28 and M-E, merged
`f78b21718` to `850124a41`) is done as well: items 10, 13, 27 and 28 done, 26 done but for a ticket behind the main line, 14
partly; its close checked both green again. The third leftovers round (N-D, N-A, N-B and N-C, merged `a9c010319` to
`c9e23db0f`) is done as well: item 26 done, item 14 done but for two parts of `lines/9-N-unowned.md` item 6; its close
checked both green again. The fourth leftovers round (P-29 and P-14, merged `8806fb5aa` and `6b2a744f1`) is done as well:
items 29 and 14 done; its close checked both green again. The fifth leftovers round (Q-14 and Q-30, merged `3b68772cd` and
`50f6eda3d`) is done as well: items 14 and 30 done; its close checked both green again. Open is item 15 alone (the owner's
gate G1), with its reason in that file. Left for User, none of it done: merging the run's
branch into `main`, pushing, and removing the merged package worktrees and branches. The state and User's standing
instructions are in [`continuation.md`](continuation.md).

On 6 December the stage workflow started again from stage 3 by mistake; its second pass of 3.B is merged and
checked green (`stage-3-leftovers.md`, items 14 to 17).

The same restart then cut stage 4 again. `cut-stage-4.md` is kept as it was committed (`c690853ef`, with decision 183
in 4.E and the dependency graph of its section 2): every branch `claude/forge-context-pipeline-eb2941-4-A` to `-4-J` is
fully merged, the draft cut's branch was merged before (`9995b6f9d`), and what stage 4 left is owned by stage 9
(`stage-4-leftovers.md`, the agent hook's end to end by 9.N). The second pass of 4.A to 4.J reviewed each package again
and merged its small fixes (`9bf3b3e92` to `a9b56d64e`), checked green (`stage-4-leftovers.md`, items 26 to 31).

The same restart then cut stage 5 again. `cut-stage-5.md` is kept as it was committed (`d5c94202c`, with decision 183
in 5.G and 5.I and the dependency graph of its section 2): the draft cut's branch was merged before (`1d40b41ae`), every
branch `claude/forge-context-pipeline-eb2941-5-A` to `-5-O` is fully merged, and what stage 5 left has its owner in
`stage-5-leftovers.md`. The second pass of 5.A to 5.O reviewed each package again and merged its small fixes
(`c7d123c32` to `544fa5c3c`), checked green (`stage-5-leftovers.md`, items 27 to 33); its three new forge and contract
items went to stage 9's close.

The same restart then cut stage 6 again. `cut-stage-6.md` is kept as it was made final (`5ca98df1b`, with decision 183
and the dependency graph of its section 2), with its section 9 for this check: the draft cut's branch was merged before
(`26269f9c0`), every branch `claude/forge-context-pipeline-eb2941-6-A` to `-6-P` is fully merged, the stage closed at
`4ebbb84d7` (`stage-6-leftovers.md`), and stage 5's second pass sent no item to stage 6. A second pass of 6.A to 6.P
reviewed each package again in the cut's order.

## Status

One line per package. "Open" is not started; "Waits" names the questions of the handoff's section 9 it waits for.

### Stage 0. Base, baseline and the owner's answers

- 0.A Baseline and drift: done on 1 December 2026. `bun install --frozen-lockfile` and `bun run verify` green at
  `feb77846d` (19 of 19 tasks); the drift is corrected in the handoff.
- 0.B The owner's answers: done for what blocks stages 1 and 2 (decisions 132 to 154); the rest of
  [`owner-questions.md`](owner-questions.md) waits for its stage.
- 0.C The frozen table of decision 47: built on its branch, [`0C-frozen-table-plan.md`](0C-frozen-table-plan.md);
  the table `apps/forge/cli/hephaestus/FrozenOneTicketRoute.json` taken at `1d34a6bd7`, whose shipping files equal
  `feb77846d`, in thirteen variants. It owns every file of the plan's section 6 but `.claude/rules/forge.md`, whose two
  lines it hands 0.E in [`lines/0-C-to-0-E.md`](lines/0-C-to-0-E.md). Its readings are in
  [`run-readings.md`](run-readings.md). Four moves are `notFrozen` against [163], each for want of a harness under the
  build job drive; the package that builds the harness adds the variant by amendment: an agent that could not run, a
  crashed session or a lost job (a session that crashes and a job that is lost); a track's merge to main, its approval,
  delivery and hooks (a track board); a merge acceptance cleared (a cleared acceptance); gate retry (a gate that could
  not run).
- 0.D The run's notes: done, this folder.
- 0.E Take today's entities out (decision 139): built on its branch. Forge is 6.0, one pipeline per board, its board at
  `/api/v6/board`; Gaia 4.7 supports it; the install version is 52. Its list of 714 files, made by search, is
  [`0E-entities-file-list.md`](0E-entities-file-list.md), with what the searches still find under "Left unchanged"; it
  changes hot files that stage 1 owns, so stage 1 is cut from the commit after 0.E is merged. Its readings are in
  [`run-readings.md`](run-readings.md), and the lines it hands the files it does not own in
  [`lines/0-E-unowned.md`](lines/0-E-unowned.md).

Commits: User gave a standing yes on 1 December 2026 for commits on this run's branch and on its package branches;
never `main`, never a push. The run's branch is `claude/forge-context-pipeline-eb2941`, fast-forwarded to the earlier
branch `claude/forge-context-pipeline-6348af` at `2d0eb83b7`; package branches are cut from `eb2941`.

### Stage 1. The pipeline record, its versions and its draft

The cut of stage 1 into packages, with their worktrees, files, lines and merge order, is
[`cut-stage-0-1.md`](cut-stage-0-1.md) sections 3 to 5.

- 1.A The record: designed and reviewed, [`1A-pipeline-record.md`](1A-pipeline-record.md). Its seven questions for
  User are answered as decisions 174 to 180.
- 1.B Model and validation: built on its branch. The record's types, defaults and validation beside today's
  `Pipeline`, which every reader still reads; the run order and dormancy util, and today's `Pipeline` made from a
  definition and the board settings in `utils/PipelineFromDefinitionUtil.ts` (the cut's bridge; "Bridge" is a retired
  component name). Its exports and lines are in [`lines/1-B-to-spine.md`](lines/1-B-to-spine.md) and
  [`lines/1-B-to-1-D.md`](lines/1-B-to-1-D.md), its readings in [`run-readings.md`](run-readings.md).
- 1.C Store: versions, the draft, the board settings: built on its branch. The store reads `pipeline-versions/<n>.json`,
  `pipeline-draft.json` and `board-settings.json` through their ingestion classes, refuses `pipeline.json` and a
  version of a lower format as older, and lists the versions and reads one by its number; a hold writes a version, the
  draft and the settings together, and stores a move that still changes today's `Pipeline` as the next version. Not met:
  the gate profiles' re-key by `gateId` (its Owns, Done when and Tests), which waits on the workflow (`lines/1-C-unowned.md`,
  item 6). Its lines are in [`lines/1-C-to-1-D.md`](lines/1-C-to-1-D.md),
  [`lines/1-C-to-1-E.md`](lines/1-C-to-1-E.md), [`lines/1-C-to-1-F.md`](lines/1-C-to-1-F.md) and
  [`lines/1-C-unowned.md`](lines/1-C-unowned.md), its readings in [`run-readings.md`](run-readings.md).
- 1.D The draft's moves, the commands and the CLI: built on its branch. The one draft (`pipeline-draft.json`) with the
  closed shape of each kind of edit, one change per command; `pipeline edit`, `update`, `discard`, `rollback` and
  `versions`, and their command kinds with the channel they came by; the `gate` verbs edit the draft and apply it as the
  next version; a ticket keeps the `pipelineVersion` it was filed under; the Apply's hash compared in stored form;
  `INSTALL_VERSION` 53. **Not met:** the setup's draft stays in the setup record, so its format does not rise; the
  item is put to the workflow (`lines/1-D-unowned.md`, item 10), and until it is moved 1.D is not done. Until S1-F
  every version records the channel `command-line` (1.F sets `api`, `lines/1-D-to-1-F.md`). Review round 1:
  [`reviews/1-D.md`](reviews/1-D.md). Its lines are in [`lines/1-D-to-1-E.md`](lines/1-D-to-1-E.md),
  [`lines/1-D-to-1-F.md`](lines/1-D-to-1-F.md) and [`lines/1-D-unowned.md`](lines/1-D-unowned.md).
- 1.E The readers of the pipeline: built on its branch. Every reader reads the applied version and the board settings
  (`AppliedPipeline`, the Board's `appliedPipeline()`, `AppliedPipelineUtil`), and a ticket's route and Ticket phase
  switches its own version (`pipelineOfTicket`); `BoardRecords.pipeline`,
  `Board.pipeline()`, the store's `pipelineReading` and `readPipeline()`, the bridged reading, `PipelineFile.read` and the
  hold's mapping of a changed `Pipeline` are gone, and Apply writes the next version itself. The end to end spec,
  `cli/hephaestus/HephaestusDrivePass.pipelineRecord.spec.ts` with its twin, passes; the frozen route table holds with
  no amendment; `bun run verify:forge` is green. **Not met: the old record is not gone, and the exception `lines/1-F-unowned.md` item 5 proposes is not yet in the cut:**
  `Pipeline`, its part types and `PipelineFromDefinitionUtil.pipelineOf` stay for the setup's draft, 1.F's named members
  and the shape a gate run records, until 1.D's item 10 moves the draft. The gate profiles' re-key (`lines/1-C-unowned.md`,
  item 6) is not built. Its readings are in [`run-readings.md`](run-readings.md), its lines in
  [`lines/1-E-to-1-C.md`](lines/1-E-to-1-C.md), [`lines/1-E-to-1-D.md`](lines/1-E-to-1-D.md),
  [`lines/1-E-to-1-F.md`](lines/1-E-to-1-F.md) and [`lines/1-E-unowned.md`](lines/1-E-unowned.md). Its review findings
  are in [`reviews/1-E.md`](reviews/1-E.md); the exception and the files changed before an owner was given wait on the
  workflow's amendment of the cut, and 1.E should not be counted done until it is made.
- 1.F Contract and forge's mappers: built on its branch. Forge stays 6.0 (absorbed): the board document gains
  `pipelineRecord` (the applied version with its definition, the draft's count and whether it differs); three endpoints
  at v1, `pipeline/versions`, `pipeline/versions/{versionNumber}` and `pipeline/draft`, each with a route and a registry
  entry; the one draft's five command kinds as `ForgePipelineRecordCommand`, read, mapped and answered with the
  contract's draft or version; a client's command records `api`; a refused edit names its row and field. The old
  `pipeline` document is filled from the applied version and the board settings; no file of 1.F reads today's reading
  of `pipeline.json`. **Not met, put to the workflow:** today's `Pipeline` stays in the members that map the setup's
  draft and compare with it, while that draft is today's `Pipeline` (1.D's open item; `lines/1-F-unowned.md`, item 5),
  and the files 1.F changed with no owner wait for one (items 1 to 3). Its lines are in
  [`lines/1-F-to-1-G.md`](lines/1-F-to-1-G.md), [`lines/1-F-to-1-E.md`](lines/1-F-to-1-E.md) and
  [`lines/1-F-unowned.md`](lines/1-F-unowned.md), its readings in [`run-readings.md`](run-readings.md), its reviews in
  [`reviews/1-F.md`](reviews/1-F.md).
- 1.G Gaia's server: built on its branch. Gaia 4.8 reads forge 6.0's pipeline record: the board's `pipelineRecord` into
  `pipeline.record` beside the old `applied`; the three routes `forgePipelineVersions`, `forgePipelineVersion` and `forgePipelineDraft`,
  each a fetch, an ingestion, a route and a page client (`PipelineRecordClient`), under the page contract `gaiaPipelineRecord` 1; the
  draft's five commands relayed, with the draft or version they left and a refused edit's place. `SUPPORTED_FORGE_VERSION` is forge's
  6.0; the five `hephaestus-fetch-*` recordings are retaken from a scratch forge at install version 53, and one per new endpoint taken
  (`hephaestus-fetch-pipeline-versions`, `-version`, `-draft`), each named in `.claude/rules/gaia.md`, whose rule 10 takes 1.H's line;
  `bun run verify:gaia` is green with no supported-forge warning. Its page types for 1.I are in
  [`lines/1-G-to-1-I.md`](lines/1-G-to-1-I.md); the files it changed with no owner, and a slip in a forge sentence, in
  [`lines/1-G-unowned.md`](lines/1-G-unowned.md); its readings in [`run-readings.md`](run-readings.md).
- 1.H The shared parts and the tokens: built on its branch, [`1H-shared-parts-and-tokens.md`](1H-shared-parts-and-tokens.md). The
  dark mapping is the library's dark theme for every screen of Gaia, with the dialog, popover, selection-ring and count pill tokens;
  the board holds the phase bars and washes. `StyleContract.spec.ts` holds the new pairs in both themes and the two argued exceptions
  by name (the primary button, the count pill). The library gained `Toggletip`, `ChipListField`, `DisclosureList`, `MenuGroup` and five
  icons, each with its spec and story; the nine shared parts are in the pipeline view's `parts/` folder, each with its spec. Its lines
  are [`lines/1-H-to-1-G.md`](lines/1-H-to-1-G.md) (rule 10), [`lines/1-H-to-1-I.md`](lines/1-H-to-1-I.md) and
  [`lines/1-H-unowned.md`](lines/1-H-unowned.md); its readings are in [`run-readings.md`](run-readings.md).
- 1.I View mode, an earlier version, the rollback, the help panel: built on its branch. A board whose record carries a readable
  applied version shows view mode (`views/pipeline/view/`): "Your pipeline", the four phases read only from the version's definition
  with each row's Details, a step or phase that is off, the footer's note with the draft's changes and "Edit pipeline"; "More for this
  pipeline" lists the earlier versions, one opens read only at `pipeline/version/<n>` under its strip, and "Roll back to this
  version" asks in place and sends `pipeline-rollback`; the key "?" opens the help panel over every pipeline screen. An applied
  version that cannot be read lands on the setup with its reason. PV1, PV2, PV5, PV6, PV8 and SU7 are painted in both themes
  (`PIPELINE_VIEW_SCREENS`), each control has its `.dom.tsx` spec, `bun run verify:gaia` is green.
  **Not met here, put to others:** PV8's "Help" in Gaia's top bar is open until cut section 5 gives the brand bar an owner
  (`lines/1-I-unowned.md`, item 1); the key cap's class rule waits for one too (item 2); "Continue editing" waits for 1.J's edit
  mode, which reads the draft, so the button reads "Edit pipeline" and opens today's edit mode until then (`lines/1-I-to-1-J.md`,
  item 1); the Artifacts, Board artifacts and Gates buttons wait for their panels (stages 2 and 6). Its readings are in
  [`run-readings.md`](run-readings.md), its lines in [`lines/1-I-to-1-J.md`](lines/1-I-to-1-J.md) and
  [`lines/1-I-unowned.md`](lines/1-I-unowned.md). No recording: no boundary changed.
- 1.J Edit mode's frame: built on its branch. "Edit pipeline" and "Continue editing" open edit mode at `pipeline/edit`
  (`views/pipeline/edit/`): "Your pipeline" with "Draft · from version N", the four phases with "How a ticket starts", "Run
  the review phase" and "Who approves the merge" in their heads and the switch of each approval that can be off, each change
  one `pipeline-edit` command whose row shows the state the forge left; the draft is read back from the store, so it is there
  after a reload. The footer holds "More for this pipeline", "Discard changes", which asks "Discard N changes?" in place
  with "Keep editing" and the crimson "Discard", and "Update pipeline"; both act only while the draft differs, Update not
  while it is on its way, "Nothing changed yet" otherwise, and a refused update says "Not updated: " with the forge's
  sentence (PE6's footer). No control is offered for a setting stage 1 does not run. PE1, PE2, PE4 and PE7 are painted in
  both themes (`PIPELINE_EDIT_SCREENS`), each control has its `.dom.tsx` spec. 1.I's lines are taken. **Open, put to
  others:** "Help" in Gaia's top bar and the library `Menu`'s upward placement still wait for an owner
  (`lines/1-I-unowned.md`, items 1 and 3; the cut gave neither to 1.J); today's flow editing waits for 9.A
  (`lines/1-J-to-9-A.md`). `bun run verify` at the root is red in one forge spec only, the prose wrap of
  `.claude/rules/gaia.md`, red since S1-G and in a file 1.G owns; the rewrapped lines are in `lines/1-J-to-1-G.md`. Its readings are in [`run-readings.md`](run-readings.md). No recording: no boundary changed.

### Stage 2. Artifact storage and delivered artifacts

The cut of stage 2 into packages, with their worktrees, files, lines and merge order, is
[`cut-stage-2.md`](cut-stage-2.md); the owners of stage 1's leftovers are in its section 6.

- 2.A Storage and artifacts: designed and reviewed, [`2A-storage-and-artifacts.md`](2A-storage-and-artifacts.md);
  rewinding parked (decision 154). Its three questions for User are answered as decisions 176, 181 and 182.
- 2.B The storage port and the adapter on files: built on `claude/forge-context-pipeline-eb2941-2-B`, ready to merge
  first in group 1; lines to 2.F and 2.D, and `lines/2-B-unowned.md` for `architecture/ImportDirection.spec.ts`.
- 2.F Forge's own steps deliver and receive, the frozen ticket: built on its branch; group 1, cut from C2, merges after
  2.B. No hand-over and no review account, the reviewer fixes its own review, the landing accounts from the review
  record, answers stay in the log and reach the next agent of the step that asked; showing them on the ticket is open,
  proposed for 2.G and 2.H (`lines/2-F-unowned.md` item 5); lines to 2.D, 2.E and for unowned files. It took 2.B's
  lines when S2-B came in. The delivered documents, a run's context, the request and the waiver in `meta.json` pass to
  2.D (cut section 5).
- 2.D Artifacts in the model: built in part on `claude/forge-context-pipeline-eb2941-2-D`; group 2, alone, cut from
  S2-F. Built: Delivers and `ticketArtifactStorage` in the record (format 7) with their refusals and the storage's edit
  kind; the matching, withdrawal, an artifact's step and its listing; the ticket's state in the board store
  (`ticket-states/`), the request, the ticket file and the kept content gone; records read before the Board opens and
  the queued writes done before the hold; a held ticket refused; the waiver in `meta.json`; the job's start format 2
  with the two Customs checks removed; dispatch passing a held ticket over, logged `ticket-record-held`; a waiver
  shown on the page. Open: the ticket's text as its own document, the spec and the plan onto the port with
  `TicketDocument.ts` removed and the session record, a run's context through `readFilesForRun`, the log's
  `madeFrom` (`lines/2-D-unowned.md` item 8); the held ticket's attention goes to 2.G. First review round answered
  (`reviews/2-D.md`). Lines to 2.G, 2.E and 2.C.
- 2.C The board's artifacts, `forge/`: built on `claude/forge-context-pipeline-eb2941-2-C`; group 3, cut from S2-D,
  merges first. The constitution is `forge/constitution.md` at the tracker's own folder (`BoardDocuments.ts`); one
  commit for any set of changed board documents under `forge/`, held by its spec with two; Customs V20 refuses a build
  or review whose branch as a whole changes `forge/`, whichever attempt committed it, and a folder tracker's resolution
  that does; a run reads the board's constitution at the main line's tip once an Apply committed one or the checkout
  shows one, the installed default only where git confirms the main line holds none (stage 1's item 11); a board
  document's versions are its commits on the main line; the `pipeline-draft-open` slip fixed (item 5). The frozen
  table of 0.C holds with no amendment; the git recording is retaken. First review round answered (`reviews/2-C.md`).
  It took `lines/2-D-to-2-C.md`; lines to 2.G, 2.E, 2.H and `lines/2-C-unowned.md`.
- 2.G Contract and Gaia's server: built on `claude/forge-context-pipeline-eb2941-2-G`; group 3, cut from S2-D, merges
  after 2.C. It brought S2-C in and took `lines/2-C-to-2-G.md` (the constitution's path in `PipelineFactsAssembly.ts`,
  `BoardCommandSamples.ts`, Gaia's `PipelineMapUtil.spec.ts` and the state read's cost in `hephaestus-api.md`; item 10
  stays the accepted divergence of 2.C), and took every Gaia forge recording of this repository's forge again from a
  scratch forge, one at a time; `hephaestus-fetch-versions` keeps its recording, since it needs a forge from before
  system versions. Forge 6.1 and Gaia 4.9: a ticket's artifacts, a file's bytes passed unchanged and the installed
  storages, each a route, a registry entry, a fetch, an ingestion, a page client and a recording; Delivers and the
  storage in the pipeline record and the storage's edit relayed; the attention kind `ticket-held`. `CommandRoute.ts`
  already recorded `api` (stage 1's leftover 4). First review round answered (`reviews/2-G.md`). Lines to 2.H.
- 2.E The job folder, the hand-over and the stage's close: built on `claude/forge-context-pipeline-eb2941-2-E`; group 4,
  cut from S2-G, merges first. The job folder `<hatch>/hand-over/` named in the first message; `artifact hand-over`
  relayed with no name, the folder read and hashed before the hold, the answer (stored, missing, empty, too large,
  ignored, withdrawn) in the Hatch reply; Customs V21 fails a run that ends short of an expected file or with one too
  large; `artifact edit` and `ticket edit --request`; the prompts, briefs, templates, skills and reference on the lines
  of 2.F, 2.D and 2.C; `INSTALL_VERSION` 54 with both frozen tables and the install recording. The end to end spec
  `HephaestusDrivePass.ticketArtifacts.spec.ts` and its twin, run to delivery (stage 1's item 12), pass; the frozen
  route holds with no amendment. It took `lines/2-F-to-2-E.md`, `lines/2-D-to-2-E.md` and `lines/2-C-to-2-E.md`, and
  `lines/2-F-unowned.md` item 4 (the docs). No sentence Gaia shows changed, so no line to 2.H; `lines/2-E-unowned.md`.
- 2.H Gaia, a ticket's artifacts, the Artifacts panel, the storage dialog: built on
  `claude/forge-context-pipeline-eb2941-2-H`; group 4, cut from S2-G, merges last, after 2.E, whose branch it brought in (2.E wrote no
  line to 2.H). A ticket's artifacts on a page of
  their own (`page/board/views/ticket-artifacts/`, route `artifacts/ticket/<id>`), linked from the ticket's Overview: each
  row state of TK2, TK5 and TK6 with the `meta.json` and storage variants of a held ticket; a markdown file read only, an
  HTML file in the artifact frame (`page/artifact-frame/`, served at `/artifact-frame/` under its own policy, with its
  security review in `apps/gaia/docs/architecture.md`). The Artifacts panel (PV3, PE8) in view and edit mode, whose
  names fold a step's Details open; the storage dialog (PD15, PD16), which asks once on a board that has tickets. The held
  ticket is "Held" in the failure colours, counted on Tickets, opening its artifacts. Gaia shows `forge/constitution.md`;
  1.H's two lines are taken. TK2, TK5, TK6, PV3, PE8, PD15 and PD16 are painted in both themes. `bun run verify:gaia` is
  green. First review round answered (`reviews/2-H.md`): the frame is held to its policy on any page it navigates to. Readings in [`run-readings.md`](run-readings.md), unowned files in
  [`lines/2-H-unowned.md`](lines/2-H-unowned.md). Took `lines/2-G-to-2-H.md`, `lines/1-H-to-2-H.md`,
  `lines/2-C-to-2-H.md`.

- 2.I The move 2.D did not build: built on `claude/forge-context-pipeline-eb2941-2-I`, ready to merge as S2-I. The
  spec and plan on the port with their session record, a run's context through `readFilesForRun` (ended runs' read
  copies removed at the ticket's next run), the document agents' job folder and hand-over with V21, the hand-over record
  with `madeFrom` (`FrozenLogProblems.json` with one added row). `bun run verify` green; the frozen route spec green in
  20 of 20 separate runs. Readings in [`run-readings.md`](run-readings.md), "2.I"; lines to 3.B in
  [`lines/2-I-to-3-B.md`](lines/2-I-to-3-B.md), unowned files in [`lines/2-I-unowned.md`](lines/2-I-unowned.md); no
  line to 5.D. No line addressed to 2.I existed. Merged before 3.B is cut ([`cut-stage-3.md`](cut-stage-3.md) sections
  2 and 4).
- The close: `verify` green, 19 of 19; `verify:integration` green after two fixes (871 pass, 1 skip); what is left is
  in [`stage-2-leftovers.md`](stage-2-leftovers.md).

### Stage 3. Hook points

The cut of stage 3 into packages, with their worktrees, files, lines and merge order, is
[`cut-stage-3.md`](cut-stage-3.md); the owners of stage 2's leftovers are in its section 6.

- 3.A The state of a ticket at a hook point: designed and reviewed, [`3A-hook-point-state.md`](3A-hook-point-state.md),
  merged from the design-ahead branch at `d0578e6bb`; not run again. Its readings are in
  [`run-readings.md`](run-readings.md), "3.A".
- 3.B The state on every path, with empty lists: built on `claude/forge-context-pipeline-eb2941-3-B`, cut from S2-I,
  merged as S3-B (`22153cd99`). A ticket's optional `hookPoint` in its state; `HookPointMoves.ts` with the entry, the leave,
  the clear and the queue's exit with the track's entry, every path of 3A sections 3 and 6 entering where its step ends;
  `ticket-at-a-hook-point` at the five choke points and in `claimTickets`; the Playbook's `leave-hook-point`, passing
  over a held ticket [182]; `hook-point-entered` and `hook-point-left`; the position and the pipeline view's lists; the
  forecast step. With empty lists nothing waits and no record is written. `FrozenTicketStateProblems.json` and
  `FrozenLogProblems.json` retaken with their reason; the frozen table of 0.C holds with no amendment, 20 of 20 separate
  runs; `bun run verify` green, `verify:integration` green (871 pass, 1 skip). Readings in
  [`run-readings.md`](run-readings.md), "3.B"; lines to 4.A, 4.D, 4.E and 4.F and unowned files in
  [`lines/3-B-unowned.md`](lines/3-B-unowned.md). Took `lines/2-I-to-3-B.md` and `lines/1-B-to-spine.md`.
- The close: `verify` green, 19 of 19; `verify:integration` green with no fix (871 pass, 1 skip); what is left is in
  [`stage-3-leftovers.md`](stage-3-leftovers.md).

### Stage 4. Hooks done by a script and by an agent

The cut of stage 4 into packages, with their worktrees, files, lines and dependencies, is
[`cut-stage-4.md`](cut-stage-4.md); the owners of stage 3's leftovers are in its section 6. The owner's questions D3,
D5, D7, D15, A2 and B2 are settled by decisions 163 and 167. Checked again on 6 December, at the restart: every package
below is merged, and none is run again.

- 4.A Hooks in the record: built on `claude/forge-context-pipeline-eb2941-4-A`, cut from C4. Each hook point's hooks in
  the definition and the draft (`Hook`, agent or script, with a stable `hook-<n>`), the edits `add-hook`, `save-hook`,
  `move-hook` and `remove-hook`, the refusals of handoff 3.13 for hooks with [57], [96], [107], [167], [178] and [116]
  with [163], a dormant hook point keeping its list [38], [174]'s dormant reads, a removed hook's instructions left
  [177], and `hooksAtHookPointOf` reading the version's list. The definition's format is 8;
  `FrozenPipelineProblems.json` retaken with its reason; `bun run verify:forge` green. Readings in
  [`run-readings.md`](run-readings.md), "4.A"; lines in [`lines/4-A-to-4-D.md`](lines/4-A-to-4-D.md),
  [`lines/4-A-to-4-F.md`](lines/4-A-to-4-F.md) and [`lines/4-A-unowned.md`](lines/4-A-unowned.md). Took
  `lines/3-B-to-4-A.md` and `lines/1-B-to-spine.md`. The stage 3 interleavings specs read a version's list since 4.D
  took `lines/4-A-to-4-D.md` item 9 (`ffb0a14e0`). Review: [`reviews/4-A.md`](reviews/4-A.md).
- 4.B A script hook: built on `claude/forge-context-pipeline-eb2941-4-B`, cut from C4. A run of a script
  hook as a line child of Talos from its own launch request (`ScriptHookLines.ts`): the program and every word with a
  `/` from the main line, a bare or absolute program from the machine; its Reads through `readFilesForRun` as read-only
  copies whose paths follow its arguments; its secrets in `environmentFromTalos` for a hook that reads no code, checked
  again at the launch; its bound, its network, its identity and its folder for deliveries. Exit status 0 is yes, any
  other no; the bound, a lost line and an expected file missing or over 64 MiB are "could not run"
  (`ScriptHookEnding.ts`). No job kind, no Playbook step. `bun run verify:forge` green. Security review of the secret's
  path in [`reviews/4-B.md`](reviews/4-B.md); readings in [`run-readings.md`](run-readings.md), "4.B"; lines to 4.D in
  [`lines/4-B-to-4-D.md`](lines/4-B-to-4-D.md) and an unowned file in [`lines/4-B-unowned.md`](lines/4-B-unowned.md).
  No lines were addressed to 4.B.
- 4.C An agent hook: built on `claude/forge-context-pipeline-eb2941-4-C`, cut from C4. The job kinds `agent-hook` and
  `script-hook` with the role `hook-agent`, a hook's `hookId` on the job and in `job-launched`, the outcomes `said-yes`,
  `said-no` and `could-not-run` with a `no`'s findings on `job-ended`; the agent hook's run in a session folder of its
  own, with a read-only snapshot of the commit handed over when it reads code, its instructions from `forge/agents` at
  the main line, its Context through `readFilesForRun`, no secret, its bound in turns, `HookAgentPrompt.md`, its report
  schema, its Bouncer row and two Customs columns. `TALOS_PROTOCOL_VERSION` stays: the launch did not change. The
  progress and log frozen tables are retaken for the new kinds; the pass's wiring, the hook's hand-over row and a spec
  of the launch through the drive are 4.D's (`lines/4-C-to-4-D.md`). Took `stage-3-leftovers.md` item 6 (the run's
  context, `lines/2-I-unowned.md` items 3 to 5). Reviewed: `reviews/4-C.md`.
- 4.D Outcomes and counts, and the stage's end to end: built on `claude/forge-context-pipeline-eb2941-4-D`, cut after
  4.A, 4.B and 4.C. The hooks of a wait run in order, once per version of what they read, which hooks passed read from
  the log (`HookRunUtil.ts`, `HookRuns.ts`); a blocking no returns the work to the agent of [53] and [167], at most its
  count, past which the ticket is parked at its hook point; could not run and a no that halts for User wait for
  `ticket rerun-hook` or `ticket move-past-hook`, logged with who and why; a held ticket starts no run [182]; the
  forecast's hook steps and the attention entry of a hook's wait in `AttentionEntries.ts`, which 4.I feeds to the served
  documents (`lines/4-D-to-4-I.md` item 2). A script hook's job joined to 4.B's line
  (`ScriptHookRuns.ts`), agent hook runs settled in the pass, a hook's deliveries handed over to its own row. Took
  `lines/3-B-to-4-D.md` and the 4-A, 4-B and 4-C lines to 4-D; readings in [`run-readings.md`](run-readings.md), "4.D";
  lines to [`4.H`](lines/4-D-to-4-H.md), [`4.I`](lines/4-D-to-4-I.md) and [unowned](lines/4-D-unowned.md). End to end:
  `HephaestusDrivePass.hooks.spec.ts` with its twin (script hooks: a yes, a run that could not run run again or moved
  past, the ticket delivered); the frozen route held in twenty separate runs; `bun run verify:forge` green. Open: the
  agent hook's no in the end to end, a "Done when" item of 4.D carried to 4.H, waits for git recordings of its
  instructions and snapshot, and the gate verbs' [178] check (`lines/4-D-to-4-H.md` items 5 and 10). Reviewed:
  `reviews/4-D.md`.
- 4.E The gates as each code agent's definition of done (decision 183): built on
  `claude/forge-context-pipeline-eb2941-4-E`. `NextGateStepUtil.ts` answers the next gate step after a run from the run
  order and the placements; every launch that may change the code names its gates in its first and its resuming
  message through `{{nextGates}}`, which replaces `{{gateList}}` and `{{checksLine}}`; a report names the gates it could
  not run (`gatesNotRun`), and Customs V15 asks claims for the next gate step only. `INSTALL_VERSION` 55 with both
  frozen tables and the install recording retaken. Took `lines/4-C-to-4-E.md`; `lines/3-B-to-4-E.md` is 4.H's by the
  cut. Lines to 4.H and 9.B (`lines/4-E-to-4-H.md`, `lines/4-E-unowned.md`); readings in `run-readings.md`, "4.E".
- 4.F Contract and Gaia's server, hooks in the record: built on `claude/forge-context-pipeline-eb2941-4-F`, cut from
  S4-A. Each hook point's hooks in a definition, a change's hook rows, the edits `add-hook`, `save-hook`, `move-hook` and
  `remove-hook` relayed as `pipeline-edit` commands, a refused hook edit placed at the hook's row and field, and the
  board's `pipelineRecord.hookRules` (a new hook's fields and what each hook point offers, judged by forge's own rules),
  in the contract and forge's mappers, and Gaia's ingestion, relay and page types. Forge 6.2, Gaia 4.10, contracts
  6.2.0; Gaia's forge recordings retaken from this checkout at 6.2, `hephaestus-fetch-pipeline-draft` with a hook added
  and one refused. `bun run verify` green with no supported-forge warning. Took `lines/4-A-to-4-F.md` and items 1 and 4
  of `lines/4-A-unowned.md`; readings in [`run-readings.md`](run-readings.md), "4.F"; lines in
  [`lines/4-F-to-4-G.md`](lines/4-F-to-4-G.md), [`lines/4-F-to-4-I.md`](lines/4-F-to-4-I.md) and
  [`lines/4-F-unowned.md`](lines/4-F-unowned.md).
- 4.G Gaia, hooks in edit mode: built on `claude/forge-context-pipeline-eb2941-4-G`. A hook's row in view and edit mode,
  the hook points named and drawn with their dormant ones, "Add a hook", "Edit hook" and "Remove hook" with forge's
  offers per hook point, moving by pointer and by keyboard with the status line, a refused move in place with the
  returned hook's orange ring, "Update pipeline" refused at a row, and the Artifacts panel's "Used by" from a hook's
  Context and Reads; PE3, PE5, PE6, PE10, PE11, PD1 to PD3, PD25's frame and PD26 to PD29 painted in both themes.
  `bun run verify:gaia` green. Took `lines/4-F-to-4-G.md`; readings in [`run-readings.md`](run-readings.md), "4.G";
  lines in [`lines/4-G-to-4-J.md`](lines/4-G-to-4-J.md) and [`lines/4-G-unowned.md`](lines/4-G-unowned.md).
- 4.H "May change the code": built on `claude/forge-context-pipeline-eb2941-4-H`. An agent hook with "May change the
  code" works in the ticket's worktree as a worker, judged by its own Customs column; its commits pass its hook point's
  gates again by the gate run outside a slot (`HookCommitGates.ts`) while the ticket waits, a green handing them over
  (`handedOver` and the run's end with its commit), a red resuming the hook's agent until its resumes are spent; a
  worktree no run holds goes back to the commit handed over. Its first and resuming message, and the returned work of
  any blocking hook (which names the hook and its findings, the reviewer's session carried on), name the next gate
  step's gates through `NextGateStepUtil`. Took `lines/3-B-to-4-E.md`, `lines/4-D-to-4-H.md` and
  `lines/4-E-to-4-H.md`, with their sentences of the rule file, `docs/cli.md` and the refusals' reference; readings in
  [`run-readings.md`](run-readings.md), "4.H"; lines in [`lines/4-H-unowned.md`](lines/4-H-unowned.md). Verified:
  `bun run verify`, the end to end specs of stages 1, 2 and 4 with their twins, and the frozen route in twenty separate
  runs. Open, so its "Done when" is not met: the agent hook in the end to end and the specs of the worktree hook's own
  git calls, which need a git recording (`lines/4-H-unowned.md` item 1). Review: [`reviews/4-H.md`](reviews/4-H.md).
- 4.I Contract and Gaia's server, hook runs and the wait: built on `claude/forge-context-pipeline-eb2941-4-I`, cut after
  4.D and 4.F. A waiting ticket's `hookPoint` on the board document (each hook of its wait with its standing, its runs and
  their outcomes, User's moves with who and why, and the moves forge takes now, read by `TicketHookPointViewUtil.ts`), the
  forecast steps `at-hook-point` and `hook-run`, the attention kind `hook-wait` in the board document and the monitor
  (`hookWaits` fed from `Board.hookWaitsOf`), no approval offered at a ticket's hook point, and the board commands
  `ticket-hook-run-again` and `ticket-hook-move-past`, each with its mapper and a recording (the compatibility registry
  gains no entry, since no endpoint was added, and `ForgeCompatibilityRegistry.spec.ts` says so); Gaia's inbox and the fleet's attention name "Hook". Forge 6.3, Gaia 4.11, contracts 6.3.0, V22; Gaia's
  forge recordings retaken at 6.3, `hephaestus-fetch-board` with both commands refused. `bun run verify` green with no
  supported-forge warning. Took `lines/3-B-to-4-F.md`, `lines/4-D-to-4-I.md`, `lines/4-F-to-4-I.md` and items 6 and 14
  of `lines/2-I-unowned.md`; readings in [`run-readings.md`](run-readings.md), "4.I"; lines in
  [`lines/4-I-to-4-J.md`](lines/4-I-to-4-J.md) and [`lines/4-I-to-4-H.md`](lines/4-I-to-4-H.md).
- 4.J Gaia, a ticket's hooks and a hook that could not run: built on `claude/forge-context-pipeline-eb2941-4-J`. TK8 on a
  ticket's artifacts page: "Waiting on you" over the hook and its phase, the alert of a hook that could not run (or said no and halts)
  with why, its file "Not delivered", and "Run <hook> again" and "Move past <hook>" offered as forge offers them, each asking why and
  sending `ticket-hook-run-again` or `ticket-hook-move-past`, forge's refusal shown beside it; the ticket form's "Hooks", each hook
  point passed, waiting here or ahead, with each hook's standing, runs, outcomes and moves by hand; the forecast's `at-hook-point` and
  `hook-run` steps worded. TK8 and a no that halts painted in both themes. `bun run verify:gaia` green. Took
  `lines/4-G-to-4-J.md` and `lines/4-I-to-4-J.md`; readings in [`run-readings.md`](run-readings.md), "4.J"; lines in
  [`lines/4-J-unowned.md`](lines/4-J-unowned.md).

### Stage 5. Approvals and sign-offs

The cut of stage 5 into packages, with their worktrees, files, lines and dependency graph, is
[`cut-stage-5.md`](cut-stage-5.md). Its readings are in [`run-readings.md`](run-readings.md), "The cut of stage 5". The
owner's questions the stage waited for (B15 to B20, D11, D21 to D26) are answered in
[`owner-questions.md`](owner-questions.md), and the notes of 5.G and 5.H are written and reviewed.

- 5.A Approvals in the record: built on `claude/forge-context-pipeline-eb2941-5-A`, cut from C5. Each approval's
  "You must sign off", "You also see" and "Show me" in the definition and the draft, Approve the code's fixed rows (stored
  by no list, counting as a file to sign off) and its threshold for asking again after the merge, starting at Airlock
  merge's [130], [163]; a hook done by User (`SignOffHook`) at every hook point but after the merge, with its lists [23], [51], [180]; `kept-by-forge`
  entries in a hook's Context or Reads, `meta.json` everywhere and the notes after Approve the code and after the merge
  [131], [137] (5.H's line); `save-approval-step` with the lists and the threshold, picking an entry of the other list
  moving it; the refusals `nothing-to-sign-off`, `in-both-lists`, `constitution-to-sign-off`, `delivery-still-read` and
  the readers of [23], [67] at approvals [96], [102], [153], [174]; the move check of [57] on each approval's own list
  (`stage-4-leftovers.md` items 12 and 18). The definition's format is 9, with the rule file; `FrozenPipelineProblems.json`
  and the version's and draft's specs retaken; `bun run verify:forge` green. Readings in
  [`run-readings.md`](run-readings.md), "5.A"; lines in [`lines/5-A-to-5-B.md`](lines/5-A-to-5-B.md) and
  [`lines/5-A-to-5-E.md`](lines/5-A-to-5-E.md). Open: a ticket waits at a hook done by User until 5.B makes it halt with
  its sign-off; the contract carries none of the new fields until 5.E.
- 5.D The edit session, pins and findings: built on `claude/forge-context-pipeline-eb2941-5-D`, cut from C5 and brought
  up to the run's branch after 5.A, 5.E, 5.G and 5.H. The edit session of any markdown file of a ticket by its ticket and
  file name (`ArtifactSessions.ts`, the `artifact-session-*` kinds, `artifact-findings-send`); every session move and
  the edit command refuse a file past its step [127], [149]; a person's version of a hook's file pins it, and a hand-over
  from changed inputs is offered in the file's session [27], [95]; findings only to the document's own agent, a hook's
  no after the spec, ticket or plan step reopening that step [95], [128]; the spec and plan agents bound in turns only
  until their first delivery, with Compact and Clear [170]; a held ticket starts no turn [182]; no plan out of date and
  `if-person-approved` read as `always` [163]; effect readings refused and `document effect` gone [169]; an edit of the
  ticket's text at a hook point enters it again; the Ticket step's agent's built-in brief (6A reading 12); the hooks due
  again (`stage-4-leftovers.md` items 3, 7, 10). `INSTALL_VERSION` 56 with both frozen tables and the install recording
  retaken; `bun run verify:forge` green. Readings in [`run-readings.md`](run-readings.md), "5.D"; lines in
  [`lines/5-D-to-5-B.md`](lines/5-D-to-5-B.md), [`lines/5-D-to-5-J.md`](lines/5-D-to-5-J.md) and
  [`lines/5-D-unowned.md`](lines/5-D-unowned.md). 5.B removed the effect reader's service, job kind, launch and role;
  the job's type for a session of a file that is no spec or plan, and the Ticket step's agent's role, are open with
  their owner in `stage-5-leftovers.md` item 1.
- 5.G The bring-up, and `merging-main` gone: built on `claude/forge-context-pipeline-eb2941-5-G`, on
  [`5G-approval-of-the-code.md`](5G-approval-of-the-code.md). A passing review and a gated build end their job and merge
  nothing unasked; no job enters `merging-main` (kept in `JOB_STATES` until 9.A, a stored job in it refused), and
  `MainMergeRounds.ts`, the main merge's stored files, the conflict re-review before User's review, its two prompts and
  the flow's three nodes before User's code review are gone. The job kind `bring-up` (`BringUps.ts`, tested on planted
  jobs) resumes the last worker's session with `BringUpToDateMessage.md`, checks its merge, gates it in its role's
  phase and ends `brought-up-to-date`, `bring-up-abandoned` or `failed`; an abandoned branch goes back to the job's
  start, never over uncommitted changes. The run `bring-up` in `NextGateStepUtil`; a resumed session's gates from where
  it starts (`lines/4-E-unowned.md` item 5). The standing (`CodeApprovals.ts`), the git readings
  (`CodeApprovalReadings.ts`), the log's four new kinds; the frozen route amended (`5.G`, [129]), green in twenty
  runs. Lines: [`lines/5-G-to-5-B.md`](lines/5-G-to-5-B.md) (the queue whatever the green, the logging moves, the
  rule file, `docs/cli.md`, the installed reference), [`lines/5-G-to-5-L.md`](lines/5-G-to-5-L.md),
  [`lines/5-G-to-5-I.md`](lines/5-G-to-5-I.md), [`lines/5-G-unowned.md`](lines/5-G-unowned.md); readings in
  [`run-readings.md`](run-readings.md), 5.G. The note was reviewed again after the merge, against the decisions and
  in code and rules; the lines of that review came after 5.B and 5.I were merged, and what of them is not built is
  open for the close of stage 9 ([`lines/5-G-unowned.md`](lines/5-G-unowned.md) item 10).
- 5.H The commits of a ticket: the record, the refs, `meta.json` served: built on
  [`5H-commits-of-a-ticket.md`](5H-commits-of-a-ticket.md): the entry `commit-recorded`, `TicketCommits.recordCommit`,
  the kept refs (`KeptCommitRefs.ts`, `TicketCommitRefs.ts`) made, dropped and swept, the Customs exemption, and
  `meta.json` served through `keptByForge`. Retaken with their reason: `FrozenTicketRecordProblems.json`, where
  `commit-recorded` is now a known entry, so the unknown kind's case names `note-added`, and nine cases of the new
  entry's refusals join 2.B's, `not-a-commit` among them; the git recording, for the call shapes `KEPT_REFS_*` of the
  keep, the listing and the drop that `KeptCommitRefs.integration.spec.ts` records (taken whole, so the scenarios'
  commit names change with the time they were made). Its sites are 5.I's
  ([`lines/5-H-to-5-I.md`](lines/5-H-to-5-I.md)); lines to 5.L and [`lines/5-H-unowned.md`](lines/5-H-unowned.md).
  Second pass, 6 December: the note reviewed again against its decisions and against the built code, and corrected to
  describe what was built; no code changed. A hook done by User that records User's run where the ticket holds no code
  goes to the close of stage 5's second pass (`lines/5-H-unowned.md` item 3; `run-readings.md`, 5.H). `bun run
  verify:forge` green.
- 5.E Contract and Gaia's server, approvals in the record: built on `claude/forge-context-pipeline-eb2941-5-E`, cut after
  5.A. An approval's two lists and "Show me", Approve the code's threshold for asking again after the merge, a hook done by
  User with its lists, and `meta.json` and the notes of the reviews of the code as `kept-by-forge` entries of a hook's
  Context or Reads, in the contract, forge's mappers (5.A's narrowings dropped) and Gaia's ingestion, relay and page types;
  `save-approval-step` relayed with its lists, a refused one placed at its entry or field; `hookRules` with a new hook done by
  User and, per hook point, `doneByYou`, `signsOffTheCode` and `keptByForgeFiles`. Forge 6.4, Gaia 4.12, contracts 6.4.0;
  Gaia's forge recordings retaken at 6.4, `hephaestus-fetch-pipeline-draft` with an approval saved and refused and a hook
  done by User added. `bun run verify` green. Took `lines/5-A-to-5-E.md`, 5.H's menu line and `stage-4-leftovers.md` item 23;
  readings in [`run-readings.md`](run-readings.md), "5.E"; lines in [`lines/5-E-to-5-F.md`](lines/5-E-to-5-F.md) and
  [`lines/5-E-unowned.md`](lines/5-E-unowned.md).
- 5.B Sign-offs in the flow, and the approval of the code's commands: built on `claude/forge-context-pipeline-eb2941-5-B`,
  cut after 5.A, 5.D and 5.G. A ticket at an approval or a hook done by User waits for each file of "You must sign off"
  its record holds, read from its own version; `ticket sign-off` records each by file and version (`sign-off` in
  `meta.json` and the log), a file changed after its sign-off is asked again, and the approval passes once all are signed
  off at their current version, a document's approve, ticket review's ready and a hook done by User passing on them
  [24], [68], [80], [176], [180], [182]. A hook done by User halts the ticket, launches nothing, holds no slot and is a
  wait on User. The approval of the code: `code approve` (the branch's commit with the notes as
  `code-approval-notes-N.md`, the confirms, whatever the green or a predicted conflict), `code review-as-it-is`, `code
  bring-up`, `code bring-up-abandon`; the Playbook steps `start-code-review` and `launch-bring-up`; candidates by the
  order of approving; a ticket under the approval queued whatever its green and never regated outside the Airlock;
  `merge accept`, `merge update` and `mergeAccepted` gone, their kinds refused `command-replaced` until 9.A. The effect
  reader's service, job kind, launch, prompt and role gone; `if-person-approved` offered by nothing. The end to end
  `HephaestusDrivePass.approvals.spec.ts` with its twin; the frozen route amended (`5.B`) and green; the git recording,
  the log's and the progress's frozen tables and the install table retaken; `INSTALL_VERSION` stays 56. Readings in
  [`run-readings.md`](run-readings.md), "5.B"; lines in [`lines/5-B-to-5-C.md`](lines/5-B-to-5-C.md),
  [`lines/5-B-to-5-L.md`](lines/5-B-to-5-L.md), [`lines/5-B-to-5-I.md`](lines/5-B-to-5-I.md) and
  [`lines/5-B-unowned.md`](lines/5-B-unowned.md). Open: 5.D's line for the job's type of a session of any markdown file
  and the Ticket step's agent's role, and 5.G's case "the accept of a branch with a person's commit" in the end to end
  (`lines/5-B-to-5-C.md` items 4 and 5), and a sessionless bring-up's stop (`lines/5-B-unowned.md` item 5). Reviewed
  ([`reviews/5-B.md`](reviews/5-B.md)).
- 5.F Gaia, approvals in edit mode: built on `claude/forge-context-pipeline-eb2941-5-F`, cut after 5.E. "Edit approval"
  (PD10, PD11, PD21, PD22) from each approval's pencil and from the Artifacts panel, with both lists, "Show me", the switch,
  Approve the code's fixed rows and "Asked again after the merge", a refusal drawn at its list; a hook done by User with its
  lists (PD25), saved and placed; a hook's menus ending with `meta.json` and, after Approve the code and the merge, the
  notes, "Kept by forge"; "Signed off at" and "Also available at" in the Artifacts panel read from the lists; the lists in
  Details. Painted in both themes. `bun run verify:gaia` green. Took `lines/5-E-to-5-F.md` and `stage-4-leftovers.md` items
  18 and 24; readings in [`run-readings.md`](run-readings.md), "5.F"; lines in [`lines/5-F-to-5-K.md`](lines/5-F-to-5-K.md)
  and [`lines/5-F-unowned.md`](lines/5-F-unowned.md).
- 5.J Contract and Gaia's server, the edit session: built on `claude/forge-context-pipeline-eb2941-5-J`, cut after 5.D and
  5.E. Each markdown file of a ticket's artifacts carries its edit session (`ArtifactSessionDocuments`: messages, proposals
  with a hook's offer, mode, ready version, fresh start, live agent), each version its `number`, and each file the step
  standing the session's moves judge, so one past its step reads as read only [127], [149]; the contract's
  `ForgeArtifactSessionCommand` (the session's moves by ticket and file name, Compact, Clear and findings [140], [151], [170])
  in place of the `ticket-document-*` kinds but `ticket-document-approve`, and none asks for an effect reading [169]; the
  endpoint `tickets/{ticketId}/documents` gone with `constitutionCommit`, the effect types and their parity lines. Forge 7.0
  with minimum 7.0, contracts 7.0.0; Gaia 4.13 relays the session's commands and reads its documents view from the artifacts
  (`gaiaBoardCommand` 5, `gaiaTicketDocuments` 2); every forge recording of Gaia retaken at 7.0. `bun run verify` green.
  Took `lines/5-D-to-5-J.md`, `lines/2-I-unowned.md` items 8 and 13 and `stage-3-leftovers.md` item 1; readings in
  [`run-readings.md`](run-readings.md), "5.J"; lines in [`lines/5-J-to-5-K.md`](lines/5-J-to-5-K.md),
  [`lines/5-J-to-5-L.md`](lines/5-J-to-5-L.md) and [`lines/5-J-unowned.md`](lines/5-J-unowned.md). Open: an edit session's
  first save of the spec opens no documents of a draft no intake filed (`lines/5-J-unowned.md` item 1).
- 5.C Halts for you, the accept on a red, the move by hand: built on `claude/forge-context-pipeline-eb2941-5-C`, cut
  after 5.B. A hook whose no halts for User waits with its findings, a script's the tail of its output; `ticket
  accept-red` lets the flow past that no with a reason, logged as `hook-red-accepted` naming the run, holding for the
  version the hook read, so a change of the work runs it again [12], [29], [32]; a no is no longer moved past. `ticket
  move-past-approval` moves a ticket by hand past ticket review, a hook done by User or Approve the code with who and
  why (`approval-moved-past`), entering the hook point after it; the move past Approve the code stands in for the
  approval in the candidacy and the order and counts no review (`moved-by-hand`) [36], [130]; the approval of a spec or
  a plan is passed only by its sign-off. Every move by hand reads back as `Board.movesByHandOf`; one list holds the
  standings of User's moves at a hook (`STANDINGS_OF_MOVE`), and `Board.hookRunStandingsOf` the Board's own standings
  for the view; an agent hook whose snapshot git cannot make reaches User as could not run (`stage-4-leftovers.md` items
  8 and 9). The end to end gained the accept of a halting red and the move past a hook done by User; the frozen route
  green. Took `lines/5-B-to-5-C.md` items 1 to 3 and 6; readings in [`run-readings.md`](run-readings.md), "5.C"; lines
  in [`lines/5-C-to-5-I.md`](lines/5-C-to-5-I.md), [`lines/5-C-to-5-N.md`](lines/5-C-to-5-N.md) and
  [`lines/5-C-unowned.md`](lines/5-C-unowned.md). Open: `lines/5-B-to-5-C.md` item 4 (to 5.I) and item 5 (a session of
  any markdown file, `lines/5-C-unowned.md` item 4), and item 6's review count with an ask again (to 5.I).
- 5.K Gaia, a ticket's artifact in the editor: built on `claude/forge-context-pipeline-eb2941-5-K`, cut after 5.F and 5.J.
  The editor opens any markdown artifact of a ticket from its artifacts (`documents/ticket/<id>/file/<name>`, the spec and plan
  by their step's first file), reads the file at its listed version and at the version signed off, shows the changes since with
  its toggle and notice (ED3, ED7, painted in both themes), opens a file past its step read only, offers Compact and Clear to the
  Spec, Ticket and Plan agents, and has no effect pane (`EffectPane`, `EffectTreeModel`, `OutOfDateNotice` gone). Took
  `lines/5-F-to-5-K.md` and `lines/5-J-to-5-K.md`; readings in [`run-readings.md`](run-readings.md), "5.K"; lines in
  [`lines/5-K-to-5-M.md`](lines/5-K-to-5-M.md) and
  [`lines/5-K-unowned.md`](lines/5-K-unowned.md). `bun run verify:gaia` green. The sign-off of a file that is no spec or plan
  sends 5.L's `ticket-sign-off`; moving the spec and the plan onto it too is 5.M's (`lines/5-K-to-5-M.md` item 2).
- 5.L Contract and Gaia's server, a ticket at an approval: built on `claude/forge-context-pipeline-eb2941-5-L`, cut after 5.B and
  5.J. A ticket of the board document carries `approval` while it waits at an approval or a hook done by User (each file with its current
  and signed-off versions and its standing, and since when it waits), its `waivers` from `meta.json` and its `answeredQuestions` from the
  log, and no `commit`; the attention kind `sign-off` with the stamp word `waiting since`; the board command `ticket-sign-off` (each file,
  the code, or every open file), `ticket-document-approve` kept and signing off its file; `meta.json`'s bytes at the file route; the
  branch's commit handed to the merge queue; forge's `EffectReading.ts` and `ControlContext.effectReadings` gone; `hephaestus-api.md`
  with 5.G's sentences. Forge 7.1 with minimum 7.0, contracts 7.1.0; Gaia 4.14 reads and relays them, names the wait "Sign off" in its
  inbox (V25); `hephaestus-fetch-board`, `-supported-forge`, `-ticket-documents` and `-versions` retaken at 7.1. `bun run verify` green.
  Took `lines/5-B-to-5-L.md`, `lines/5-G-to-5-L.md`, `lines/5-H-to-5-L.md`, `lines/5-J-to-5-L.md` (item 2 kept for 9.A) and
  `lines/2-F-unowned.md` item 5; readings in [`run-readings.md`](run-readings.md), "5.L"; lines in [`lines/5-L-to-5-M.md`](lines/5-L-to-5-M.md),
  [`lines/5-L-to-5-I.md`](lines/5-L-to-5-I.md) and [`lines/5-L-unowned.md`](lines/5-L-unowned.md). Open: forge words a hook done by User
  as `hook-wait` until 5.I emits `sign-off` (`lines/5-L-to-5-I.md` item 1).
- 5.I The commits at every run, and the approval of the code at the Airlock: built on
  `claude/forge-context-pipeline-eb2941-5-I`, cut after 5.C and 5.H. Every run that can change the code records its
  start and end in `meta.json` through `Board.recordCommit` (`RunCommitEntries.ts`: the builder, the reviewers, their
  red rounds, returned work in a new run, a bring-up, a hook with "May change the code", the Airlock's merge-in, its
  agents and its landing), User's own runs at Approve the code and at a hook done by User, and the `by-hand` entries
  of `ticket abandon --commit` and `ticket deliver --by-hand --commit`, a commit the repository does not hold refused
  (`commit-does-not-resolve`); a keep that fails is logged `recorded-commit-not-kept` and swept at Hephaestus's start
  and the pass after. A hook's Context or Reads naming `meta.json` gets the record as it stands; `ticket show` prints
  the last recorded commit, the moves by hand and the ticket's text. At the Airlock an agent's change over Approve the
  code's threshold asks the code again with the slot given up keeping the branch (`releaseSlotKeepingTheBranch`), the
  landing lands only the judged tree, and the sweep asks again a signed ticket whose branch moved. The integration
  spec of the readings' git calls (`CodeApprovalGitReadings.integration.spec.ts`) listed and recorded; the frozen
  route amended (`5.H`, [131], [166]) and green; the end to end gained 5.H's case. Took `lines/5-B-to-5-I.md`,
  `lines/5-G-to-5-I.md`, `lines/5-H-to-5-I.md`, `lines/5-C-to-5-I.md` items 1, 2 and 6, `lines/5-L-to-5-I.md` items 1
  and 3 (a hook done by User waits as the attention kind `sign-off`), and `lines/5-G-unowned.md` items 6 to 8.
  Readings in [`run-readings.md`](run-readings.md), "5.I"; lines in [`lines/5-I-to-5-N.md`](lines/5-I-to-5-N.md) and
  [`lines/5-I-unowned.md`](lines/5-I-unowned.md). Open: `lines/5-C-to-5-I.md` items 3 and 4 (the end to end's cases of
  the accept of a branch with a person's commit and of the review count with an ask again, which need a recorded flow
  stage of their own), item 5 and 5.H's case in the end to end's twin, item 7 (after 5.N) and item 8 (a move by hand
  past Approve the spec or the plan, a new entry of the record).
- 5.M Gaia, a ticket at an approval: built on `claude/forge-context-pipeline-eb2941-5-M`, cut after 5.K and 5.L. A ticket waiting at an
  approval or a hook done by User shows it on its artifacts page (TK1, TK3, TK4, TK7, painted in both themes): "You must sign off" with each
  file's version, its sign-off or its changes since signed off, Preview, Open in the editor and "Sign off" (`ticket-sign-off` at the version
  shown); a pattern's files under its fold; a withdrawn file kept, readable, not counted nor signed; a file changed while the screen stood
  open shown as not signed off; "Also available"; "Sign-offs on this ticket"; "Send findings to the planner" and "Sign off all" (every open
  file at the version shown); the whole list folded under it. The ticket's form leads there, shows the answered questions and the waivers,
  and names no commit; the page type's `commit` is gone and `waivers` and `answeredQuestions` are required; the editor signs off the spec
  and the plan through `ticket-sign-off` too; the Artifacts page opens a markdown file in the editor. Took `lines/5-K-to-5-M.md`,
  `lines/5-L-to-5-M.md` and `stage-4-leftovers.md` item 25; readings in [`run-readings.md`](run-readings.md), "5.M"; lines in
  [`lines/5-M-to-5-O.md`](lines/5-M-to-5-O.md) and [`lines/5-M-unowned.md`](lines/5-M-unowned.md). `bun run verify:gaia` green.
- 5.N Contract and Gaia's server, the approval of the code, halts and moves by hand: built on `claude/forge-context-pipeline-eb2941-5-N`,
  cut after 5.C and 5.L. A ticket at Approve the code carries `codeApproval` (its stage, the review's number, the review under way, an ask
  again with the agent's change at the merge, an abandoned or stalled bring-up, the gates it last passed, the summary git reads of its
  branch for `GET /api/v6/board` alone, the notes of earlier reviews and its offers); every ticket its `movesByHand`; an approval its
  `movePastOffered`; a hook of a wait its `redsAccepted` and the offer of the accept; the view reads each hook's standing from the Board
  (`lines/5-C-to-5-N.md`). The board commands `code-approve`, `code-bring-up`, `code-review-as-it-is`, `code-bring-up-abandon`,
  `ticket-approval-move-past` and `ticket-hook-red-accept`, with `merge-accept` and `merge-update` gone from the contract and its mappers;
  the attention kinds `code-asked-again` and `bring-up-stalled` declared and named in Gaia's inbox. Forge 7.2 with minimum 7.0, contracts
  7.2.0, Gaia 4.15; `hephaestus-fetch-board`, `-supported-forge`, `-ticket-documents` and `-versions` retaken at 7.2. `bun run verify`
  green. Took `lines/5-C-to-5-N.md` and 5.G section 9's line to the contract; readings in [`run-readings.md`](run-readings.md), "5.N";
  lines in [`lines/5-N-to-5-I.md`](lines/5-N-to-5-I.md), [`lines/5-N-to-5-O.md`](lines/5-N-to-5-O.md) and
  [`lines/5-N-unowned.md`](lines/5-N-unowned.md). Open: forge words neither new attention kind until 5.I takes
  `lines/5-N-to-5-I.md` item 1, and the summary's two git call shapes wait for their recording (item 4).
- 5.O Gaia, the approval of the code: built on `claude/forge-context-pipeline-eb2941-5-O`, cut after 5.M and 5.N. A ticket at Approve the
  code shows on its artifacts page (TK9, TK10, TK11, TK13, painted in both themes): no approval bar before its review; how far the branch
  is behind with "Bring up to date first" and "Review it as it is" as forge offers them; the bring-up with its agent; a stall with "Run
  again" and "Review it as it was before", asking once to drop uncommitted paths; an abandoned bring-up's reason; the code's row with
  its branch, gates, commits and files; an ask again with the agent's resolution and the whole change one press away; the optional
  notes and one "Approve the code", never disabled, asking one confirm for uncommitted changes and a commit off the review's start. No
  screen offers Accept or "Update branch"; the form leads to the approval, offers the move past an approval with why and lists every move
  by hand; a hook's alert offers "Accept the red"; the Kanban leads with the tickets at Approve the code. Took `lines/5-M-to-5-O.md`,
  `lines/5-N-to-5-O.md` and `lines/5-N-unowned.md` item 1; readings in [`run-readings.md`](run-readings.md), "5.O"; lines in
  [`lines/5-O-unowned.md`](lines/5-O-unowned.md). `bun run verify:gaia` green.

### Stage 6. Forge's own steps, instructions and gates

The cut of stage 6 into packages, with their worktrees, files, lines and dependencies, is
[`cut-stage-6.md`](cut-stage-6.md). B5, A3, D20 and D12 are settled by decision 163. Every package below is built and merged;
the cut was kept at the restart of 6 December (its section 9), and a second pass reviews each package again.

- 6.A Instructions: built on `claude/forge-context-pipeline-eb2941-6-A`, cut from C6, on its reviewed note
  [`6A-instructions.md`](6A-instructions.md). Every agent's instructions are one document, its role brief: a board's
  copy `forge/agents/<file>.md` at the main line's tip, else forge's default `<data>/agents/<file>.md` (`spec-writer`,
  `ticket-writer`, `planner`, `builder`, `reviewer`, `re-reviewer`), the fixed three on the program's text; the craft
  out of `BuildPrompt.md` and `ReviewPrompt.md`, the briefs removed; the constitution as data for a fixed list of
  agents; `InstructionNamesUtil.deliveredNamesOf`; `update` moves `<data>/briefs/defaults/`, `INSTALL_VERSION` 57 with
  both frozen tables and the install recording; Customs reads no list of instruction files; `BoardDocuments.ts` paths
  beside the old. Readings in [`run-readings.md`](run-readings.md), "6.A"; lines to 6.G, 6.P, 6.M, 6.K, 6.C and
  [`lines/6-A-unowned.md`](lines/6-A-unowned.md). `bun run verify:forge` green; the frozen route spec held in twenty
  separate runs. Reviewed again after the restart of 6 December ([`reviews/6-A.md`](reviews/6-A.md), 6.A-R2-1 to
  6.A-R2-3): a dead read of the fixed agents' text removed, two exports made private, the note's section 14 added.
- 6.B Steps and gate steps in the record and the draft: built on `claude/forge-context-pipeline-eb2941-6-B`, cut from
  C6. Every agent step's Context, Spec's, Ticket's and Plan's turns until the first delivery (75), Plan's way of making
  the plan, the builder's and the reviewers' bounds in turns (150, 75, 75) and the reviewers' `readsTheCode`; each gate
  step's switch (Airlock merge's "Run merge gates") and `whenAGateFails` (returns the work at most 2, or halts for you);
  their edits (`save-agent-step`, `save-gate-step`, `set-step-switch` on a gate step) and refusals, a step's Context
  checked at "Update pipeline" with [174]'s dormant entries kept; the draft's `boardDocumentChanges` and `leftDialogs`
  and the version's `boardDocumentsCommit`, stored empty and null. The definition's format is 10 and the draft's 2,
  with the rule file; `FrozenPipelineProblems.json` and the version's and draft's specs retaken. Stage 5's item 11:
  `delivery-still-read` for every reader in the draft (`ReaderRulesUtil.ts`), and an edit's refusal returned beside the
  definition it made, so a refusal inside a hook's move or save is placed at its row. Readings in
  [`run-readings.md`](run-readings.md), "6.B"; lines in `lines/6-B-to-6-D.md`, `6-B-to-6-E.md`, `6-B-to-6-G.md` and
  `6-B-to-6-C.md`. Open then: nothing ran the new fields until 6.G and 6.C; the contract carried none until 6.E. Reviewed
  again at `7f8e7f04d` on the stage's merged work (`reviews/6-B.md`, second pass): no finding; the new fields now have
  their readers in 6.G, 6.C and 6.E, and the draft's format is 3 since 6.D. `bun run verify:forge` green.
- 6.H A gate line that hangs, prepare steps, and the gates' statistics: built on `claude/forge-context-pipeline-eb2941-6-H`; lines to 6.L and 6.C, `lines/6-H-unowned.md`. Reviewed again after the stage's close: a track build whose line merge conflicted prepares its merged tree before its own gates (`reviews/6-H.md`, R2-1).
- 6.D Board documents in the draft: built on `claude/forge-context-pipeline-eb2941-6-D`, cut from S6-B; took
  `lines/6-B-to-6-D.md`, `stage-4-leftovers.md` item 5 with `lines/4-A-unowned.md` items 3 and 6 and
  `lines/4-H-unowned.md` item 2. The constitution and an agent hook's own instructions are written in the draft
  (`write-board-document`, `pipeline write`), by User or by the pipeline agent, a document's first save its one change
  and a save of the main line's text dropping it; forge's default is read only. "Update pipeline" over documents the
  main line lacks waits (`updateRequest`) for one `constitution-commit` job of the main line's Airlock, which lands the
  commit and writes the version with it as `boardDocumentsCommit` in the same hold; a dirty main checkout holds it, a
  moved document refuses it. [178] reads the draft's file and the main line, in "Update pipeline" and every `gate`
  verb (`HookInstructionsCheck.ts`); a `gate` verb refuses a draft that changes a document. Who applied a document
  (`BoardDocumentVersions.applierOf`); left dialogs with a reserved hook id. The rule file, `docs/cli.md` and
  `refusals.md` with it; no frozen table moved. Readings in [`run-readings.md`](run-readings.md), "6.D"; lines in
  `lines/6-D-to-6-M.md`, `6-D-to-6-G.md`, `6-D-to-6-K.md`, `6-D-to-6-C.md` and `6-D-unowned.md`. Open: the role
  policy's admission of the pipeline agent's write and its wording (6.G); the contract (6.K); a copy's path and removal
  (6.M); the author of a commit no version made needs the git recording (6.C). Reviewed again at `a15ad2f91` on the
  stage's merged work (`reviews/6-D.md`, second pass): a `gate` verb during a setup met the update's checks and refused
  a hook whose instructions only the setup's draft wrote; it now meets an edit's check there, and every check of
  "Update pipeline" otherwise, the steps' wildcard clash included. Those opens are closed by 6.G, 6.K, 6.M and 6.C.
  `bun run verify:forge` green.
- 6.E Contract and Gaia's server, steps and gate steps in the record: built on `claude/forge-context-pipeline-eb2941-6-E`,
  cut after 6.B. Forge 7.3 serves each agent step's Context and bounds, Plan's way, the reviewers' `readsTheCode`, each gate
  step's `whenAGateFails`, its switch and Airlock merge's "Run merge gates"; `save-agent-step`, `save-gate-step` and
  `set-step-switch` on a gate step take them; a refusal raised inside an edit and a refused `pipeline-update` carry their
  place. Gaia 4.16 reads and relays them; contracts 7.3.0; every forge recording of Gaia retaken at 7.3. Readings in
  [`run-readings.md`](run-readings.md), "6.E"; lines in `lines/6-E-to-6-F.md` and `6-E-to-6-O.md`. Open: the draft's board
  documents' keys reach the contract with 6.K. Reviewed again at `d11980132` on the stage's merged work (`reviews/6-E.md`,
  second pass): one stale docblock fixed in `PipelineDraftRefusalMappingUtil.ts`; `bun run verify` green with no
  supported-forge warning.
- 6.P The Ticket step's agent and a session of any markdown file: built on `claude/forge-context-pipeline-eb2941-6-P`, cut
  after 6.A and 6.H. A document agent's job is named by its file (`Job.fileName`, stored in `progress.json`) beside
  `TicketDocumentKind`; the Playbook's `launch-document-agent` starts the agent of `ticket.md` in the route "Single
  ticket" (`ticket-writer`, on the `ticket` step's instructions and the constitution, on the Spec agent's model and
  effort) and the editing agent of a hook's markdown file (`editing-agent`, no document) for a message queued while the
  file stands at its step; turn stop, Compact and Clear act on them; a hook's offer is written as told and starts no
  turn; `agentJobId` is filled for any file; `documentKindOf` finds the spec and the plan by the ticket's own steps, so
  the first save of `spec.md` on a draft filed by `ticket add` opens the documents. Readings in
  [`run-readings.md`](run-readings.md), "6.P"; lines to 6.G, 6.N, 6.C and
  [`lines/6-P-unowned.md`](lines/6-P-unowned.md). `bun run verify:forge` and `verify:gaia` green; the frozen route spec
  held in twenty separate runs. Open: a file agent that is no spec's or plan's changes nothing of its file yet (unowned
  items 1 and 2); its DrivePass end to end waits for 6.C's git shape (`lines/6-P-to-6-C.md` item 1). Reviewed again
  after the stage's close ([`reviews/6-P.md`](reviews/6-P.md), 6.P-R2-1 and 6.P-R2-2): every line of 6.P is taken (the
  file agent's moves by 9.H, its DrivePass turn on `ticket.md` by 9.N); a compacted file agent's successor no longer gets a
  hook's offer as its own nor the notice to User; `Bouncer.ts`'s second list of the roles is unowned item 5, and a
  Compact after a Clear giving the pre-Clear conversation is item 6, both for stage 9's close (6.P-D7, 6.P-D8).
- 6.F Gaia, the steps: built on `claude/forge-context-pipeline-eb2941-6-F`, cut after 6.E. "Edit step" for Spec, Ticket, Plan, Builder,
  Reviewer and Re-review (`dialogs/steps/`): Context with "Add context" offering files delivered before the step, the bound with its
  warning over 200 turns, "A snapshot of the code" on the reviewers, Re-review's threshold, "How the plan is made" on Plan alone;
  each step's Details; "Used by" read from the steps' Context; PD4 to PD7, PD17 to PD20, PD30 and PE12 painted in both themes. Stage
  5's items 23 to 25: changes drawn in Code and Split, the editing agent's own Flint habitat, Staging smoke's no offering the red's
  accept. Readings in [`run-readings.md`](run-readings.md), "6.F"; lines in `lines/6-F-to-6-J.md`, `6-F-to-6-O.md` and
  `6-F-unowned.md`; a step's "Instructions" came with 6.J. Reviewed again at `8c1ac3688` on the stage's merged work
  (`reviews/6-F.md`, second pass): no defect found; `bun run verify:gaia` green.
- 6.L Contract and Gaia's server, the gates' statistics: built on `claude/forge-context-pipeline-eb2941-6-L`, cut after 6.E
  and 6.H. Forge 7.4 serves, in the board's `pipelineRecord`, each applied gate's typical time and red count over its newest 30
  runs, or its benchmark before any run (`gateStatistics`), and `prepareStepsRun`, that each prepare step runs once per worktree and
  again after each merge of the main line; each profile run names its gate by `gateId`. Gaia 4.17 reads them; contracts 7.4.0;
  Gaia's forge recordings retaken at 7.4, the board's with a benchmark in the statistics. Readings in
  [`run-readings.md`](run-readings.md), "6.L"; lines in `lines/6-L-to-6-I.md` and `lines/6-L-unowned.md`. Reviewed again after stage 8: the
  contract's and the API reference's words on the gates' statistics name the setup draft's gates forge 7.7 serves (`reviews/6-L.md`, R2-1).
- 6.M Copies of instructions in the draft: built on `claude/forge-context-pipeline-eb2941-6-M`, cut after 6.A and 6.D.
  `copy-instructions` and `return-instructions-to-default`, edits of `pipeline-edit` for the six `CopyableAgentStep`s
  only (any other step malformed at the command), each one change: a copy holds today's installed default and its
  origin (`copiedFromDefaultMarkdown` beside `copiedFromDefaultHash`), which later writes keep; a return drops a copy
  only the draft holds and removes one the main line holds. "Update pipeline" commits `forge/agents/<file>.md` and
  `forge/agents/copied-from/<file>.md` in the one commit, and removes both on a return (`ConstitutionCommits.ts`,
  `ConstitutionCommitAirlock.ts`). A copy on the main line is the board's to write. `BoardDocumentVersions.copyOriginOf`
  and `defaultChangedSinceCopied` for the origin and the notice. `boardDocumentPathOf` and a hook's path read from
  `BoardDocuments.ts`; `PipelineDraftControls.hookInstructionsPathOf` and `AgentHookSessions.instructionsPathOf` gone.
  Refusals `instructions-already-copied` and `default-instructions-unread`; `docs/cli.md` with the new installed layout
  (`lines/6-A-to-6-M.md` item 5) and `refusals.md`; no frozen table and no install table moved. Readings in
  [`run-readings.md`](run-readings.md), "6.M"; lines in `lines/6-M-to-6-K.md`, `6-M-to-6-C.md`, `6-M-to-6-G.md` and
  `6-M-unowned.md`. Open: the launch's reading of a copy committed while the main checkout is elsewhere, and one list
  of the copies' file names (6.G); the contract and Gaia (6.K); the rule file's sentences and the recording of a
  removal (6.C); `docs/glossary.md` (unowned). Reviewed again at `444c618d1` on the stage's merged work
  (`reviews/6-M.md`, second pass): a spec now holds that an update of a written main line copy commits the copy alone
  and leaves its origin; the opens above were since closed by 6.G, 6.K, 6.C and the stage 9 packages.
- 6.G Agent steps at launch: built on `claude/forge-context-pipeline-eb2941-6-G`, cut after 6.D and 6.P. Each step's agent,
  the Ticket step's included, launches on its step in the pipeline its ticket runs on (`JobAgentStepUtil.ts`): its model
  and effort, its Context (the files and the constitution it names, an entry only the route not taken delivers dormant)
  and its bound in turns, recorded at the job's first launch (`SessionBounds.ts`): the builder's and the reviewers' over
  the session, Spec's, Ticket's and Plan's until their first delivery. No prompt states a budget of calls; the
  constitution, and the pipeline agent's board documents in the draft, come again in the message that resumes a session
  once they changed; the plan is made alone or in a conversation; a reviewer without the code works in a folder of its
  own and its review that does not hold returns the work to the builder [175]; the product owner, the pipeline agent,
  the Assistant and the editing agent of a hook's file run on forge's pair [179]; the pipeline agent's
  `pipeline write` is admitted; 6.M's lines applied (one list of the copies' names, a copy read once a version committed
  the board's documents). Both rule files updated, the [183] sentence reworded. Readings in
  [`run-readings.md`](run-readings.md), "6.G"; lines in `lines/6-G-to-6-C.md` and `6-G-to-6-N.md`. Open: 6.A's line 9
  (the plan's illustrations and notes, item 3 to 6.C); the next gate step of a reviewer without the code (item 1 to
  6.C); 6.D's line 4 (`HatchInbox.ts`, unowned).
- 6.I Gaia, the gates: built on `claude/forge-context-pipeline-eb2941-6-I`, cut after 6.L. "Edit step" of Build gates, Review gates and
  Airlock merge (`dialogs/gates/`): "Run <phase> gates", a gate defined once and placed in each step in its own order with its typical
  time here, "Add a gate" and "Define a new gate", returns the work at most a count or halts for you, Airlock merge's re-review off with
  its reason while Review is off; "Edit gate", "New gate", "Edit prepare step" and "Add a prepare step" with their refusals in place; the
  Gates panel (`views/pipeline/gates/`) with each gate's figure over its last 30 runs, the benchmark before any run, "Stopped", the
  totals and the prepare steps' line. Readings in [`run-readings.md`](run-readings.md), "6.I"; the wiring and the paint in
  `lines/6-I-to-6-J.md`, which 6.J wired and painted; a prepare step's typical time is read from forge 7.8's `prepareStepStatistics`.
  Reviewed again after the restart of 6 December ([`reviews/6-I.md`](reviews/6-I.md), 6.I-R2-1 to 6.I-R2-4): the refused name and fix
  command marked on their fields, the gate list's count of runs read from the statistics.
- 6.K Contract and Gaia's server, instructions and board documents: built on `claude/forge-context-pipeline-eb2941-6-K`, cut
  after 6.L and 6.M. Forge 7.5 serves `GET /api/v1/pipeline/board-documents` (the constitution, each of the six steps' default,
  copy, origin and whether the default changed since, each agent hook's own instructions, who applied each, and the Board artifacts
  of the applied version and of the draft with who uses the constitution and each agent's source, path, version and delivered
  names), a board document's versions on the main line and one version's text (`BoardDocumentsReading.ts`,
  `BoardDocumentsMappingUtil.ts`, three registry entries); the draft's `boardDocumentChanges`, `leftDialogs` and `updateRequest`
  and a version's `boardDocumentsCommit`; the edits `write-board-document`, `copy-instructions`, `return-instructions-to-default`
  and `add-hook`'s `reservedHookId` through `pipeline-edit`, and `pipeline-dialog-leave` and `pipeline-dialog-drop` as board
  commands; an Update waiting for its board documents' commit answers the draft. Gaia 4.18 relays them (three routes under
  `gaiaBoardArtifacts`, `BoardArtifactsClient.ts`); contracts 7.5.0; Gaia's forge recordings retaken at 7.5, with the new
  `hephaestus-fetch-board-documents`. Readings in [`run-readings.md`](run-readings.md), "6.K"; lines in `lines/6-K-to-6-J.md`
  and `lines/6-K-unowned.md`. Reviewed again on the run's branch after stage 9 (`reviews/6-K.md`): the page's `save-gate-step`
  words the Airlock merge threshold as forge takes it (`lines/6-I-unowned.md` item 2); the opens of the build were since closed by
  8.A, 8.D, 9.E and 9.I. Open: a forge spec of an Update that waits, at the route (`lines/6-K-unowned.md` item 7, proposed 9.C).
- 6.C Gate steps in the flow, and the stage's end to end: built on `claude/forge-context-pipeline-eb2941-6-C`, cut after 6.G
  and 6.M. Each gate step runs its gates only with its switch on (the phase hash counts what a run runs), "Run merge gates"
  off lands the merged tree with no gate run, the agents' change still measured; a red gate returns the work at most its
  gate step's count, read from the ticket's pipeline and written into the red handoff, which the Playbook, a bring-up,
  the Airlock, a stale green, a hook's commits and the catch-up read; "halts for you" waits for User at the first red
  (`gate-halts-for-you`); `NextGateStepUtil` tells none where the step is off or the reviewer has no code. Stage 5's
  Airlock specs: the agents' change over and under Approve the code's threshold, the landing after a new sign-off, a head
  git cannot read; a script hook's Reads of `meta.json`. The lines of 6.A, 6.B, 6.G, 6.H, 6.M and 6.P on the rule file,
  the 60-minute bound in `docs/cli.md`, the plan's proposed Delivers, a file agent's `fileName` at its launch and a
  removal's recorded staging. The stage's end to end, `HephaestusDrivePass.instructionsAndGates.spec.ts` with its twin;
  the git recording retaken. Readings in [`run-readings.md`](run-readings.md), "6.C"; lines in
  [`lines/6-C-unowned.md`](lines/6-C-unowned.md).
- 6.N Contract and Gaia's server, a ticket's artifacts by its own version: built on `claude/forge-context-pipeline-eb2941-6-N`, cut
  after 6.G and 6.K. Forge 7.6 serves on a ticket's artifacts its `currentStep` and the `pipeline` it runs on (the phases its runs read,
  the version it was filed under, each hook point of its route passed, waited at or ahead with its version's hooks), a hook as a file's
  deliverer with its undelivered files listed, and each version's `madeFrom`; Approve the code's `bringUpGates`, read from the
  bring-up's job folder; and `GET /api/v1/tickets/{ticketId}/code-change` (each commit with who in the ticket's runs made it, the files
  and the diff), one registry entry. The monitor's `callBudget` reads the recorded bound; each document agent stands on its own step.
  Gaia 4.19 relays them (`forgeTicketCodeChange`, `gaiaTicketCodeChange`, the page's `deliveringHookId`); contracts 7.6.0; Gaia's forge
  recordings retaken at 7.6. Readings in [`run-readings.md`](run-readings.md), "6.N"; lines in `lines/6-N-to-6-O.md`,
  `6-N-to-6-C.md` and `6-N-unowned.md`. Open: the diff's git call shape in the git recording, and a Board method naming a ticket's
  place (6.C); the page's use of it all (6.O).
- 6.J Gaia, board documents, the editors and the Board artifacts panel: built on `claude/forge-context-pipeline-eb2941-6-J`, cut after
  6.F, 6.I and 6.K. The Board artifacts panel (`views/pipeline/panels/board-artifacts/`, PV7, PE14, PE15) with the constitution and each
  agent's instructions in use, their source, path, version and who applied it, "Open" or "Write", and its names opening the dialogs in
  edit mode and folding a row's Details open in view mode; "Write" in the box of an update refused at an agent hook; the three side
  panels one at a time; the editor of a board document (`views/documents/BoardDocumentView.tsx`, ED1, ED2, ED4 to ED6, ED8)
  with its earlier versions read only, the copy's notice, "See what changed", "Copy and change" and "Back to forge's default", each save
  one edit of the draft; "Instructions" in each step's dialog and Details, and in a placed agent hook's dialog, with the names they do or
  do not deliver beside Delivers; a dialog left for the editor and opened again as left. 6.I's dialogs and Gates panel wired into view
  and edit mode and painted (PV4, PE9, PE13, PD8, PD9, PD12 to PD14, PD23, PD24, PD31 to PD33). Readings in
  [`run-readings.md`](run-readings.md), "6.J"; lines in `lines/6-J-to-6-O.md` and `lines/6-J-unowned.md`. Open: "Write" from "Add a
  hook" and the pipeline agent's conversation and comments beside a board document (`lines/6-J-unowned.md` items 5 and 6).
- 6.O Gaia, a ticket's artifacts by its own version: built on `claude/forge-context-pipeline-eb2941-6-O`, cut after 6.J and 6.N. A
  ticket's artifacts page heads with the step it stands at over its phase; it and the approvals read every name and list from the ticket's
  own pipeline, so a passed hook point's hook keeps its name after a later version dropped it, and "Also available" is the ticket's
  version's; a hook's file not delivered yet stands under the hook that delivers it, with "After the merge" listed; "Made from" on an
  approval; on Approve the code who in the ticket's runs made each commit, "Open the diff" with git's diff as text, and a bring-up's
  gates each with its standing. Painted in both themes (TK1, TK2, TK5, TK9, TK10, TK11, TK13, with TK2-earlier-version, TK9-diff and
  TK10-gates-running). Readings in [`run-readings.md`](run-readings.md), "6.O"; lines in `lines/6-O-unowned.md`. Open: the ticket form's
  hook points still read the applied version (item 1 there).

### Stage 7. Reopening

Not built in this run (decision 154).

### Stage 8. Setting up a board

The cut, with each package's files, lines and checks, is [`cut-stage-8.md`](cut-stage-8.md).

- 8.A The setup record: built on `claude/forge-context-pipeline-eb2941-8-A`, cut from C8. The record walks billing, research,
  constitution, pipeline and apply (format 6, `shownStep`, `leftAt`, `agentNotFound`), Continue held by forge (`setup-continue-held`
  with the agent's, the questions' and Billing's holds, the API key read through the context), the agent behind Billing; the setup's
  pipeline and constitution are the one draft of purpose `setup` (draft format 3, a board document's change with its kind and row),
  which a `gate` verb edits during a setup; no sources; the update and advise modes and the record's own draft kinds refused
  `setup-mode-retired`; the pipeline agent beside a board document of the edit draft, its writes held under "Ask first". Readings in
  [`run-readings.md`](run-readings.md), "8.A"; lines in `lines/8-A-to-8-B.md`, `8-A-to-8-C.md`, `8-A-to-8-D.md` and
  `8-A-unowned.md`. Open: the contract's page types (8.D), the agent's text and the install version (8.B), Apply's commit of
  every board document of the setup draft (8.C).
- 8.H The pipeline a setup starts from: built. `constants/PipelineDefaults.spec.ts` walks `defaultDefinitionOf()` on both
  routes; every default held already (empty Delivers of the builder and both reviewers, their Context with the route's own
  document live and the other dormant, `readsTheCode` on, each gate step's count at 2, Approve the code's threshold at
  Airlock merge's, its "You also see", the drawn names), so no constant was added. Lines in `lines/8-H-to-8-B.md`.
- 8.B The pipeline agent's text: built on `claude/forge-context-pipeline-eb2941-8-B`, cut after 8.A and 8.H. The skill
  walks the five steps, names the step Pipeline and `forge/constitution.md`, no source, no `advise`, no Entities step;
  its pipeline step proposes the draft's edit kinds (review phase on, gates, prepare steps, hooks, approvals as lists
  of files, a copy of instructions with its reason), keeps out what 8.H's spec keeps out unless User asks, and
  `test-criteria.md` only with its hook. `PipelineAgentPipeline.md` replaces `PipelineAgentDesign.md`; the agent beside
  a board document reads `PipelineAgentDocumentPrompt.md`; the brief and the skill name `pipeline write`;
  `Reference.md` holds the edit kinds; INSTALL_VERSION 58 with both frozen tables and the install recording. Readings
  in [`run-readings.md`](run-readings.md), "8.B"; lines in `lines/8-B-unowned.md`.
- 8.C Apply, and the stage's end to end: built on `claude/forge-context-pipeline-eb2941-8-C`, cut after 8.A. Apply runs the
  checks of "Update pipeline" on the setup's draft (`pipeline-draft-refused`, `storage-not-installed` and `has-no-instructions`
  among them), refuses a listed file main holds as another (`board-document-on-main`, naming it), commits exactly the draft's
  board documents in one commit, applies over any other move of main, and stores the version with `apply-pipeline`, the
  request's channel (`applyRequest.through`) and the commit as `boardDocumentsCommit`, the settings beside, and a stored
  `constitution-sources.json` removed. The Board's named moves of the draft's update and left dialogs and the ticket's flow
  position; a `gate` verb during a setup messages its agent. The end to end specs `HephaestusDrivePass.boardSetup` (to the
  first builder, given version 1's Build gates) and `.boardSetupResumed` with their twins, on new recorded flow stages
  (`constitution commit worktree made` to `constitution worktree made`) and the git recording retaken. Readings in
  [`run-readings.md`](run-readings.md), "8.C"; lines in `lines/8-C-unowned.md`.
- 8.D Contract and Gaia's server: built on `claude/forge-context-pipeline-eb2941-8-D`, cut from S8-A. Forge 7.7 (contracts 7.7.0) and
  Gaia 4.20, `SUPPORTED_FORGE_VERSION` 7.7, each addition beside the old: the setup's step `pipeline` (step states keep `agent` and `design`
  for older clients), the record's `shownStep`, `leftAt` and `agentNotFound`, beside it `continueHold`, `billingKey` and `apply` (the paths
  Apply commits and the draft's storage); the monitor's `pipeline` (V16 met, carried to the fleet document); a draft change's row of a
  board document and the draft's `documentAgent`; `pipeline-setup-start` with no agent, `pipeline-setup-step` `open`, the four commands of
  the pipeline agent beside a board document, the retired kinds refused `setup-mode-retired`; the setup draft's new gates in the gates'
  statistics. Gaia's model and page name the five steps alone, the router drawing the design step for `pipeline` until 8.I. Every forge
  recording of Gaia retaken. Readings in [`run-readings.md`](run-readings.md), "8.D"; lines in `lines/8-D-to-8-E.md`, `8-D-to-8-F.md`,
  `8-D-to-8-G.md`, `8-D-to-8-I.md` and `8-D-unowned.md`. Open: the version an Apply stores, not served (`lines/8-D-unowned.md` item 2).
- 8.E Gaia, the setup's frame and the agent's panel: built on `claude/forge-context-pipeline-eb2941-8-E`. The step indicator, a `nav`
  "Setting up the pipeline" whose reached steps open by `move: 'open'`; "More for this forge" with "Stop the setup" and "Start over"; the
  frame (`setup/SetupFrame.tsx`) with the question as title and its "?", the resume line, and the footer's "Back", "Draft saved", forge's
  hold in words and Continue; the agent's panel (`agent-panel/SetupAgentPanel.tsx`) in every head state, with its questions, answered
  group, failure and composer chip; the rail worded from the monitor's `pipeline`; SU0's start at Billing. Each with its spec; no class
  is new, the looks handed to 8.I. Coming back opens the step left once 8.I routes by `shownStep` (`lines/8-E-to-8-I.md` item 1). Readings in [`run-readings.md`](run-readings.md), "8.E"; lines in `lines/8-E-to-8-I.md` and
  `8-E-unowned.md`. Painted in both themes at S8-I.
- 8.F Gaia, Pipeline and Apply: built on `claude/forge-context-pipeline-eb2941-8-F`. The Pipeline step as edit mode over
  the setup's draft (`setup/PipelineStep*`, the draft editing shared with edit mode in `edit/DraftEditing.tsx`), with the tag "Proposed",
  the hold and "Continue to apply", a ring on a row a question is about, the side panels in the agent's place with "Pipeline agent"; the
  Apply step (`setup/ApplyStep*`) with its facts, "Change" of Stored in, applying and its refusals; the Gates panel in setup reading the
  setup draft's gates from the statistics by id; "Write" from an unsaved "Add a hook" and back; a board document's row of a draft change.
  Not routed: the router, the agent's panel, the styles, fixtures and artboards are lines to 8.I (`lines/8-F-to-8-I.md`). Readings in
  [`run-readings.md`](run-readings.md), "8.F".
- 8.G Gaia, Billing, Research and Constitution, and the agent beside a board document: built. Billing's answer with the agent found and
  "Change the agent", its ways to bill saved as chosen and SU1b to SU1d in place from forge's hold; Research's findings as layers with
  their verdicts, needs, "Not right" and "Rechecking", growing while the agent still reads; Constitution over the board's editor of the
  draft's `forge/constitution.md`, with no sources and no readers, "Drafting" before its first draft, `SourceChoices.tsx`, the old
  constitution editor and `ScriptRows.tsx` removed; the pipeline agent beside a board document that can change, started, messaged and
  switched between "Ask first" and "Auto-apply", with comments, a proposed edit to apply or discard and an applied one, none beside
  forge's default. Readings in [`run-readings.md`](run-readings.md), "8.G"; lines in `lines/8-G-to-8-I.md` and `8-G-unowned.md`. Painted
  at S8-I.
- 8.I Gaia, the setup wired and painted: built. The router shows an open setup's step by the record's `shownStep` on every route and after
  a reload, in 8.E's frame: Billing, Research and Constitution in `SetupFrame` beside the agent's panel, the Pipeline step in edit mode's
  layout with the frame's head and footer, Apply in the frame with no panel; `setup/agent`, the resume summary, `AgentStep*`,
  `DesignStep*`, `ResumeSummary*`, `SetupIntro.tsx`, `apply/ApplyDialog*` and artboards 9 and 10 removed, so no setup draws the old flow
  dialogs. Wired: the composer's chip from Research's "Not right" (marking "Rechecking" once sent) and from a selection in the
  constitution (a comment on its line), a question's subject link to its row, gate or finding with the ring, the Gates panel's "see the
  question", Billing's own Continue, "Not launched" on every step, the setup's items of "More for this forge" and the constitution's
  editor handed in by the shell. Painted in both themes: SU0 to SU6d with the Pipeline step still proposing (SU7 with view mode), the
  indicator, the panel head's marks and ED1, ED4, ED5 and ED8 with the pipeline agent beside the document; the editor's deviation gone and
  the setup's listed. Readings in [`run-readings.md`](run-readings.md), "8.I"; lines in `lines/8-I-unowned.md`.

### Stage 9. Closing

The cut, with each package's files, lines and checks, is [`cut-stage-9.md`](cut-stage-9.md).

Closed on 11 December 2026 after 9.P's merge (`d562dabb1`); the checks and what is left are in
[`stage-9-leftovers.md`](stage-9-leftovers.md).

- 9.B Forge's documents and the run's: done. The glossary (the ticket and its state, the constitution
  at `forge/constitution.md`, instructions under `<data>/agents/` and `forge/agents/`, gate steps and the retired checks
  line, the job kinds, states and outcomes, the turn bound, hooks, the script hook's risks, the bring-up, the setup's
  five steps), `getting-started.md`, `running-a-board.md`, `runbook.md`, `ticket-lifecycle.md` with `happy-path` and
  `ways-back` redrawn (`ways-back.svg` new), the compounding research, `.claude/rules/skills.md`; `context-pipeline.md`
  sections 1 and 3 to 11 rewritten against section 2, `hephaestus-talos.md` corrected, and `design.md`, `migration.md`,
  `entities-move.md`, the entities strategy and `concept.html` marked as background. Lines to 9.C
  (`lines/9-B-to-9-C.md`) and unowned (`lines/9-B-unowned.md`); readings in `run-readings.md`, "9.B".
- 9.F Gaia's documents: done. `pipeline.md` says what built each part (code, specs, forge 6.0 to 7.7 and Gaia 4.8 to 4.20),
  with no Entities step, five setup steps, nothing left open for the owner and the dark link an argued exception; `board.md`'s
  flow and old artboards withdrawn and the HTML artifact's frame named; `screens.md` A1's pills, `tickets.md` and
  `agent-questions.md` (the route by file name, "Sign off <file>") made true; the design README's row. Lines to 9.C (rules 7 and 10
  checked true), 9.D and `lines/9-F-unowned.md`; readings in `run-readings.md`, "9.F".
- 9.G Gaia: the old pipeline view and its documents removed: built on `claude/forge-context-pipeline-eb2941-9-G`, cut from C9. The
  flow, the live flow, the update mode's editing and agent parts, the old dialogs and gates area and everything only they read are
  removed with their classes, fixtures and specs; a board with no applied version opens the welcome, a record of a retired mode is passed
  over, and view mode's "More for this pipeline" opens the forge's settings. Gaia no longer reads `pipelineFlow`, `pipelineHistory` or
  the setup record's `draft`, and of the old `pipeline` only its billing (`storedBilling`) and the Assistant's switch. Stage 8's small
  removals done; `CommentRuns.spec.ts` catches a two-letter artboard mark. The pipeline's, the setup's and the board documents' artboards
  are in `PipelineArtboards.tsx` and `PipelineScreens.visual.spec.ts`. Took `lines/1-J-to-9-A.md`; readings in
  [`run-readings.md`](run-readings.md), "9.G"; lines in `lines/9-G-to-9-E.md`, `9-G-to-9-D.md`, `9-G-to-9-M.md`, `9-G-unowned.md`.
- 9.H Forge: the agents of any file, and the moves by hand: built on `claude/forge-context-pipeline-eb2941-9-H`, cut from C9. The
  Ticket step's agent and the editing agent of a hook's file propose, ready and ask on their file (`Jobs.liveFileAgentOf`,
  `ArtifactSessions.proposeOfAgent`), held to the turn's end, each applied edit a version stamped `edit-session` that pins a hook's file,
  the answer the file's next message, no job-level stop or message (`job-is-file-agent`); the texts of every session file's versions
  held. A move by hand past Approve the spec or the plan is an `approval-moved-past` entry of `meta.json` (format 2, its frozen problems
  retaken), offered by `MoveOffers.approvalMovePastIsOffered`; the view's standings required; `ticket show` prints the moves by hand
  offered; a bring-up stopped with no session ends `bring-up-abandoned` (`stopped-by-user`), unheld; the markdown predicate once
  (`fileTakesAnEditSession`); `ArtifactSession.ts`'s docblock; `refusals.md` with the new refusals, `delivery-still-read`, format 9 and
  every family counted by its table. Readings in [`run-readings.md`](run-readings.md), "9.H"; lines in `lines/9-H-to-9-E.md`,
  `9-H-to-9-N.md`, `9-H-to-9-A.md` and `9-H-unowned.md`.
- 9.I Forge: board documents, instructions and their copies: built. A commit no version made names its author and time
  (`src/lib/git/CommitAuthorship.ts`, `BoardDocumentVersions.applierOf`); `instruction-file-changed` gone; `instructions-missing`
  worded by its three causes; `InstructionsReadWriter.ts`'s docblock names the full SHA-256; a refused hook edit's
  definition held by specs; the copy's main line reading, one name per fact and the copies' writes found built by 6.G and
  6.M. Readings in [`run-readings.md`](run-readings.md), "9.I"; lines in `lines/9-I-to-9-E.md` and `9-I-to-9-N.md`.
- 9.J Forge: gate steps by the ticket's version: done. A ticket's gate run, its manifest, its install and prepare steps,
  the green's phase hash (`MergeQueueMarks.greenIsCurrent`), the sweep, the merged tree's and a hook's gate runs, a red
  gate's command, each code agent's next gate step and its toolchain read the version the ticket was filed under
  (`TicketGatePipelines.ts`, `TicketPipelineVersionUtil.ts`), so a later version stales no earlier ticket's green;
  `worktreeGitFolderWithoutGit` behind the git boundary; the "gate line" comments; a job's gate and install step runs
  end as their exit says, `cannot-run` included (`lines/9-Q-to-9-J.md` items 1 and 2). Lines to 9.E, 9.N, 9.A and
  `lines/9-J-unowned.md`; readings in `run-readings.md`, "9.J".
- 9.K Forge: attention, red handoffs and retired internals: built. A ticket at Approve the code is the `sign-off` of its approval,
  `code-asked-again` where its pass started with an ask again, or `bring-up-stalled`, never `merge-accept`; the red handoff's message
  ends by the job's kind (a build, a review or a merge parks, a hook's run could not run, a bring-up is abandoned); the `merge-conflict`
  kind, the stored `callBudget`, `reReviewFailed`, `keepUnkeptCommits` and `QUESTIONS_SECTION_HEADING` are gone. Readings in
  [`run-readings.md`](run-readings.md), "9.K"; lines in `lines/9-K-to-9-B.md`,
  `lines/9-K-to-9-E.md`, `lines/9-K-to-9-N.md` and `lines/9-K-unowned.md`.
- 9.L Gaia: the inbox, the fleet and the settings: built on `claude/forge-context-pipeline-eb2941-9-L`. A waiting `sign-off` in the
  inbox and in the fleet opens the ticket's artifacts, the approval; the questions panel's Acceptance marks a waiver User granted; the
  fleet's `hook-wait` and `ticket-held` open the artifacts of the ticket their served place names; the inbox says "Approve" for
  `merge-accept`; the setting is `reviews-and-code-approvals` in Gaia's settings and the fleet document, Gaia's settings format 2.0, a
  file of 1.0 refused and set up again by the next change; `reportsNoPipeline` removed. Readings in [`run-readings.md`](run-readings.md),
  "9.L"; lines in `lines/9-L-to-9-E.md`, `9-L-to-9-F.md` and `9-L-to-9-M.md`. Open: the fleet document's version raise and the
  `merge-accept` kind's removal, 9.E's; `screens.md`'s row, 9.F's.
- 9.O Gaia: the interim documents route removed: built on `claude/forge-context-pipeline-eb2941-9-O`, cut from C9. The
  route, its relay, composer, mappers, client, page types and log kind are gone; the editor's types moved beside the
  ticket's artifacts; the route left the registry with the minimum supported raised to 4.16. The recording stays, read by
  other specs. Lines to 9.E and 9.M in `lines/9-O-to-9-E.md` and `lines/9-O-to-9-M.md`.
- 9.Q Forge: the gate log, statistics, the asking job and an ended benchmark: built on `claude/forge-context-pipeline-eb2941-9-Q`; lines to 9.E, 9.J, 9.N, 9.C and 9.A. Open: a job's gate and install steps log `cannot-run` once 9.J (or 9.A) takes `lines/9-Q-to-9-J.md`.
- 9.E Contract, forge's mappers and Gaia's server: built on `claude/forge-context-pipeline-eb2941-9-E`. The old pipeline document, its
  flow, history and choices, the setup's retired mode, steps, draft, edits and sources, the retired command kinds with the `advise`
  verb, `merging-main` and `merge-accept` are gone from the contract, forge and Gaia; the board's settings, a prepare step's statistics,
  `cannot-run`, a commit's author and time, the Apply's version and `board-document-on-main` are served and mapped, with
  `unknown-board-document-version` worded. Forge 7.8 (minimum 7.8), Gaia 4.21 (minimum 4.21); the forge recordings retaken. Took the
  lines of 9.G, 9.H, 9.I, 9.J (items 2 to 4 handed on), 9.K, 9.L, 9.O and 9.Q; readings in [`run-readings.md`](run-readings.md),
  "9.E"; lines to 9.A, 9.C, 9.D and 9.M in `lines/9-E-to-*.md`. `bun run verify` green.
- 9.N Forge's recordings and the end to end: built on `claude/forge-context-pipeline-eb2941-9-N`, cut after 9.H, 9.I, 9.J, 9.K and
  9.Q. `HephaestusDrivePass.closing.spec.ts` walks an empty board through the setup's five steps and Apply to version 1 on "Spec,
  then plan", the spec's agent's proposal, Approve the spec with its move by hand offered, the plan's agent, Approve the plan, the
  builder told version 1's Build gates, the review and Approve the code to the landing, on new flow stages of the landed
  constitution; its twin holds the spec's agent live on the real Talos. The frozen route's `merge update` variants are renamed
  `code bring-up` by an amendment of their own (`variant name`) and passed twenty separate runs. The git recording (the author of a
  commit and a branch's code change recorded, two shapes no code makes dropped) and the Talos recording are retaken, and the
  test run's own boundaries recorded on darwin. The review added the Ticket step's agent's turn on its own recorded snapshot
  (`HephaestusDrivePass.ticketArtifacts.spec.ts`), dropped three recorded answers no code or spec asks, and proved the signed
  commit's author in the boundary's own spec in place of its recorded shape. Open, not done when:
  the agent hook, the reviewer's own fix and the bring-up in the closing walk, and the other cases of the cut's list, each with the
  flow it lacks (`lines/9-N-unowned.md`, review `reviews/9-N.md`); readings in `run-readings.md`, "9.N"; lines to 9.A. Took
  `lines/9-H-to-9-N.md` (items 2, 3 and 5 built; 1 and 4 a reading), `9-I-to-9-N.md` (all; the authorship's playback in
  `BoardDocumentVersions.spec.ts` stays 9.I's file), `9-J-to-9-N.md` (item 3; 1 and 2 left in `lines/9-N-unowned.md`),
  `9-K-to-9-N.md` and `9-Q-to-9-N.md` (all).
- 9.A Forge: the old record and the last retired values removed: built on `claude/forge-context-pipeline-eb2941-9-A`, cut after 9.E
  and 9.N. The old `Pipeline` record, `PipelineFromDefinitionUtil`, `PipelineDefinitionOfPipelineUtil`, `PipelineUtil`,
  `TicketWritingUtil`, `PipelineChangeUtil`, the old file's reader and its problems, the old lists and reading rules are gone; every
  spec's pipeline is built from the definition (`src/testing/PipelineRecordsOfDefinition.ts`); a definition's run shape is
  `GateRunShapeUtil`, and the `gate` verbs print the applied version and the board settings (`AppliedPipelineDocumentUtil`). The ticket
  state's `commit` is retired (read past, never written), `reopen` and `status` take no `--commit`; the retired sources file, the stored
  pipeline text, the refusals nothing raises and the old step-run functions are gone; a ticket's review switch and gate stamp read its
  own version; the job's bound is named in turns. Took `lines/9-E-to-9-A.md` (item 2 handed on), `9-H-to-9-A.md` (item 3 kept as a
  guard), `9-J-to-9-A.md` (item 4 handed on), `9-N-to-9-A.md` and `9-Q-to-9-A.md`; readings in [`run-readings.md`](run-readings.md),
  "9.A"; lines in `lines/9-A-to-9-C.md` and `lines/9-A-unowned.md`. Open: the contract's old lists and `out-of-date`, and
  `TicketDocuments.approve` (`lines/9-A-unowned.md`).
- 9.D The by-eye pass: the pipeline page and the setup: built on `claude/forge-context-pipeline-eb2941-9-D`, cut after 9.E and 9.F. Every
  Pipeline tab, setup and board document screen painted in both themes (evidence in the main checkout's `.claude/.evidence/stage-9-9D/`)
  and compared with `pipeline.md` and `dark-mapping.md`. "Help" in Gaia's top bar opens the help panel through `page/shared/HelpPanelChannel.ts`;
  the library's `Menu` opens above its trigger and overlays a dialog's scrolling body; the panel buttons stand at the head's right; each
  bound shows its unit; a prepare step reads its typical time and when it could not run; a commit no version made names its author;
  Apply reads "Becomes version N" from the served number and an Apply refused at once in forge's sentence (SU6c painted from it); the
  unread change list is removed. The Ticket step's model and effort stay text, as forge refuses them. New deviations listed in
  `pipeline.md`; took `lines/9-E-to-9-D.md`, `9-F-to-9-D.md` and `9-G-to-9-D.md`; readings in `run-readings.md`, "9.D"; lines in
  `lines/9-D-to-9-P.md` and `9-D-unowned.md`. `bun run verify:gaia` green.
- 9.M The by-eye pass: the ticket's screens, the shell and the fleet: built on `claude/forge-context-pipeline-eb2941-9-M`, cut after
  9.E. The ticket's artifacts and approvals (TK1 to TK13), the ticket form, the editor, the questions panel, the inbox and the fleet
  painted in both themes (evidence in the main checkout's `.claude/.evidence/stage-9-9M/`) and compared with their artboards. The form
  reads its hook points from the ticket's own lists through `TicketArtifactsClient.ts`; the board's popovers stand on the library's
  tokens; the inbox opens over a side panel; the artifact frame's navigation gap is named in `docs/architecture.md`'s security
  review. Took `lines/9-E-to-9-M.md`, `9-G-to-9-M.md`, `9-L-to-9-M.md` and `9-O-to-9-M.md`; readings in `run-readings.md`, "9.M";
  deviations for `pipeline.md` in `lines/9-M-to-9-P.md`. `bun run verify:gaia` green.
- 9.C Versions, Gaia's recordings and the last rule lines: built on `claude/forge-context-pipeline-eb2941-9-C`, cut after 9.A, 9.B
  and 9.F. Forge 7.9 (minimum 7.9) for 9.A's answer to a `gate` command, Gaia supporting it at 4.21; `INSTALL_VERSION` 59 with the
  installed reference without the ticket's `commit` and merging main, the pipeline skill told of an ended benchmark, both frozen
  tables and the install recording retaken; the Talos protocol stays 2. Every forge recording of Gaia retaken at one forge code
  version, the board recording with a second board driven past a build and a review to Approve the code. `docs/cli.md`, the
  glossary, `forge.md` and `gaia.md` lines applied. Took `lines/9-A-to-9-C.md`, `9-B-to-9-C.md`, `9-E-to-9-C.md`,
  `9-F-to-9-C.md` and `9-Q-to-9-C.md`; readings in `run-readings.md`, "9.C"; open: `lines/9-C-unowned.md` (a script hook that never
  runs its line on a scratch board, and the recordings of a run that need it). `bun run verify` green.
- 9.P The by-eye pass closed: the shared page files and the deviations: built on `claude/forge-context-pipeline-eb2941-9-P`, cut
  after 9.D and 9.M. PV8 paints "Help" expanded; a board document's earlier commit no version made names git's author and its time;
  `pipeline.agentDefaults`, `pipeline.gateCacheMarks` and the draft's `changes` are no longer carried by Gaia. `pipeline.md`'s
  deviations list holds every argued difference of 9.D and 9.M, the form's hook points corrected. PV8 painted again in both themes
  (evidence in the main checkout's `.claude/.evidence/stage-9-9P/`). Took `lines/9-D-to-9-P.md` and `9-M-to-9-P.md`; readings in
  `run-readings.md`, "9.P". `bun run verify:gaia` green.

### The leftovers round

Done on 11 December 2026: nine packages, each in `.claude/worktrees/L-<letter>`, took the items of
[`stage-9-leftovers.md`](stage-9-leftovers.md); readings in [`run-readings.md`](run-readings.md), "Leftovers". The close
checked `bun run verify` and `verify:integration` green and marked each item there.

- L-H The research and the docs' figures: done (items 24, 25). Merged `bee685d6b`.
- L-B Forge's file agents: done (items 4, 5, 6, the hold of item 9, the stranded `eead5c975`). Merged `129724f2f`.
- L-C The gate run's formats and gate steps: items 8 done, 10 partly (an Airlock's merged tree run is item 27). Merged
  `1a5fe7fa6`.
- L-S The artifact frame's navigation gap: done as far as the platform allows (item 20), `gaiaArtifactFrame` 2. Merged
  `c6c7b0c84`.
- L-F Gaia's page: done (items 18, 19, 21, 22), Gaia 4.22. Merged `6f7a0404f`.
- L-D The contract: done (items 3, 11, 12), forge 7.10, Gaia's forge recordings retaken. Merged `58080dfc4`.
- L-A Forge's domain: done (items 1, 2, 7, the discard of item 9). Merged `9cfa11336`.
- L-G The by-eye pass of the fleet, the editor and the questions panel: done (item 23). Merged `deeed5538`.
- L-E Hook runs, recordings and the end to end: items 16 and 17 done, 13 and 14 partly; found item 26. Merged `fad8511d9`.

### The second leftovers round

Done on 11 December 2026: four packages, each in `.claude/worktrees/M-<key>`, took items 13, 14, 26, 27 and 28 of
[`stage-9-leftovers.md`](stage-9-leftovers.md); readings in [`run-readings.md`](run-readings.md), "Leftovers". The close
checked `bun run verify` (19 of 19) and `verify:integration` (899 pass, 1 skip, 0 fail) green and marked each item there.

- M-28 The root README's panels rendered again: done (item 28), held by `ReadmePanelBoard.spec.ts`. Merged `f78b21718`.
- M-27 An Airlock's merged tree run names its gates by their ids: done (item 27, the rest of item 10), the merged tree
  gate outcome's format 2. Merged `50e0a2ac8`.
- M-26 A second ticket at Approve the code starts its review: done (item 26), but for a ticket behind the main line, which
  the git recording cannot show. Merged `b5e3bd869`.
- M-E Recordings and the end to end: item 13 done (`madeFrom` and `madeBy` recorded), item 14 partly (two tickets at
  Approve the code, 9.J's second ticket); found and fixed a crash of a hook's yes that hands a file over. Merged `850124a41`.

### The third leftovers round

Done on 12 December 2026: four packages, each in `.claude/worktrees/N-<key>`, took item 14's open cases and item 26's last
case of [`stage-9-leftovers.md`](stage-9-leftovers.md), each case in a spec file of its own on flow stages of its own;
readings in [`run-readings.md`](run-readings.md), "Leftovers". The close checked `bun run verify` (19 of 19) and
`verify:integration` (912 pass, 1 skip, 0 fail) green with no fix and marked each item there.

- N-D 9.J's crash case: done (item 14), the builder's commit flow in `CrashMatrix.spec.ts`. Merged `a9c010319`.
- N-A The agent hook's no on the next version, "May change the code" and the hooks after the merge on a track board: done
  (item 14); found item 29. Merged `71e667c6c`.
- N-B The approval of the code's cases and the crash rows: done (item 14); a ticket behind the main line at Approve the
  code: done (item 26), with the pass's fingerprint in `DrivePass.ts` taking User's merge in. Merged `053b241b1`.
- N-C The reviewer's own fix, the bring-up before the approval and a constitution changed before a resume: done (item 14);
  found item 30. Merged `c9e23db0f`.

### The fourth leftovers round

Done on 12 December 2026: two packages, each in `.claude/worktrees/P-<key>`, took item 29 and item 14's last two parts of
[`stage-9-leftovers.md`](stage-9-leftovers.md), each case in a spec file of its own; readings in
[`run-readings.md`](run-readings.md), "Leftovers". The close checked `bun run verify` (19 of 19) and `verify:integration`
(915 pass, 1 skip, 0 fail) green with no fix and marked each item there.

- P-29 A Merge to main with nothing to merge: done (item 29), V3 passes a track-merge build whose HEAD holds the recorded
  main tip. Merged `8806fb5aa`.
- P-14 The [179] draft holding a fixed agent's model, refused, and a main line that moved before or during Apply: done
  (item 14). Merged `6b2a744f1`.

### The fifth leftovers round

Done on 12 December 2026: two packages, each in `.claude/worktrees/Q-<key>`, took item 14's last case and item 30 of
[`stage-9-leftovers.md`](stage-9-leftovers.md), each case in a spec file of its own; readings in
[`run-readings.md`](run-readings.md), "Leftovers". The close checked `bun run verify` (19 of 19) and `verify:integration`
(920 pass, 1 skip, 0 fail) green with no fix and marked each item there.

- Q-14 A pipeline agent beside a board document launched after version 1, on flow stages of its own snapshot: done
  (item 14); a session reopened by User's message now keeps the labelled data its launch found changed. Merged `3b68772cd`.
- Q-30 An abandoned bring-up's `commitsTakenOff` counts only commits the ticket's target does not hold: done (item 30),
  with a several-main-commits case and a conflict-fix case. Merged `50f6eda3d`.
