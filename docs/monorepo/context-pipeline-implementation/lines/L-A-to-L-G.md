# Lines from L-A to L-G

Paths are from `apps/gaia/`. Addressed to L-G, which takes Gaia's page code after L-F; L-F merged without them.

1. **Approve the code has one control.** Forge's `code approve` (the board command `code-approve`) now signs off, in its one
   change, each file of Approve the code's "You must sign off" still open, at its current version, with the code (decision 80,
   `CodeApprovalMoves.approve`); the refusal `code-approval-files-not-signed-off` is gone. `page/board/views/ticket-artifacts/CodeApproval.tsx`
   still draws `SignOffAllFooter`, a "Sign off all files" button under "Files to sign off", beside the approval bar's "Approve the
   code". The spec draws "the one control that approves" (`docs/design/pipeline.md`, TK9 to TK13): remove `SignOffAllFooter` and
   the model's `signOffAll` at Approve the code (`CodeApprovalModel.ts`), keep each file's own "Sign off", and claim in
   `CodeApproval.dom.tsx` that the approval bar's "Approve the code" is the one control that signs the open files. No contract
   field changes.
