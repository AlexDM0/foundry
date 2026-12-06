/**
 * A ticket at Approve the code as its page shows it, pure: the head, how the review begins, the bring-up with its gates and a stalled one,
 * the code's row with who made each commit and the diff, an ask again, the approval bar with its confirms, and the files and notes beside the
 * code. Which move is open is the forge's, served in the approval's offers; every name is the ticket's own pipeline's.
 */
import type { BoardJobDocument }            from '../../../@types/board/BoardJobDocuments.ts';
import type { BoardPipelinePhasesDocument } from '../../../@types/board/BoardPipelineRecordDocuments.ts';
import type { BoardTicketApprovalDocument } from '../../../@types/board/BoardTicketDocuments.ts';
import type {
  BoardAbandonedBringUpDocument,
  BoardBringUpGatesDocument,
  BoardBringUpStallDocument,
  BoardCodeAskedAgainDocument,
  BoardCodeChangeDocument,
  BoardCodeGatesDocument,
  BoardCodeSummaryDocument,
  BoardTicketCodeApprovalDocument
} from '../../../@types/board/BoardTicketDocuments.ts';
import type {
  BoardBringUpAbandonCause,
  BoardBringUpGateStanding,
  BoardCodeApprovalConfirm,
  BoardCodeApprovalStage,
  BoardGatePhase
} from '../../../@types/board/BoardVocabulary.ts';
import type { GaiaTicketCodeChangeDocument }    from '../../../@types/board/TicketCodeChangeDocuments.ts';
import { ElapsedTimeUtil }                      from '../../utils/ElapsedTimeUtil.ts';
import { CodeDiffModel, type CommitMakerNames } from './CodeDiffModel.ts';
import {
  APPROVE_THE_CODE,
  TicketApprovalModel,
  type ApprovalEntryModel,
  type ApprovalFileRowModel,
  type ApprovalHistoryEntryModel,
  type ApprovalPageModel,
  type ApprovalSurroundings,
  type ApprovalWordPart,
  type StampedHistoryEntry
} from './TicketApprovalModel.ts';
import { SHOWN_VERSION_DIGITS, TicketArtifactsModel } from './TicketArtifactsModel.ts';

/** How many hex digits of a commit the page shows. */
const SHOWN_COMMIT_DIGITS = 6;

/** The review whose number the head shows from: the first review carries none. */
const FIRST_NUMBERED_REVIEW = 2;

export interface CodeCommitModel {
  readonly commitDigits: string;
  readonly subject:      string;
  /** The step, hook or agent of the ticket's runs, "You", or git's author where no run made it. */
  readonly madeByName:   string;
}

/** A count of lines a file gained or lost; `isZero` reads in muted ink. */
export interface LineCountModel {
  readonly text:   string;
  readonly isZero: boolean;
}

export interface CodeFileModel {
  readonly path:    string;
  /** Both `null` for a binary file. */
  readonly added:   LineCountModel | null;
  readonly removed: LineCountModel | null;
}

/** A change of the code: "3 commits" and "4 files changed +165 −15", each listed. */
export interface CodeChangeModel {
  readonly commitsTitle: string;
  readonly commits:      readonly CodeCommitModel[];
  readonly filesTitle:   string;
  readonly files:        readonly CodeFileModel[];
}

/** What changed since User's sign-off, folded: the agent's resolution, with the whole change one step away. */
export interface CodeResolutionModel {
  /** "2 commits, 2 files". */
  readonly foldLabel:        string;
  readonly change:           CodeChangeModel;
  /** "Show the whole change: 6 commits, 4 files"; `null` where git read no whole change. */
  readonly wholeChangeLabel: string | null;
}

export interface CodeRowModel {
  /** The quiet notice atop the row of a code asked again. */
  readonly askedAgainNotice: string | null;
  readonly lines:            readonly (readonly ApprovalWordPart[])[];
  /** The gates the code passed, each in the success style. */
  readonly gateLines:        readonly (readonly ApprovalWordPart[])[];
  /** "Signed off at e07b44 in review 1 · changed since". */
  readonly signedLine:       readonly ApprovalWordPart[] | null;
  readonly resolution:       CodeResolutionModel | null;
  /** The whole change, open; folded under the resolution where the code is asked again. */
  readonly change:           CodeChangeModel | null;
  /** What "Open the diff" shows; `null` while the change is being read. */
  readonly diff:             CodeDiffModel | null;
}

