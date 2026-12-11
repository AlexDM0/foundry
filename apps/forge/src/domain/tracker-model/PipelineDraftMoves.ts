/**
 * The pipeline's one draft and its versions: an edit opens the draft on the applied version, a discard drops it, an update or a rollback
 * applies the next version. While a setup is open the draft is the setup's, which only its Apply applies. Every write goes to the hold's
 * record writes, so a version and the draft's removal are stored together or not at all.
 */
import type { Logged, PipelineDraftChanged, PipelineVersionApplied } from './@types/BoardChanges.ts';
import {
  type AppliedThrough,
  type BoardDocumentChange,
  type BoardDocumentsCommitReason,
  type BoardSettingsRecord,
  type DocumentAgentWrites,
  type DraftChange,
  type DraftEditKind,
  type HookId,
  type LeftDialog,
  type LeftDialogOrigin,
  PIPELINE_DEFINITION_FORMAT_VERSION,
  PIPELINE_DRAFT_FORMAT_VERSION,
  type PipelineDefinition,
  type PipelineDocumentAgent,
  type PipelineDraftRecord,
  type PipelineVersionRecord,
  type RowReference
} from './@types/Pipeline.ts';
import type {
  BoardDocumentDraftEdit,
  BoardDocumentOnTheMainLine,
  DraftEdit,
  LeftDialogMove,
  PipelineDraftEditRequest
} from './@types/PipelineDraftEdit.ts';
import type { PipelineProblem }       from './@types/PipelineProblem.ts';
import type { BoardRecords }          from './BoardRecords.ts';
import { BoardRefusal }               from './BoardRefusal.ts';
import { NO_IDENTIFIERS_ISSUED }      from './constants/PipelineDefaults.ts';
import { ApprovalRulesUtil }          from './utils/ApprovalRulesUtil.ts';
import { BoardDocumentChangesUtil }   from './utils/BoardDocumentChangesUtil.ts';
import { HookRulesUtil }              from './utils/HookRulesUtil.ts';
import { PipelineDefinitionEditUtil } from './utils/PipelineDefinitionEditUtil.ts';
import { PipelineDefinitionUtil }     from './utils/PipelineDefinitionUtil.ts';
import { ReaderRulesUtil }            from './utils/ReaderRulesUtil.ts';

/** Why a definition is not one forge can run, `null` when it is: the store's own validation, handed in so the Board does no I/O. */
export type DefinitionProblemOf = (definition: Readonly<PipelineDefinition>) => PipelineProblem | null;

/** A `gate` verb on a board with no version applies even a draft that changes nothing: its version 1 is the pipeline set. */
export interface DraftApplication {
  through:                    AppliedThrough;
  appliesUnchangedFirstDraft: boolean;
  /** What refuses the draft at the update, beside what each edit was refused for; absent judges nothing more. */
  problemOf?:                 DefinitionProblemOf;
  /**
   * How the board documents the draft changes reach the main line: it holds their text already, or the main line's Airlock landed them for
   * the waiting update, by its commit, or with none where the main line held them by then. Absent, the draft may change none.
   */
  boardDocuments?:            { kind: 'held-by-the-main-line' } | { kind: 'landed-for-the-waiting-update'; commit: string | null };
}

/** A rollback drops a draft with changes only once User was warned and went on: the screen's warning, or a discard first. */
export interface DraftRollback {
  through:       AppliedThrough;
  discardsDraft: boolean;
}

interface EditedDraft {
  draft:   PipelineDraftRecord;
  differs: boolean;
}

function rowKeyOf(row: RowReference): string {
  return JSON.stringify(row);
}

function updateWaits(draft: Readonly<PipelineDraftRecord>): boolean {
  return draft.updateRequest !== undefined && draft.updateRequest.state !== 'refused';
}

function hookIdIsReservedByALeftDialog(draft: Readonly<PipelineDraftRecord>, hookId: HookId): boolean {
  return draft.leftDialogs.some(({ dialog }) => dialog.kind === 'add-a-hook' && dialog.reservedHookId === hookId);
}

/** Only a left "Add a hook" reserves a hook id: an id issued before, such as a removed hook's, is never given again. */
function refuseAHookIdNoLeftDialogReserved(draft: Readonly<PipelineDraftRecord>, edits: PipelineDraftEditRequest['edits']): void {
  for (const edit of edits) {
    if (edit.kind !== 'add-hook' || edit.reservedHookId === undefined || hookIdIsReservedByALeftDialog(draft, edit.reservedHookId)) continue;
    throw new BoardRefusal({ reason: 'hook-identifier-not-reserved', hookId: edit.reservedHookId });
  }
}

