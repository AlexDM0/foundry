# Lines from 2.F to 2.D

Paths are from `apps/forge/`. 2.F left one write into a ticket's body and its one reader; both move with the waiver
into `meta.json` [150], which 2.D's write path builds.

1. The waiver's write into the body. `src/services/lifecycle/ReviewOutcome.ts`, `actOnWaiverAnswer`: a granted waiver
   still edits the ticket's body with `writtenBy: 'board'`, each proposed item rewritten `A<n>. Waived: <reason>` by
   `bodyWithWaivedItems`. It is the one shipping caller of `writtenBy: 'board'` left. Move it to a waiver entry of the
   ticket's `meta.json` (2.B built the entry kind), then remove `bodyWithWaivedItems`, its two specs at the end of
   `ReviewOutcome.settled.spec.ts`, and the `board` value of `TicketEdit.writtenBy` in
   `src/domain/tracker-model/TicketEdits.ts` (its docblock names only the waiver now).
2. The waiver's reader at the landing. `src/adapters/tickets/utils/TicketAcceptanceUtil.ts`, `acceptanceVerdictOf`
   reads an item as waived when the Acceptance text marks it `Waived: <reason>` (`waivedReasonOf`). Give it the waived
   labels from `meta.json` in place of that marker: `src/services/lifecycle/Landing.ts`, `ticketRefusalOf` reads the
   readings `TicketLandingReadings` (the documents records and the log); add the ticket's waivers beside them. The
   claims of the newest `review-recorded` record already account for every other item.
3. The landing's specs that plant a waiver in the body: `Landing.spec.ts` ("lands when it is waived in the body") and
   `TicketAcceptanceUtil.spec.ts` ("an item the Acceptance marks waived"). Move them to a waiver in `meta.json`.
4. `src/services/hephaestus/testing/AirlocksHarness.ts` records a review of each ticket whose body it does not set
   (`recordAccountingReview`), so a landing finds A1 accounted for in the log. A ticket with its own body still lands
   only when a spec records its review.
5. The ticket's body is no longer read for a review round, a hand-over, a review or an answer anywhere: what 2.D moves
   of the body is the ticket's text as its own document, the Acceptance and the Brief.
