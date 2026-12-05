/**
 * The constitution commit job in the main line's Airlock: Apply's request, or an update of the pipeline's draft, waiting for the commit of
 * its board documents is allocated before any ticket, the documents are committed once, and the commit lands by the same compare-and-swap
 * as Apply's stage 2, or as the update's next version, in the same hold.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join }                     from 'node:path';

import type { Job, JobEnding }                                                  from '../../domain/tracker-model/@types/Job.ts';
import type { AppliedThrough, BoardDocumentChange, BoardDocumentsCommitReason } from '../../domain/tracker-model/@types/Pipeline.ts';
import type { ApplyMainReading, ApplyRequestReason, MainConstitution }          from '../../domain/tracker-model/@types/PipelineSetup.ts';
import type { Board }                                                           from '../../domain/tracker-model/Board.ts';
import { BoardRefusal }                                                         from '../../domain/tracker-model/BoardRefusal.ts';
import { INTERRUPTED_APPLY_REASON, PENDING_APPLY_REQUEST_STATES }               from '../../domain/tracker-model/constants/PipelineSetupVocabulary.ts';
import { GitProcess }                                                           from '../../lib/git/GitProcess.ts';
import { BOARD_CONSTITUTION_PATH, boardDocumentPathOf, copiedFromPathOfStep }   from '../../shared/constants/BoardDocuments.ts';
import { LANDING_OUTCOME_OF_REFUSAL, Landing }                                  from '../lifecycle/Landing.ts';
import { MergeRun }                                                             from '../lifecycle/MergeRun.ts';
import type { AirlockSlots, ConstitutionCommitAirlock }                         from './@types/AirlockParts.ts';
import type { AirlockHold, AirlocksContext }                                    from './@types/Airlocks.ts';
import { AirlockReadings }                                                      from './AirlockReadings.ts';
import { type BoardDocumentCommit, ConstitutionCommits }                        from './ConstitutionCommits.ts';
import { InstructionFiles }                                                     from './InstructionFiles.ts';
import { REQUEUE_CAUSES }                                                       from './constants/AirlockCauses.ts';

/** The landing refusals that hold the main line: the constitution commit waits for them, and is never refused for them. */
type HeldCommitReason = ApplyRequestReason & BoardDocumentsCommitReason;

const HELD_APPLY_REASONS = ['not-on-target-branch', 'dirty-checkout', 'target-file-held', 'git-failed'] as const satisfies readonly HeldCommitReason[];

/** A constitution commit job whose request no longer names it: User cancelled the Apply, or dropped the update's draft. */
const APPLY_CANCELLED_CAUSE = 'apply-cancelled';

/** What a constitution commit job commits and lands: the open record's Apply request that names it, with the record's constitution. */
interface ApplyCommitRequest {
  kind:           'apply';
  setupId:        string;
  draftRevision:  number;
  resumesBoard:   boolean;
  boardDocuments: readonly BoardDocumentCommit[];
}

/**
 * The pipeline draft's update that waits for its board documents, each with the text the draft holds. No record names the job: a board has
 * one draft, so the job serves whichever update waits, and the landing checks the commit holds that update's texts.
 */
interface UpdateCommitRequest {
  kind:           'update';
  through:        AppliedThrough;
  boardDocuments: readonly BoardDocumentCommit[];
}

type ConstitutionCommitRequest = ApplyCommitRequest | UpdateCommitRequest;

/** The open record's Apply request while it waits for its commit; with `commitJobId`, only while it names that job. */
function pendingApplyOf(board: Board, commitJobId?: string): ApplyCommitRequest | null {
  const setup   = board.pipelineSetup();
  const request = setup?.applyRequest ?? null;
  const pendingStates: readonly string[] = PENDING_APPLY_REQUEST_STATES;
  if (setup === null || request === null || !pendingStates.includes(request.state)) return null;
  if (commitJobId !== undefined && request.commitJobId !== commitJobId) return null;
  return {
    kind:           'apply',
    setupId:        setup.setupId,
    draftRevision:  request.draftRevision,
    resumesBoard:   request.resumesBoard,
    boardDocuments: [setupConstitutionToCommitOf(board)],
  };
}

