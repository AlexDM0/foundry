# Lines from 9.M for files no later package of stage 9 owns

Paths are from `apps/gaia/`.

1. **One rule for the name of the hook point after the spec** (proposed owner: whoever next changes `page/board/utils/`).
   `page/board/views/detail-panel/TicketHooksModel.ts`'s `titleOf` repeats `HookPointNameUtil.hookPointNameOf`'s rule (a single-ticket
   route names it "after the ticket step"), since `hookPointNameOf` takes a whole `BoardPipelineRecordDefinitionDocument` and the
   ticket's own pipeline is a `BoardPipelinePhasesDocument`. Widen `hookPointNameOf`'s second parameter to
   `BoardPipelinePhasesDocument | null` (every current caller still fits) and let `titleOf` call it with `phases`, so the rule has one
   home (conventions section 14, one reference per fact).
