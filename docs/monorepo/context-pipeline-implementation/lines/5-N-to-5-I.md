# Lines from 5.N to 5.I

Paths are from `apps/forge/`. 5.N declared these in the contract and Gaia; the files that make forge send them are the chain's.

1. **The attention kinds of the approval of the code.** `src/shared/monitor/AttentionEntries.ts`: a ticket at Approve the code whose
   standing is `choosing` or `in-review` after a `code-asked-again` of its review is an entry of kind `code-asked-again`, keyed
   `code-asked-again:<ticket>`, stamp word `waiting since`, label `Open`, its stamp the record's; one in `bring-up-stalled` an entry of kind
   `bring-up-stalled`, keyed `bring-up-stalled:<ticket>`, stamp word `held since`, label `Open`, its stamp the bring-up job's end. Any
   other ticket at Approve the code is a `sign-off` entry in place of today's `merge-accept`, which then names nothing and leaves the
   contract with 9.A. Both kinds are in `MonitorAttentionKind` and `BoardAttentionKind` (forge 7.2); `docs/reference/hephaestus-api.md`'s
   `attention[]` row says forge 7.2 declares them before it words them, which this change makes untrue.
2. **The move by hand's offer.** `src/services/hephaestus/CodeApprovalAssembly.ts` holds `movePastIsOffered`, the rule
   `ApprovalMovesByHand.movePastApproval` and `CodeApprovalMoves.moveByHand` take. Hoist it into `src/domain/tracker-model/MoveOffers.ts`
   beside `codeApprovalOffersOf`, so the offer and the move read one predicate, and let the assembly call the Board.
3. **The retired control kinds.** `src/shared/@types/ControlCommand.ts` says `merge-accept` and `merge-update` are "kept while the
   contract's mapper names it"; no mapper names them from forge 7.2. Their removal, with `AirlockControls.ts`' refusal and the verbs, is
   9.A's; the docblock's reason is now the command line's `command-replaced` alone.
4. **The git recording.** `src/services/hephaestus/CodeApprovalGitReads.ts` asks git `log -z --reverse --no-show-signature
   [--first-parent] --format=%H%x00%an%x00%s --end-of-options <range> --` and `diff --numstat -z --no-renames --no-ext-diff --no-textconv
   --end-of-options refs/heads/<target>...<commit> --` and `merge-base --end-of-options refs/heads/<target> <commit>` (the change's fork
   point), which no recording holds. Record the three shapes (a range with two commits, one by a
   person; a numstat with a binary file and a path with a space) with the git recording, and give the reader a spec on them.
5. **The notes file's name.** `CodeApprovalAssembly.ts` names the notes of review N as `CodeApprovalMoves.ts` does, with a private copy
   of its `notesFileNameOf`. Export the domain's function (or name it on the Board) and let the assembly call it, so the name has one
   reference.
