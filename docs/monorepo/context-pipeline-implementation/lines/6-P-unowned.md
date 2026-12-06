# Files 6.P needs that no package of stage 6 owns

Paths are from `apps/forge/`. Each item names the owner it proposes.

1. **`src/services/hephaestus/HatchInbox.ts`** (`applyPendingRequests`, `heldUntilTurnEnd`): only a spec's or a plan's
   agent has its Hatch requests held to its turn end (`DocumentAgentJobUtil.documentOf(job) !== null`). Hold the
   agent of any file's too (`DocumentAgentJobUtil.isDocumentAgent`), so Customs judges its snapshot before any of its
   moves applies. Today such an agent has no move that changes the board (item 2). Proposed owner: 9.A, or whoever gives
   the file's agent its moves.
2. **`src/services/control/DocumentAgentControls.ts`** and **`TicketDocuments.ts`**: `document propose`, `ready` and
   `ask` reach only a spec's or a plan's agent (`Board.liveDocumentAgentOf` refuses any other `document-agent-not-live`),
   so the Ticket step's agent and the editing agent of a hook's file cannot change their file. Give them proposals on
   their file's session, which needs the text of the file's versions held as the spec's are (`BoardRecords`'s
   `documentTextsToRead` holds only the ticket's own file's current version), and a version of an editing agent's
   edit stamped `edit-session` (`ArtifactDeliverer`, already in the record's format). Proposed owner: 9.A.
3. **`src/domain/tracker-model/MoveOffers.ts`** (`jobOffersOf`) and **`JobControls.ts`** (`refuseADocumentAgent`):
   both still read "a document agent" as a spec's or a plan's, so the agent of any other file is offered the job's own
   stop and message. Read `DocumentAgentJobUtil.isDocumentAgent` there, with a refusal that names the file. Proposed
   owner: 9.A.
4. **`src/services/hephaestus/RunContextFiles.ts`** (`readingRowOf`, 6.G's): the agent of a file that is no spec or plan
   reads no row's files; the editing agent of a hook's file could read the files its hook read. Proposed owner: 6.G.
5. **`src/services/control/Bouncer.ts`** (`DOCUMENT_AGENT_ROLES`, 9.H's): a second list of the four document agents'
   roles beside `DOCUMENT_AGENT_ROLES` in `utils/DocumentAgentJobUtil.ts`. Read the role through `DocumentAgentJobUtil`
   (for example an exported `roleIsADocumentAgentRole`), so a new file agent's role is named once. Proposed owner:
   stage 9's close, since 9.A, the file's last look, is merged with the list still there.
6. **`src/services/hephaestus/LaunchFacts.ts`** with **`DocumentAgentSessions.ts`** (`conversationOf`): after User's
   Clear, a later Compact gives the next agent every message and proposal of the file's session, also those from before
   the Clear, which the cleared agent's successor never had. Give it only what the agents since the newest Clear took:
   the messages after the delivery base of the first agent launched after it (its job folder's launch file, so
   `documentAgentFactsOf` needs the tracker directory from `LaunchFacts.ts`) and the proposals of those agents' jobs.
   Proposed owner: stage 9's close.
