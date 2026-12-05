# Lines from 9.L to 9.M

Paths are from `apps/gaia/`. What 9.L changed that the by-eye pass of the ticket's screens, the shell and the fleet paints.

1. **The inbox's sign-off.** A `sign-off` entry of the Waiting on User list opens the ticket's artifacts, the approval where User signs off
   its files, as a held ticket and a hook's wait do (`page/board/shell/WaitingOnUserModel.ts`). Its row's words are unchanged.
2. **The inbox's word of a ticket at Approve the code** reads "Approve", not "Accept", while forge still serves `merge-accept`.
3. **The questions panel's Acceptance list** marks an item waived where User granted its waiver (`ticket.waivers`), as where the ticket's
   text marks it (`page/board/views/questions/panel/QuestionPanelModel.ts`); the mark is the existing `data-waived` of the list item.
4. **The fleet's links.** A `hook-wait`, a `ticket-held` and a `sign-off` row of the Attention view open the ticket's artifacts, read from
   the entry's served place when it names no ticket (`page/views/attention/AttentionModel.ts`).
5. **The notification setting "Reviews and approvals of the code"** keeps its label and explanation; only its key changed.
6. **The label of a waiver's Acceptance item stands twice.** `page/board/views/detail-panel/TicketAnswersModel.ts` and
   `page/board/views/questions/panel/QuestionPanelModel.ts` (`acceptanceItemsOf`) each build `A<n>` from a waiver's `acceptanceItem`.
   With two consumers it is hoisted to one place both read, for example a function beside `BoardTicketWaiverDocument`'s readers in
   `page/board/utils/`. 9.L could not take it: `detail-panel/` is not in its row.