/**
 * The board document edits that count a change, each naming its document's row: a copy made or taken out again, and a write of a document
 * the draft did not change before and still changes after; later saves of a document the draft already changes count none.
 */
function countedBoardDocumentEditsOf(
  draft: Readonly<PipelineDraftRecord>, edits: readonly DraftEdit[], changesAfter: readonly BoardDocumentChange[],
): BoardDocumentDraftEdit[] {
  const changes = (held: readonly BoardDocumentChange[], edit: Readonly<BoardDocumentDraftEdit>): boolean => {
    const document = BoardDocumentChangesUtil.documentOfEdit(edit);
    return held.some((candidate) => BoardDocumentChangesUtil.documentsAreEqual(candidate.document, document));
  };
  return edits.filter(BoardDocumentChangesUtil.isBoardDocumentEdit).filter((edit) => edit.kind !== 'write-board-document'
    || (!changes(draft.boardDocumentChanges, edit) && changes(changesAfter, edit)));
}

/**
 * A hook removed in a setup's draft takes its instructions out of the draft, so Apply commits no file for it; a file main holds already
 * stays, as after any removal of a hook.
 */
function withoutTheInstructionsOfRemovedHooks(changes: readonly BoardDocumentChange[], edits: readonly DraftEdit[]): BoardDocumentChange[] {
  const removedHookIds = new Set(edits.flatMap((edit) => (edit.kind === 'remove-hook' ? [edit.hookId] : [])));
  return changes.filter(({ document }) => document.kind !== 'hook-instructions' || !removedHookIds.has(document.hookId));
}

/** An edit or a new update clears a refused request: it said why the last update did not land. */
function withoutUpdateRequest(draft: Readonly<PipelineDraftRecord>): PipelineDraftRecord {
  const copy = { ...draft };
  delete copy.updateRequest;
  return copy;
}

export class PipelineDraftMoves {
  constructor(private readonly records: BoardRecords) {}

  /** Every applied version, lowest first, with one this hold applied last; none while the versions cannot be read. */
  versions(): readonly PipelineVersionRecord[] {
    return this.records.pipelineVersionsSoFar();
  }

  appliedVersion(): PipelineVersionRecord | null {
    return this.versions().at(-1) ?? null;
  }

  /** Stored versions of an older format or damaged are never built on: a setup again replaces them. */
  private refuseUnreadableVersions(): void {
    const reading = this.records.pipelineRecords.versionsReading;
    if (reading.verdict === 'older' || reading.verdict === 'malformed') throw new BoardRefusal({ reason: 'pipeline-versions-unreadable', location: reading.location });
  }

  boardSettings(): BoardSettingsRecord | null {
    const written = this.records.pipelineRecordWrites.boardSettings;
    if (written !== null) return written;
    const reading = this.records.pipelineRecords.boardSettingsReading;
    return reading.verdict === 'readable' ? reading.boardSettings : null;
  }

  /** The draft as stored or as this hold left it; `null` while none is open. A draft that cannot be read refuses every move but a discard. */
  draft(): PipelineDraftRecord | null {
    const written = this.records.pipelineRecordWrites.draft;
    if (written.write === 'written') return written.draft;
    if (written.write === 'removed') return null;
    const reading = this.records.pipelineRecords.draftReading;
    if (reading.verdict === 'readable') return reading.draft;
    if (reading.verdict === 'absent') return null;
    throw new BoardRefusal({ reason: 'pipeline-draft-unreadable', location: reading.location });
  }

  /** A board has one draft: a setup opens only where the draft has no changes, and an unchanged draft is dropped with the opening. */
  makeRoomForASetupsDraft(): void {
    const draft = this.draft();
    if (draft === null) return;
    if (draft.changes.length > 0) throw new BoardRefusal({ reason: 'pipeline-draft-open', changeCount: draft.changes.length });
    this.dropDraft();
  }

  /**
   * A setup's draft: forge's default, of purpose `setup`, beside no other draft, made on the version applied now, whose counters it keeps
   * so an id is never given twice; its Apply is refused once another version is applied meanwhile. Opening is no change.
   */
  openSetupDraft(): PipelineDraftRecord {
    this.makeRoomForASetupsDraft();
    const applied = this.appliedVersion();
    const draft: PipelineDraftRecord = {
      ...this.openedDraftOn(null),
      purpose:           'setup',
      baseVersionNumber: applied?.versionNumber ?? null,
      identifiersIssued: { ...(applied?.identifiersIssued ?? NO_IDENTIFIERS_ISSUED) },
    };
    this.records.pipelineRecordWrites.draft = { write: 'written', draft };
    return draft;
  }

