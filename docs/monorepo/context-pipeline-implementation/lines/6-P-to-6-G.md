# Lines from 6.P to 6.G

Paths are from `apps/forge/`. 6.G owns the sessions' and the job kinds' files, `InstructionFiles.ts`,
`DocumentLaunchText.ts`, `LaunchSettings.ts`, `Playbook.ts` and `Board.ts` next.

1. **The Ticket step's own settings.** `LaunchSettings.PIPELINE_ROLE_OF_JOB_ROLE` launches `ticket-writer` and
   `editing-agent` on the Spec agent's model and effort (`specAgent`). Read the Ticket step's model, effort, Context and
   bound before its first delivery from the record, as every step's; the editing agent has no step of its own, so
   decide its settings and Context with the rest of the launch (it reads no document and gets no constitution now:
   `INSTRUCTIONS_AGENT_OF_JOB_ROLE['editing-agent']` is `null`).
2. **The Ticket agent and the constitution.** `ticket-writer` maps to the `ticket` step, so it is on 6.A's fixed list
   of agents that get the constitution; replace it by the Ticket step's Context entry with the others.
3. **The bound before the first delivery.** `DOCUMENT_AGENT_BOUND_TURNS_BEFORE_DELIVERY` applies to every document
   agent; for the agent of a file that is no spec or plan its file counts as delivered once it has a version
   (`DocumentAgentSessions.documentWasDelivered`). A hook's file always has one, so no bound holds there. `ticket.md` of a
   draft filed by `ticket add` has none until a person or a hand-over writes it (the ticket's text is its request until
   then), and its agent cannot write it yet, so the bound holds for the Ticket step's agent on such a draft: it stops at
   the bound and waits for the next message. Decide with the Ticket step's own bound whether a file that only its agent
   can deliver counts as delivered while it has no version.
4. **`.claude/rules/forge.md`, under "Stored files"**, after "A file and its session change only at the file's step.":
   "A message queued in the session of the spec, the plan, the ticket's own file in the route "Single ticket" or a
   markdown file a hook made starts a turn of that file's agent (`spec-agent`, `plan-agent`, `ticket-writer`,
   `editing-agent`), a job named by its file (`Job.fileName`) while the file stands at its step; a hook's offer is
   written as told to User and starts none. The turn stop, Compact and Clear of `artifact-session-*` act on that agent.
   The agent of a file that is no spec or plan reads it and answers; it changes nothing of the file yet."
5. **`.claude/rules/skills.md`**, after "A hook's agent reads `forge/agents/<hookId>.md`.": "The editing agent of a
   hook's file reads no document: forge's `resources/prompts/FileAgentPrompt.md` is its launch message."
