# Lines from 5.D to 5.B

Paths are from `apps/forge/`. What 5.D built that 5.B wires into the flow or finishes in the files 5.D does not own,
and the sentences of the rule file. 5.D took the chain's files first (`Playbook.ts`, `Board.ts`, the command files,
`docs/cli.md`, `refusals.md`, stage 4's hook files and the install's tables); they pass to 5.B as 5.D leaves them.

## The effect reader's removal (6A reading 16)

1. Nothing asks for an effect reading any more: the verb `document effect` is gone, both control kinds are refused
   `effect-readings-gone` (`DocumentAgentControls.ts`), and `ticket-document-agent-effect-read` is on
   `RETIRED_CONTROL_KINDS` in `cli/constants/JobVerbs.ts`. Remove `ticket-document-agent-effect-read` from
   `src/shared/@types/ControlCommand.ts`, from `DocumentAgentHatchCommand` there, from `RETIRED_CONTROL_KINDS` and from
   `Bouncer.ts`; keep `ticket-document-effect-read` while the contract's mapper names it (9.A).
2. Remove `src/services/hephaestus/EffectReadings.ts` with its spec, `resources/prompts/EffectReadingPrompt.md`, the
   `effect-reading` job kind and its branches (`@types/Job.ts`, `Jobs.ts` `JOB_KINDS_LAUNCHED_AT_A_HOOK_POINT`,
   `constants/JobStates.ts`), its launch in `DrivePass.ts`, `AgentChildLaunch.ts`, `ChildEvents.ts`, `LaunchProfile.ts`,
   `HatchInbox.ts`, `JobLaunchFacts.ts` (`effectReading`) and `HephaestusForeground.ts`, `ControlContext.effectReadings`,
   `effectReaderTextOf` in `cli/hephaestus/DocumentLaunchText.ts`, and the `effect-reader` role with
   `EFFECT_READER_MODEL`, `EFFECT_READER_EFFORT` (`src/shared/constants/HephaestusLimits.ts`), `EFFECT_READER_SETTINGS`
   and the `Exclude<JobRole, 'effect-reader'>` of `PIPELINE_ROLE_OF_JOB_ROLE` (`LaunchSettings.ts`). The progress and
   log frozen tables name `effect-reading` and `effect-reader` among the kinds and roles: retake them with the removal.
3. `HookReturnWordingUtil.plannerMessageOf` is now an alias of `documentAgentMessageOf`, kept only because
   `DrivePass.ts` calls it: call `documentAgentMessageOf` there and drop the alias.

## The job's own type for the session of any markdown file

4. The session's store and commands address any markdown file of a ticket by ticket and file name
   (`ArtifactSessions.ts`, `ArtifactSessionControls.ts`, the `artifact-session-*` and `artifact-findings-send` kinds).
   Only the spec's and the plan's files have an agent: a document agent's job is still typed by `TicketDocumentKind`
   and its role (`DocumentAgentJobUtil.ts`, `LiveDocumentAgent.document`). Give the job a file name, so a message queued
   in the session of `ticket.md` or of a hook's markdown file starts a turn of that file's agent: the Playbook step
   `launch-document-agent` by file name, `DocumentAgentSessions.ts` (its snapshot folder is named by the document
   kind), `DocumentLaunchText.ts`, `TicketDocumentKind` in `Pipeline.ts`, and the turn stop, Compact and Clear of
   `ArtifactSessionControls.ts`, which answer `changed: false` for such a file today. A hook's file has no agent of its
   own ([95]: nothing is sent to a hook); only the edit session's agent where User wants it.
5. **The Ticket step's agent** (6A reading 12). Its built-in text is `resources/prompts/BuiltInBriefTicketAgent.md`,
   found by `InstructionFiles.builtInBriefPathOf('ticketAgent')`. Add the role (`ticket-agent`, pipeline key
   `ticketAgent`) to `@types/Job.ts`, `LaunchSettings.ts` and the instruction tables, and run it as the Spec agent of
   the route "Single ticket" on `ticket.md`: the session of `ticket.md` already holds its messages, and a hook's no
   after the ticket step already queues its findings there (`HookRuns.ts`, `returnToTheDocumentAgent`). The turn bound
   before the first delivery (`DOCUMENT_AGENT_BOUND_TURNS_BEFORE_DELIVERY`) and Compact and Clear apply to it as to the
   spec's and the plan's agents.
6. **A hook's offer asks User, not an agent.** `ArtifactSessions.offerHookVersion` queues the words of
   `HookOfferNotice.md` as the board's message in the session of the hook's file, beside the offer's proposal. When line
   4 makes a queued message of such a file start a turn of its edit session's agent, that message must start none: it
   is addressed to User, and the edit session runs only where User wants its agent ([40], [95]). Mark it as told on
   queueing, or show it from the open offer and queue nothing.

## The reading rule and the record

7. Nothing reads `if-person-approved` any more: `TicketDocumentReadingUtil.readingByRuleOf` reads it as `always`.
   Make the record offer it no more (`PipelineDefaults.ts` `reviewer.plan`, the draft's choices); the value stays in
   `DocumentReadingRule` until 9.A, as the cut says.
8. `DocumentStanding` keeps `out-of-date`, judged by nothing, while the board document's mapper names it
   (`TicketDocumentsMappingUtil.ts`, 5.J's); the readiness gap `plan-out-of-date` likewise stays in `ReadinessGap` and its
   wording. Remove both with the mapper's field in 9.A.

## The rule file's sentences

9. Under "Stored files", the sentence on the spec and the plan: "Their edit session (the messages, proposals, proposal
   mode, the version the agent called ready and the counters, by file) is `<data>/artifact-sessions/<number>.json` in
   the board store (`src/adapters/artifact-sessions/`); its being there opens the ticket's documents to their agents."
   Add: "Any markdown file of a ticket has its session there, known by the ticket and the file name; a record that holds
   only other files' sessions says `documentsOpened: false` and opens no document. A file and its session change only at
   the file's step."
10. Under "Tickets", after the sentence on a document agent's run: "A spec or plan agent is bound in turns only until it
   first delivers its document; after that User manages its context: Compact ends it and its successor gets the
   conversation so far, Clear ends it and its successor starts with the document alone. A person's version of a file a
   hook made pins it: the hook's later hand-over keeps it, and one from changed inputs is offered in the file's session.
   An edit of the ticket's text at a hook point is a return that enters the hook point again."
11. Under "Tickets", the sentence on a blocking hook's no: "Work a blocking hook's no returns goes to the builder before
    the review and to the reviewer after it" — add "and, before the code, to the agent of the spec, the ticket or the
    plan, whose step opens again".

## The tests that wait on the job's type

12. The end to end of a hook's markdown file and of `ticket.md` with their agents' turns is 5.B's, on line 4. 5.D's
    specs hold the store and the commands (`ArtifactSessions.spec.ts`, `TicketDocumentControls.spec.ts`), the pins,
    Compact and Clear and the bound in turns (`DocumentAgentSessions.spec.ts`), and the returns (`HookRuns.spec.ts`).

## A hook's file at an approval

13. `TicketArtifactMoves.standingOfFile` keeps a hook's file at its step until a switched-on Ticket phase approval the
    ticket has not passed, whose `mustSignOff` names it, signed its current version (`approvalStillToSignOf`; [127],
    TK1). Approve the code is not read there, since no ticket's position is that approval yet: when the flow places a
    ticket at Approve the code, add it, so a hook's file it must sign off stays at its step until it signed.
