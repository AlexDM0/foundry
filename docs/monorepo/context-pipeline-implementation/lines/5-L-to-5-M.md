# Lines from 5.L to 5.M

Paths are from `apps/gaia/` unless they start at `apps/forge/`. What 5.L serves for a ticket at an approval, and what the page
still holds for 5.M to finish.

1. **A ticket at an approval.** `page/@types/board/BoardTicketDocuments.ts`: a ticket's `approval?`
   (`BoardTicketApprovalDocument`: `approvalRowId`, a step key or a hook id; `waitingSince`, only ever shown; and `files`, each
   `subject` a file `{kind: 'artifact', fileName}` or `{kind: 'code'}`, `currentVersion`, `signedVersion` (`null` for none) and
   `standing` `to-sign-off`, `signed-off` or `asked-again`). It is present only while the ticket waits at an approval or a hook done by
   User. What changed since the version signed off is the difference of the two versions' bytes, which
   `GET /api/v1/tickets/<ticket>/artifacts/<name>?version=<v>` serves (the page's ticket artifact file route).
2. **The waivers and the answered questions.** `waivers?` (`{acceptanceItem, reason}`, in the order granted) and
   `answeredQuestions?` (`{askedIn, question, answer, askedByJobKind, answeredAt}`, oldest first; the job kind `null` once forge no
   longer names the asking job). The server always sends both; they are optional in the page type only because
   `page/board/testing/BoardStateFixture.ts` (5.K's while 5.L ran) builds tickets without them. Make them required with the fixture.
3. **The sign-off command.** `page/@types/board/BoardCommandDocument.ts`: `ticket-sign-off` `{ticketId, signOffs}`, `signOffs` a list of
   `{file, version}` (`file` `null` for the code, `version` `null` for the version shown) or `null` for every file still open ("Sign off
   all"). Forge refuses `no-approval-waits`, `not-a-file-to-sign-off` and `sign-off-of-an-older-version` (the version changed while the
   screen was open, TK3), each relayed under 409 with the forge's sentence.
4. **The wait in the inbox.** The attention kind `sign-off` with the stamp word `waiting since` and the label `Open`, worded "Sign off"
   and counted on Tickets (`page/board/shell/WaitingOnUserModel.ts`), opening the ticket. Forge declares it; until 5.I's line is in,
   forge still words a hook done by User as `hook-wait` (`lines/5-L-to-5-I.md` item 1).
5. **The ticket's `commit`.** Forge 7.1 serves none, and the server writes the page's `commit` as `null`. Remove the field from
   `BoardTicketDocument` with the detail panel's "commit" fact (`page/board/views/detail-panel/RowDetailModel.ts`) and
   `BoardStateFixture.ts`, and `'commit'` from `PAGE_ONLY_KEYS` in `src/adapters/page-api/testing/BoardModelLeaves.ts`.
6. **`meta.json` and the notes.** A ticket's artifacts list `meta.json` and each `code-approval-notes-<n>.md` right after the ticket's own
   document with `keptByForge: true` and the deliverer `kept-by-forge`; from forge 7.1 `GET .../artifacts/meta.json` serves the record as
   stored, with no version.
7. **`ticket-document-approve`.** The documents view (5.K's) still sends it; forge 7.1 signs off the document's file with it. Once the
   ticket page signs off through `ticket-sign-off` and the editor no longer approves, the page kind can go; the contract's goes in 9.A
   (`lines/5-L-unowned.md` item 1).
8. **A waived Acceptance item.** `acceptanceItems[].waived` is still true only where the ticket's Acceptance itself marks the item
   `Waived:`; a waiver User granted is kept in `meta.json` [150] and served in `waivers`, never in the ticket's text [123]. Show an item
   as waived when either says so, and the waiver's reason from `waivers`.
