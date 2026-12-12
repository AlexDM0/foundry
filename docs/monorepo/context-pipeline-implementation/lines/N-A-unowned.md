# Lines from N-A for files no package of the leftovers round owns

Paths are from `apps/forge/`.

1. **A Merge to main whose line merge has nothing to merge cannot pass Customs** (found by N-A, not fixed; `run-readings.md`,
   "Leftovers", N-A). Where the main line did not move since the track's branch was made, the line merge settles `merged` with no
   commit, the merge-to-main ticket's builder has nothing within its Brief to change, and V3 (`CustomsHistoryChecks.aCommitSinceTheStart`
   in `src/services/lifecycle/`) refuses its `built` report with `no-commit-since-start` until its resumes are spent and the ticket is
   parked. `cli/hephaestus/HephaestusDrivePass.trackHooksAfterTheMerge.spec.ts` has that builder commit a note to get past it.
   Recommended: V3 passes a track-merge ticket's build whose line merge found the main tip held already, so the merge-to-main ticket
   keeps one path and its reviewer still reads the track's whole diff; the end to end's builder then commits nothing. Proposed owner:
   a follow-up of forge's tracks.
