# Lines from 6.A to 6.K

Paths are from `apps/forge/`.

1. **`InstructionsSource`** (`src/domain/tracker-model/@types/AgentInstructions.ts`): `default` and `board-copy` of a
   `CopyableAgentStep`, `hook` of a `HookId`, `fixed` of a `FixedAgent`. `InstructionFiles.instructionsReadingOf`
   answers `{ verdict: 'read', source, path, markdown, contentHash }`, or `instructions-missing` or
   `main-line-unreadable` naming the file. The fixed three are shown nowhere [142].
2. **`InstructionNamesUtil.deliveredNamesOf(markdown)`** (`src/domain/tracker-model/utils/InstructionNamesUtil.ts`):
   the names under "What you deliver"; `namesItsDeliveries(markdown)` tells "no section" (show neither the "also name" nor
   the "do not name" line) from an empty section.
3. **The content hash** is the full SHA-256 of the bytes, hex (`InstructionFiles.contentHashOf`); the screens show its
   first four hex digits, as `RunContextText.ts` shows a version.