/** One gate a bring-up runs again, with its standing in words. */
export interface BringUpGateModel {
  readonly name:         string;
  readonly standing:     BoardBringUpGateStanding;
  readonly standingText: string;
}

/** "Review gates" with each gate the bring-up runs again, in run order. */
export interface BringUpGatesModel {
  readonly title: string;
  readonly gates: readonly BringUpGateModel[];
}

/** The block above "You must sign off" before the review starts, while the branch is brought up to date, or when that stalled. */
export type CodeApprovalBlockModel =
  | {
    readonly kind:          'choosing';
    readonly behindLine:    readonly ApprovalWordPart[] | null;
    readonly offersBringUp: boolean;
    readonly offersAsItIs:  boolean;
    /** "The Reviewer merges main into this branch and the review gates run again. Your review starts after that." */
    readonly bringUpLine:   string;
  }
  | {
    readonly kind:      'bringing-up';
    readonly workLine:  readonly ApprovalWordPart[];
    /** "Then the review gates run again."; `null` where the bring-up runs no gates, or where forge lists them. */
    readonly gatesLine: string | null;
    readonly gates:     BringUpGatesModel | null;
  }
  | {
    readonly kind:           'stalled';
    readonly title:          string;
    readonly body:           string;
    readonly offersRunAgain: boolean;
    readonly offersGoBack:   boolean;
    readonly gates:          BringUpGatesModel | null;
  };

/** Why a bring-up was abandoned, where the branch went back to, the commits taken off and the paths dropped. */
export interface AbandonedBringUpModel {
  readonly title:        string;
  readonly lines:        readonly (readonly ApprovalWordPart[])[];
  readonly droppedPaths: readonly string[];
}

/** One fact approving asks User to confirm, with its words. */
export interface CodeApprovalConfirmFact {
  readonly confirm: BoardCodeApprovalConfirm;
  readonly words:   readonly ApprovalWordPart[];
}

/** The footer while the review is under way. */
export interface CodeApprovalBarModel {
  /** "code-approval-notes-2.md". */
  readonly notesFileName: string;
  /** The facts the board shows now that approving asks to confirm; forge may name others when it refuses. */
  readonly confirmFacts:  readonly CodeApprovalConfirmFact[];
}

export interface CodeApprovalPageModel {
  readonly approvalName:    string;
  readonly phaseName:       string;
  /** "Review 2" from the second review on. */
  readonly reviewTag:       string | null;
  readonly tagText:         string;
  readonly tagTone:         'accent' | 'success' | 'error';
  /** User signed the code off; a move by hand past the approval goes on without it. */
  readonly codeIsSignedOff: boolean;
  readonly block:           CodeApprovalBlockModel | null;
  readonly abandoned:       AbandonedBringUpModel | null;
  readonly codeRow:         CodeRowModel;
  readonly mustSignOff:     readonly ApprovalEntryModel[];
  readonly signedCountText: string | null;
  readonly alsoAvailable:   readonly ApprovalFileRowModel[];
  readonly history:         readonly ApprovalHistoryEntryModel[];
  readonly signOffAll:      ApprovalPageModel['signOffAll'];
  readonly showMe:          ApprovalPageModel['showMe'];
  /** `null` before the review starts. */
  readonly approvalBar:     CodeApprovalBarModel | null;
}

/** A job's id and role, of a running job or an ended one: a bring-up or a fix at the merge has ended by the time User reviews. */
export type JobRoleDocument = Pick<BoardJobDocument, 'id' | 'role'>;

