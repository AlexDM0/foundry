# Lines from 4.B for files its entry in the cut does not name

Paths are from `apps/forge/`. Every change passes with 4.B's merge; no file of `apps/gaia` or `packages/` changed.

1. `src/services/hephaestus/BoardChildren.ts`: `LineChildRequest` gained the optional `environmentFromTalos`, which
   `TalosChildren.launchLine` hands Talos in place of `{}`. The cut gives 4.B `launchLine` so that it fills that field
   with a script hook's secrets, and the request's type is the only way to carry them; no other package of stage 4
   changes the file, and every other line leaves the field out. Taken by 4.B as part of `launchLine`
   (`run-readings.md`, "4.B"). Proposed owner of its next change: 4.D, with `TalosChildren.ts`.