/** The setup draft's constitution as Apply commits it: its text and the main line's blob it started on; none written leaves it as main has it. */
function setupConstitutionToCommitOf(board: Board): { path: string; markdown: string; baseBlob: string | null } {
  const held = draftOf(board)?.boardDocumentChanges.find((change) => change.document.kind === 'constitution') ?? null;
  const markdown = held === null || held.change.kind === 'remove' ? '' : held.change.markdown;
  return { path: BOARD_CONSTITUTION_PATH, markdown, baseBlob: held?.mainBlobWhenStarted ?? null };
}

/** A draft that cannot be read waits for no commit: its one way out is a discard. */
function draftOf(board: Board): ReturnType<Board['pipelineDraft']> {
  try {
    return board.pipelineDraft();
  } catch (refusal) {
    if (refusal instanceof BoardRefusal) return null;
    throw refusal;
  }
}

/**
 * The files one change of the draft commits: its document's text, or its removal; a copy made from forge's default brings its origin under
 * `copied-from/`, and a copy's removal takes the origin with it, so the agent reads the default again.
 */
function boardDocumentCommitsOf({ document, change, mainBlobWhenStarted }: Readonly<BoardDocumentChange>): BoardDocumentCommit[] {
  const own: BoardDocumentCommit = { path: boardDocumentPathOf(document), baseBlob: mainBlobWhenStarted, markdown: change.kind === 'remove' ? null : change.markdown };
  if (document.kind !== 'instructions-copy' || change.kind === 'write') return [own];
  const originMarkdown = change.kind === 'copy-from-default' ? change.copiedFromDefaultMarkdown : null;
  return [own, {
    path: copiedFromPathOfStep(document.agentStep), baseBlob: null, markdown: originMarkdown, baseIsCompared: false
  }];
}

/** The draft's update while it waits or is held, with every file its changes commit. */
function waitingUpdateOf(board: Board): UpdateCommitRequest | null {
  const draft = draftOf(board);
  const request = draft?.updateRequest;
  if (draft === null || request === undefined || request.state === 'refused') return null;
  return { kind: 'update', through: request.through, boardDocuments: draft.boardDocumentChanges.flatMap(boardDocumentCommitsOf) };
}

/** With `commitJobId`, Apply's request only while it names that job; the draft's update is any constitution commit job's while it waits. */
function pendingRequestOf(board: Board, commitJobId?: string): ConstitutionCommitRequest | null {
  const applyRequestExists = (board.pipelineSetup()?.applyRequest ?? null) !== null;
  return pendingApplyOf(board, commitJobId) ?? (applyRequestExists ? null : waitingUpdateOf(board));
}

/** What main holds for the request as the Board reads it: the board's constitution, by its path in `readingOfPath`. */
function applyMainReadingOf(readingOfPath: (path: string) => MainConstitution | null): ApplyMainReading {
  return { mainConstitution: readingOfPath(BOARD_CONSTITUTION_PATH) };
}

/** The paths whose text on main the request reads: the listed board documents. */
function pathsReadOf(request: Readonly<ConstitutionCommitRequest>): string[] {
  return [...new Set(request.boardDocuments.map((document) => document.path))];
}

/** Main holds the draft's text when it holds the file with exactly that text; an empty draft, or a removal, only matches no file at all. */
function mainHoldsTheText(mainConstitution: MainConstitution | null, markdown: string | null): boolean {
  return (mainConstitution?.markdown ?? null) === (markdown === '' ? null : markdown);
}

/**
 * The blob of each listed document in the commit, in the request's order, `null` for one it removes; `null` for all when the commit holds a
 * written one not, still holds a removed one, or git cannot tell, so the commit is not the one the job made.
 */
function committedBlobsOf(commit: string, request: Readonly<ConstitutionCommitRequest>, projectDirectory: string): (string | null)[] | null {
  const blobs: (string | null)[] = [];
  for (const document of request.boardDocuments) {
    const reading = ConstitutionCommits.constitutionBlobOf(projectDirectory, commit, document.path);
    if (reading.verdict !== 'read' || (reading.blob === null) !== (document.markdown === null)) return null;
    blobs.push(reading.blob);
  }
  return blobs;
}

/**
 * The job's worktree holds each text the update waits with, and none of the files it removes: a job that committed for an earlier wait, since
 * dropped, holds another.
 */