  /** The open setup's draft; `null` while the draft is an edit draft or none is open. Refused as `draft` refuses an unreadable draft. */
  setupDraft(): PipelineDraftRecord | null {
    const draft = this.draft();
    return draft?.purpose === 'setup' ? draft : null;
  }

  /** The setup's draft goes with its record, at a start over and at its Apply; an edit draft or an unreadable one stays. */
  dropSetupDraft(): void {
    const standing = this.draftStanding();
    if (standing !== null && standing !== 'unreadable' && standing.purpose === 'setup') this.dropDraft();
  }

  /** Whether a draft is open, readable or not. */
  draftIsStored(): boolean {
    return this.draftStanding() !== null;
  }

  /** The draft the edits would leave, refused as `editDraft` refuses them; nothing is stored, so a dialog can check a field as it changes. */
  draftAfterEdits(request: PipelineDraftEditRequest, problemOf: DefinitionProblemOf, at: string): PipelineDraftRecord {
    return this.editedDraftOf(request, problemOf, at).draft;
  }

  /** One command's edits are one change; a draft that no longer differs from its base counts none. */
  editDraft(request: PipelineDraftEditRequest, problemOf: DefinitionProblemOf, at: string): PipelineDraftChanged {
    const { draft } = this.editedDraftOf(request, problemOf, at);
    this.records.pipelineRecordWrites.draft = { write: 'written', draft };
    const fields = {
      by: request.by, through: request.through, revision: draft.revision, changeCount: draft.changes.length
    };
    return { logged: [this.records.logger.log({ kind: 'pipeline-draft-changed', fields }, at)], draft };
  }

  /** Drops the draft with its changes; a draft that cannot be read is dropped too, as that is its one way out. */
  discardDraft(at: string): PipelineDraftChanged {
    const changeCount = this.storedDraftChangeCount();
    this.refuseBesideAnOpenSetup();
    this.dropDraft();
    return { logged: [this.records.logger.log({ kind: 'pipeline-draft-dropped', fields: { changeCount } }, at)], draft: null };
  }

  /** Applies the draft as the next version and removes it in the same hold; refuses a stale base and a draft that changes nothing. */
  updatePipeline(application: DraftApplication, at: string): PipelineVersionApplied {
    this.refuseBesideAnOpenSetup();
    this.refuseUnreadableVersions();
    const draft = this.draft();
    if (draft === null) throw new BoardRefusal({ reason: 'no-pipeline-draft' });
    if (draft.purpose === 'setup') throw new BoardRefusal({ reason: 'pipeline-draft-of-a-setup' });
    const landed = application.boardDocuments?.kind === 'landed-for-the-waiting-update' ? application.boardDocuments : null;
    if (landed !== null && !updateWaits(draft)) throw new BoardRefusal({ reason: 'no-pipeline-update-waiting' });
    if (landed === null) this.refuseWhileTheUpdateWaits(draft);
    if (application.boardDocuments === undefined && draft.boardDocumentChanges.length > 0) {
      throw new BoardRefusal({ reason: 'pipeline-draft-holds-board-documents', documentCount: draft.boardDocumentChanges.length });
    }
    const applied = this.appliedVersion();
    const appliedVersionNumber = applied?.versionNumber ?? null;
    if (draft.baseVersionNumber !== appliedVersionNumber) {
      throw new BoardRefusal({ reason: 'pipeline-draft-base-stale', baseVersionNumber: draft.baseVersionNumber, appliedVersionNumber });
    }
    const appliesUnchanged = application.appliesUnchangedFirstDraft && applied === null;
    if (!appliesUnchanged && landed === null && !this.definitionDiffers(draft)) throw new BoardRefusal({ reason: 'pipeline-draft-unchanged' });
    const problem = application.problemOf?.(draft.definition) ?? null;
    if (problem !== null) throw new BoardRefusal({ reason: 'pipeline-draft-refused', problem });
    const version: PipelineVersionRecord = {
      formatVersion:        PIPELINE_DEFINITION_FORMAT_VERSION,
      versionNumber:        (appliedVersionNumber ?? 0) + 1,
      appliedAt:            at,
      appliedBy:            'USER',
      application:          'update-pipeline',
      appliedThrough:       application.through,
      identifiersIssued:    { ...draft.identifiersIssued },
      definition:           structuredClone(draft.definition) as PipelineDefinition,
      boardDocumentsCommit: landed?.commit ?? null,
    };
    return this.appliedOf(version, draft.changes.length, at);
  }

