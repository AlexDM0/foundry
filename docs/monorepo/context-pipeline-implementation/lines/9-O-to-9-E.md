# Lines from 9.O to 9.E

Gaia's paths are from `apps/gaia/`, forge's from `apps/forge/`.

1. **Forge's `documents` event has no Gaia reader left.** Gaia's interim documents route is gone, and no page file re-reads
   anything on the stream's `documents` part. Remove forge's `documents` event with `TicketDocumentsAssembly.ts`, its
   fingerprints and `EventBroker.announceTicketDocuments` (`lines/5-J-unowned.md` item 6, `lines/5-L-unowned.md` item 5),
   with Gaia's mirror of the stream part (`gaiaBoardStream`'s part `documents`) and the specs that read it
   (`src/adapters/forge-api/BoardEventIngestion.spec.ts` through `recordedDocumentsStreamEventsOf`).
2. **The `gaiaTicketDocuments` key** of `src/shared/constants/PageContractVersions.ts` has no reader: no page type names it
   and no route serves it. Remove it with its row in `docs/contracts.md` ("Page contract versions"), whose files column still
   names the removed `TicketDocumentsDocument.ts` and `TicketDocumentsDocumentMapUtil.ts`; 9.O set the row's last column
   to "none: its route is no longer served" so no route name is left.
3. **`.claude/rules/gaia.md`'s sentence on `hephaestus-fetch-ticket-documents` stays true.** The recording, its situations in
   `src/testing/RecordedAnswers.ts` and `src/adapters/forge-api/testing/TicketDocumentsRecordings.ts` stay: the forge
   client's, the board mapper's, the command answer's and the event ingestion's specs read them. Only the route spec's
   reader (`recordedTicketArtifactsAnswerOf`) went. If item 1 removes the `documents` event, the recording's events up to
   that event change at 9.C's retake; the sentence names no event, so it holds.
4. **`docs/contracts.md` and the minimum supported.** 9.O raised `MINIMUM_SUPPORTED_GAIA_VERSION` to 4.13 to retire the
   route by the registry's procedure (run-readings, 9.O) and took the sentence on the minimum, the route's row and the
   route's name in the history of 4.2, since `ContractVersions.reference.spec.ts` holds the routes table against
   `GAIA_ENDPOINT_VERSIONS`. When 9.E raises Gaia's system version, name in the history what this change did: Gaia drops
   the route for a ticket's spec and plan, and raises its minimum supported to 4.13.
5. **`docs/forge-requirements.md`** still names `hephaestus-fetch-ticket-documents` as proof of forge 4.2 and 4.4's
   documents; those statements are history and hold. No change asked.
6. **The page vocabulary.** 9.O removed `BoardEffectChange`, `BoardEffectReadingState`, `BoardEffectUnresolvedReason`,
   `BoardDocumentAuthor` and `BoardDocumentApprover` from `page/@types/board/BoardVocabulary.ts` and the last two from
   `src/shared/@types/board/BoardVocabulary.ts`, read only by the removed types; no contract value mirrors them.
