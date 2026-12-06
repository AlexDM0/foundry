# Stage 8: what is left for later stages

Stage 8 is merged on the run's branch in the order of the cut's graph: 8.H, 8.A, 8.B, 8.D, 8.C, 8.F, 8.G, 8.E and 8.I
(the last merge `0e289243c`). The packages' own reports name what they left; each item below has the stage or package
that owns it. An item that a later package of stage 8 closed is listed as closed, so no one looks for it again. Where a
package proposed an owner in its `lines/8-*-unowned.md`, that owner stands.

## The checks at the stage's close

- `bun install --frozen-lockfile`: no changes.
- `bun run verify` at the root: green, 19 of 19, at `0e289243c`.
- `cd apps/forge && bun run verify:integration`, run at User's word: green at `0e289243c`,
  892 pass, 1 skip (the network-outage session, not recorded yet, the owner's gate G1), 0 fail, in 322 seconds. No fix
  was needed. The two runs went in parallel.

## Closed inside the stage

- 8.H's line to 8.B (`lines/8-H-to-8-B.md`): the skill keeps out what 8.H's spec keeps out and proposes those files
  only when User asks.
- 8.A's line to 8.D (`lines/8-A-to-8-D.md`): the contract carries the step `pipeline`, the `open` move, the holds
  (`continueHold`), a board document's row of a draft change and the draft's `documentAgent`.
- 8.A's line to 8.B (`lines/8-A-to-8-B.md`): the skill and `Reference.md` name no field edits, sources, `design` step or
  `advise`; `PipelineAgentPipeline.md` replaces `PipelineAgentDesign.md`; the agent beside a board document reads
  `PipelineAgentDocumentPrompt.md`; `INSTALL_VERSION` 58.
- 8.A's line to 8.C (`lines/8-A-to-8-C.md`): Apply commits every board document of the setup's draft, and the
  `constitution-sources.json` path is back in the store layout so Apply removes a stored file.
- 8.A's unowned files (`HatchInbox.ts`, `InstructionFiles.ts`, `ConstitutionText.ts`): taken; the relayed `pipeline
  write` reads the main line, which also closes stage 6's leftover item 2.
- Stage 6's leftover item 14 (Board methods): `Board.flowPositionOfTicket` and the named moves (8.C,
  `lines/8-C-unowned.md` item 5).
- 8.C's expected conflicts with 8.D in `BoardPipelineMappingUtil.spec.ts` and `PipelineFactsAssembly.spec.ts`: resolved
  in the merges.
- 8.D's interim step label and router: 8.E named the step "Pipeline" and 8.I routes by `shownStep`; `SETUP_STEP_LABELS`
  is gone, so the step names live in `SETUP_STEP_NAMES` alone.
- 8.F's lines to 8.I (`lines/8-F-to-8-I.md` items 1 to 5): the Pipeline and Apply steps routed, the editor's way back,
  8.E's panel, frame and footer wired, the hold in one wording, the styles, fixtures and artboards SU5 to SU6d.
- 8.G's lines to 8.I (`lines/8-G-to-8-I.md`): the three answers in 8.E's frame, the interim wrappers and their lines in
  `Screens.visual.spec.ts` gone, the constitution's editor handed in by the shell, Research's "Not right" chip and the
  constitution's selection in the composer; the comment format in `board/utils/DocumentCommentUtil.ts`; the editor's
  deviation removed from `pipeline.md` and the setup's listed.
- 8.E's lines to 8.I (`lines/8-E-to-8-I.md`, `lines/8-E-unowned.md` items 1 and 4): the frame and steps by `shownStep`,
  the subject links, chip and Billing hold, "Stop the setup" and "Start over" in the forge bar.
- Painting every setup screen in both themes (8.E, 8.F, 8.G): met at S8-I.
- The full `verify:integration` that 8.C left to the stage's end: the run above.

## Left open

### Forge

1. **The `advise` verb** can go: no file installed at `INSTALL_VERSION` 58 names it (`lines/8-A-unowned.md` item 4,
   `lines/8-B-unowned.md` item 3). Owner: **9.A**.
2. **A message to the pipeline agent when a benchmark ends**: the Bouncer refuses `gate-profile-start` to the agent, so
   the skill tells it that it cannot start one and to ask once User names a gate that did not finish
   (`lines/8-B-unowned.md` item 1, a reading). Owner: **9.A**.
3. **Holding or discarding a proposed edit beside a document** writes no log record; only applying it logs
   `pipeline-draft-changed` (a reading of 8.A). Owner: **9.A** if a record is wanted.
4. **The files 8.C took** with no stage 8 owner after 8.A (`@types/PipelineSetup.ts`, `PipelineSetupFile.ts` and its
   frozen table, the setup, draft, agent and document agent controls, `PipelineDraftEdit.ts`, `LocalStoreLayout.ts`,
   `LocalStoreFiles.ts`, `TicketArtifactMoves.ts`, `TicketArtifactsAssembly.ts`, `SetupAgentMessages.ts`, two specs'
   `requestApply`): a last look by **9.A** (`lines/8-C-unowned.md` items 1 to 6 and 12).

### Contract, versions and recordings (9.C)

5. **The version an Apply stores** ("Becomes version N") is not served; Gaia shows the highest stored version plus one,
   or "Becomes the next version" (`lines/8-D-unowned.md` item 2, `lines/8-D-to-8-F.md` item 2). Proposed:
   `apply.versionNumber`.
6. **Gaia's Apply refusal preview** (`PipelineFactsAssembly.applyRefusalOf`) judges only the constitution; a copy or a
   hook's instructions already on main is refused only at the press (`lines/8-C-unowned.md` item 8).
7. **The stored reason of an Apply refused in the Airlock** stays `constitution-moved` when another listed file moved,
   since `ApplyRequestReason` is closed (`lines/8-C-unowned.md` item 9).
8. **A main line that moved before or during Apply** has no spec of its own; it rests on the Airlock's "moved main gets
   a fresh job" spec (8.C).
9. **Recordings**: the git recording taken again after the 8.B merge was not committed (it differed only in commit ids);
   Gaia's retaken recordings carry two forge code-version stamps (`ecad79a43467`, `043bc2a07fc4`); 9.C retakes every
   recording. The recorded answers' specs and `monitor-v6.json` 8.D took, the twins in `BoundarySpecs.ts` and 8.D's two
   fixtures 8.C edited (`lines/8-D-unowned.md` items 3 and 4, `lines/8-C-unowned.md` items 7 and 10).
10. **`bun run check`** lists boundaries with no darwin recording (`ToolGuard.ts`, `TrackerIsolation.ts`,
    `TestRunReport.ts`) as not finished; verify does not fail on it (8.B).

### Documents (9.B)

11. **`docs/cli.md`, "The pipeline agent"**, does not describe the beside-document prompt or the next-ids sentence
    (`lines/8-B-unowned.md` item 2).
12. **`docs/reference/refusals.md`**: summary counts outside the pipeline setup section (recounted to 65 rows by 8.A)
    do not match their tables.

### Gaia

13. **The setup record's old `draft`** is still served in the old `Pipeline` shape (`BoardPipelineMappingUtil
    .setupRecordOf`; `lines/8-D-unowned.md` item 5). Owner: **9.A**.
14. **The retired update mode's flow** still drawn for a record of mode `update`: `views/pipeline/editing/`,
    `ApplyChangesDialog*`, `ChangeList.tsx`, `InFlightNote.tsx`, `PipelineAgentPanel.tsx`, `AgentStrip.tsx`,
    `AgentMeter.tsx`, `SetupQuestionForm.tsx`, `FlowWorkspace.tsx`, `screenOf`'s flow, editing and
    `constitution-edit` screens, `AgentChoiceModel`'s start-with-an-agent path, and
    `dialogs/PipelineAgentQuestionSender.ts`, which still sends the retired `pipeline-agent-advise`
    (`lines/8-I-unowned.md` item 2, `lines/8-F-to-8-I.md` item 6). Owner: **9.A**.
15. **Small removals**: `FleetDocumentUtil.reportsNoPipeline` (`lines/8-E-unowned.md` item 3), `TimeUtil`'s day and
    month helper (`8-E-unowned.md` item 5), `ChangeListModel.draftChangeRowNamesOf` (`8-F-to-8-I.md` item 7), the
    `PIPELINE_SETUP_STEPS` alias once its readers use `SETUP_STEPS`, the reference patterns in `CommentRuns.spec.ts` and
    `FlintSlotHabitats.ts`'s `setup` habitat (`lines/8-I-unowned.md` items 3 to 6). Owner: **9.A**.
16. **The one draft's change list** is drawn by no screen; a board document's row is wording only (`8-F-to-8-I.md`
    item 7). Owner: **9.D** with 9.A.
17. **SU6c** is painted from a refused commit (a held file), not from forge's sentence for an Apply refused at once,
    which needs a refusing command answer the screen does not paint (8.I). Owner: **9.D**.
18. **Stylesheets 8.G took**: `styles/board/documents.css`, with no stage 8 owner (`lines/8-G-unowned.md` item 2).
    Owner: **9.D** for a last look.

### Argued deviations and readings, no work

- Where the built screens differ from the artboards, 8.I argued it in `apps/gaia/docs/design/pipeline.md`: the setup
  steps use the shared Focus layout with the agent panel as a resizable card, not an edge-to-edge column.
- The 'Board resumed' toast after a first Apply is gone with the design step; SU7 shows "Version 1 · applied just now"
  in view mode (8.I).
- Gaia cannot tell "Failed" from "Stopped" for an ended agent session, so it reads "Failed"; "Tickets" shows the
  storage's own description; Apply always sends `resumesBoard` true (8.F, readings).
- The deviations 8.G handed on (five research layers with no Layout, no Ask first or Auto-apply in the setup's
  Constitution, comments from Preview only, no question count or idle word beside a board document) are listed in
  `pipeline.md` by 8.I.
- Commit `ebbae8fd5` on 8.C's branch is red on `test:architecture`; `a58df8af5` fixes it, and history was not rewritten
  because it sits behind a merge commit.