/** What the page reads beside the approval of the code: the approval's files, the jobs that bring up and commit, and the change as read. */
export interface CodeApprovalSurroundings extends ApprovalSurroundings {
  readonly approval:          BoardTicketApprovalDocument | null;
  readonly jobs:              readonly JobRoleDocument[];
  /** `null` while it is being read, or where its read failed. */
  readonly codeChange:        GaiaTicketCodeChangeDocument | null;
  /** Why the change could not be read through Gaia; `null` while it is read or being read. */
  readonly codeChangeFailure: string | null;
}

const BRING_UP_GATE_STANDING_WORDS: Readonly<Record<BoardBringUpGateStanding, string>> = {
  'waiting':    'Waiting',
  'running':    'Running',
  'passed':     'Passed',
  'failed':     'Failed',
  'cannot-run': 'Could not run',
};

const GATE_PHASE_WORDS: Readonly<Record<BoardGatePhase, string>> = { build: 'Build', review: 'Review', merge: 'Merge' };

const ABANDON_CAUSE_WORDS: Readonly<Record<BoardBringUpAbandonCause, string>> = {
  'red-past-its-count':      'its gates stayed red past their count',
  'cannot-resolve':          'its agent could not resolve the conflict with the main line',
  'review-as-it-was-before': 'you chose to review it as it was before',
  'stopped-by-user':         'you stopped it',
};

const AGENT_NAMES_OF_ROLES: Readonly<Record<string, string>> = { 'builder': 'The Builder', 'reviewer': 'The Reviewer', 're-reviewer': 'The Reviewer' };

const UNNAMED_AGENT = 'The agent';

/** Who brings the branch up to date and which gates run again after: a builder's the build's, every other agent's the review's. */
interface BringUpPlan {
  readonly agentName:  string;
  readonly rerunPhase: BoardGatePhase | null;
}

/** A running bring-up's own role decides, as forge gates it; before one runs, the reviewer where the Review phase is on, else the builder. */
function bringUpPlanOf(phases: BoardPipelinePhasesDocument | null, bringUpRole: string | null): BringUpPlan {
  const builderBringsUp = bringUpRole === null ? phases?.reviewPhase.enabled === false : bringUpRole === 'builder';
  if (builderBringsUp) return { agentName: 'The Builder', rerunPhase: phases?.buildPhase.buildGates.placedGateIds.length === 0 ? null : 'build' };
  return { agentName: 'The Reviewer', rerunPhase: phases?.reviewPhase.reviewGates.placedGateIds.length === 0 ? null : 'review' };
}

/** The gates forge lists for the bring-up, under their phase's name; `null` where it lists none. */
function bringUpGatesOf(bringUpGates: BoardBringUpGatesDocument | null): BringUpGatesModel | null {
  if (bringUpGates === null || bringUpGates.gates.length === 0) return null;
  return {
    title: `${GATE_PHASE_WORDS[bringUpGates.phase]} gates`,
    gates: bringUpGates.gates.map((gate) => ({ name: gate.name, standing: gate.standing, standingText: BRING_UP_GATE_STANDING_WORDS[gate.standing] })),
  };
}

function bringUpLineOf(plan: BringUpPlan, target: string): string {
  const gates = plan.rerunPhase === null ? '' : ` and the ${GATE_PHASE_WORDS[plan.rerunPhase].toLowerCase()} gates run again`;
  return `${plan.agentName} merges ${target} into this branch${gates}. Your review starts after that.`;
}

/** The gates that still stand while the branch is brought up to date: those before the phase that runs again. */
function gatesStandingDuringBringUpOf(plan: BringUpPlan, gates: BoardCodeGatesDocument): BoardCodeGatesDocument {
  switch (plan.rerunPhase) {
    case 'review':
      return { greenPhase: 'build', greenIsCurrent: null };
    case null:
      return gates;
    default:
      return { greenPhase: null, greenIsCurrent: null };
  }
}

function text(value: string): ApprovalWordPart {
  return { kind: 'text', text: value };
}

function mono(value: string): ApprovalWordPart {
  return { kind: 'mono', text: value };
}

function commitDigitsOf(commit: string): string {
  return commit.slice(0, SHOWN_COMMIT_DIGITS);
}

function countOf(count: number, one: string, many: string): string {
  return count === 1 ? `1 ${one}` : `${String(count)} ${many}`;
}

