# Lines from 9.G to 9.M

Paths are from `apps/gaia/page/board/`. Readings are in `run-readings.md`, "9.G".

1. **Flint's setup slots draw nowhere.** The update mode's agent strip (`views/pipeline/agent-panel/AgentStrip.tsx`, with
   `PipelineAgentPanelModel.agentStripOf`) was the last screen that drew `FLINT_SLOT_HABITATS.research`, `.constitution` and
   `.pipelineDesign`; they stay listed in `flint/FlintStripSlot.ts` and `FlintSlotHabitats.ts`. The `setup` habitat is removed. Draw them
   where the setup's design places Flint in a step, or remove them with their cases in `FlintSlotHabitats.spec.ts`.
2. **The Flint occasion of an Apply** (`flint/BoardOccasionModel.ts`) reads the record's applied version number, not the old applied
   pipeline's revision: a first Apply and a later one each make Flint happy, as before.
