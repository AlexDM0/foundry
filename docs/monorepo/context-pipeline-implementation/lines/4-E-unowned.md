# Lines from 4.E for files its entry in the cut does not name

Paths are from `apps/forge/`. Each item says what 4.E needed of a file it does not own, or what it changed beside its
entry and why, and proposes the owner of the file's next change. No file of `apps/gaia` or `packages/` changed.

1. `docs/glossary.md`, "checks line" (the entry and the row of **gate**, **checks line**): no launch, prompt or
   template names a checks line any more; every agent that changes the code is told the gates of its next gate step.
   The entry goes, or says it is retired, and the row names `NextGateStepUtil` and `{{nextGates}}`. The comments that
   still say "checks line" (`src/shared/Environment.ts`, `src/adapters/gate-outcome/@types/MergedTreeGate.ts`) read
   "gate line". Proposed owner: 9.B.
2. Changed beside the entry: `src/services/hephaestus/AgentChildLaunch.ts`, one call. A resumed stale-green session is
   told its red handoff there, not through `JobResumption`, so its gates are added there through
   `DrivePassRequest.nextGatesLinesOf`. The cut names 4.C for the file in stage 4 and no owner after it. Proposed
   owner: 4.H, which launches the hook with "May change the code" from 4.C's files.
3. Changed beside the entry, for the tests of the facts' new shape: `cli/hephaestus/HookLaunchText.spec.ts` (4.C's),
   whose fixture of `JobLaunchFacts` names `nextGateStep` in place of `checksLine` and `gates`. Proposed owner: 4.H.
4. Changed beside the entry: `resources/templates/Reference.md`, installed as `.forge/reference.md`, one sentence: a job
   is verified by "the gates run on its tree", where it said "the checks line". The cut's entry names the prompts under
   `resources/prompts/`; [183] says no prompt or template under `resources/` names a checks line, and the change goes
   out with `INSTALL_VERSION` 55. Proposed owner: 4.H, which raises the install next.
5. A resumed session's gates on a folder tracker. `JobResumption.resumeLineOf` names each gate's folder from the
   project's folder, but a session in a ticket's worktree starts at the worktree's root, and its first message named the
   folders from there (`SessionPlaces.gatesFromStartOf`). So on a tracker in a folder of its repository a resumed
   session is told a wrong folder for every gate, also for a gate with no folder. The two callers have no place:
   `DrivePass.ts` (`deliverResumeMessages`) and `AgentChildLaunch.ts`, which has `launchFacts.nextGateStep` from the
   start and can pass it. Proposed: `resumeLineOf` takes the session's `projectFolderFromStart` (the drive reads
   `projectLocation.projectPrefix` once; a resumed place is `SessionPlaces.resumedSessionPlaceOf`) and maps the gates
   through `gatesFromStartOf`, with a case on a folder tracker. Proposed owner: 4.H, which takes the drive's files.
