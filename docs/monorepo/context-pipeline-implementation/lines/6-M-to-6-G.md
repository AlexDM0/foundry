# Lines from 6.M to 6.G

Paths are from `apps/forge/`. `src/services/hephaestus/InstructionFiles.ts` and `AgentInstructions.ts` are 6.A's, then 6.P's,
then 6.G's; 6.M changed neither.

1. **One list of the copies' file names.** `src/shared/constants/BoardDocuments.ts` now holds
   `INSTRUCTIONS_FILE_NAMES_OF_STEPS`, the same map as `InstructionFiles.AGENT_INSTRUCTION_FILES`, because
   `boardDocumentPathOf` in `shared/` maps a copy to its path and may not import a service. Make
   `AGENT_INSTRUCTION_FILES` read it (or remove it for it), so the names have one reference.
2. **When a launch asks git for a copy** (`lines/6-A-to-6-M.md` item 3). `stepInstructionsReadingOf` asks git only where
   the main checkout shows `forge/agents/<file>.md`. A copy that "Update pipeline" commits while the main checkout is on
   another branch is missed until the checkout shows it. The commit of a copy is now recorded: the version's
   `boardDocumentsCommit`, with `forge/agents/<file>.md` among its paths. Add "a version committed the board's
   documents" to the condition, as Apply's commit does for the constitution, or ask git for the copy at each launch; a
   copy removed by a return then reads as no file, which git confirms, and the agent reads the default.
3. **`CopyableAgentStep` twice.** It is declared in `src/domain/tracker-model/@types/Pipeline.ts` and again in
   `@types/AgentInstructions.ts`. `AgentInstructions.ts` imports `HookId` from `Pipeline.ts`, so `Pipeline.ts` cannot take
   it from there without an import cycle: keep `Pipeline.ts`'s, and let `AgentInstructions.ts` and `InstructionFiles.ts`
   import it from there.
