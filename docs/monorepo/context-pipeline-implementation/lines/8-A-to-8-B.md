# Lines from 8.A to 8.B

Paths are from `apps/forge/`. 8.B owns the pipeline agent's text after 8.A; each line is what the text must say now.

1. **The relayed verbs' payloads.** `pipeline draft-constitution` takes `{ markdown }` alone, with no sources: it writes
   the setup draft's `forge/constitution.md` board document as one change by the pipeline agent, refused empty or over
   20,000 characters. `pipeline propose` takes `{ edits: [<edit>] }`, each edit one of the closed kinds `pipeline edit`
   takes (`DraftEditPayloadSchemas.ts`); the field edits (`gate:<name>`, `phase-order:<phase>`, `review`, ...) are gone.
   `pipeline ready` takes `research`, `constitution` or `pipeline`, and a question's `step` is one of those three.
   `skills/agent-pipeline/SKILL.md` and `resources/templates/Reference.md` still name the field edits, the sources and
   `design`.
2. **The steps.** The record walks `billing`, `research`, `constitution`, `pipeline` and `apply`; there is no agent
   step, and the design step is the pipeline step. `cli/PipelineAgentWording.ts` (`stepPromptFilesOf`) still maps
   `pipeline` to `resources/prompts/PipelineAgentDesign.md`; a rename to the step's name is 8.B's with the text.
3. **The messages the agent gets.** `setup-draft-changed` (`setupId`, `draftRevision`, `editKinds`, `rows`, and the
   constitution's whole text when the change wrote it) replaces the constitution and draft-field messages;
   `step-continued` carries `step` and `currentStep`. Their sentences are in `cli/PipelineAgentWording.ts`
   (`setupDraftChangedMessageOf`), and the record's facts with the setup draft's constitution and changes in
   `cli/hephaestus/HephaestusWording.ts` (`setupFactsTextOf`); 8.B words both in ASD-STE100.
4. **`advise` is retired.** The verb stays and is refused `setup-mode-retired`, since the files installed at
   INSTALL_VERSION 57 name it (`skills/agent-pipeline/SKILL.md` line 31 "one with `{{program}} advise`"). 8.B takes it
   out of the installed text and raises INSTALL_VERSION; the verb itself can then go (9.A).
   `resources/prompts/PipelineAgentAdvise.md` is removed.
5. **The agent beside a board document.** `pipeline document-agent` starts a pipeline agent that serves no setup record;
   its first message is today's (the setup skill and the research block) with
   `resources/prompts/DocumentBesideTheAgentSection.md`, new, as labelled data: the document's path, its text and how
   its writes land. Its own prompt, which does not run the setup procedure, and its instructions naming `pipeline write`
   (`stage-6-leftovers.md` item 12) are 8.B's; the section's sentences are a first draft.
6. **The rule file.** `.claude/rules/skills.md` now says `pipeline setup`, once its billing step holds nothing, and
   `pipeline document-agent` start the agent, and that beside a board document its first message also holds
   `DocumentBesideTheAgentSection.md`; 8.B words the agent's own prompt there with its text.
