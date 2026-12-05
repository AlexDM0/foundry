# Lines from 6.N to 6.O

Paths are from `apps/gaia/`. Forge 7.6 and Gaia 4.19 serve a ticket's artifacts by its own version, a bring-up's gates and a ticket's
code change; the page's types are in `page/@types/board/`.

1. **The ticket's current step.** `GaiaTicketArtifactsDocument.currentStep`: the hook point it waits at, the approval it waits at
   (Approve the spec, the plan, the ticket or the code), `airlock-merge` while it is queued after its review, else its row's key. Head
   the artifacts page with it (`stage-2-leftovers.md` item 9): its step's name and phase from `pipeline`.
2. **The ticket's own version.** `GaiaTicketArtifactsDocument.pipeline` (`BoardTicketPipelineDocument`): the phases the ticket's runs
   read and `filedUnderVersion`, with each hook point of its route in run order, `passed`, `waiting-here` or `ahead`, its list's version
   and that version's hooks. Read "You must sign off", "Also available", "Used by", step names and a step's settings from here, not
   from the applied record [176]; a passed hook point's list is its entry with `standing: 'passed'` (`stage-4-leftovers.md` item 14).
3. **A hook's file.** `BoardTicketArtifactDocument.deliveringHookId` names the hook that delivers a file; `deliveringRowId` stays
   `null` for it. A hook's file not delivered yet is now listed (`not-delivered-yet`), under its hook point's phase; show it under its
   hook (`stage-4-leftovers.md` item 15), the hook's name from `pipeline.hookPoints`.
4. **"Made from".** `BoardArtifactVersionDocument.madeFrom`: the files with their versions the run read and the main line's commit it
   started from; `null` for a person's or forge's version. "Made from: ticket version `9a20` · main at `3e1b77`" reads the ticket's own
   document's entry and `mainCommit` (`stage-5-leftovers.md` item 20).
5. **Who made each commit, and the diff.** `TicketArtifactsClient.readCodeChange(ticketId)` reads `GaiaTicketCodeChangeDocument`
   (`page/@types/board/TicketCodeChangeDocuments.ts`): each commit with `madeBy` (a step's, a hook's, a bring-up's or the Airlock's job,
   or the person at a review; `null` where git's `authorName` is all), the files and `diffText`, git's unified diff, to be shown as
   text; or `no-branch` or `unreadable`. The board document's commits keep `authorName` only (`stage-5-leftovers.md` items 21 and 22).
6. **A bring-up's gates.** `BoardTicketCodeApprovalDocument.bringUpGates`: its phase and each gate by name, `waiting`, `running`,
   `passed`, `failed` or `cannot-run`, while `bringing-up` or `bring-up-stalled` (TK10).
7. **Fixtures.** `page/board/testing/TicketArtifactsFixture.ts`, `CodeApprovalFixture.ts` and `TicketApprovalFixture.ts` (and
   `TicketDocumentsFixture.ts`) gained only the new keys, with `currentStep` a plain step and `pipeline` from the new
   `TicketPipelineFixture.ts` (`exampleTicketPipeline`, the example record's phases and no hook point's list); the fake client answers
   `readCodeChange` with no branch. Draw the screens' states from them as the page needs.
