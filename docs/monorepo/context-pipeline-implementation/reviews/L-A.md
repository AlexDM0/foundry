# Review findings of L-A

| Id | Severity | Claim | Outcome | How answered |
| --- | --- | --- | --- | --- |
| L-A-D1 | minor | Item 1: `code review-as-it-is`, `code bring-up`, `code bring-up-abandon` and `code approve` are refused for a held ticket, but `MoveOffers.codeApprovalOffersOf` still offered them, against its own rule that an offered move is one the Board accepts | fixed | `codeApprovalOffersOf` takes the ticket and offers none to a ticket its record holds; `CodeApprovalMoves.heldTicket.spec.ts` claims no offer while held and the offers again once released |
| L-A-D2 | minor | Item 1: `forge.md` said "at Approve the code User's moves are refused alike" for a held ticket, but `ticket move-past-approval` at Approve the code is taken | fixed | the rule names the four refused moves; the move by hand staying taken is recorded in `run-readings.md`, "Leftovers", L-A |
| L-A-D3 | minor | Item 7: `refusals.md` still named the removed approve path: `document-version-moved` "a save or approval named a version", and `ticket-at-a-hook-point` "a document's approval" and "the approval of its spec or plan on the board page" | fixed | both rows name only what reaches the refusal now |
