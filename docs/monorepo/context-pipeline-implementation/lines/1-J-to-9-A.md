# Lines from 1.J to 9.A

Gaia's paths are from `apps/gaia/`.

1. **Today's edit mode is no longer entered from view mode.** View mode's "Edit pipeline" and "Continue editing" go to the
   draft's edit mode (`page/board/views/pipeline/edit/`, at `pipeline/edit`) and send nothing, so
   `UPDATE_START_COMMAND` (`flow/PipelineFlowEditSender.ts`) has no reader in view mode. The flow's editing
   (`PipelineView.tsx`'s `FlowScreen` with `editing/EditingAside.tsx`, `apply/ApplyChangesDialog.tsx` and the dialogs of
   `dialogs/`) is still drawn while a board carries a setup record of mode `update`, and `FlowWorkspace.tsx` still opens
   `dialogs/` for the setup's design step and the live flow. Remove them with the live flow once no reader is left.
