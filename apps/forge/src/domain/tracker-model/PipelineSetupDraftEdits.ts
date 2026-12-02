/** The setup record's draft edits: each move's edits land at one revision, kept for attribution and Undo, and a discard drops them all. */
import type { PipelineSetupChanged }   from './@types/BoardChanges.ts';
import type { Pipeline, PipelineStep } from './@types/Pipeline.ts';
import type {
  DraftEditRequest,
  PipelineDraftEdit,
  PipelineSetup,
  SetupEdit
} from './@types/PipelineSetup.ts';
import type { BoardRecords }        from './BoardRecords.ts';
import { BoardRefusal }             from './BoardRefusal.ts';
import type { PipelineSetupRecord } from './PipelineSetupRecord.ts';
import { SETUP_EDIT_ID_PREFIX }     from './constants/PipelineSetupVocabulary.ts';
import { PipelineDraftEditUtil }    from './utils/PipelineDraftEditUtil.ts';

export class PipelineSetupDraftEdits {
  constructor(
    private readonly records: BoardRecords,
    private readonly setupRecord: PipelineSetupRecord,
  ) {}

  /**
   * The draft the edits would leave, refused as `editDraft` refuses them; nothing is stored, so a caller can check the draft before the
   * move writes anything.
   */
  draftAfterEdits(setupId: string, request: DraftEditRequest): Pipeline {
    return this.editedDraftOf(this.setupRecord.requireMovableSetup(setupId), request);
  }

  /** Every edit of one move lands at once, at the next revision, each kept for attribution and Undo. */
  editDraft(setupId: string, request: DraftEditRequest, at: string): PipelineSetupChanged {
    const setup    = this.setupRecord.requireMovableSetup(setupId);
    const draft    = this.editedDraftOf(setup, request);
    const reopened = request.by === 'user' ? this.setupRecord.userEditReopenRecords(setup, 'design', at) : [];
    const editIds: string[] = [];
    const fields: string[]  = [];
    for (const { edit, summary } of request.edits) {
      const editId = `${SETUP_EDIT_ID_PREFIX}${setup.nextNumbers.edit}`;
      const field  = PipelineDraftEditUtil.fieldOf(edit);
      setup.edits.push({
        editId, by: request.by, field, summary, undone: false
      });
      setup.nextNumbers.edit += 1;
      editIds.push(editId);
      fields.push(field);
    }
    setup.draft          = draft;
    setup.draftRevision += 1;
    this.setupRecord.store(setup);
    const loggedFields = {
      by: request.by, revision: setup.draftRevision, editIds, fields
    };
    return { logged: [...reopened, this.records.logger.log({ kind: 'pipeline-draft-edited', setupId, fields: loggedFields }, at)], setup };
  }

  /** The draft the Undo would leave, refused as `undoDraftEdit` refuses it; nothing is stored. */
  draftAfterUndo(setupId: string, editId: string): Pipeline {
    const setup = this.setupRecord.requireMovableSetup(setupId);
    return this.undoneDraftOf(setup, this.requireUndoableEdit(setup, editId));
  }

  /** Writes the base pipeline's value of the edit's field back; the edit stays listed, marked undone. */
  undoDraftEdit(setupId: string, editId: string, at: string): PipelineSetupChanged {
    const setup = this.setupRecord.requireMovableSetup(setupId);
    const edit  = this.requireUndoableEdit(setup, editId);
    setup.draft         = this.undoneDraftOf(setup, edit);
    edit.undone         = true;
    setup.draftRevision += 1;
    this.setupRecord.store(setup);
    const fields = { editId, field: edit.field, revision: setup.draftRevision };
    return { logged: [this.records.logger.log({ kind: 'pipeline-draft-undone', setupId, fields }, at)], setup };
  }

  /** Drops every proposed change: the draft is the base again, every edit is undone, and the agent stays. */
  discardDraft(setupId: string, at: string): PipelineSetupChanged {
    const setup = this.setupRecord.requireMovableSetup(setupId);
    setup.draft = setup.mode === 'setup' && setup.draft === null ? null : this.setupRecord.basePipeline();
    for (const edit of setup.edits) edit.undone = true;
    setup.draftRevision += 1;
    this.setupRecord.store(setup);
    return { logged: [this.records.logger.log({ kind: 'pipeline-draft-discarded', setupId, fields: { revision: setup.draftRevision } }, at)], setup };
  }

  /** The record's draft, or the base, with every edit of the request written in order; refuses a stale revision and a mismatched edit. */
  private editedDraftOf(setup: Readonly<PipelineSetup>, request: DraftEditRequest): Pipeline {
    const { setupId } = setup;
    if (request.revision !== null && request.revision !== setup.draftRevision) {
      throw new BoardRefusal({
        reason: 'pipeline-draft-stale', setupId, revision: request.revision, currentRevision: setup.draftRevision
      });
    }
    if (request.edits.length === 0) throw new BoardRefusal({ reason: 'no-draft-edits', setupId });
    let draft = setup.draft ?? this.setupRecord.basePipeline();
    for (const { edit } of request.edits) {
      this.refuseMismatchedEdit(draft.prepare, edit);
      draft = PipelineDraftEditUtil.pipelineWithEdit(draft, edit);
    }
    return draft;
  }

  private requireUndoableEdit(setup: PipelineSetup, editId: string): SetupEdit {
    const { setupId } = setup;
    const edit = setup.edits.find((candidate) => candidate.editId === editId);
    if (edit === undefined) throw new BoardRefusal({ reason: 'unknown-setup-edit', setupId, editId });
    if (edit.undone) throw new BoardRefusal({ reason: 'setup-edit-already-undone', setupId, editId });
    return edit;
  }

  private undoneDraftOf(setup: Readonly<PipelineSetup>, edit: Readonly<SetupEdit>): Pipeline {
    const base = this.setupRecord.basePipeline();
    return PipelineDraftEditUtil.pipelineWithBaseValueOf(base, setup.draft ?? base, edit.field);
  }

  /** A gate or step names itself as its field does, and a prepare order names each prepare step once. */
  private refuseMismatchedEdit(prepare: readonly PipelineStep[], edit: PipelineDraftEdit): void {
    if ((edit.target === 'gate' || edit.target === 'prepare') && edit.value !== null && edit.value.name !== edit.name) {
      throw new BoardRefusal({ reason: 'draft-edit-name-mismatch', field: PipelineDraftEditUtil.fieldOf(edit), name: edit.value.name });
    }
    if (edit.target !== 'prepare-order') return;
    const prepareNames = prepare.map((step) => step.name);
    const isReorder    = edit.names.length === prepareNames.length && new Set(edit.names).size === edit.names.length
      && edit.names.every((name) => prepareNames.includes(name));
    if (!isReorder) throw new BoardRefusal({ reason: 'prepare-order-not-a-reorder', names: [...edit.names], prepareNames });
  }
}
