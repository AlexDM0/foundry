# Lines from 5.B to 5.L

Paths are from `apps/forge/`. What 5.B built that the contract and Gaia's server map for a ticket at an approval.

1. **A ticket at an approval.** `Board.approvalWaitOf(ticketId)` answers the approval or hook done by User the ticket
   waits at (`approvalRowId`: a step key or a hook id) and each file it asks for (`ApprovalFile`: `subject` a file or
   the code, `currentVersion`, `signedVersion`, `standing` `to-sign-off` | `signed-off` | `asked-again`), or `null`.
   How long it waited: `Board.signOffWaitsOf()` gives a hook done by User's `since` (its hook point's entry); a document
   approval's and ticket review's are the ticket's `updated`, as today.
2. **The commands' kinds and payloads** (`src/shared/@types/ControlCommand.ts`), all User's alone, none relayed:
   `ticket-sign-off` `{ ticketReference, signOffs: [{ file: string | null, version? }] | 'every-open-file' }`;
   `code-approve` `{ ticketReference, notes, confirmed: ('uncommitted-changes' | 'not-descending-from-the-review-start')[] }`;
   `code-bring-up` and `code-review-as-it-is` `{ ticketReference }`; `code-bring-up-abandon`
   `{ ticketReference, confirmed: 'drops-uncommitted-changes'[] }`. Their refusals: `no-approval-waits`,
   `not-a-file-to-sign-off`, `sign-off-of-an-older-version`, `code-approval-off`, `code-review-not-started`,
   `code-approval-files-not-signed-off`, `code-bring-up-not-offered`, `code-branch-unreadable` (Board refusals), and
   `code-approval-needs-a-confirm`, `code-bring-up-with-uncommitted-changes`, `code-bring-up-abandon-needs-a-confirm`,
   `command-replaced`.
3. **The attention kinds.** A ticket halted at a hook done by User is a `hook-wait` entry worded "waits for User's
   sign-off" (`AttentionHookWait.waitsFor: 'sign-off'`, forge's own type); Approve the code stays `merge-accept`, fed by
   `mergeQueue.targets[].waitingForMerge`, now the queued tickets at Approve the code
   (`Board.ticketsAtApproveTheCodeOf`). Proposed new contract kinds: a ticket at an approval, the code asked again, and
   a bring-up that could not run [162].
4. **The standing and the offers.** `Board.codeApprovalStandingOf(ticketId, branchReading)` with the reading of
   `CodeApprovalReadings.branchReadingOf(repositoryRoot, branch, target)`: the stage, N, the review's start and how, how
   far behind, a stall's ending; `Board.codeApprovalOffersOf(standing)` the `code-*` kinds the stage takes. The board
   document's ticket offers hold neither `merge-accept` nor `merge-update` any more.
5. **The merge queue.** `MergeForecasting.branchCommitOf` (`BoardState.ts`) is optional: where a reader hands none in,
   a candidate under Approve the code is judged at the commit of its newest approval. `BoardStateReader.ts` should hand
   in the branch's commit (`rev-parse --verify --quiet --end-of-options refs/heads/<branch>^{commit}` at the repository
   root), so a branch that moved since its approval is shown as no candidate.
6. **The old kinds the contract still maps.** `merge-accept` and `merge-update` are refused `command-replaced`; remove
   them with the contract's mapper in 9.A. `ticket-document-effect-read` is refused `effect-readings-gone`.
7. **The effect reading.** The service is gone: `HephaestusForeground.ts` hands the routes no `effectReadings`, so the
   documents endpoint serves none. The type `src/shared/@types/EffectReading.ts` and `ControlContext.effectReadings` are
   yours to remove with the endpoint's field.