  /**
   * An earlier version's definition applied as the next version, the counters never lowered. A draft with changes is dropped only when the
   * caller warned of it first; otherwise the rollback is refused. Board documents stay as the main line has them.
   */
  rollBack(versionNumber: number, rollback: DraftRollback, at: string): PipelineVersionApplied {
    this.refuseBesideAnOpenSetup();
    this.refuseUnreadableVersions();
    const versions = this.versions();
    const target = versions.find((version) => version.versionNumber === versionNumber);
    if (target === undefined) {
      throw new BoardRefusal({ reason: 'unknown-pipeline-version', versionNumber, versionNumbers: versions.map((version) => version.versionNumber) });
    }
    const applied = versions.at(-1) ?? target;
    if (applied.versionNumber === versionNumber) throw new BoardRefusal({ reason: 'rollback-to-the-applied-version', versionNumber });
    const changeCount = this.draftIsStored() ? this.storedDraftChangeCount() : 0;
    if (changeCount > 0 && !rollback.discardsDraft) throw new BoardRefusal({ reason: 'pipeline-draft-open', changeCount });
    const version: PipelineVersionRecord = {
      formatVersion:        PIPELINE_DEFINITION_FORMAT_VERSION,
      versionNumber:        applied.versionNumber + 1,
      appliedAt:            at,
      appliedBy:            'USER',
      application:          'rollback',
      appliedThrough:       rollback.through,
      rolledBackTo:         versionNumber,
      identifiersIssued:    { ...applied.identifiersIssued },
      definition:           structuredClone(target.definition) as PipelineDefinition,
      boardDocumentsCommit: null,
    };
    return this.appliedOf(version, changeCount, at);
  }

  /**
   * A `gate` verb's edits applied as the next version in the same command. It edits the open draft, so a draft's other changes are applied
   * with it; a draft left equal to the applied version is dropped and applies nothing. During a setup it edits the setup's draft and applies
   * nothing: only the setup's Apply applies that draft.
   */
  applyGateVerb(edits: PipelineDraftEditRequest['edits'], problemOf: DefinitionProblemOf, at: string): Logged {
    const request: PipelineDraftEditRequest = {
      by: 'user', through: 'command-line', revision: null, edits
    };
    if (this.setupIsOpen()) return this.editDraft(request, problemOf, at);
    const draftWasStored = this.draftIsStored();
    this.refuseAGateVerbOverBoardDocuments();
    // A verb applies the whole draft, so its hooks and approvals meet what "Update pipeline" refuses of them.
    const updateProblemOf: DefinitionProblemOf = (definition) => problemOf(definition)
      ?? HookRulesUtil.updateProblemOf(definition)
      ?? ApprovalRulesUtil.updateProblemOf(definition)
      ?? ReaderRulesUtil.updateProblemOf(definition);
    const edited = this.editedDraftOf(request, updateProblemOf, at);
    const applied = this.appliedVersion();
    // A stale base is refused before the no-change shortcut, which compares with the base and would drop the draft for nothing.
    if (edited.draft.baseVersionNumber !== (applied?.versionNumber ?? null)) {
      throw new BoardRefusal({ reason: 'pipeline-draft-base-stale', baseVersionNumber: edited.draft.baseVersionNumber, appliedVersionNumber: applied?.versionNumber ?? null });
    }
    if (!edited.differs && applied !== null) {
      if (draftWasStored) this.dropDraft();
      return { logged: [] };
    }
    const version: PipelineVersionRecord = {
      formatVersion:        PIPELINE_DEFINITION_FORMAT_VERSION,
      versionNumber:        (applied?.versionNumber ?? 0) + 1,
      appliedAt:            at,
      appliedBy:            'USER',
      application:          'update-pipeline',
      appliedThrough:       'command-line',
      identifiersIssued:    { ...edited.draft.identifiersIssued },
      definition:           structuredClone(edited.draft.definition) as PipelineDefinition,
      boardDocumentsCommit: null,
    };
    return this.appliedOf(version, edited.draft.changes.length, at);
  }

  /** The definition a `gate` verb edits: the open draft's, else the applied version's, else forge's default. */
  workingDefinition(): Readonly<PipelineDefinition> {
    return this.draft()?.definition ?? this.appliedVersion()?.definition ?? PipelineDefinitionUtil.defaultDefinitionOf();
  }

