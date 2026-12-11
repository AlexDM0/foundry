# Lines from L-F for L-D

Paths are from `apps/gaia/`.

1. **Gaia's version is raised to 4.22 by L-F** (`src/shared/constants/GaiaSystemVersions.ts`, its specs in
   `src/shared/constants/GaiaCompatibilityRegistry.spec.ts` and `src/features/page-server/PageServer.spec.ts`, and the paragraph
   "Gaia 4.22 ..." in `docs/contracts.md`): L-F removed `forgeProfileStream` and added `forgeTicketFolderOpening`. If L-D raises Gaia
   too, take one raise over both at the merge and keep both changes in that paragraph.
2. **Page-server files L-F changed** for its items: `src/features/page-server/PageServer.ts` (the profile stream route gone, the folder
   opening route and the option `openFolder` added), `routes/BoardStreamRoutes.ts`, `routes/TicketArtifactsRoutes.ts`,
   `utils/BoardRelayEndpointUtil.ts`'s docblocks, and in the adapters `forge-api/ConversationIngestion.ts`,
   `forge-api/@types/ForgeStreamDocuments.ts`, `forge-api/testing/BoardDocuments.ts` and `page-api/BoardDocumentMapUtil.ts` (the
   profile line's reading and mapping gone). The forge client's `followProfileStream` and its recording are untouched.
3. **`gaia.md`'s boundary list** (`.claude/rules/gaia.md`, section Boundaries, the row of other programs reached through
   `src/lib/process-run/ProcessRun.ts`): L-F's folder opener (`src/adapters/folder-opener/FolderOpener.ts`) runs
   `/usr/bin/open -a Finder .` through process-run, recorded as `folder-opener`. Add "the Finder's `open`" to that row's programs.
