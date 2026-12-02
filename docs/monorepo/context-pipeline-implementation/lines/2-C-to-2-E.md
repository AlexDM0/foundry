# Lines from 2.C to 2.E

Paths are from `apps/forge/`. The constitution is `forge/constitution.md` at the tracker's own folder
(`BOARD_CONSTITUTION_PATH` in `src/shared/constants/BoardDocuments.ts`). Take these in group 4.

1. **`cli/HelpText.ts`**, the help of `pipeline apply` (line 904): "main holds its constitution as CONSTITUTION.md" is
   `forge/constitution.md`. Name it through `BOARD_CONSTITUTION_PATH`.
2. **`skills/agent-pipeline/SKILL.md`**, an installed file, with the one raise of `INSTALL_VERSION`: in Research, "the
   instruction file of your agent, `CONSTITUTION.md`," and "an existing `CONSTITUTION.md`" name
   `forge/constitution.md`; in Constitution, "Apply commits it to the main line as `CONSTITUTION.md` in the project's
   folder" becomes "Apply commits it to the main line as `forge/constitution.md` in the project's folder". Then
   `cli/adoption/FrozenClaudeInstall.json` takes the skill's new text with the raise.
3. **`cli/adoption/FrozenClaudeInstall.json`, not retaken by 2.C**: 2.C changed the two `initOutput` lines of its
   scenarios, "Apply commits forge/constitution.md to main", since `init`'s next step names the path through
   `BOARD_CONSTITUTION_PATH` (`cli/adoption/init/InitCommand.ts`). No installed text changed. Keep them in the retake.
4. **No installed file names `CONSTITUTION.md`** after item 2: the prompts, briefs and templates name none today.
5. **The shared forge files pass to 2.E at S2-C** with these changes: `Board.ts` (`constitutionIsTracked()` reads
   `constitutionInCheckout`, the store's reading of the main checkout); the Customs files (V20,
   `CustomsBoardDocumentsCheck.ts`, refusal reason `board-document-changed`, in the builder's, reviewer's and Airlock
   agent's columns and in `MergeRun.ts`'s resolution scope); `OperationRefusalWordingUtil.ts` (`pipeline-draft-open`
   without the stray "is", the two constitution sentences name `forge/constitution.md`); `.claude/rules/forge.md`
   ("Tickets": the board's documents); `docs/cli.md` ("Board documents", "Apply", "The constitution commit");
   `docs/reference/refusals.md`; the git recording, retaken with two new call shapes (`COMMITS_OF_A_PATH_LISTED`,
   `COMMITS_OF_A_PATH_AT_A_MISSING_LINE`) and three Customs scenarios. The frozen route of 0.C holds with no amendment.
6. **The end to end spec** may rely on this: a branch whose builder commits under `forge/` ends `failed`
   `board-document-changed`, and a fake builder's files must stay out of `forge/`.
