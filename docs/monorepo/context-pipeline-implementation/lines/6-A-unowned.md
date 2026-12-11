# Lines from 6.A for files its entry in the cut does not name

Paths are from `apps/forge/`. Each item says what 6.A changed or needs of a file no package of stage 6 owns, and
proposes the owner of its next change.

1. **Taken: the specs that write the installed defaults** for a launch: `src/services/hephaestus/CrashMatrix.spec.ts`,
   `CrashMatrix.integration.spec.ts`, `DrivePass.heldTargets.spec.ts` and `DrivePass.sessionConfinement.spec.ts` now
   write `<data>/default-constitution.md` and `<data>/agents/` in place of `briefs/defaults/`, and no fixed agent's file.
   `src/services/lifecycle/Customs.verification.spec.ts` loses its cases of the instruction file list. Proposed owner:
   none; the next package that changes each.
2. **Taken: `src/services/hephaestus/AgentHookSessions.ts`**, one line: a hook's Customs subject no longer names
   `instructionFiles`, since `trackedInstructionPathsOf` went with its callers. Proposed owner: 6.M, which owns the file
   next.
3. **`src/services/lifecycle/@types/CustomsVerdict.ts`**: the reason `instruction-file-changed` is produced by nothing
   now. Proposed owner: 9.A, with the other values kept for the old readers.
4. **`src/testing/RecordedGitScenarios.ts`** with its recording: `INSTRUCTION_FILE_COMMITTED`,
   `MAIN_INSTRUCTION_FILE_MERGED`, `OWN_INSTRUCTION_EDIT_AFTER_MERGE` and `INSTRUCTION_EDIT_IN_THE_MERGE` lost their V11
   cases; `MAIN_INSTRUCTION_FILE_MERGED` is still read by `BuildJobPass.projectScope.spec.ts`. Proposed owner: 9.C, which
   retakes the recordings.
5. **`src/adapters/instructions-read/InstructionsReadWriter.ts`**: its docblock says "the first hex digits" of the
   SHA-256; a launch now records the full hash. Proposed owner: 9.B.
6. **`src/shared/monitor/utils/NoticeWordingUtil.ts`** and its spec, with the same sentence in
   `cli/HephaestusNoticeWording.ts:66` and the comment of `src/services/hephaestus/@types/HephaestusStateDocument.ts:23`:
   `instructions-missing` is worded "the instruction file <path> its pipeline names is missing", and the spec plants
   `briefs/defaults/builder.md`. A launch now refuses for an instructions document, a constitution, or a main line git
   cannot read. Proposed owner: 9.B.
7. **The documents**: `docs/glossary.md` (`:353`, `:1018`), `docs/research/compounding/data-and-improvements.md`
   (`:306`, `:641`) and the handoff's descriptions name `briefs/defaults/`. Proposed owner: 9.B.
8. **`src/services/render/PipelineFactsAssembly.ts`** (`MainLineTexts.textOf`), with `BoardState.mainLineTextsOf` and
   `MainLineReads.textAt`'s docblock: since 9.A removed the old record, no pipeline fact reads a file's text through
   `textOf`; only `ScriptHookProgram.ts` reads `MainLineReads.textAt`, and the docblock still says it reads "the
   project's tracked instruction texts". 6.A's second pass removed the branch of `InstructionFiles.fileTextReadingOf`
   that read a fixed agent's program text for an old record's entry. Proposed owner: the run's close, since no forge
   package of stage 9 is open.
