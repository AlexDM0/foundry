# Lines from 9.A for files no later package of stage 9 owns

Paths are from `apps/forge/` unless they start at the root, at `apps/gaia/` or at `packages/`.

1. **The contract's old lists and `out-of-date`** (proposed owner: the contract's next owner after the stage, with Gaia's mirrors).
   `packages/forge-contracts/@types/BoardLimitsDocument.ts` still serves `defaultInstructionsOfRole`, `defaultDocumentsOfRole`,
   `fixedDocumentsOfRole` (with `InstructionEntryDocument` and `DOCUMENT_READING_RULES`, `if-person-approved` among them), which forge
   now serves as fixed figures (`src/adapters/board-document/utils/BoardReadingMappingUtil.ts`); and `DOCUMENT_STANDINGS` still holds
   `out-of-date`, which nothing judges. Removing them changes the contract, Gaia's server mirrors and page types, Gaia's
   `page/board/testing/PageLimitsFixture.ts`, `PipelineFixture.ts` and `views/detail-panel/TicketOverviewModel.ts`, and forge's
   `DocumentStanding` (`src/domain/tracker-model/@types/EditedDocument.ts`) with the parity spec, as one change with a contract raise.
2. **`TicketDocuments.approve`** (`src/domain/tracker-model/TicketDocuments.ts`, proposed owner: a follow-up of forge's domain). No
   control reaches it since 9.E; its specs (`TicketDocuments.spec.ts`, `HookPointMoves.interleavings.spec.ts`,
   `DocumentAgentControls.questions.spec.ts`) and `src/testing/EveryBoardLogRecord.ts` use it to approve a document by a person. Move
   those cases onto `Board.signOffAtApproval` at the approval's wait, then remove the move with `document-review-is-off`,
   `document-version-moved` and the hook point action `approve-document`.
3. **A job's gate step run names its gate's id** (`lines/9-J-to-9-A.md` item 4): it needs the id in the gate run manifest's format
   (`src/adapters/gate-manifest/`) and the step verdict's (`src/adapters/step-verdict/` with its frozen problems), a format change and
   no removal. Proposed owner: a follow-up of the gate run's formats.
4. **The research documents** (`docs/research/compounding/data-and-improvements.md`, `docs/research/compounding/compounding-v2.html`)
   name `PipelineUtil.contentHashOf`, which is gone; the content hash of the pipeline is `PipelineDefinitionUtil.contentHashOf` now.
   Proposed owner: whoever next edits the research.
