# Lines from 6.A to 6.G

Paths are from `apps/forge/`.

1. **The fixed list of the constitution.** `InstructionFiles.getsTheConstitution` gives the constitution, as data, to
   every step agent (Spec, Ticket, Plan, Builder, Reviewer, Re-review, and so the conflict re-review) and the pipeline
   agent, and to none of the product owner and the Assistant: exactly the agents whose instructions read it at C6.
   `launchReadingFor` returns it as `constitution`, `LaunchFacts` carries it, and `cli/hephaestus/ConstitutionText.ts`
   puts it in the first message that held the instructions before (a fresh builder's, reviewer's, Airlock agent's and
   conflict re-reviewer's, a document agent's, the pipeline agent's). Replace the list by each step's Context entry
   `{ kind: 'constitution' }` from the record (6.B's field), and give a hook's agent its Context the same way.
2. **The resuming message's constitution when it changed** [19]. Today a resumed session gets no constitution: only a
   first message carries it. Add it to the message that resumes an agent whose constitution changed since its launch.
3. **`{{callBudget}}`** is still filled in `BuildPrompt.md`, `ReviewPrompt.md`, `AirlockReReviewMessage.md` and
   `AirlockReportMessage.md` from `DISPATCH_PROTOCOL` [148]. No instructions document states a budget: the six defaults
   hold none, and a held spec says so (`InstructionFiles.spec.ts`, "names no hand-over, no review file, no budget").
4. **The spec of [179] at launch.** The fixed three read the program's text whatever a draft or a version holds
   (`InstructionFiles.spec.ts`, "the fixed agents"); their model and effort are still `LaunchSettings`'s, read through
   the old `agents` map. A spec that a version holding a model for them changes no launch is 6.G's.
5. **The rule file's [183] sentence.** `.claude/rules/forge.md` says "an instruction file without it gets them after its
   text". The gates now come with the job's launch message: `NextGatesText.instructionsNamingTheGatesOf` is applied to
   `BuildPrompt.md` and `ReviewPrompt.md`, never to an instructions document. Reword it to "a launch message without it
   gets them after its text".
6. **Sentences for `.claude/rules/forge.md`** of what 6.A adds:
   - "Every agent's instructions are one document, its role brief, read whole at each launch and resume: a board's copy
     `forge/agents/<file>.md` at the main line's tip, else forge's default `<data>/agents/<file>.md`; a hook's own
     `forge/agents/<hookId>.md`; the product owner's, the pipeline agent's and the Assistant's the program's own text.
     Git is asked for a copy only where the main checkout shows one; a main line git cannot read refuses the launch
     `instructions-missing`, naming the copy. Forge fills nothing in an instructions document; the job's facts are in the
     launch message."
   - "The constitution is no part of any instructions: it reaches an agent as data in its first message
     (`ConstitutionSection.md`)."
   - "Customs reads no list of instruction files: V20's guard of `forge/` refuses a change to a board document."
7. **`.claude/rules/skills.md`**, which 6.G owns next, now states the six step agents' one document, the fixed agents'
   resources and no `pipeline.json` or `briefs/defaults/`; its call budget sentence is 6.G's to change.
8. **The old instruction lists** (`InstructionEntry`, `DEFAULT_INSTRUCTIONS_OF_ROLE`, `PipelineUtil.resolvedInstructionsOf`)
   are read by no launch from S6-A. `InstructionFiles.instructionPathOf` maps an old `default-brief` entry to the
   document its role reads now, for the old Pipeline tab's facts (`BoardState.ts`), until 9.A removes them.
9. **The plan's proposed Delivers.** The Planner's default names `plan.md`, `illustration-*.html` and `notes-*.md` under
   "What you deliver", as the specification's Agent steps table proposes; `DEFAULT_DELIVERS_OF_STEP.plan` in
   `src/domain/tracker-model/constants/PipelineDefaults.ts` still proposes `plan.md` alone, so the dialog would show "The
   instructions also name `illustration-*.html`" on the pipeline forge proposes. Add the two entries (`illustration-*.html`
   at least one, at most 5; `notes-*.md` any number) when 6.G changes the file, and change `InstructionFiles.spec.ts`'s
   "agree with the Delivers of the pipeline forge proposes for every step but the plan" to expect no step to disagree.
