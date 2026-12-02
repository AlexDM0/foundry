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