  /** The counters a `gate` verb issues from, as `workingDefinition` reads them. */
  workingIdentifiersIssued(): PipelineDraftRecord['identifiersIssued'] {
    return this.draft()?.identifiersIssued ?? this.appliedVersion()?.identifiersIssued ?? { ...NO_IDENTIFIERS_ISSUED };
  }

  /**
   * Whether a draft differs from the version it was made on, or from forge's default where it was made on none, or changes a board document:
   * a write that leaves a document as the main line holds it takes it out of the draft.
   */
  draftDiffers(draft: Readonly<PipelineDraftRecord>): boolean {
    return this.definitionDiffers(draft) || draft.boardDocumentChanges.length > 0;
  }

  private definitionDiffers(draft: Readonly<PipelineDraftRecord>): boolean {
    return !PipelineDefinitionUtil.definitionsAreEqual(draft.definition, this.baseDefinitionOf(draft));
  }

  private refuseWhileTheUpdateWaits(draft: Readonly<PipelineDraftRecord>): void {
    if (draft.updateRequest !== undefined && updateWaits(draft)) throw new BoardRefusal({ reason: 'pipeline-update-waiting', state: draft.updateRequest.state });
  }

  /** Before any check of the definition: a draft's documents reach the main line only with "Update pipeline", so no verb can apply it. */
  private refuseAGateVerbOverBoardDocuments(): void {
    this.refuseUnreadableVersions();
    const draft = this.draft();
    if (draft === null) return;
    this.refuseWhileTheUpdateWaits(draft);
    const documentCount = draft.boardDocumentChanges.length;
    if (documentCount > 0) throw new BoardRefusal({ reason: 'pipeline-draft-holds-board-documents', documentCount });
  }

  /** The main checkout stops the landing of the update's commit: the update keeps waiting, held, with the files in the way. No change. */
  holdUpdate(reason: BoardDocumentsCommitReason, blockingFiles: readonly string[]): PipelineDraftChanged {
    return this.movedUpdateWait((through) => ({
      through, state: 'held', reason, blockingFiles: [...blockingFiles], gitFailure: null
    }));
  }

  /** The update's commit cannot be made: the update stops waiting, refused, with git's text. No change. */
  refuseUpdate(reason: BoardDocumentsCommitReason, gitFailure: string | null): PipelineDraftChanged {
    return this.movedUpdateWait((through) => ({
      through, state: 'refused', reason, blockingFiles: [], gitFailure
    }));
  }

  /** A move that finds no update waiting leaves the draft as it is. */
  private movedUpdateWait(updateRequestOf: (through: AppliedThrough) => NonNullable<PipelineDraftRecord['updateRequest']>): PipelineDraftChanged {
    const draft = this.draft();
    if (draft?.updateRequest === undefined || !updateWaits(draft)) return { logged: [], draft };
    const moved: PipelineDraftRecord = { ...draft, updateRequest: updateRequestOf(draft.updateRequest.through) };
    this.records.pipelineRecordWrites.draft = { write: 'written', draft: moved };
    return { logged: [], draft: moved };
  }

  /**
   * A dialog left for another keeps its unsaved values, replacing what the same dialog left before; "Add a hook" left the first time takes the
   * next hook id, never issued again. Dropping "Add a hook" before its hook was added drops the instructions written for it too, and
   * their change where the draft then no longer differs.
   */
  moveLeftDialog(move: LeftDialogMove): PipelineDraftChanged {
    const draft = this.draftToEdit();
    this.refuseWhileTheUpdateWaits(draft);
    const sameDialog = (first: unknown, second: unknown): boolean => JSON.stringify(first) === JSON.stringify(second);
    let { identifiersIssued, boardDocumentChanges } = draft;
    let leftDialogs: LeftDialog[];
    if (move.kind === 'leave') {
      let dialog: LeftDialogOrigin;
      if (move.dialog.kind === 'add-a-hook' && !('reservedHookId' in move.dialog)) {
        const issued = PipelineDefinitionUtil.nextIdentifierOf(identifiersIssued, 'hooks');
        ({ identifiersIssued } = issued);
        dialog = { kind: 'add-a-hook', hookPoint: move.dialog.hookPoint, reservedHookId: issued.identifier };
      } else {
        dialog = move.dialog as LeftDialogOrigin;
        // "Add a hook" left again names the id forge reserved when it was first left, never one of its own choosing.
        if (dialog.kind === 'add-a-hook' && !hookIdIsReservedByALeftDialog(draft, dialog.reservedHookId)) {
          throw new BoardRefusal({ reason: 'hook-identifier-not-reserved', hookId: dialog.reservedHookId });
        }
      }
      leftDialogs = [...draft.leftDialogs.filter((left) => !sameDialog(left.dialog, dialog)), { dialog, unsavedEdit: structuredClone(move.unsavedEdit) }];
    } else {
      const dropped = move.dialog;
      leftDialogs = draft.leftDialogs.filter((left) => !sameDialog(left.dialog, dropped));
      if (dropped.kind === 'add-a-hook' && PipelineDefinitionUtil.placedHookAtAHookPointOf(draft.definition, dropped.reservedHookId) === null) {
        boardDocumentChanges = boardDocumentChanges.filter(({ document }) => document.kind !== 'hook-instructions' || document.hookId !== dropped.reservedHookId);
      }
    }
    const moved: PipelineDraftRecord = {
      ...draft, identifiersIssued, leftDialogs, boardDocumentChanges
    };
    if (!this.draftDiffers(moved)) moved.changes = [];
    this.records.pipelineRecordWrites.draft = { write: 'written', draft: moved };
    return { logged: [], draft: moved };
  }

