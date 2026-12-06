---
paths:
  - "apps/forge/skills/**"
  - "apps/forge/resources/prompts/**"
  - "apps/forge/resources/templates/**"
  - "apps/forge/cli/adoption/**"
---

# Skills

- Two skills, split by audience. `skills/agent-po/` is PO intake: it loads in any session asked to file a ticket and
  as a Hephaestus product-owner job's first line, holds the whole filing procedure, files every ticket as a draft with a
  numbered Acceptance and a `## Brief` (in the spec-then-plan route only its `## Report` and `## Wanted`), and readies
  drafts only on User's yes in User's own session (under Hephaestus it closes intake instead); it loads no other skill.
  `skills/agent-pipeline/` is pipeline setup: it holds the whole setup procedure (the five relayed verbs, the questions
  rule, the lines rule, the research, constitution and pipeline steps, and the work beside a board document), runs in
  User's own session as in the pipeline agent, and loads no other skill. Its pipeline step proposes the draft's own
  edit kinds through `pipeline propose`, names what forge's default already holds so the agent does not propose it
  again, and keeps out of a proposal, unless User asks, a Delivers of the builder or a reviewer, a reviewer's Context
  entry that an earlier step delivers, and `test-criteria.md`, which comes with the hook that delivers it. The skill and
  the agent's brief name `pipeline write` for a board document of the draft.
- No agent preloads a skill, and nothing installs a worker definition. Each of Hephaestus's six step agents (Spec,
  Ticket, Plan, Builder, Reviewer, Re-review) reads one instructions document as its role brief: the board's copy
  `forge/agents/<file>.md` at the main line's tip, else forge's default `<data>/agents/<file>.md`, which `init` and
  `update` install from `resources/templates/`. A hook's agent reads `forge/agents/<hookId>.md`. The editing agent of a
  hook's file reads no document: forge's `resources/prompts/FileAgentPrompt.md` is its launch message. The product
  owner, the pipeline agent and the Assistant read the program's own text (`resources/prompts/ProductOwnerPrompt.md`,
  `resources/templates/PipelineAgentBrief.md`, `resources/templates/AssistantBrief.md`), never installed, and run on
  forge's own model and effort, which no board sets. An instructions document holds the craft only and no placeholder:
  the job's facts are in Hephaestus's launch message under `resources/prompts/`, and the constitution reaches a step's
  agent whose Context names it, and the pipeline agent, as data in that message.
- The pipeline agent loads its skill as its first line, as the product owner does. Only `pipeline setup`, once its
  billing step holds nothing, and `pipeline document-agent`, beside one board document of the edit draft, start one.
  Hephaestus starts no new one by itself: it only resumes a pipeline agent
  that a stop interrupted. Its first message is `resources/prompts/PipelineAgentPrompt.md` with the setup record's
  facts and the current step's prompt (`PipelineAgentResearch.md`, `PipelineAgentConstitution.md`,
  `PipelineAgentPipeline.md`), which names the step of the skill only; the rules live in the skill. Beside a board
  document it runs no setup step: its first message is `resources/prompts/PipelineAgentDocumentPrompt.md` in place of
  the setup's prompt, with `resources/prompts/DocumentBesideTheAgentSection.md`, the document's text as labelled data.
  Its role brief is `resources/templates/PipelineAgentBrief.md`.
- No skill file lists commands: `forge help` is the reference. Every skill names it and
  `.forge/reference.md`, installed from `resources/templates/Reference.md`, which holds only what help does
  not print and follows `docs/cli.md`.
- A `SKILL.md` `description` is its trigger, naming the words a user says. Where a skill quotes the line that runs a
  skill, write the fill `{{skillLine}}` or `{{productOwnerSkillLine}}`: the agent adapter gives the line. The
  pipeline setup skill's table of the five relayed verbs is the one list of commands a skill holds: help does not
  print them. Skill files
  cite only commands, paths in a tracked repository, or files beside them; naming a skill the host may offer, such as
  `grill-me`, is no citation.
- No prompt, template or installed file states a budget of calls: a step's agent is bound in turns by its step in the
  record (the builder 150, the reviewers 75, Spec, Ticket and Plan only until their first delivery), and only the
  wind-down message tells it that it reached the bound. The Assistant is no step, so its brief keeps its own limit of
  calls in one turn (`ASSISTANT_TURN_CALL_BUDGET`).
  The rework threshold is the applied version's Re-review step's `thresholdLines`; with the review phase off, no round
  is granted. Only with no pipeline, `DISPATCH_PROTOCOL` gives the default through `LIFECYCLE_LIMITS`. No installed
  file states it.
  No skill nor the installed guidance names a by-hand lifecycle verb but `ticket deliver --by-hand`, held by
  `cli/HelpText.spec.ts`.
- `init` and `update` copy both, never globally, into the git-ignored folder the agent adapter's installer names
  for each bundle (`AgentInstaller.instructionBundleFolderOf`; Claude Code's `.claude/skills/<name>/`). What an earlier
  version installed elsewhere, a retired skill folder or a global link, they and `setup.ts` leave for its owner.
