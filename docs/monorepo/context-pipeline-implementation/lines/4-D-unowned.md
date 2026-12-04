# Lines from 4.D for files its entry in the cut does not name

Paths are from `apps/forge/`. Each change passes with 4.D's merge; no file of `apps/gaia` or `packages/` changed.

1. `src/services/hephaestus/AgentHookSessions.ts` and `AgentChildLaunch.ts` (4.C's): `NO_AGENT_HOOK_RUNS`, which said no
   version names a hook, became `RECORDED_AGENT_HOOK_RUNS`, the hook of the version the ticket's wait entered with;
   `removeUnheldSnapshots` keeps the snapshot of a script hook's run too. `lines/4-C-to-4-D.md` items 5 and 11 give 4.D
   the wiring, and `HephaestusForeground.ts` is 4.E's while 4.D runs. Its review added the verdict
   `code-snapshot-unmade` to `AgentHookSessions.placeOf`, `endRunsWithUnmadeSnapshots` (keyed by the refused
   instance, so a resumed run's new instance ends too) with three cases in `AgentHookSessions.spec.ts`, the refusal `HookSnapshotUnmade` in `@types/AgentLaunchRefusal.ts`, and the cause in
   `constants/HookRunCauses.ts` (`lines/4-C-to-4-D.md` item 6). Proposed owner: 4.H.
2. `src/services/control/ArtifactControls.ts`, `src/domain/tracker-model/TicketArtifactMoves.ts`
   (`lines/4-C-unowned.md` item 1): a hook's run hands its folder over to its own row, `rowId` its `hookId` and its
   Delivers its hook's; a script hook's run identity is its job's id. Proposed owner: 5.D.
3. `src/services/control/ControlService.ts`: registers `HOOK_CONTROLS`. Proposed owner: the command files' owner, 4.H.
4. `cli/constants/JobVerbs.ts`, `cli/HatchUnderJob.spec.ts`, `src/services/control/ControlService.spec.ts`,
   `cli/tickets/TicketCommand.ts`, `cli/tickets/constants/TicketUsage.ts`: the two new verbs. Proposed owner: 4.H.
5. `src/services/hephaestus/MonitorSnapshotAssembly.ts`, `src/adapters/board-document/utils/BoardJobMappingUtil.ts`
   (4.I's): only what the new log kinds and forecast step need to typecheck (`lines/4-D-to-4-I.md` items 4 and 5).
6. `src/adapters/@types/HephaestusLogRecord.ts`, `src/adapters/utils/HephaestusLogWordingUtil.ts` with its frozen table
   (`lines/4-C-unowned.md` item 3): `hook-agent-snapshot-left-over` and `script-hook-reads-left-out`, two rows added to
   `FrozenHephaestusLogDetails.json`. Proposed owner: 4.H.
