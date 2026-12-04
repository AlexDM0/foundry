# Lines from 2.I for files its entry in the cut does not name

Paths are from `apps/forge/`. 2.I, alone in group 1 of stage 3, changed each file below only where the move of the spec
and the plan onto the port, a run's context or the hand-over record needed it; each item says why and proposes the
owner of the file's next change. Every change passes with 2.I's merge. No file of `apps/gaia` or `packages/` changed.

1. `src/domain/tracker-model/TicketMoves.ts` (3.B's in group 2): `readinessGapsOfTicket` reads the ticket's text and its
   edited documents from the records in place of the documents' record. Proposed owner: 3.B, as the cut gives it.
2. `src/domain/tracker-model/DispatchQueries.ts`, `PlaybookMoves.ts` (the cut: 2.I where its move reaches them, then
   3.B): the documents' type renamed. Proposed owner: 3.B.
3. `src/services/control/ArtifactControls.ts` with its spec, `Bouncer.ts`: the hand-over logged with `madeFrom`, and
   `artifact-hand-over` relayed from a document agent's job, its own document left to its session. Proposed owner:
   3.B where its paths reach them, else the next artifact package, 5.D.
4. `src/services/hephaestus/AgentChildLaunch.ts`, `@types/AgentLaunchRefusal.ts`, `DrivePass.ts`: a run's context read
   at launch, and a launch held while the ticket's record cannot be used (`ticketHeldFor`). `HatchInbox.ts` with its
   specs, `JobArtifactFolder.ts`, `PassObservation.ts`: the run's start commit carried to the hand-over. Proposed owner:
   3.B where its paths reach them, else 4.C (a hook's agent reads its context through the same call).
5. New, beside the files 2.I owns: `src/services/hephaestus/RunContextFiles.ts` with its spec,
   `cli/hephaestus/RunContextText.ts`, `DeliveredFilesText.ts`, `HephaestusWording.runContext.spec.ts`,
   `resources/prompts/RunContextSection.md` (not installed), `src/domain/tracker-model/@types/EditedDocument.ts`,
   `@types/MadeFrom.ts`, `utils/EditedDocumentUtil.ts`, `src/adapters/log/utils/MadeFromFieldsUtil.ts`,
   `src/services/tracker/ArtifactSessionStore.ts`, `DocumentTextReads.ts`. Proposed owner: 4.C and 4.B for the run's
   context, 5.D for the session's files, 6.A for the wording of the section.
6. `src/services/lifecycle/Landing.ts` with its spec: the landing reads the Acceptance from the ticket's text and its
   approved spec through the records. `src/services/render/PagePayloadAssembly.ts` with its spec (the cut: 2.I for a
   document's field only), `src/services/hephaestus/DraftProgressReading.ts` with its spec,
   `HephaestusServer.ts` with its specs: the documents read from the new places. Proposed owner: none in stage 3; 4.F
   for the page payload.
7. `cli/ApplyCommandOfVerb.ts`, `cli/hephaestus/HephaestusBoardWrites.ts`, `HephaestusForeground.ts`,
   `routes/CommandRoute.ts` with `CommandRoute.boardContract.spec.ts`, `cli/tracking/status/StatusCommand.ts` with its
   spec, `cli/utils/OutputUtil.ts`, `src/adapters/utils/TicketJsonUtil.ts`: a write reads the documents' texts through
   the port before the Board opens, and an unreadable session record is listed as `artifact-session`. Proposed owner:
   the command files' owner of group 2, 3.B, else none.
8. `cli/hephaestus/routes/HephaestusRoutes.ts` (the cut: a type's import only): the documents endpoint reads the
   ticket's record and texts fresh (`readingBoardWithTicketsOf`) and names an unreadable session record
   `artifact-session`. The answer keeps its shape and contract version; the route recording `cli__hephaestus__routes`
   records no answer that moved, so it is not retaken. Proposed owner: none in stage 3; 5.E with the endpoint.
9. `src/adapters/@types/UnreadableRecordProblem.ts`, `UnreadableRecordProblemWording.ts`,
   `src/adapters/board-document/BoardVocabulary.parity.spec.ts`, `architecture/ErrorThrows.spec.ts`: the session
   record's problem in place of the documents' record. Proposed owner: none.
10. `src/testing/BoardFixtures.ts`, `FixtureRecordAllocation.ts`, `StoredPipelineRecords.ts`,
    `TicketDocumentFixtures.ts` (`TicketDocumentRecordFixtures.ts` removed), `cli/testing/TicketArtifactsScenario.ts`,
    `src/services/control/FilingControls.spec.ts`, the specs beside the files 2.I owns: fixtures of the session record
    and the ticket's record. Proposed owner: 3.B where its specs need them, else none.
11. `docs/glossary.md`: the entry "ticket documents" names the new places. Its entry "ticket" still says a Markdown file
    known by its frontmatter `id`, which the ticket's state replaced in stage 2. Proposed owner: 9.B, with the other
    documents of `stage-2-leftovers.md` item 6.
12. Not changed: `src/services/hephaestus/BuildJobPass.ts`'s docblock (`lines/2-F-unowned.md` item 8); 2.I's change does
    not reach the file. Proposed owner: 4.D, as the cut gives it.
13. **A field of the old documents endpoint that the new places fill otherwise, for 5.E.** An approval's
    `constitutionCommit` (and `constitutionNumber`) was the main line's tip at the approval; it is now the `mainCommit` of
    the approved version's hand-over record, and empty (`''`, number `null`) for a version that a person or the edit
    session made, since no run made it. A version's own `constitutionCommit` was already `null` for such a version. The
    contract does not change; 5.E decides whether the approval shows the version's maker or the main line at approval.
14. `cli/hephaestus/routes/BoardStateReader.ts` (review 2.I-D2): the Board of the board state holds the document texts
    the store's newest write held, so the board document's tickets read their own document and their spec's Acceptance.
    Proposed owner: none in stage 3; 4.F with the page payload.
15. **`ticket show` prints the request, not the ticket's text** (review 2.I-D6; `cli/tickets/TicketReadingSubcommands.ts`,
    not changed). The Assistant reads a ticket through it, so on "Single ticket" after `ticket.md` is delivered it reads
    the request; `docs/cli.md` says it shows the request. Proposed owner: 5.E, which shows a ticket's files: the verb
    shows the ticket's text with the request, or the Assistant's brief names `ticket.md` in the ticket's folder.