  /**
   * "Update pipeline" of a draft whose board documents differ from the main line asks the Airlock for their commit, after the checks of an
   * update. No change.
   */
  askUpdate(through: AppliedThrough, problemOf: DefinitionProblemOf): PipelineDraftChanged {
    this.refuseBesideAnOpenSetup();
    this.refuseUnreadableVersions();
    const draft = this.draft();
    if (draft === null) throw new BoardRefusal({ reason: 'no-pipeline-draft' });
    if (draft.purpose === 'setup') throw new BoardRefusal({ reason: 'pipeline-draft-of-a-setup' });
    this.refuseWhileTheUpdateWaits(draft);
    const appliedVersionNumber = this.appliedVersion()?.versionNumber ?? null;
    if (draft.baseVersionNumber !== appliedVersionNumber) {
      throw new BoardRefusal({ reason: 'pipeline-draft-base-stale', baseVersionNumber: draft.baseVersionNumber, appliedVersionNumber });
    }
    if (draft.boardDocumentChanges.length === 0) throw new BoardRefusal({ reason: 'pipeline-draft-unchanged' });
    const problem = problemOf(draft.definition);
    if (problem !== null) throw new BoardRefusal({ reason: 'pipeline-draft-refused', problem });
    const asked: PipelineDraftRecord = {
      ...draft,
      updateRequest: {
        through, state: 'waiting', reason: null, blockingFiles: [], gitFailure: null
      }
    };
    this.records.pipelineRecordWrites.draft = { write: 'written', draft: asked };
    return { logged: [], draft: asked };
  }

  private appliedOf(version: PipelineVersionRecord, changeCount: number, at: string): PipelineVersionApplied {
    const writes = this.records.pipelineRecordWrites;
    writes.appliedVersion = version;
    this.dropDraft();
    const fields = {
      versionNumber: version.versionNumber,
      application:   version.application,
      through:       version.appliedThrough,
      ...(version.rolledBackTo === undefined ? {} : { rolledBackTo: version.rolledBackTo }),
      changeCount,
    };
    return { logged: [this.records.logger.log({ kind: 'pipeline-version-applied', fields }, at)], version };
  }

  /** A setup's draft starts from forge's default whatever version it was made on, so it differs by what the setup changed. */
  private baseDefinitionOf(draft: Readonly<PipelineDraftRecord>): Readonly<PipelineDefinition> {
    if (draft.baseVersionNumber === null || draft.purpose === 'setup') return PipelineDefinitionUtil.defaultDefinitionOf();
    const base = this.versions().find((version) => version.versionNumber === draft.baseVersionNumber);
    return base?.definition ?? PipelineDefinitionUtil.defaultDefinitionOf();
  }

  /** A draft opens on a copy of the applied version and its counters, or of forge's default where none is applied; opening is no change. */
  private openedDraftOn(applied: Readonly<PipelineVersionRecord> | null): PipelineDraftRecord {
    return {
      formatVersion:           PIPELINE_DRAFT_FORMAT_VERSION,
      definitionFormatVersion: PIPELINE_DEFINITION_FORMAT_VERSION,
      purpose:                 'edit',
      baseVersionNumber:       applied?.versionNumber ?? null,
      revision:                0,
      identifiersIssued:       { ...(applied?.identifiersIssued ?? NO_IDENTIFIERS_ISSUED) },
      definition:              structuredClone(applied?.definition ?? PipelineDefinitionUtil.defaultDefinitionOf()) as PipelineDefinition,
      changes:                 [],
      boardDocumentChanges:    [],
      leftDialogs:             [],
    };
  }