function lineCountOf(sign: '+' | '−', count: number | null): LineCountModel | null {
  return count === null ? null : { text: `${sign}${String(count)}`, isZero: count === 0 };
}

function lineTotalsTextOf(change: BoardCodeChangeDocument): string {
  const added = change.files.reduce((sum, file) => sum + (file.linesAdded ?? 0), 0);
  const removed = change.files.reduce((sum, file) => sum + (file.linesRemoved ?? 0), 0);
  return `+${String(added)} −${String(removed)}`;
}

function changeOf(change: BoardCodeChangeDocument, filesWords: string, makerNames: CommitMakerNames): CodeChangeModel {
  return {
    commitsTitle: countOf(change.commits.length, 'commit', 'commits'),
    commits:      change.commits.map((commit) => ({
      commitDigits: commitDigitsOf(commit.commit),
      subject:      commit.subject,
      madeByName:   Object.hasOwn(makerNames, commit.commit) ? makerNames[commit.commit] ?? commit.authorName : commit.authorName,
    })),
    filesTitle: `${countOf(change.files.length, 'file', 'files')} ${filesWords} ${lineTotalsTextOf(change)}`,
    files:      change.files.map((file) => ({ path: file.path, added: lineCountOf('+', file.linesAdded), removed: lineCountOf('−', file.linesRemoved) })),
  };
}

function changeCountsTextOf(change: BoardCodeChangeDocument): string {
  return `${countOf(change.commits.length, 'commit', 'commits')}, ${countOf(change.files.length, 'file', 'files')}`;
}

function agentNameOf(jobId: string | null, jobs: readonly JobRoleDocument[]): string {
  const role = jobs.find((job) => job.id === jobId)?.role ?? null;
  return role !== null && Object.hasOwn(AGENT_NAMES_OF_ROLES, role) ? AGENT_NAMES_OF_ROLES[role] ?? UNNAMED_AGENT : UNNAMED_AGENT;
}

function behindLineOf(summary: BoardCodeSummaryDocument | null): ApprovalWordPart[] | null {
  if (summary === null || summary.commitsBehind === null || summary.commitsBehind === 0) return null;
  return [text(`This branch is ${countOf(summary.commitsBehind, 'commit', 'commits')} behind `), mono(summary.target), text('.')];
}

function stallBodyOf(stall: BoardBringUpStallDocument | null, agentName: string): string {
  if (stall === null) return `${agentName} could not run, so the review has not started.`;
  const cause = stall.cause === null ? '' : ` (${stall.cause})`;
  return `${agentName} of ${stall.jobId} ended ${stall.outcome.replaceAll('-', ' ')}${cause}, so the review has not started.`;
}

function blockOf(codeApproval: BoardTicketCodeApprovalDocument, jobs: readonly JobRoleDocument[], plan: BringUpPlan): CodeApprovalBlockModel | null {
  const { stage, offers, summary } = codeApproval;
  const target = summary?.target ?? 'main';
  switch (stage) {
    case 'choosing':
      return {
        kind:          'choosing',
        behindLine:    behindLineOf(summary),
        offersBringUp: offers.includes('code-bring-up'),
        offersAsItIs:  offers.includes('code-review-as-it-is'),
        bringUpLine:   bringUpLineOf(plan, target),
      };
    case 'bringing-up': {
      const gates = bringUpGatesOf(codeApproval.bringUpGates);
      return {
        kind:      'bringing-up',
        workLine:  [text(`${agentNameOf(codeApproval.bringUpJobId, jobs)} is merging `), mono(target)],
        gatesLine: plan.rerunPhase === null || gates !== null ? null : `Then the ${GATE_PHASE_WORDS[plan.rerunPhase].toLowerCase()} gates run again.`,
        gates,
      };
    }
    case 'bring-up-stalled':
      return {
        kind:           'stalled',
        title:          'Could not bring up to date',
        body:           stallBodyOf(codeApproval.stall, agentNameOf(codeApproval.stall?.jobId ?? codeApproval.bringUpJobId, jobs)),
        offersRunAgain: offers.includes('code-bring-up'),
        offersGoBack:   offers.includes('code-bring-up-abandon'),
        gates:          bringUpGatesOf(codeApproval.bringUpGates),
      };
    default:
      return null;
  }
}

