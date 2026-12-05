# Lines from 9.Q to 9.N

Paths are from `apps/forge/`.

1. **The log's shapes in the closing spec.** A gate's `pipeline-step-ran` record now names `gateId` beside its run name; a step whose
   exit says it could not run ends `cannot-run`; `decision-opened` and `incident-opened` name the `jobId` they were opened for. The
   closing DrivePass spec may pin them; the end to end specs of stages 6 and 8 and the frozen route pass unchanged at 9.Q.
2. **`src/services/hephaestus/CrashMatrix.spec.ts`** builds a `GateProfiling` context without `setupMessageWordingOf`; pass
   `ECHOED_CONTROL_CONTEXT.setupMessageWordingOf` so 9.A can make the field required.
3. **The setup's pipeline agent hears `profile-ended`** when a benchmark of a gate of its draft ends by itself; a recorded setup
   flow that benchmarks a draft gate now logs one more `job-messaged` record to the agent.