  /**
   * The draft an edit lands on: the setup's while a setup is open, else the edit draft, opened where none is; a setup's draft no setup holds
   * any more takes no edit. Unreadable versions refuse an edit draft only: a setup over them replaces them.
   */
  private draftToEdit(): PipelineDraftRecord {
    const draft = this.draft();
    const reading = this.records.pipelineSetupReading;
    if (reading.verdict === 'readable') {
      if (draft?.purpose !== 'setup') throw new BoardRefusal({ reason: 'setup-in-progress', setupId: reading.setup.setupId });
      return draft;
    }
    if (draft?.purpose === 'setup') throw new BoardRefusal({ reason: 'pipeline-draft-of-a-setup' });
    this.refuseUnreadableVersions();
    return draft ?? this.openedDraftOn(this.appliedVersion());
  }

  private editedDraftOf(request: PipelineDraftEditRequest, problemOf: DefinitionProblemOf, at: string): EditedDraft {
    const draft = this.draftToEdit();
    this.refuseWhileTheUpdateWaits(draft);
    if (request.revision !== null && request.revision !== draft.revision) {
      throw new BoardRefusal({ reason: 'pipeline-draft-revision-stale', revision: request.revision, currentRevision: draft.revision });
    }
    refuseAHookIdNoLeftDialogReserved(draft, request.edits);
    let { definition, identifiersIssued } = draft;
    const rows = new Map<string, RowReference>();
    const editKinds: DraftEditKind[] = [];
    for (const edit of request.edits) {
      const edited = PipelineDefinitionEditUtil.definitionAfterEdit(definition, identifiersIssued, edit);
      if (edited.problem !== null) throw new BoardRefusal({ reason: 'pipeline-draft-refused', problem: edited.problem });
      ({ definition, identifiersIssued } = edited);
      for (const row of edited.rows) rows.set(rowKeyOf(row), row);
      if (!BoardDocumentChangesUtil.isBoardDocumentEdit(edit) && !editKinds.includes(edit.kind)) editKinds.push(edit.kind);
    }
    const problem = problemOf(definition);
    if (problem !== null) throw new BoardRefusal({ reason: 'pipeline-draft-refused', problem });
    const written = BoardDocumentChangesUtil.changesAfterEdits(draft, definition, request.edits, request.boardDocumentsOnTheMainLine ?? [], request.defaultInstructions ?? []);
    const boardDocumentChanges = draft.purpose === 'setup' ? withoutTheInstructionsOfRemovedHooks(written.boardDocumentChanges, request.edits) : written.boardDocumentChanges;
    for (const counted of countedBoardDocumentEditsOf(draft, request.edits, boardDocumentChanges)) {
      const row: RowReference = { kind: 'board-document', document: BoardDocumentChangesUtil.documentOfEdit(counted) };
      rows.set(rowKeyOf(row), row);
      if (!editKinds.includes(counted.kind)) editKinds.push(counted.kind);
    }
    const editedDraft: PipelineDraftRecord = {
      ...withoutUpdateRequest(draft), revision: draft.revision + 1, identifiersIssued, definition, changes: [...draft.changes], boardDocumentChanges,
    };
    const differs = this.draftDiffers(editedDraft);
    if (!differs) editedDraft.changes = [];
    else if (editKinds.length > 0) {
      const change: DraftChange = {
        changeNumber: (draft.changes.at(-1)?.changeNumber ?? 0) + 1, by: request.by, through: request.through, editKinds, rows: [...rows.values()], at
      };
      editedDraft.changes.push(change);
    }
    return { draft: editedDraft, differs };
  }

  /**
   * The edit draft the pipeline agent starts beside one of its board documents: opened where none is, refused beside an open setup, beside
   * forge's default or a hook with no agent, and while the agent started beside a document is still on the board.
   */
  draftBesideADocument(onMainLine: Readonly<BoardDocumentOnTheMainLine>, agentIsOnTheBoard: (jobId: string) => boolean): PipelineDraftRecord {
    this.refuseBesideAnOpenSetup();
    const draft = this.draftToEdit();
    const running = draft.documentAgent;
    if (running !== undefined && agentIsOnTheBoard(running.jobId)) {
      throw new BoardRefusal({ reason: 'pipeline-agent-already-beside-a-document', jobId: running.jobId, document: running.document });
    }
    BoardDocumentChangesUtil.refuseAnAgentBesideNoBoardDocument(draft, onMainLine);
    return draft;
  }

