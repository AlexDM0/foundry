# Lines from 1.E to 1.C

Paths are from `apps/forge/`. 1.C is merged, so this is what 1.E changed in 1.C's file, because removing the old
reading broke it.

| File | What changed |
| --- | --- |
| `src/domain/tracker-model/@types/GateProfile.ts` | `GateToProfile` holds the profile's prepare steps and gate, no longer a whole `Pipeline`. The gate profiles' re-key by `GateId` (`lines/1-C-unowned.md`, item 6) is not built and stays with whoever takes it |