function abandonedOf(abandoned: BoardAbandonedBringUpDocument | null): AbandonedBringUpModel | null {
  if (abandoned === null) return null;
  const takenOff = abandoned.commitsTakenOff === 0
    ? []
    : [[text(`${countOf(abandoned.commitsTakenOff, 'commit', 'commits')} it made stay at `), mono(commitDigitsOf(abandoned.leftAt)), text(', off the branch.')]];
  return {
    title:        `Could not bring up to date: ${ABANDON_CAUSE_WORDS[abandoned.because]}.`,
    lines:        [[text('The branch went back to '), mono(commitDigitsOf(abandoned.resetTo)), text(', as it was before.')], ...takenOff],
    droppedPaths: abandoned.droppedPaths,
  };
}

function gateLinesOf(gates: BoardCodeGatesDocument, summary: BoardCodeSummaryDocument | null, reviewStart: string | null): ApprovalWordPart[][] {
  const { greenPhase } = gates;
  if (greenPhase === null) return [];
  const gatedAt = gates.greenIsCurrent === false && reviewStart !== null ? [text(' at '), mono(commitDigitsOf(reviewStart))] : [];
  if (summary?.commitsBehind === 0) {
    return [[text('Up to date with '), mono(summary.target), text(` · ${GATE_PHASE_WORDS[greenPhase].toLowerCase()} gates passed`), ...gatedAt]];
  }
  const passedPhases = greenPhase === 'review' ? (['build', 'review'] as const) : [greenPhase];
  return passedPhases.map((phase, index) => [text(`${GATE_PHASE_WORDS[phase]} gates passed`), ...(index === passedPhases.length - 1 ? gatedAt : [])]);
}

function askedAgainNoticeOf(askedAgain: BoardCodeAskedAgainDocument): string {
  if (askedAgain.because === 'changed-after-the-sign-off') return 'The code changed after you approved it, so it needs your approval again.';
  const size = askedAgain.changedLines === null || askedAgain.thresholdLines === null
    ? 'over this board\'s line limit'
    : `${String(askedAgain.changedLines)} lines, over this board's limit of ${String(askedAgain.thresholdLines)}`;
  return `Main changed after you approved. An agent's conflict fix at the merge is ${size}, so the code needs your approval again.`;
}

function diffOf(codeChange: GaiaTicketCodeChangeDocument | null, codeChangeFailure: string | null): CodeDiffModel | null {
  if (codeChangeFailure !== null) return { kind: 'not-read', sentence: codeChangeFailure };
  return codeChange === null ? null : CodeDiffModel.diffOf(codeChange);
}

function codeRowOf(
  codeApproval: BoardTicketCodeApprovalDocument,
  previousReview: number,
  plan: BringUpPlan,
  codeChange: GaiaTicketCodeChangeDocument | null,
  codeChangeFailure: string | null,
  makerNames: CommitMakerNames,
): CodeRowModel {
  const {
    summary, askedAgain, reviewStart, stage
  } = codeApproval;
  const branchCommit = summary?.branchCommit ?? null;
  const branchLine = summary === null ? [] : [[
    text('Branch '),
    mono(summary.branch),
    ...(branchCommit === null ? [] : [text(' · at '), mono(commitDigitsOf(branchCommit))]),
  ]];
  const change = summary?.change ?? null;
  const resolution = askedAgain?.resolution ?? null;
  const isBringingUp = stage === 'bringing-up';
  const gates = isBringingUp ? gatesStandingDuringBringUpOf(plan, codeApproval.gates) : codeApproval.gates;
  return {
    askedAgainNotice: askedAgain === null ? null : askedAgainNoticeOf(askedAgain),
    lines:            branchLine,
    gateLines:        gateLinesOf(gates, isBringingUp ? null : summary, reviewStart?.commit ?? null),
    signedLine:       askedAgain === null
      ? null
      : [text('Signed off at '), mono(commitDigitsOf(askedAgain.signedCommit)), text(` in review ${String(previousReview)} · changed since`)],
    resolution: resolution === null ? null : {
      foldLabel:        changeCountsTextOf(resolution),
      change:           changeOf(resolution, 'changed by the agent', makerNames),
      wholeChangeLabel: change === null ? null : `Show the whole change: ${changeCountsTextOf(change)}`,
    },
    change: change === null ? null : changeOf(change, 'changed', makerNames),
    diff:   diffOf(codeChange, codeChangeFailure),
  };
}