  /** Keeps the agent on the draft; the draft's text and revision stay, as this is no change of the pipeline. */
  storeDocumentAgent(draft: Readonly<PipelineDraftRecord>, documentAgent: PipelineDocumentAgent): void {
    this.records.pipelineRecordWrites.draft = { write: 'written', draft: { ...draft, documentAgent } };
  }

  /** The pipeline agent User started beside a document of the edit draft; refused where the edit draft holds none. */
  documentAgent(): Readonly<PipelineDocumentAgent> {
    const documentAgent = this.draft()?.documentAgent;
    if (documentAgent === undefined || this.setupIsOpen()) throw new BoardRefusal({ reason: 'no-pipeline-agent-beside-a-document' });
    return documentAgent;
  }

  setDocumentAgentWrites(writes: DocumentAgentWrites): Readonly<PipelineDocumentAgent> {
    return this.changedDocumentAgent((documentAgent) => ({ ...documentAgent, writes }));
  }

  /** Under "Ask first" the agent's write waits as the one proposed edit of its document; a later write replaces it. */
  holdProposedDocumentEdit(markdown: string, at: string): Logged {
    const documentAgent = this.changedDocumentAgent((held) => ({ ...held, proposedEdit: { markdown, at } }));
    const document = BoardDocumentChangesUtil.documentNameOf(documentAgent.document);
    return { logged: [this.records.logger.log({ kind: 'pipeline-document-edit-held', jobId: documentAgent.jobId, fields: { document } }, at)] };
  }

  /** User's discard of the held write: it is taken off the draft, and the log says so; refused where none waits. */
  discardProposedDocumentEdit(at: string): Logged {
    const { documentAgent } = this.takeProposedDocumentEdit();
    const document = BoardDocumentChangesUtil.documentNameOf(documentAgent.document);
    return { logged: [this.records.logger.log({ kind: 'pipeline-document-edit-discarded', jobId: documentAgent.jobId, fields: { document } }, at)] };
  }

  /** The held write, taken off the draft for User's apply or discard; refused where none waits. */
  takeProposedDocumentEdit(): { documentAgent: Readonly<PipelineDocumentAgent>; markdown: string } {
    const documentAgent = this.documentAgent();
    const { proposedEdit } = documentAgent;
    if (proposedEdit === null) throw new BoardRefusal({ reason: 'no-proposed-document-edit', jobId: documentAgent.jobId });
    this.changedDocumentAgent((held) => ({ ...held, proposedEdit: null }));
    return { documentAgent, markdown: proposedEdit.markdown };
  }

  private changedDocumentAgent(change: (documentAgent: Readonly<PipelineDocumentAgent>) => PipelineDocumentAgent): Readonly<PipelineDocumentAgent> {
    const documentAgent = change(this.documentAgent());
    const draft = this.draft();
    if (draft !== null) this.storeDocumentAgent(draft, documentAgent);
    return documentAgent;
  }

  /** The stored draft file goes; a draft only this hold wrote is simply not written. */
  private dropDraft(): void {
    const storedDraftExists = this.records.pipelineRecords.draftReading.verdict !== 'absent';
    this.records.pipelineRecordWrites.draft = storedDraftExists ? { write: 'removed' } : { write: 'unchanged' };
  }

  /** The draft as stored or as this hold left it, `unreadable` for a stored draft that cannot be read. */
  private draftStanding(): PipelineDraftRecord | 'unreadable' | null {
    const written = this.records.pipelineRecordWrites.draft;
    if (written.write === 'written') return written.draft;
    if (written.write === 'removed') return null;
    const reading = this.records.pipelineRecords.draftReading;
    if (reading.verdict === 'readable') return reading.draft;
    return reading.verdict === 'absent' ? null : 'unreadable';
  }

  /** The count of the stored draft's changes; a draft that cannot be read counts none. */
  private storedDraftChangeCount(): number {
    const standing = this.draftStanding();
    if (standing === null) throw new BoardRefusal({ reason: 'no-pipeline-draft' });
    return standing === 'unreadable' ? 0 : standing.changes.length;
  }

  private setupIsOpen(): boolean {
    return this.records.pipelineSetupReading.verdict === 'readable';
  }

  /** While a setup is open its draft is the board's one draft, which only the setup's Apply applies and only a start over drops. */
  private refuseBesideAnOpenSetup(): void {
    const reading = this.records.pipelineSetupReading;
    if (reading.verdict === 'readable') throw new BoardRefusal({ reason: 'setup-in-progress', setupId: reading.setup.setupId });
  }
}
