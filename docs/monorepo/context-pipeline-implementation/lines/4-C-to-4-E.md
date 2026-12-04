# Lines from 4.C to 4.E

Paths are from `apps/forge/`. Where the hook's launch and report sit in the files 4.E takes after 4.C.

1. `cli/hephaestus/HephaestusWording.ts`: `launchTextOf` asks `documentLaunchTextOf`, then `hookLaunchTextOf`
   (`cli/hephaestus/HookLaunchText.ts`), before any code agent's text. A hook's agent changes no code in stage 4, so its
   first message names no gate; 4.H adds the gates of the next gate step for "May change the code" through 4.E's
   function.
2. `HephaestusForeground.ts` and `@types/DrivePassRequest.ts`: the only addition is the optional
   `DrivePassRequest.agentHookRunOf`; nothing in the resuming message changed.
3. `@types/JobLaunchFacts.ts` has `agentHook?: AgentHookFacts | null` beside `effectReading`, set by
   `AgentChildLaunch.ts`; `LaunchFacts.launchFactsOf` is unchanged, so its `gates` and `checksLine` reach a hook's facts
   as they reach every job's, and the hook's text reads neither.
4. `src/adapters/reports/ReportSchemas.ts`: `HOOK_AGENT_REPORT_SCHEMA` (`verdict` `yes` or `no`, `findings`, at least
   one with a `no`). It names no gate and no head commit. `ReportValidation.reportVerdictOf` now answers a missing
   report (`undefined`) as the problem `required` at `$`, where it threw before.
5. Customs: `VerifiedRole` adds `hook-agent` and `hook-agent-on-snapshot` (`@types/CustomsSubject.ts`), each a column of
   `CHECKS_OF_ROLE` (`Customs.ts`); `CustomsReportChecks.reportIsValidWithItsHead` holds their report to its schema and
   reads no head. Neither column runs V15, so the gate claims of [183] do not reach a hook's agent.
