# Lines from 9.A to 9.C

Paths are from `apps/forge/` unless they start at the root or at `packages/`.

1. **The installed reference's copied sections** (`resources/templates/Reference.md`, copied from `docs/cli.md` and held byte for byte
   by `cli/ReferenceCopies.spec.ts`; the install's frozen table `cli/adoption/FrozenClaudeInstall.json`). Two sentences of the copies
   are untrue now, in both files at once: the ticket state table names `commit` among the optional keys (a stored `commit` is read past
   and never written; a ticket's commits are in its record), and the row "a merge lands on the main line" says it writes `branch`,
   `commit` (it writes `branch` only). Change both texts together, raise `INSTALL_VERSION`, retake the frozen install table and the
   install recording.
2. **The `ticket` verbs' options in installed text.** `ticket reopen` and `ticket status` no longer take `--commit`; `ticket abandon`
   and `ticket deliver --by-hand` keep it. `docs/cli.md`, the help and the usage name them so; an installed file that names `reopen
   --commit` (none found) changes with the raise.
3. **`docs/reference/hephaestus-api.md`**: a `gate` command's answer (`result.pipeline`) is the pipeline the `gate` verbs print
   (`docs/cli.md`, "The pipeline the `gate` verbs print"): `prepare`, `gates`, `phases`, `review` and `airlock` while the review phase is
   on, `approvals` with all four switches, `ticketWriting`, the board settings and `assistant` as a boolean; no `version`,
   `constitution` or `agents`. Name it with the release's paragraph.
4. **`.claude/rules/forge.md`**: 9.A rewrote the sentences its change made untrue (`pipelineAgent` as a role key of the limits; the
   ticket state's retired `commit`). No other sentence is owed.
