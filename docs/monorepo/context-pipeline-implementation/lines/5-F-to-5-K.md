# Lines from 5.F to 5.K

Gaia's paths are from `apps/gaia/`.

1. **The fixture's approvals and lists.** `page/board/testing/PipelineFixture.ts`, `exampleRecordDefinition()`: Approve the
   spec signs off `spec.md`; Approve the plan and test criteria signs off `plan.md`, `test-criteria.md` and
   `illustration-*.html` and shows `notes-*.md`; Approve the ticket signs off `ticket.md`; Approve the code signs off no file
   (its fixed row is the code) and shows `spec.md`; every "Show me" is `what-changed-since-signed-off`. A ticket's artifact
   opened from an approval reads its list and "Show me" from there. `page/board/testing/HookRulesFixture.ts` holds the rules
   of a new hook done by User and each hook point's offers.
2. **The parts a ticket's screens may reuse.** `page/board/views/pipeline/parts/SignOffListsModel.ts` names each entry of
   an approval's lists (`nameOfEntry`, with "The code of the ticket" for `the-code`) and its source line; `LIST_NAMES` holds
   "You must sign off" and "You also see", `SHOW_ME_WORDS` the two choices of "Show me", and `THE_CODE_OF_THE_TICKET` and
   `NOTES_OF_EARLIER_REVIEWS` Approve the code's fixed rows. A ticket's page that reads them from outside `views/pipeline/`
   hoists them to `page/board/shared/` first.
3. **The painted screens.** `page/testing/ArtboardScreens.tsx` paints PD10, PD11, PD21 and PD22 from
   `PaintedPipelineScreen.approvalDialog` (`views/pipeline/PipelineRecordReading.ts`); `pipeline.css`, `ArtboardScreens.tsx`,
   `Screens.visual.spec.ts`, `ControlCommandSender.ts` and `docs/design/pipeline.md` pass to 5.K as `cut-stage-5.md`
   section 3 says.
