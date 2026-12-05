# Lines from 9.L to 9.E

Paths are from `apps/gaia/`. 9.L builds the inbox, the fleet's links and Gaia's settings at C9; these are what it leaves to the contract's
owner.

1. **The fleet document's page contract version.** The fleet document's `settings.notifications.kinds` key `reviews-and-merge-accepts` is
   `reviews-and-code-approvals` now (`page/@types/FleetDocument.ts`, `src/adapters/page-api/FleetDocumentMapUtil.ts`, the fleet fixtures
   `page/testing/fixtures/fleet-*.ts` and `src/adapters/page-api/testing/fleet-snapshot-*.ts`). The page and the server ship together, so
   9.L leaves `gaiaFleetDocument` at 12 in `src/shared/constants/PageContractVersions.ts`; raise it with the stage's other page contract
   changes, with `GaiaSystemVersions.ts` and the row of `docs/contracts.md`.
2. **`docs/contracts.md`, the row of `gaiaSettings`, taken.** `ContractVersions.ts` raised Gaia's settings format to 2.0, and
   `src/shared/constants/ContractVersions.reference.spec.ts` holds the table to `CONTRACT_VERSIONS`, so 9.L changed that one row (2.0, the
   rename, a file of 1.0 refused and set up again) to keep its commit green. Nothing else in the file changed.
3. **The kind `merge-accept` the inbox still lists.** Gaia's own word for it is "Approve" now, as the fleet's already was
   (`page/board/shell/WaitingOnUserModel.ts`, `ATTENTION_KIND_WORDING`); the served `actionLabel` "Accept" and the meta text "reviewed,
   waits for User's accept on main" in `page/board/testing/WaitingOnUserFixture.ts` and `page/testing/fixtures/fleet-five-forges.ts` are
   forge's words, kept as forge serves them. With 9.K's `sign-off` for a ticket at Approve the code (`run-readings.md`, "The cut of stage
   9"), when 9.E removes `merge-accept` from `BoardAttentionKind`, `BoardAttentionActionLabel` and `FleetDocumentAttentionKind`, these go
   with it: its entry of `ATTENTION_KIND_WORDING`, `PROGRESS_COUNTED_KINDS` (the Progress tab then counts nothing of the inbox; a sign-off
   counts on Tickets), the fixture entry `merge-accept:005` and the spec rows that read it (`page/board/shell/WaitingOnUserModel.spec.ts`,
   `page/board/shell/Header.dom.tsx`), `KIND_TEXTS['merge-accept']` and `CODE_APPROVAL_KINDS` in
   `page/views/attention/AttentionModel.ts` (the fleet's code approval in the success tone; a `sign-off` reads in the decision tone), and
   the `'Accept'` action label of both page types.
4. **The inbox and the fleet route a `sign-off` to the ticket's artifacts.** The board's inbox reads the entry's `target`; the fleet reads
   the entry's `ticketIds`, else the ticket its `boardRoute` opens, since forge serves a ticket's own entry with no `ticketIds`. No
   contract change is needed for either.
5. **Two specs outside 9.L's row, taken for the format raise.** `src/services/SettingsStore.spec.ts` and
   `src/features/forge-control/ForgeControl.spec.ts` wrote `version: 2` as a settings file newer than this Gaia; both now write
   `CONTRACT_VERSIONS.gaiaSettings.major + 1`. Nothing else in them changed.
6. **`docs/design/screens.md`'s row of the setting**, if 9.F has closed without it: `lines/9-L-to-9-F.md` item 1.
