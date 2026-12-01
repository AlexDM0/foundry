# Readings the run built

Where a question of behaviour came up that no decision settles, the package built Claude's recommendation and wrote it
here: the package, the question, the options, the reading built, and why.

## 0.C

- **How the frozen spec is shown not to depend on the passes' timing.** Options: `bun test --rerun-each 20`, as the
  plan says; 20 separate runs of the file. Built: 20 separate runs, all green. Why: under Bun 1.4.2 `--rerun-each` runs
  the file's hooks only in the first round, so every case of a spec on the build job drive fails its reruns, the
  unchanged `HephaestusBuildJob.spec.ts` too (35 of 70 at `--rerun-each 2`).
- **Where the spec reads the ticket's status.** Options: the row in `progress.json`; the ticket file's `status:` line.
  Built: the ticket file's `status:` line, in one function. Why: a draft and an abandoned ticket have no row, and the
  plan asks for one reader that 2.D can move to the board store.
- **What happens while the ticket's status cannot be read.** Options: drop the git calls and records; fail the case;
  hold them for the next point whose status can be read. Built: held for that next point. Why: no call or record is
  lost, so an added one still fails, and a stage that files the request before its status adds no false failure.
- **When a pass "changes nothing".** Built: the pass adds no new distinct git call to the current point, logs no record
  and leaves the status. Why: every pass asks git again, so "no git call" never holds.
- **When `ticket reopen` ends.** Options: one pass after the verb once it settles; the relaunch of the builder. Built:
  at the reopened ticket's next build launch. Why: the relaunched builder keeps moving the board on a flow stage that
  records no second build of a landed branch, so what follows the launch is the fake's, not forge's.
- **When `a pause` pauses.** Built: at the first pass that shows the build job launched, before the pass settles.
  Why: settling first lets the ticket land before the pause, which then holds no move.
- **When the ticket waits for User's merge.** Built: its row is queued with a green tree, not accepted, and no job is on
  the ticket. Why: the board's own check asks git for the branch tree, which would add a call to the capture.
- **`merge update, conflicted`.** The plan expected the ticket to leave the queue and go back to its agent. Today the
  abort leaves the branch as it was, its green still current, so the ticket is queued again in the same point and no
  agent takes it back. Built: the table holds that, as today's behaviour; stage 5 amends it.
- **The reviewer's Acceptance items.** Built: A1 and A2, the items of the ticket body template that `ticket add`
  files, so Customs accepts the reviewer's claims. Why: the reviewer must claim every item of the ticket.
- **The closed `text` fields.** Built, beside the plan's list: `job-ended.cause`, `job-launched.target`,
  `merge-landed.target`, `merge-started.target` and `ticket-held.reason`. Why: each is a code or the main line, never
  free text, in the records the variants log.
- **A git call in the table.** Built: one line, the folder, the arguments (JSON-quoted when not plain), the hook policy
  in brackets, and the standard input and ceiling when set. Why: a failure names the call as the table holds it.
- **A lost git call shown by a mutation.** A changed resolve in `merge update` passed, since the same point asks the
  same calls elsewhere: the table holds distinct calls per point. The planted cases of `FrozenRouteTable.spec.ts` show a
  lost and a changed call failing; the mutations shown live were an added call, a changed closed value, a changed
  status and an added record.
