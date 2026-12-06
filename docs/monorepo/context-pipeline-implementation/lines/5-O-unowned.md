# Lines from 5.O for files no later package of stage 5 owns

Paths are from `apps/` unless they start at `packages/`.

1. **Forge's attention entry of a ticket at Approve the code** (`forge/src/shared/monitor/AttentionEntries.ts`, `mergeAcceptEntryOf`):
   its action label reads "Accept" and its meta text "reviewed, waits for User's accept on <target>", the words of the accept that is
   gone. Proposed: "Open" and "waits for User's approval of the code on <target>", with the fleet's fixtures
   (`gaia/page/testing/fixtures/fleet-five-forges.ts`, `gaia/src/adapters/page-api/testing/fleet-snapshot-five-forges.ts`), or the kind
   gone with 5.N's item 4. Proposed owner: 9.A.
2. **The waiting list's words of `merge-accept`** (`gaia/page/board/shell/WaitingOnUserModel.ts`: "Accept"): the same; Gaia's fleet view
   reads "Approve". Proposed owner: 9.A, with the kind.
3. **The setting `reviews-and-merge-accepts`** (`gaia/src/shared/@types/GaiaSettings.ts` and its defaults, choices and stored format):
   its label reads "Reviews and approvals of the code" now; the key keeps the old words, and renaming it changes the stored settings'
   format. Proposed owner: 9.A.
4. **A diff of the change at Approve the code** ("Open the diff", TK9): the board serves the commits and the files with their counts, no
   diff. A route of forge's that serves the change's text, and a read-only view of it. Proposed owner: a later round's Gaia package.
5. **The gates of a bring-up** (TK10, "Review gates" with each gate "Waiting", then running, passed): the board serves the bring-up's job,
   not its gates. Proposed owner: the package that serves a job's gate runs on the board, 9.A by default.
6. **`HookWaitFixture.ts`'s Staging smoke offers `ticket-hook-move-past` at its no**, where forge 7.2 offers `ticket-hook-red-accept`
   (`gaia/page/board/testing/HookWaitFixture.ts`, TK8-said-no). Specs plant the accept beside it; the fixture and TK8-said-no's words keep
   the move past. Proposed owner: 9.A.
7. **The page's `merge-accept` and `merge-update` command kinds** (`gaia/page/@types/board/BoardCommandDocument.ts`, `BoardVocabulary.ts`'s
   offered kinds): no view sends or names them, but the server's ingestion and its example documents (`gaia/src/adapters/page-api/`) still
   take them and relay them as `code-approve` and `code-bring-up`. Retire them in the page's types and the server's ingestion together,
   with the contract's mirrored kinds. Proposed owner: 9.A.
