# Lines from 6.F to 6.O

Gaia's paths are from `apps/gaia/`.

1. **Staging smoke's no offers the red's accept.** `page/board/testing/HookWaitFixture.ts`'s `STAGING_SMOKE_SAID_NO` offers
   `ticket-hook-run-again` and `ticket-hook-red-accept`, as forge 7.2 does, where it offered Move past (`stage-5-leftovers.md` item 24).
   To keep the specs green 6.F changed two cases of yours: `views/ticket-artifacts/TicketArtifactsView.hookWait.dom.tsx` now expects
   "Accept the red" and no "Move past Staging smoke" at the no, and its accept case renders the fixture as it stands; and
   `page/Screens.visual.spec.ts`'s TK8-said-no state reads "Accept the red". `HookWaitAlertModel.spec.ts` still plants the accept beside
   the fixture, which is now the same offer: drop the plant when you next change it.
