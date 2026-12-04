# Lines from 4.F to 4.I

1. **What 4.I takes from 4.F.** Forge's system version is 6.2 and Gaia's 4.10, `SUPPORTED_FORGE_VERSION` 6.2, the
   contracts' package 6.2.0. 4.I's additions raise them again to forge 6.3 and Gaia 4.11, and add V22 or extend V21 in
   `apps/gaia/docs/forge-requirements.md`. The registry gains no entry in 4.F, since no endpoint was added
   (`run-readings.md`, "4.F").
2. **`BoardDocumentAssembly.spec.ts`** expects the board's `pipelineRecord.hookRules` as
   `PipelineRecordMappingUtil.hookRulesOf()` (`lines/4-F-unowned.md` item 1).
3. **Gaia's forge recordings** were all retaken from this checkout's forge at 6.2 but `hephaestus-fetch-other-programs`,
   which carries no system version; the unversioned forge of `hephaestus-fetch-versions` is a scratch clone of
   `202fd249b^`, as earlier packages took it.
