# Lines from 0.C for files it does not own

0.C leaves these files unchanged. The owner proposed for both is the run's notes (0.D, the workflow's orchestrator), who
owns the cut and the plan.

1. `cut-stage-0-1.md`, section 2, 0.C, "Done when": replace
   "`bun test --rerun-each 20 cli/hephaestus/HephaestusBuildJob.frozenRoute.spec.ts` and `bun run verify` are green"
   with "twenty separate runs of `bun test cli/hephaestus/HephaestusBuildJob.frozenRoute.spec.ts` from `apps/forge`
   and `bun run verify` are green". Why: under Bun 1.4.2 `--rerun-each` runs the file's hooks only in its first
   round, so every rerun of a spec on the build job drive fails, the unchanged `HephaestusBuildJob.spec.ts` too
   (`run-readings.md`, 0.C). The same replacement holds wherever 1.E or the S1-E step names `--rerun-each` for this spec.
2. `0C-frozen-table-plan.md`: in section 6, step 4, and in section 8's "Done when", the same replacement of
   `--rerun-each 20` by twenty separate runs. In section 6, step 3, replace "and the printed digest into `baseDigest`"
   with "the spec is run again, and the digest of the whole base, which the case \"the base is the one taken\" prints,
   goes into `baseDigest`". Why: a variant's points alone have another digest than the base of thirteen variants.
