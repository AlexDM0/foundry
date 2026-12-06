# Lines from 9.E to 9.C

Paths are from the repository root.

1. **The versions 9.E raised.** Forge's contract 7.8 with minimum supported 7.8
   (`packages/forge-contracts/constants/ForgeSystemVersions.ts`, the package's version 7.8.0); Gaia 4.21 with minimum supported 4.21 and
   `SUPPORTED_FORGE_VERSION` 7.8; the page contracts `gaiaFleetDocument` 13, `gaiaBoard` 6, `gaiaBoardCommand` 6, `gaiaPipelineRecord` 2 and
   `gaiaBoardArtifacts` 2, and `gaiaTicketDocuments` removed. The pipeline setup file's format is 7. `INSTALL_VERSION` was not raised.
2. **The recordings 9.E retook**, from this worktree's forge at install version 58 through a scratch forge: every
   `hephaestus-fetch-*` but `-other-programs`, the versions one with the scratch clone of `202fd249b^` as the forge from before system
   versions. Not retaken: the `forge-program*` recordings, the `forge-registry` recording and the forge's frozen route, which the
   change does not move.
3. **The installed surface's escape hatch.** `apps/forge/cli/InstalledSurface.status.spec.ts` keeps `pipeline` in
   `FIELDS_THE_INSTALLED_FILES_NAME_UNTIL_THE_NEXT_RAISE`: the installed skills name `pipeline` only as the setup's step. Drop it at the
   next raise of the install version.
4. **The contract documents** (`apps/forge/docs/reference/hephaestus-api.md`, `apps/gaia/docs/contracts.md`,
   `apps/gaia/docs/forge-requirements.md`, `packages/forge-contracts/README.md`) name forge 7.8 and Gaia 4.21; a later raise adds its
   paragraph beside them.