function uncommittedFactOf(paths: readonly string[]): CodeApprovalConfirmFact {
  const verb = paths.length === 1 ? 'is' : 'are';
  return {
    confirm: 'uncommitted-changes',
    words:   [
      text(`${countOf(paths.length, 'uncommitted change', 'uncommitted changes')} in forge's worktree of this ticket ${verb} not part of what is signed off: `),
      mono(paths.join(', ')),
    ],
  };
}

function notDescendingFactOf(commit: string, reviewStart: string): CodeApprovalConfirmFact {
  return {
    confirm: 'not-descending-from-the-review-start',
    words:   [text('The branch\'s commit '), mono(commitDigitsOf(commit)), text(' does not descend from '), mono(commitDigitsOf(reviewStart)), text(', where the review started.')],
  };
}

/** Uncommitted changes and a commit that does not descend from the review's start, as the board shows them now. */
function confirmFactsOf(summary: BoardCodeSummaryDocument | null, reviewStart: string | null): CodeApprovalConfirmFact[] {
  if (summary === null) return [];
  const paths = summary.uncommittedPaths ?? [];
  const descent = summary.descendsFromReviewStart === 'does-not-descend' && summary.branchCommit !== null && reviewStart !== null
    ? [notDescendingFactOf(summary.branchCommit, reviewStart)]
    : [];
  return [...(paths.length === 0 ? [] : [uncommittedFactOf(paths)]), ...descent];
}

/** The confirms a refusal of forge names in its facts: the paths it found uncommitted and a review start the commit does not descend from. */
function refusedFactsOf(fields: Readonly<Record<string, unknown>>): CodeApprovalConfirmFact[] {
  const { uncommittedPaths, reviewStart, commit } = fields;
  const paths = Array.isArray(uncommittedPaths) ? uncommittedPaths.filter((path): path is string => typeof path === 'string') : [];
  return [
    ...(paths.length === 0 ? [] : [uncommittedFactOf(paths)]),
    ...(typeof reviewStart === 'string' && typeof commit === 'string' ? [notDescendingFactOf(commit, reviewStart)] : []),
  ];
}

/** The paths going back from a stall drops, as forge's refusal names them. */
function refusedPathsOf(fields: Readonly<Record<string, unknown>>): string[] {
  const { paths } = fields;
  return Array.isArray(paths) ? paths.filter((path): path is string => typeof path === 'string') : [];
}

function tagOf(
  stage: BoardCodeApprovalStage,
  waitingSince: string | null,
  surroundings: CodeApprovalSurroundings,
  nextStop: string,
): Pick<CodeApprovalPageModel, 'tagText' | 'tagTone'> {
  switch (stage) {
    case 'bringing-up':
      return { tagText: 'Being brought up to date', tagTone: 'accent' };
    case 'bring-up-stalled':
      return { tagText: 'Could not bring up to date', tagTone: 'error' };
    case 'signed-off':
    case 'moved-by-hand':
      return { tagText: `Going on to ${nextStop}`, tagTone: 'success' };
    default: {
      const age = waitingSince === null ? null : ElapsedTimeUtil.ageSinceText(waitingSince, surroundings.now);
      return { tagText: `Waiting on you${age === null ? '' : ` · ${age}`}`, tagTone: 'accent' };
    }
  }
}

