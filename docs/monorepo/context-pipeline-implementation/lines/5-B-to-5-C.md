# Lines from 5.B to 5.C

Paths are from `apps/forge/`.

1. **The move by hand past Approve the code.** `CodeApprovalMoves.standingOf` hands `movedByHandAt: null` to
   `CodeApprovals.standingOf`; fill it from the log's move by hand of this pass (since the ticket's newest
   `merge-queued` or `code-asked-again`). `AirlockClaims.mergeCandidatesOf` takes a ticket under Approve the code only
   with an approval of this pass at its branch's commit: add a ticket moved by hand, its readiness the move's place in
   the log, taken at the branch's commit when the claim is made (5.G section 4, reading 13).
2. **The move by hand past an approval.** A ticket waits at an approval as `ApprovalSignOffs.approvalOfTicket` reads it;
   a move past it enters the hook point after it (`HookPointMoves.enterHookPoint`), as every move past a step does.
3. **A hook done by User.** It halts the ticket until `signOffHookHasPassedIn` (`HookPointMoves.ts`) passes; a move by
   hand past it is `ticket move-past-hook`, which `HookRuns.requireWaitingHook` refuses today for a hook with no run.
4. **The end to end's case of 5.G** (5.B's Done-when, not met at S5-B; review 5.B-D1). The accept of a branch with a
   person's commit is not in `cli/hephaestus/HephaestusDrivePass.approvals.spec.ts` or its twin. It needs a recorded
   flow stage in which the ticket's branch holds a commit made after the review started that descends from the gated
   commit (`RecordedGitFlow.ts`, the walk in `src/lib/git/RecordedGitAnswers.integration.spec.ts`, and the git recording
   retaken), then `code approve` taking that commit with no confirm and the Airlock landing it with no agent called.
   You own the spec, the harness and the recordings next: add the case.
5. **The job's own type for a session of any markdown file** (5.D's Done-when on its line to 5.B, items 4 to 6; not met
   at S5-B; review 5.B-D2). Give the document agent's job a file name, so a message queued in the session of `ticket.md`
   or of a hook's markdown file starts a turn of that file's agent: the Playbook step `launch-document-agent` by file
   name, `DocumentAgentSessions.ts`, `DocumentLaunchText.ts`, `DocumentAgentJobUtil.ts`, `TicketDocumentKind` in
   `Pipeline.ts`, and the turn stop, Compact and Clear of `ArtifactSessionControls.ts`. Add the Ticket step's agent's
   role (`ticket-agent`, pipeline key `ticketAgent`, brief `BuiltInBriefTicketAgent.md`) to `@types/Job.ts`,
   `LaunchSettings.ts` and the instruction tables, run as the Spec agent of the route "Single ticket" on `ticket.md`. A
   hook's offer (`ArtifactSessions.offerHookVersion`) is addressed to User and starts no turn. With the specs of 5.D's
   line item 12: a session's turn on a hook's markdown file and on `ticket.md`. The session files are 5.D's in the cut
   and no later package names them; take them with the chain's files.

6. **Tests of the cut's 5.B list not written** (review 5.B-D6): `code bring-up-abandon` at a stall, refused for
   uncommitted paths and taken after its confirm; a hook after Approve the code that runs again only where what it reads
   changed; a ticket returned from a hook after Approve the code, no candidate until approved again; the review count over
   three reviews with one asked again from the commands. Add them with your move by hand past Approve the code.
