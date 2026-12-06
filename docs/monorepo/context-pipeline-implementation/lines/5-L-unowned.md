# Lines from 5.L for files no later package of stage 5 owns

Paths are from `apps/forge/` unless they start at `apps/gaia/` or `packages/`.

1. **`ticket-document-approve`** stays in `packages/forge-contracts/@types/BoardCommand.ts` (`ForgeTicketDocumentCommand`),
   `ForgeControlCommandKinds.ts`, forge's mappers (`src/adapters/board-commands/utils/BoardCommandMappingUtil.ts`,
   `BoardCommandReadingUtil.ts`), `src/testing/BoardCommandSamples.ts`, `src/shared/constants/HephaestusApiContracts.ts` and Gaia's
   command files, against `lines/5-J-to-5-L.md` item 2: Gaia's documents view (5.K's) still sends it. From forge 7.1 it signs off the
   document's file. Proposed owner: 9.A, with the old control kinds, once 5.M's sign-off replaces its last sender.
2. **`apps/gaia/page/views/attention/AttentionModel.ts`** (5.O's): the fleet's kind texts gained `'sign-off': 'Sign off'`, the smallest
   change that compiles once `FleetDocumentAttentionKind` gained the kind. Its tone and route follow the other ticket kinds. Proposed
   owner: 5.O, which builds that view next.
3. **`src/domain/tracker-model/@types/ArtifactSession.ts`**, the docblock of the message source `board`: "such as an effect reading's
   result" names a reading forge no longer makes. Proposed: "such as an edit that conflicted". Proposed owner: the next owner of the
   document agent's files (`cut-stage-5.md` section 3, 5.D's row), or 9.A.
4. **`lines/5-J-unowned.md` items 4, 6 and 7**, not taken: item 4 (Gaia's interim documents route) waits for 5.K's merge; item 6 (the
   `documents` event's fingerprints) needs `cli/hephaestus/HephaestusForeground.ts`, 5.C's while 5.L ran, before
   `TicketDocumentsAssembly.ts` can use it; item 7 (one markdown predicate) needs `ArtifactSessions.ts` to export it first. Proposed
   owners: 5.N for item 4 once 5.K is merged; 5.I with 5.N for item 6; 5.I for item 7, then the contract chain.
5. **`src/services/hephaestus/EventBroker.ts`**: `announceTicketDocuments`, "Sends `documents` for a ticket whose effect reading
   changed", has no caller since 5.B removed the effect reader, and its spec case ("an effect reading's change sends documents at once")
   pins it. Remove the member with its case and the `documents` docblock's "or effect reading", so no file names the effect reading;
   `hephaestus-api.md` no longer says a `documents` event is sent outside a publish. Proposed owner: 5.I, which holds
   `HephaestusForeground.ts` beside it (`lines/5-J-unowned.md` item 6 touches the same event).
