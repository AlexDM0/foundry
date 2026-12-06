# Lines from 6.A to 6.P

Paths are from `apps/forge/`.

1. **The Ticket step's instructions source.** `AGENT_INSTRUCTION_FILES.ticket` is `ticket-writer`: the default is
   `<data>/agents/ticket-writer.md`, installed from `resources/templates/TicketWriterInstructions.md` (5.D's text of
   `BuiltInBriefTicketAgent.md`, which 6.A removed, with its job line dropped and its "What you deliver" naming
   `ticket.md`); a board's copy is `forge/agents/ticket-writer.md`. No `JobRole` reads it yet: add the Ticket agent's role
   to `INSTRUCTIONS_AGENT_OF_JOB_ROLE` in `src/services/hephaestus/InstructionFiles.ts` as
   `{ kind: 'step', agentStep: 'ticket' }`, and `InstructionFiles.spec.ts`'s `EVERY_JOB_ROLE` with it.
2. **The Ticket agent and the constitution.** `getsTheConstitution` gives it to every step agent, so the Ticket agent gets
   the constitution as data as soon as its role maps to the `ticket` step; `DocumentLaunchText.ts` adds
   `constitutionSectionOf` to a document agent's first message already.
3. **Its role brief** is its document as read, unfilled: `DocumentLaunchText.ts` no longer fills `{{jobId}}`,
   `{{ticketId}}` or `{{program}}` in the role brief; `DocumentAgentPrompt.md` states the job and the ticket.
