# Lines from L-C to L-B

Paths are from `apps/forge/`.

1. **`src/domain/tracker-model/constants/LogRecordSchema.ts`**, the comment above `pipeline-step-ran`: "`gateId` is a gate's id by
   its run name" no longer holds. A job's gate step run carries the id its gate run's manifest fixed (L-C, the step verdict's format
   2), and a gate profile's run carries its gate's id (9.Q); only an Airlock's merged tree run is named by its run name, the newest
   version that gave it first. Proposed: "`gateId` is the id the run carried, else the gate's id by its run name, absent for a
   prepare step and in older logs", as `docs/cli.md`'s log table now says.
