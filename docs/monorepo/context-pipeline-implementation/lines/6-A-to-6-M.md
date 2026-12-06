# Lines from 6.A to 6.M

Paths are from `apps/forge/`.

1. **The paths of `src/shared/constants/BoardDocuments.ts`.** `BOARD_AGENTS_FOLDER` (`forge/agents`),
   `BOARD_COPIED_FROM_FOLDER` (`forge/agents/copied-from`), `boardCopyPathOf(fileName)`, `copiedFromPathOf(fileName)` and
   `hookInstructionsPathOf(hookId)`, added beside `PipelineDraftControls.hookInstructionsPathOf` and
   `AgentHookSessions.instructionsPathOf` (`AGENT_INSTRUCTIONS_FOLDER`). Move their readers to `BoardDocuments.ts` and
   remove the old ones (`stage-4-leftovers.md` item 6). `InstructionFiles.boardCopyPathOfStep(agentStep)` names a step's
   copy by `AGENT_INSTRUCTION_FILES`.
2. **A default's text and its hash for "Copy and change".** `InstructionFiles.defaultInstructionsReadingOf(projectDirectory,
   agentStep)` reads `<data>/agents/<file>.md` whatever the board copied: `markdown` and `contentHash`, the full SHA-256
   of its bytes (`InstructionFiles.contentHashOf`); `instructions-missing` naming the file where it is not installed.
   `CopyableAgentStep` and `COPYABLE_AGENT_STEPS` are in `src/domain/tracker-model/@types/AgentInstructions.ts`; the
   record's `BoardDocumentChange` takes the type from there.
3. **When a launch asks git for a copy.** `InstructionFiles.stepInstructionsReadingOf` asks git for
   `forge/agents/<file>.md` at the main line's tip only where the main checkout shows the file, as the constitution is
   asked only where `Board.constitutionIsTracked` says the board may have one. A copy that "Update pipeline" commits while
   the main checkout is on another branch is missed until the checkout shows it: add "a version committed a copy" to the
   condition, as Apply's commit does for the constitution, when 6.M records the copies' commit.
4. **The install** passes to 6.M at `INSTALL_VERSION` 57, with `cli/FrozenInstalledSurface.json`,
   `cli/adoption/FrozenClaudeInstall.json` and the install recording retaken. The installed files are
   `<data>/default-constitution.md` and `<data>/agents/{spec-writer,ticket-writer,planner,builder,reviewer,re-reviewer}.md`;
   `update` removes the earlier `<data>/briefs/defaults/` (`RETIRED_INSTALLED_FOLDERS` in `cli/adoption/constants/AgentInstall.ts`).
5. **`docs/cli.md`**, which 6.M owns after 6.D: section "Files on disk" (`:253`, `:299`, `:305`), `:1146` (V11's
   instruction file, which Customs no longer reads), `:1371`, `:2107` and the `constitution` and `agents` rows of the
   pipeline file (`:2790`, `:2791`) still name `briefs/defaults/` and the instruction lists. Word the new layout: the six
   defaults under `<data>/agents/`, the copies and their origins under `forge/agents/`, the fixed three in the program,
   `<data>/default-constitution.md`, `update`'s removal of `briefs/defaults/` (install version 57), and V11 judging
   only gate definition files.
