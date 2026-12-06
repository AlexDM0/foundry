# Lines from 9.H for files no row of the cut gives it

Paths are from `apps/forge/`. Each was taken, since 9.H's items cannot be built without it and no other package of stage 9 names it;
the proposed owner reads it.

1. **A move by hand past the approval of a spec or a plan** (taken): `src/domain/tracker-model/ApprovalMovesByHand.ts` (the move
   records `approval-moved-past` and approves the document) with its spec, `@types/TicketRecord.ts` (`ApprovalMovedPastEntry`), and
   `utils/EditedDocumentUtil.ts` (`approvalsOf` reads the entry as the document's approval) with its spec. Proposed owner: 9.A for a
   last look.
2. **A file agent's question and its answer** (taken): `src/domain/tracker-model/AgentQuestions.ts` (`afterAnswer` queues the answer
   in the file's session, the file read from the asking job's launch). Proposed owner: 9.A for a last look.
3. **A file agent's turn and launch** (taken): `src/services/hephaestus/DocumentAgentSessions.ts` (a touched snapshot refuses the
   held requests of any file's agent, `file-snapshot-touched`), `cli/hephaestus/DocumentLaunchText.ts` with its spec (the program's
   name in the file agent's first message) and `resources/prompts/FileAgentPrompt.md` (its moves, written in ASD-STE100). Proposed
   owner: 9.A for a last look; the prompt's wording 9.C with the rule files' last pass.
4. **A file's conflict notice names the file** (taken): `src/services/control/TicketDocumentMoveJudges.ts` (the judges take a file's
   name) and `src/services/control/ArtifactSessionControls.ts` (User's Apply on a file names it). Proposed owner: 9.E with the
   document controls.
5. **Specs that planted a record of format 1** (taken): `cli/hephaestus/routes/HephaestusRoutes.ticketArtifacts.spec.ts` (9.E's row,
   one literal) and `src/services/store/BoardStore.contract.spec.ts`. Proposed owner: their rows' owners.
6. **The editing agent of a hook's file reads no row's files** (`lines/6-P-unowned.md` item 4, `RunContextFiles.ts`): still open;
   9.H gave the agent its moves on its file, not the files its hook read. Proposed owner: a later round.