function worktreeHoldsTheTexts(worktree: string, request: Readonly<UpdateCommitRequest>, projectDirectory: string): boolean {
  return request.boardDocuments.every((document) => {
    const documentInWorktree = join(worktree, InstructionFiles.projectFileOf(projectDirectory, document.path).repositoryPath);
    if (document.markdown === null) return !existsSync(documentInWorktree);
    try {
      return readFileSync(documentInWorktree, 'utf8') === document.markdown;
    } catch {
      return false;
    }
  });
}

/** The job of an update's commit, launched on main's tip and holding the main line's slot from its first phase; it merges nothing. */
function claimUpdateCommitSlot(board: Board, claim: { target: string; targetTip: string }, at: string): void {
  const attempts = board.logRecordsSoFar().filter((record) => record.kind === 'job-launched' && record.fields.kind === 'constitution-commit').length;
  const launched = board.launchJob({
    kind: 'constitution-commit', role: null, ticketIds: [], parentJobId: null, attempt: attempts + 1, target: claim.target,
  }, at);
  board.moveJob(launched.job.id, 'merging', at);
  board.setJobSlot(launched.job.id, {
    target: claim.target, targetTip: claim.targetTip, branchTip: claim.targetTip, phase: 'committing'
  });
}

export function createConstitutionCommitAirlock(context: AirlocksContext, slots: AirlockSlots): ConstitutionCommitAirlock {
  const { mainLine } = context;
  const {
    heldTargets, holdTarget, setPhase, sharedLanding
  } = slots;

  /** A worktree git declines to remove stays as a leftover, which Hephaestus's next start names to User. */
  function removeConstitutionCommitWorktree(job: Readonly<Job>): void {
    if (existsSync(ConstitutionCommits.commitWorktreeOf(context.worktreesRoot, job.id))) {
      ConstitutionCommits.removeCommitWorktree(context.repositoryRoot, context.worktreesRoot, job.id);
    }
  }

  /** The update's wait held by the main checkout, or refused, as a move of the draft that counts no change. */
  function moveTheUpdate(hold: AirlockHold, request: Readonly<UpdateCommitRequest>, move: 'hold' | 'refuse', reason: BoardDocumentsCommitReason, facts: {
    blockingFiles?: readonly string[]; gitFailure?: string | null;
  }): void {
    const updateWait = move === 'hold'
      ? { kind: 'hold' as const, reason, blockingFiles: facts.blockingFiles ?? [] }
      : { kind: 'refuse' as const, reason, gitFailure: facts.gitFailure ?? null };
    hold.board.editPipelineDraft({
      by: 'user', through: request.through, revision: null, edits: [], updateWait
    }, () => null, hold.at);
  }

  /**
   * Ends a constitution commit job with its worktree removed. `requestMove` runs in the same hold, after the end, and only when the request
   * still named the job: a request that User cancelled and asked again is not this job's to hold or refuse.
   */
  async function endConstitutionCommit(
    job: Readonly<Job>,
    ending: JobEnding,
    requestMove: (hold: AirlockHold, request: ConstitutionCommitRequest) => void = () => undefined
  ): Promise<boolean> {
    removeConstitutionCommitWorktree(job);
    await context.hold((hold) => {
      const namingRequest = pendingRequestOf(hold.board, job.id);
      hold.board.endConstitutionCommitJob(job.id, ending, hold.at);
      if (namingRequest !== null) requestMove(hold, namingRequest);
    });
    return true;
  }

  /**
   * The `committing` phase: a worktree already there is one a run cut short left, so the job is an orphan and the next allocation replaces
   * it; a request that no longer names the job was cancelled. Otherwise the commit is made, and a refused one refuses the request.
   */
  async function runConstitutionCommit(job: Readonly<Job>): Promise<boolean> {
    if (existsSync(ConstitutionCommits.commitWorktreeOf(context.worktreesRoot, job.id))) {
      return endConstitutionCommit(job, { outcome: 'stopped', cause: REQUEUE_CAUSES.orphaned });
    }
    const request = await context.hold((hold) => pendingRequestOf(hold.board, job.id));
    if (request === null) return endConstitutionCommit(job, { outcome: 'stopped', cause: APPLY_CANCELLED_CAUSE });
    const verdict = ConstitutionCommits.commitBoardDocuments({
      repositoryRoot: context.repositoryRoot,
      worktreesRoot:  context.worktreesRoot,
      jobId:          job.id,
      targetTip:      AirlockReadings.slotOf(job).targetTip,
      boardDocuments: request.boardDocuments,
      signsCommits:   context.repositorySignsCommits(),
    });
    if (verdict.verdict === 'refused') {
      return endConstitutionCommit(job, { outcome: 'failed', cause: verdict.reason }, (hold, namingRequest) => {
        const gitFailure = verdict.problem === null ? null : context.applyRefusalSentenceOf(verdict.problem);
        if (namingRequest.kind === 'update') moveTheUpdate(hold, namingRequest, 'refuse', verdict.reason, { gitFailure });
        else hold.board.refuseApply(namingRequest.setupId, { reason: verdict.reason, gitFailure }, hold.at);
      });
    }
    const stillNamed = await context.hold((hold) => {
      if (pendingRequestOf(hold.board, job.id) === null) return false;
      setPhase(hold, job, 'landing');
      return true;
    });
    return stillNamed || endConstitutionCommit(job, { outcome: 'stopped', cause: APPLY_CANCELLED_CAUSE });
  }

  /** The update's next version, recording the commit that brought its documents, once the draft still waits on the applied version. */
  function landedUpdateRefusal(hold: AirlockHold, request: Readonly<UpdateCommitRequest>, worktree: string): 'orphaned' | null {
    const draft = hold.board.pipelineDraft();
    const appliedVersionNumber = hold.board.appliedPipelineVersion()?.versionNumber ?? null;
    if (draft === null || draft.baseVersionNumber !== appliedVersionNumber) return 'orphaned';
    return worktreeHoldsTheTexts(worktree, request, context.repositoryRoot) ? null : 'orphaned';
  }

  /**
   * The `landing` phase, with no gate: the commit lands by the same compare-and-swap fast-forward a ticket's landing uses, and the hold that
   * records the landing runs Apply's stage 2, or applies the update's version. A moved main line ends the job for a fresh one on the new tip;
   * a main checkout that stops the fast-forward holds the target and the request, which is never refused for it.
   */
  async function runConstitutionLanding(job: Readonly<Job>): Promise<boolean> {
    const slot     = AirlockReadings.slotOf(job);
    const worktree = ConstitutionCommits.commitWorktreeOf(context.worktreesRoot, job.id);
    const commit   = existsSync(worktree) ? MergeRun.headOf(worktree) : null;
    if (commit === null || commit === slot.targetTip) {
      return endConstitutionCommit(job, { outcome: 'stopped', cause: REQUEUE_CAUSES.orphaned });
    }
    const landed = await context.hold((hold) => {
      const request = pendingRequestOf(hold.board, job.id);
      if (request === null) return { verdict: 'cancelled' } as const;
      const committedBlobs = committedBlobsOf(commit, request, context.repositoryRoot);
      if (committedBlobs === null) return { verdict: 'orphaned' } as const;
      const mainReading = committedReadingOf(commit, request, committedBlobs);
      if (mainReading === null) return { verdict: 'orphaned' } as const;
      if (request.kind === 'update' && landedUpdateRefusal(hold, request, worktree) !== null) return { verdict: 'orphaned' } as const;
      const stageTwoRefusal = request.kind === 'apply' ? stageTwoRefusalOf(hold, request.setupId) : null;
      if (request.kind === 'apply' && stageTwoRefusal !== null) {
        hold.board.endConstitutionCommitJob(job.id, { outcome: 'failed', cause: stageTwoRefusal }, hold.at);
        hold.board.refuseApply(request.setupId, { reason: stageTwoRefusal, gitFailure: null }, hold.at);
        return { verdict: 'stage-two-refused' } as const;
      }
      const verdict = Landing.landOnTarget({
        target:            { branch: mainLine, directory: context.repositoryRoot },
        mergedCommit:      commit,
        expectedTargetTip: slot.targetTip,
        recordedLandings:  hold.board.recordedLandingsOn(mainLine),
        hookPolicy:        'hooks-off',
        ...sharedLanding,
      });
      if (verdict.verdict === 'refused') return { verdict: 'refused', refusal: verdict } as const;
      hold.board.recordMergeLanded(job.id, { target: mainLine, commit: verdict.commit, kind: 'landed' }, hold.at);
      hold.board.endConstitutionCommitJob(job.id, { outcome: 'committed', commit: verdict.commit }, hold.at);
      if (request.kind === 'update') {
        const boardDocuments = { kind: 'landed-for-the-waiting-update' as const, commit: verdict.commit };
        hold.board.updatePipeline({ through: request.through, appliesUnchangedFirstDraft: false, boardDocuments }, hold.at);
      } else {
        hold.board.finishApply(request.setupId, {
          ...mainReading, draftRevision: request.draftRevision, resumesBoard: request.resumesBoard, constitutionCommit: verdict.commit
        }, hold.at);
      }
      return { verdict: 'landed' } as const;
    });
    if (landed.verdict === 'cancelled') return endConstitutionCommit(job, { outcome: 'stopped', cause: APPLY_CANCELLED_CAUSE });
    if (landed.verdict === 'orphaned') return endConstitutionCommit(job, { outcome: 'stopped', cause: REQUEUE_CAUSES.orphaned });
    if (landed.verdict !== 'refused') {
      removeConstitutionCommitWorktree(job);
      return true;
    }
    const { refusal } = landed;
    // The commit and its worktree stay for a later sweep, which finds the lock its sibling held free again.
    if (LANDING_OUTCOME_OF_REFUSAL[refusal.reason] === 'wait-for-the-landing-lock') return false;
    const heldReason = HELD_APPLY_REASONS.find((reason) => reason === refusal.reason);
    // A main line moved by anyone: only the listed documents change, so a fresh job commits again on the new tip.
    if (heldReason === undefined) return endConstitutionCommit(job, { outcome: 'stopped', cause: refusal.reason });
    const blockingFiles = refusal.facts.blockingFiles ?? [];
    const heldFiles     = refusal.facts.heldFiles ?? [];
    holdTarget({
      target: mainLine, branch: AirlockReadings.currentBranchIn(context.repositoryRoot), blockingFiles, heldFiles
    }, commit);
    return endConstitutionCommit(job, { outcome: 'stopped', cause: REQUEUE_CAUSES.targetHeld }, (hold, namingRequest) => {
      if (namingRequest.kind === 'update') moveTheUpdate(hold, namingRequest, 'hold', heldReason, { blockingFiles: [...blockingFiles, ...heldFiles] });
      else hold.board.holdApply(namingRequest.setupId, { reason: heldReason, blockingFiles: [...blockingFiles, ...heldFiles] }, hold.at);
    });
  }

  /**
   * What the constitution commit holds once it lands: each listed document with its recorded text and the blob the commit holds; `null`
   * when git cannot tell.
   */
  function committedReadingOf(commit: string, request: Readonly<ConstitutionCommitRequest>, committedBlobs: readonly (string | null)[]): ApplyMainReading | null {
    const committedOf = ({ path, markdown }: Readonly<BoardDocumentCommit>, index: number): MainConstitution | null => (
      markdown === null ? null : { path, markdown, blob: committedBlobs[index] ?? '' }
    );
    const committed = new Map(request.boardDocuments.map((document, index) => [document.path, committedOf(document, index)]));
    const readings = new Map<string, MainConstitution | null>();
    for (const path of pathsReadOf(request)) {
      const listed = committed.get(path);
      if (listed !== undefined) {
        readings.set(path, listed);
        continue;
      }
      const reading = InstructionFiles.mainConstitutionAt(context.repositoryRoot, commit, path);
      if (reading.verdict === 'unreadable') return null;
      readings.set(path, reading.verdict === 'read' ? reading.constitution : null);
    }
    return applyMainReadingOf((path) => readings.get(path) ?? null);
  }

  /**
   * What stage 2 would refuse, checked before the commit lands so that a refused Apply leaves main as it was: the stored pipeline moved
   * while the request waited.
   */
  function stageTwoRefusalOf(hold: AirlockHold, setupId: string): ApplyRequestReason | null {
    return hold.board.storedPipelineMovedSince(setupId) ? 'pipeline-moved' : null;
  }

  /**
   * At once, with no commit, when main already holds every draft's text: the commit landed, or User committed it by hand. Apply runs its
   * stage 2; the update applies its version, which records no commit.
   */
  function finishWithoutACommit(hold: AirlockHold, request: ConstitutionCommitRequest, mainReading: ApplyMainReading): void {
    if (request.kind === 'update') {
      hold.board.updatePipeline({ through: request.through, appliesUnchangedFirstDraft: false, boardDocuments: { kind: 'landed-for-the-waiting-update', commit: null } }, hold.at);
      return;
    }
    const stageTwoRefusal = stageTwoRefusalOf(hold, request.setupId);
    if (stageTwoRefusal !== null) {
      hold.board.refuseApply(request.setupId, { reason: stageTwoRefusal, gitFailure: null }, hold.at);
      return;
    }
    hold.board.finishApply(request.setupId, {
      ...mainReading, draftRevision: request.draftRevision, resumesBoard: request.resumesBoard, constitutionCommit: null
    }, hold.at);
  }

  /** The same request is still the one waiting: Apply's by its record, the update's by its draft's texts. */
  function stillWaits(board: Board, request: Readonly<ConstitutionCommitRequest>): boolean {
    const now = pendingRequestOf(board);
    if (now === null || now.kind !== request.kind) return false;
    if (now.kind === 'apply' && request.kind === 'apply') return now.setupId === request.setupId;
    return JSON.stringify(now.boardDocuments) === JSON.stringify(request.boardDocuments);
  }

  /** Apply's job is named by its record; the update's is the one constitution commit job the main line's slot holds. */
  function claimCommitSlot(hold: AirlockHold, request: Readonly<ConstitutionCommitRequest>, targetTip: string): void {
    if (request.kind === 'apply') {
      hold.board.claimConstitutionCommitSlot({ setupId: request.setupId, target: mainLine, targetTip }, hold.at);
      return;
    }
    if (hold.board.airlockHolderOf(mainLine) !== undefined) return;
    claimUpdateCommitSlot(hold.board, { target: mainLine, targetTip }, hold.at);
  }

  /**
   * A request waiting for its commit goes before any ticket candidate of the main line, also while the board is paused, since a first Apply
   * resumes the board only in stage 2. `none`: no request waits, so the tickets go; `waits`: the request waits, and so does every ticket,
   * also while a start holds an Apply `interrupted` until User's `resume --all`.
   */
  async function allocateConstitutionCommit(): Promise<'none' | 'waits' | 'allocated'> {
    const waiting = await context.hold((hold) => {
      const request = pendingRequestOf(hold.board);
      if (request === null) return null;
      const waitsForResume = request.kind === 'apply' && hold.board.pipelineSetup()?.applyRequest?.reason === INTERRUPTED_APPLY_REASON;
      return { request, mustWait: waitsForResume || hold.board.airlockHolderOf(mainLine) !== undefined };
    });
    if (waiting === null) return 'none';
    if (waiting.mustWait) return 'waits';
    const { request } = waiting;
    const readings = new Map<string, MainConstitution | null>();
    for (const path of pathsReadOf(request)) {
      const reading = context.mainConstitutionOf(path);
      if (reading.verdict === 'unreadable') return 'waits';
      readings.set(path, reading.verdict === 'read' ? reading.constitution : null);
    }
    const mainHoldsEveryText = request.boardDocuments.every((document) => mainHoldsTheText(readings.get(document.path) ?? null, document.markdown));
    if (mainHoldsEveryText) {
      const mainReading = applyMainReadingOf((path) => readings.get(path) ?? null);
      await context.hold((hold) => {
        if (stillWaits(hold.board, request)) finishWithoutACommit(hold, request, mainReading);
      });
      return 'allocated';
    }
    if (heldTargets.has(mainLine)) return 'waits';
    const targetTip = GitProcess.resolvedCommitOf(context.repositoryRoot, `refs/heads/${mainLine}`);
    if (targetTip === null) return 'waits';
    const claimedNow = await context.hold((hold) => {
      if (GitProcess.resolvedCommitOf(context.repositoryRoot, `refs/heads/${mainLine}`) !== targetTip) return true;
      return AirlockReadings.claimed(() => claimCommitSlot(hold, request, targetTip));
    });
    return claimedNow ? 'allocated' : 'waits';
  }

  /** The Airlocks' own ending, of an orphan at a start: it moves Apply's request only; an update simply waits for the next job. */
  function endConstitutionCommitOfApply(job: Readonly<Job>, ending: JobEnding, applyMove?: (hold: AirlockHold, setupId: string) => void): Promise<boolean> {
    return endConstitutionCommit(job, ending, (hold, request) => {
      if (request.kind === 'apply') applyMove?.(hold, request.setupId);
    });
  }

  return {
    runConstitutionCommit, runConstitutionLanding, endConstitutionCommit: endConstitutionCommitOfApply, allocateConstitutionCommit
  };
}
