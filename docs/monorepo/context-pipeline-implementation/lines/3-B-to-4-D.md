# Lines from 3.B to 4.D

Paths are from `apps/forge/`. Where 3.B built otherwise than 3A section 8 says:

1. Which hooks passed is `RECORDED_HOOK_POINT_HOOKS.hooksPassedOf(ticketId, state)` in
   `src/domain/tracker-model/HookPointMoves.ts`, answering none; the Playbook reads it through
   `PlaybookTicket.waitsAt.hooksHavePassed`, filled by `PlaybookMoves.playbookTicketOf`.
2. `documentAgentCandidatesOf`, `parkStepsOf` and `ticketIsHeld` leave a waiting ticket out by `waitsAt`; the return of
   reading 9.8 lifts the first.
3. A later exit takes the body as judged at entry (`BODY_JUDGED_AT_ENTRY`); a return that changes the ticket's text
   while it waits must enter again, so the text is judged again at that entry.
4. The leave passes over a ticket held for any reason, not only by its record; a park at a hook point keeps the state.
5. The forecast's step at a hook point is `{ kind: 'at-hook-point', hookPoint }`, first; the hooks' own steps follow it.
