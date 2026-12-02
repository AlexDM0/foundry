# Lines from 2.G to 2.H

Paths are from `apps/gaia/`. 2.G serves a ticket's artifacts through Gaia's server; 2.H draws them. Take these after S2-G.

1. **A ticket's artifacts, as the page reads them.** `page/@types/board/TicketArtifactsDocuments.ts`,
   `GaiaTicketArtifactsDocument` (`ticketArtifactsVersion` 1): `ticketId`, `storageAdapterId` (the storage the ticket's version
   names), `folder` (`null` offers no "Open the ticket's folder") and `listing`, either `listed` with `artifacts` in the pipeline's
   order (the own document, `meta.json`, the files forge keeps, then by row) or `held` with the record's verdict (`absent`, `damaged`
   with the forge's sentence as `reason`, `older-format` with `formatVersion`, `unreachable` with `reason`). Each artifact has its
   `group` (`ticket`, `build`, `review`, `merge`, `after-the-merge`; a group that holds nothing is not shown), `deliveringRowId` (a
   step key or `done-on-main`, `null` for a file forge keeps), `deliversEntry`, `standing` (`not-delivered-yet`, `delivered`,
   `withdrawn`, `damaged`), `currentVersion` and `earlierVersions` (each `{version, byteCount, at, deliveredBy}`, the version a
   SHA-256 of which a view shows four digits), `signOffs`, `stepStanding`, `keptByForge` and, for `meta.json` only, `lastWrittenAt`. A
   Delivers entry with `*` and no file matched is listed by its pattern as `not-delivered-yet`. Read it with
   `page/board/api/TicketArtifactsClient.ts`, `readArtifacts(ticketId)`.
2. **A file's bytes.** `TicketArtifactsClient.readFile(ticketId, fileName, version)` answers the bytes as the forge stored them, at the
   current version when `version` is `null`, or a withdrawn file's earlier one by its version. Gaia's server sends them as
   `application/octet-stream` with `nosniff`, `sandbox` and `no-store`: the page decides by the file's name how to show them, and an
   HTML artifact goes into the frame 2.H builds, never into Gaia's page. A file the forge does not serve is Gaia's `not-found`; the
   list says why.
3. **The storages.** `TicketArtifactsClient.readStorages()` answers `GaiaArtifactStoragesDocument`: each installed storage
   (`adapterId`, `adapterName`, `description`, `reachability` `reachable` or `unreachable` with its `reason`), today Files alone, and
   `boardChoice`, the applied version's storage, `null` before an Apply. The draft's own choice is the definition's
   `ticketArtifactStorage` in the pipeline record (`page/@types/board/BoardPipelineRecordDocuments.ts`), and the dialog's save is the
   draft edit `{kind: 'set-ticket-artifact-storage', adapterId}` sent in a `pipeline-edit`. A storage that is not installed is refused
   `pipeline-draft-refused` (`storage-not-installed`), and its place is `{row: null, field: 'ticketArtifactStorage'}`.
4. **Delivers in the pipeline record.** Each agent step of a definition holds `delivers`, each entry `{fileName, expects}` with
   `expects` `{kind: 'exactly-one'}` or `{kind: 'at-least-one' | 'any-number', atMost}` (`null` for no bound). A `save-agent-step` edit
   carries `delivers`, `null` keeping the stored list. A refused entry's place is its step's row with the field `delivers[<n>]`.
5. **The held ticket in what waits on User.** The board's and the fleet's attention kind `ticket-held` (stamp word `held since`, action
   label `Open`, the forge's `metaText` naming why), targeting the ticket. 2.G gave it the smallest words that compile:
   `page/board/shell/WaitingOnUserModel.ts` (`'ticket-held': { text: 'Held', state: 'paused' }`) and
   `page/views/attention/AttentionModel.ts` (`'ticket-held': 'Held'`). 2.H words and colours it as TK6 and the inbox draw it.
6. **Page files 2.G changed so they compile**, each now 2.H's: `page/board/testing/PipelineFixture.ts` (each agent step's `delivers: []`
   and the definition's `ticketArtifactStorage: { adapterId: 'files' }`), and the two models of item 5.
7. **`PageServer.ts`** passes to 2.H for the frame's route. The relay routes of item 1 to 3 are in
   `src/features/page-server/routes/TicketArtifactsRoutes.ts`; `BoardRelayEndpointValues` gained `fileName` for a ticket's file.
8. **`.claude/rules/gaia.md`** passes to 2.H; it names the recording `hephaestus-fetch-ticket-artifacts`.
