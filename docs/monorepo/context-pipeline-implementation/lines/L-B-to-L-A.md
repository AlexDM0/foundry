# Lines from L-B to L-A

Paths are from `apps/forge/`. L-B logs the held write of the pipeline agent beside a board document
(`pipeline-document-edit-held`, `PipelineDraftMoves.holdProposedDocumentEdit`); its discard needs a move of `Board.ts`, L-A's file.

1. **A log record when User discards the held write** (`stage-9-leftovers.md` item 9). Today `PipelineDocumentAgentControls.decideProposal`
   calls `board.takeProposedDocumentEdit()` for both moves and a discard logs nothing. Build, in one change with its specs:
   - `src/domain/tracker-model/PipelineDraftMoves.ts`: `discardProposedDocumentEdit(at: string): Logged`, which takes the held write as
     `takeProposedDocumentEdit` does and logs `{ kind: 'pipeline-document-edit-discarded', jobId: documentAgent.jobId, fields: { document:
     BoardDocumentChangesUtil.documentNameOf(documentAgent.document) } }`, as `holdProposedDocumentEdit` logs its record;
   - `src/domain/tracker-model/Board.ts`: the delegate `discardProposedDocumentEdit(at: string): Logged`;
   - `src/domain/tracker-model/constants/LogRecordSchema.ts`: `'pipeline-document-edit-discarded': { subject: 'job', fields: { document:
     'text' } }` after `pipeline-document-edit-held`, with a one-line comment;
   - `src/adapters/utils/LogUtil.ts`: `Edit of ${document} by job ${jobId} discarded by User`; `src/services/hephaestus/MonitorSnapshotAssembly.ts`:
     the kind mapped to `null`;
   - `src/services/control/PipelineDocumentAgentControls.ts`: a discard returns `{ ...change.board.discardProposedDocumentEdit(change.at),
     draft: change.board.pipelineDraft() }`;
   - `src/testing/EveryBoardLogRecord.ts` (`everyPipelineDocumentAgentRecordOf`): a discard after the hold, and its line in
     `Board.logRecords.spec.ts`'s frozen table after `pipeline-document-edit-held`;
   - `src/services/control/PipelineDocumentAgentControls.spec.ts`: the discard test claims the record; `docs/cli.md`'s
     `pipeline document-agent-proposal` row names it.
2. **The held write's record in the command's result** (review L-B-D2). `PipelineDraftMoves.holdProposedDocumentEdit` logs
   `pipeline-document-edit-held`, but `Board.holdProposedDocumentEdit` returns the document agent alone, so
   `PipelineDraftControls.heldDocumentAgentWriteOf` answers `logged: []` and the agent's `pipeline write` prints no logged
   sentence. In the same change as item 1: `PipelineDraftMoves.holdProposedDocumentEdit` returns `Logged` (the one record),
   `Board.ts`'s delegate returns it, and `heldDocumentAgentWriteOf` returns `{ logged: held.logged, draft: ... }`; the test
   in `PipelineDocumentAgentControls.spec.ts` that claims the held records also claims the result's `logged`.
