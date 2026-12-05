# Lines from 9.O to 9.E

Gaia's paths are from `apps/gaia/`, forge's from `apps/forge/`.

1. **Keep forge's `documents` event and its fingerprints: the editor reads them.** Gaia's interim documents route is gone,
   but the page's editor (`page/board/views/documents/TicketDocumentsView.tsx`, `PARTS_READ_AGAIN_ON`) reads a ticket's
   artifacts again on each stream part `documents`. `TicketDocumentsAssembly.fingerprintsOf` is what makes forge publish
   when a ticket's edit session moves (a comment queued, a proposal, a mode) while the board state does not change, and
   `EventBroker.publishState` sends nothing at all without it. Removing the event and the fingerprints, as the cut's 9.E
   entry says, would leave the open editor stale after such a move (run-readings, 9.O). Remove only what served the route
   alone, if anything is left; keep the event, the fingerprints, `announceTicketDocuments` if a caller needs it, and Gaia's
   mirror of the stream part (`gaiaBoardStream`'s part `documents`).
2. **The `gaiaTicketDocuments` key** of `src/shared/constants/PageContractVersions.ts` has no reader: no page type names it
   and no route serves it. Remove it with its row in `docs/contracts.md` ("Page contract versions"), whose files column still
   names the removed `TicketDocumentsDocument.ts` and `TicketDocumentsDocumentMapUtil.ts`; 9.O set the row's last column
   to "none: its route is no longer served" so no route name is left.
3. **`.claude/rules/gaia.md`'s sentence on `hephaestus-fetch-ticket-documents` stays true.** The recording, its situations in
   `src/testing/RecordedAnswers.ts` and `src/adapters/forge-api/testing/TicketDocumentsRecordings.ts` stay: the forge
   client's, the board mapper's, the command answer's and the event ingestion's specs read them. Only the route spec's
   reader (`recordedTicketArtifactsAnswerOf`) went. The `documents` event stays (item 1), so the recorded events hold.
4. **`docs/contracts.md` and the minimum supported.** 9.O raised `MINIMUM_SUPPORTED_GAIA_VERSION` to 4.16 to retire the
   route by the registry's procedure (run-readings, 9.O) and took the sentence on the minimum, the route's row and the
   route's name in the history of 4.2, since `ContractVersions.reference.spec.ts` holds the routes table against
   `GAIA_ENDPOINT_VERSIONS`. When 9.E raises Gaia's system version, name in the history what this change did: Gaia drops
   the route for a ticket's spec and plan, and raises its minimum supported to 4.16, past 4.15, the last page that read the route.
5. **`docs/forge-requirements.md`** still names `hephaestus-fetch-ticket-documents` as proof of forge 4.2 and 4.4's
   documents; those statements are history and hold. No change asked.
6. **The page vocabulary.** 9.O removed `BoardEffectChange`, `BoardEffectReadingState`, `BoardEffectUnresolvedReason`,
   `BoardDocumentAuthor` and `BoardDocumentApprover` from `page/@types/board/BoardVocabulary.ts` and the last two from
   `src/shared/@types/board/BoardVocabulary.ts`, read only by the removed types; no contract value mirrors them.
