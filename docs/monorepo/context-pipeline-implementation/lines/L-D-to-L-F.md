# Lines from L-D to L-F

Paths are from `apps/gaia/`.

1. **The page files L-D changed with forge 7.10's contract** (no action unless they conflict): `page/@types/board/BoardFactDocuments.ts`
   (`limits` lost `defaultInstructionsOfRole`, `defaultDocumentsOfRole`, `fixedDocumentsOfRole` and `BoardDocumentReadingRole`),
   `page/@types/board/BoardPipelineDocuments.ts` (the unused `BoardInstructionDocument` and `BoardAgentStepSettingsDocument` gone),
   `page/@types/board/BoardVocabulary.ts` (`BOARD_DOCUMENT_READING_RULES` gone, `BoardDocumentStanding` without `out-of-date`),
   `page/board/testing/PageLimitsFixture.ts`, `page/board/testing/PipelineFixture.ts`, and
   `page/board/views/detail-panel/TicketOverviewModel.ts` with its spec (no words for `out-of-date`). On a conflict keep L-D's removals.
2. **A ticket's recorded commits** (`recordedCommits` on forge's board ticket, from forge 7.10) are passed over by Gaia's server. A screen
   that draws a ticket's runs with their commits maps them through `src/adapters/forge-api/utils/BoardMapUtil.ts` and the page's
   board contract first; none is asked for in this round.
