# Lines from 6.B to 6.C

Paths are from `apps/forge/`. The fields are in `src/domain/tracker-model/@types/Pipeline.ts`; nothing reads them yet.

1. **A gate step's switch.** `buildPhase.buildGates.enabled` and `reviewPhase.reviewGates.enabled`
   (`SwitchableGateStep`, "Run build gates", "Run review gates") and `mergePhase.airlockMerge.runMergeGates` ("Run merge
   gates"; Airlock merge itself is never off). All true by default. The next gate step (`NextGateStepUtil.ts`) tells none
   where its step is off [183]; the bring-up and the merged tree read the switch (`lines/5-G-unowned.md` item 1).
2. **What a red does.** Every gate step's `whenAGateFails`: `{ kind: 'returns-the-work', atMostTimes }` (2 by default,
   `DEFAULT_WHEN_A_GATE_FAILS`, at least 1) replaces `LIFECYCLE_LIMITS.RED_HANDOFF_RESUMES_BEFORE_PARKING` for that step's
   gates; `{ kind: 'halts-for-you' }` waits for User at the first red. `PipelineDefinitionUtil.gateStepOfPhase` returns
   the step of a phase with the field.
3. **`src/testing/BoardFixtures.ts`** (6.C's) changed to compile: `pipelineVersionFixture` holds
   `boardDocumentsCommit: null`, `pipelineDraftFixture` the draft's format 2 and the two empty lists. Nothing else of it
   changed.
4. **The rule file** sentence "every gate step runs and returns the work at most twice" in `.claude/rules/forge.md`
   becomes untrue when 6.C runs the fields; 6.C rewords it.