function notesLinesOf(codeApproval: BoardTicketCodeApprovalDocument, surroundings: CodeApprovalSurroundings): Record<string, readonly ApprovalWordPart[]> {
  return Object.fromEntries(codeApproval.earlierNotes.map((notes) => {
    const version = surroundings.artifacts.find((candidate) => candidate.fileName === notes.fileName)?.currentVersion?.version ?? '';
    return [notes.fileName, [
      text('Version '),
      mono(version.slice(0, SHOWN_VERSION_DIGITS)),
      text(` · written by you at review ${String(notes.review)}, ${TicketArtifactsModel.whenTextOf(notes.signedAt, surroundings)}`),
    ]];
  }));
}

/** The approvals of the code before this review, and the ask again after the last of them, beside the files' own entries. */
function codeHistoryEntriesOf(codeApproval: BoardTicketCodeApprovalDocument): StampedHistoryEntry[] {
  const approvals = codeApproval.earlierNotes.map((notes) => ({
    at:    notes.signedAt,
    entry: {
      key:   `code-approved:${String(notes.review)}`,
      title: [text('You approved the code')],
      line:  [text('At '), mono(commitDigitsOf(notes.signedCommit)), text(` · review ${String(notes.review)}`)],
    },
  }));
  const { askedAgain } = codeApproval;
  const lastApproval = codeApproval.earlierNotes.at(-1);
  if (askedAgain === null || lastApproval === undefined) return approvals;
  const cause = askedAgain.because === 'agent-change-at-the-merge' ? 'An agent changed the code at the merge' : 'The code changed after the sign-off';
  return [...approvals, {
    at:    lastApproval.signedAt,
    entry: { key: 'code-asked-again', title: [text('Asked again')], line: [text(`${cause}; new version `), mono(commitDigitsOf(askedAgain.putBeforeUser))] },
  }];
}

function pageModelOf(codeApproval: BoardTicketCodeApprovalDocument, surroundings: CodeApprovalSurroundings): CodeApprovalPageModel {
  const { pipeline, approval, jobs } = surroundings;
  const { stage, review, reviewStart } = codeApproval;
  const files = TicketApprovalModel.codeApprovalFilesOf(approval, notesLinesOf(codeApproval, surroundings), surroundings);
  const history = [...TicketApprovalModel.fileHistoryEntriesOf(APPROVE_THE_CODE, surroundings), ...codeHistoryEntriesOf(codeApproval)];
  const nextStop = pipeline?.mergePhase.airlockMerge.name ?? 'Airlock merge';
  const roleOfJob = (jobId: string | null): string | null => jobs.find((job) => job.id === jobId)?.role ?? null;
  const plan = bringUpPlanOf(pipeline, roleOfJob(codeApproval.bringUpJobId));
  const makerNames = CodeDiffModel.makerNamesOf(surroundings.codeChange, pipeline, roleOfJob);
  return {
    approvalName:    pipeline?.mergePhase.codeApproval.name ?? 'Approve the code',
    phaseName:       'Merge phase',
    reviewTag:       review >= FIRST_NUMBERED_REVIEW ? `Review ${String(review)}` : null,
    ...tagOf(stage, approval?.waitingSince ?? null, surroundings, nextStop),
    codeIsSignedOff: stage === 'signed-off',
    block:           blockOf(codeApproval, surroundings.jobs, plan),
    abandoned:       stage === 'in-review' ? abandonedOf(codeApproval.abandonedBringUp) : null,
    codeRow:         codeRowOf(codeApproval, review - 1, plan, surroundings.codeChange, surroundings.codeChangeFailure, makerNames),
    mustSignOff:     files.mustSignOff,
    signedCountText: files.signedCountText,
    alsoAvailable:   files.alsoAvailable,
    history:         TicketApprovalModel.historyInOrderOf(history, surroundings),
    signOffAll:      files.signOffAll,
    showMe:          files.showMe,
    approvalBar:     stage === 'in-review'
      ? { notesFileName: `code-approval-notes-${String(review)}.md`, confirmFacts: confirmFactsOf(codeApproval.summary, reviewStart?.commit ?? null) }
      : null,
  };
}

export const CodeApprovalModel = Object.freeze({ pageModelOf, refusedFactsOf, refusedPathsOf });
