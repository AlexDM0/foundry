# Lines from 5.C for files its entry in the cut does not name

Paths are from `apps/forge/`. Each item names what 5.C changed or needs in a file outside its rows, and proposes the
owner of the file's next change.

1. **`src/services/hephaestus/MonitorSnapshotAssembly.ts`** (5.L, then 5.N): two entries of `ACTIVITY_CATEGORY_OF_KIND`,
   `hook-red-accepted` and `approval-moved-past` as `forge`, since the map names every log kind and the log's types are
   5.C's. Proposed owner: 5.N, as the cut says.
2. **`src/adapters/board-document/utils/BoardJobMappingUtil.spec.ts`** (the contract's mappers, 5.L, then 5.N): its
   `TicketHookView` fixture gained `redsAccepted: []` and `acceptOffered: false`, the view's new fields; the mapper is
   unchanged (`lines/5-C-to-5-N.md` item 2). Proposed owner: 5.N.
3. **`cli/HatchUnderJob.spec.ts`**: the two new relayed kinds' verbs in its table of every relayed kind. Proposed owner:
   5.I, with the command files.
4. **`lines/5-B-to-5-C.md` item 5, not built by 5.C**: the job's own type for a session of any markdown file and the
   Ticket step's agent (`ticket-agent`, `ticketAgent`, `BuiltInBriefTicketAgent.md`). It generalises the document agent
   from `TicketDocumentKind` (`'spec' | 'plan'`, read in some thirty files) to a file name through the Playbook step,
   `DocumentAgentSessions.ts`, `DocumentLaunchText.ts`, `DocumentAgentJobUtil.ts` and `ArtifactSessionControls.ts`, and
   adds a role, a pipeline key and a brief, which raise the install version and may raise the pipeline definition's
   format. No decision of 5.C names it, and none of its files is 5.C's but the job kinds' files. Proposed owner: a
   package of its own after 5.I in stage 5, or 6.F with the instructions; until then a message queued in the session of
   `ticket.md` or of a hook's markdown file starts no agent's turn (5.D's Done-when, unmet since S5-B).
