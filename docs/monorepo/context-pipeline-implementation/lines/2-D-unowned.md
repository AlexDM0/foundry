# Lines from 2.D for files the cut of stage 2 gives a later owner, or none

Paths are from `apps/forge/`. 2.D, alone in group 2, changed each file its change broke, only where it broke.

1. Specs and test support that planted or read a ticket file, moved to the ticket's state
   (`cli/testing/StoredTicketState.ts` is new): `cli/tickets/*.spec.ts`, `cli/tickets/utils/TicketLookupUtil.spec.ts`
   (2.E's from S2-D); `cli/tracking/task/TaskCommand.spec.ts`, `cli/tracking/clear/ClearCommand.spec.ts`,
   `cli/adoption/init/InitCommand.spec.ts`, `cli/adoption/update/UpdateCommand.spec.ts`, `cli/HatchUnderJob.spec.ts`,
   `cli/ApplyCommandOfVerb.spec.ts`, `cli/utils/OutputUtil.spec.ts`, `cli/testing/RowlessTicket.ts`,
   `cli/hephaestus/HephaestusBuildJob.spec.ts`, `HephaestusDrivePass.pipelineRecord.spec.ts` with its twin. Proposed
   owner: 2.E for `cli/`, which it owns from S2-D; none for the rest.
2. `cli/InstalledSurface.status.spec.ts`: carries `contentHash` until the raise (`lines/2-D-to-2-E.md`, item 6).
   Proposed owner: 2.E.
3. Specs of the job's start and Customs (`src/adapters/job-start/`, `src/services/lifecycle/Customs*.spec.ts`,
   `src/services/hephaestus/BuildJobPass.*.spec.ts`, `PipelineAgentSessions.project.spec.ts`): the two removed checks
   and fields. Proposed owner: none.
4. `src/adapters/board-document/utils/PipelineRecordMappingUtil.ts` with its spec,
   `src/adapters/board-commands/utils/BoardCommandReadingUtil.ts`, `BoardPageMappingUtil.spec.ts`,
   `BoardReadingMappingUtil.spec.ts`, `src/services/render/PagePayloadAssembly.ts` with its spec: the narrowing of the
   new edit kind and the ticket's request. Proposed owner: 2.G (`lines/2-D-to-2-G.md`).
5. `src/adapters/utils/RefusalDocumentUtil.ts` with `RefusalDocumentUtil.servedFields.spec.ts`: the older ticket store's
   reason and the new refusal kind. Proposed owner: the shared forge files' owner of each group.
6. Left from 2.F's unowned lines, not done here: `FailedPassUtil.ts` (item 2), `QUESTIONS_SECTION_HEADING` (item 3),
   the docblocks of `ReviewBars.ts`, `TargetCatchUps.ts` and `BuildJobPass.ts` (items 6 to 8). Proposed owner: 2.C or
   2.E, whichever touches the file first; none of them changes behaviour.
7. Files outside 2.D's Owns list that its change needed, each changed only for the part named. Proposed owner after
   S2-D: the package of each file's group in the cut, else none.
   - `src/services/artifact-storage/InstalledArtifactStorages.ts` (2.B's): the installed ids read for the storage
     id's refusal. Proposed owner: none (2.B merged).
   - `src/adapters/pipeline-setup/DraftEditPayloadSchemas.ts`, `src/services/control/PipelineDraftControls.ts`,
     `src/domain/tracker-model/PipelineDraftMoves.ts`: the draft's edit kind that sets `ticketArtifactStorage` and
     the clash of two rows refused by "Update pipeline" [100], [156], which the cut's Builds give 2.D. Proposed owner:
     none.
   - `src/services/control/SettingControls.ts`, `TrackControls.ts`, `src/domain/tracker-model/TicketEdits.ts`: the
     ticket's request in place of its body, and `writtenBy: 'board'` gone. Proposed owner: 2.E for the controls.
   - `src/services/hephaestus/LaunchFacts.ts`, `JobTicketDocuments.ts`: the request in place of the body in the
     launch's facts. Proposed owner: 2.E (the job folder and the prompts).
   - `src/services/hephaestus/AgentChildLaunch.ts`, `src/domain/tracker-model/DispatchQueries.ts`, `PlaybookMoves.ts`:
     a ticket whose record cannot be used is held from dispatch and logged `ticket-record-held`. Proposed owner: none.
   - `src/services/hephaestus/MonitorSnapshotAssembly.ts`: the two new log kinds' actor. Proposed owner: 2.G.
   - `cli/hephaestus/routes/BoardStateReader.ts`: the reading Board opened on the store's newest records, so a waiver
     shows on the page. Proposed owner: 2.G.
8. **The rest of 2.D, open at the end of its first review round.** The ticket's text as its own document; the spec and
   the plan onto the port with `TicketDocument.ts`, `ticket-documents/` and `TicketDocumentStore.ts` removed and the
   old documents endpoint mapped from the new places; the session record `artifact-sessions/` with its ingestion,
   writer and frozen table; each builder's and reviewer's context through `readFilesForRun`, with its spec of a
   damaged file and a name that matches nothing; the type of the log's hand-over record with `madeFrom`. They are one
   move: `readFilesForRun` finds the spec and the plan only once they are in the port, and `madeFrom` names their
   versions. Proposed owner: a continuation of 2.D on its branch before S2-D is tagged, since 2.C and 2.G are cut from
   S2-D and read the documents from the new places; the cut's 2.D entry should say so, or name the later package that
   takes them. Until the move is built on 2.D's branch, or the cut's 2.D entry gives it to a named
   package with its own gate, 2.D does not meet its Done when and S2-D is not to be tagged.
