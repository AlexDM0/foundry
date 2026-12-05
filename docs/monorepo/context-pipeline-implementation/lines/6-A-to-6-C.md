# Lines from 6.A to 6.C

Paths are from `apps/forge/`.

1. **No new git call shape.** A copy is read with the calls the constitution's reading makes
   (`InstructionFiles.mainConstitutionOf` with the copy's path): `rev-parse --verify --quiet --end-of-options
   <main>^{commit}`, `rev-parse ... <tip>:<path>` and `show <tip>:<path>`, shapes the recording holds. The launch asks
   them only where the main checkout shows `forge/agents/<file>.md`, so no recorded flow of stages 1 to 5 changed.
2. **The end to end's copy.** For "a board's copy of the builder's instructions reaches the builder's launch", commit
   `forge/agents/builder.md` on the main line so the main checkout shows it, and add the three calls above to the flow
   stage of the builder's launch; the builder's role brief is then the copy as the main line holds it, and its first
   message holds no instructions.
3. **`cli/hephaestus/NextGatesText.ts:9` and `:72`**: the docblocks of the placeholder and of
   `instructionsNamingTheGatesOf` say "an instruction file" and "The instruction files"; both are now applied to the job
   prompts `BuildPrompt.md` and `ReviewPrompt.md` only. Reword them "a launch message" when 6.C changes the file.
