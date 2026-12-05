/**
 * What a verified and gated review pass leads to, computed by code: its rework, its record, the round verdict, and the move it makes: a
 * review that does not hold back to its own reviewer, a fresh reviewer, a waiver for User, or the merge queue through the hook point after
 * the review. Nothing merges into the ticket's branch unasked, and nothing is written into the ticket but a granted waiver.
 */
import { join } from 'node:path';

import type { WaiverProposalsProblem }         from '../../adapters/waiver-proposals/@types/WaiverProposalsProblem.ts';
import { WaiverProposalsIngestion }            from '../../adapters/waiver-proposals/WaiverProposalsIngestion.ts';
import { createWaiverProposalsWriter }         from '../../adapters/waiver-proposals/WaiverProposalsWriter.ts';
import type { Job }                            from '../../domain/tracker-model/@types/Job.ts';
import type { LogRecord }                      from '../../domain/tracker-model/@types/LogRecord.ts';
import type { AppliedPipeline }                from '../../domain/tracker-model/@types/Pipeline.ts';
import type { DecisionDraft, DecisionWording } from '../../domain/tracker-model/@types/PlaybookStep.ts';
import type { ReviewClaim, ReviewFinding }     from '../../domain/tracker-model/@types/ReviewRecord.ts';
import type { RoundLimits }                    from '../../domain/tracker-model/@types/ReviewRound.ts';
import type { Board }                          from '../../domain/tracker-model/Board.ts';
import { REVIEWED_WITHOUT_THE_CODE_CAUSE }     from '../../domain/tracker-model/constants/JobStates.ts';
import { JobAgentStepUtil }                    from '../../domain/tracker-model/utils/JobAgentStepUtil.ts';
import { RoundVerdictUtil }                    from '../../domain/tracker-model/utils/RoundVerdictUtil.ts';
import { readChangeSize, readCommitsDiff }     from '../../lib/git/BranchDiffs.ts';
import { GitProcess }                          from '../../lib/git/GitProcess.ts';
import { GitWorktrees }                        from '../../lib/git/GitWorktrees.ts';
import { ReworkCountUtil }                     from '../../shared/rework/utils/ReworkCountUtil.ts';
import { CustomsReportChecks }                 from './CustomsReportChecks.ts';

export interface ReviewPassRequest {
  board:             Board;
  at:                string;
  job:               Readonly<Job>;
  /** Verified: it holds the reviewer report schema and its `headCommit` is the worktree's HEAD. */
  report:            unknown;
  worktreePath:      string;
  reviewStartCommit: string;
  /** The worktree HEAD's tree the gates just passed: the ticket is queued only while its row's green is current on it. */
  headTree:          string;
  /** The hephaestus-written folder of the job, where its waiver proposals wait for User's answer. */
  jobFolder:         string;
  /** The fallback thresholds: the board's pipeline sets the rework threshold (`RoundVerdictUtil.roundLimitsOf`). */
  limits:            RoundLimits;
  decisionWordingOf: (draft: DecisionDraft) => DecisionWording;
}

export type ReviewPassMove = 'fixer' | 'fresh-reviewer' | 'waiver' | 'merge-queued';

export interface ReviewPassOutcome {
  move:          ReviewPassMove;
  reworkedLines: number;
  headCommit:    string;
  logged:        LogRecord[];
}

/** The answer that refuses a waiver; any other grants it. */
export const WAIVER_REFUSAL_ANSWER = 'refuse';

const WAIVER_PROPOSALS_FILE = 'waiver-proposals.json';

const NO_CHANGES_SUBJECT = (round: number, ticketId: string): string => `Review round ${round} of #${ticketId}: no changes`;

function ticketIdOf(job: Readonly<Job>): string {
  return job.ticketIds[0] ?? '';
}

function listOf(report: unknown, field: string): Record<string, unknown>[] {
  const value = typeof report === 'object' && report !== null && Object.hasOwn(report, field) ? (report as Record<string, unknown>)[field] : undefined;
  return Array.isArray(value) ? value.filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null) : [];
}

function textOf(report: unknown, field: string): string {
  const value = typeof report === 'object' && report !== null && Object.hasOwn(report, field) ? (report as Record<string, unknown>)[field] : undefined;
  return typeof value === 'string' ? value : '';
}

/** Code lines only, as a rework count counts them; a range git cannot read as plain commits counts nothing. */
function reworkedCodeLinesOf(worktreePath: string, reviewStartCommit: string, headCommit: string): number {
  const reading = readCommitsDiff(worktreePath, reviewStartCommit, headCommit);
  if (reading.verdict !== 'read') return 0;
  const files = ReworkCountUtil.readDiff(reading.diffText).map((file) => ReworkCountUtil.reworkOfFile(file));
  return ReworkCountUtil.partReworkOf(ReworkCountUtil.combineFileReworks([files])).reworkedCodeLines;
}

/** A review that changed nothing still leaves its round on the branch, committed by code. */
function commitNoChanges(worktreePath: string, round: number, ticketId: string): string | null {
  const ceilingDirectory = GitWorktrees.ceilingOf(worktreePath);
  const commitArguments = ['commit', '--allow-empty', '--no-verify', '-q', '-m', NO_CHANGES_SUBJECT(round, ticketId)];
  const committed = GitProcess.run(worktreePath, commitArguments, 'hooks-off', undefined, ceilingDirectory);
  return GitProcess.succeeded(committed) ? GitProcess.resolvedCommitOf(worktreePath, 'HEAD', ceilingDirectory) : null;
}

function claimsOf(report: unknown): ReviewClaim[] {
  return listOf(report, 'claims').map((claim) => ({ item: String(claim['item']).trim(), result: claim['result'] as ReviewClaim['result'] }));
}

/** A filed finding stores the ticket it filed; one named by its request id alone resolves through the ticket this job filed for it. */
function findingsOf(report: unknown, filedTicketIdOfRequest: (requestId: string) => string): ReviewFinding[] {
  return listOf(report, 'findings').map((finding) => {
    const description = {
      class:    finding['class'],
      severity: finding['severity'],
      file:     String(finding['file']),
      summary:  String(finding['summary']),
      evidence: finding['evidence'],
    } as Omit<ReviewFinding, 'outcome' | 'commit' | 'filedTicketId'>;
    if (finding['outcome'] === 'fixed') return { ...description, outcome: 'fixed', commit: String(finding['commit']) };
    const filedTicketId = typeof finding['filedTicketId'] === 'string' ? finding['filedTicketId'] : filedTicketIdOfRequest(String(finding['hatchRequestId']));
    return { ...description, outcome: 'filed', filedTicketId };
  });
}

function filedTicketIdResolver(records: readonly LogRecord[], jobId: string): (requestId: string) => string {
  return (requestId) => CustomsReportChecks.ticketIdFiledByRequest(records, jobId, requestId) ?? requestId;
}

/** The ticket's earlier rounds as the round verdict reads them: every review recorded on the board for it. */
function recordedRoundsOf(board: Board, job: Readonly<Job>): { round: number; findings: { class: string; file: string }[] }[] {
  const ticketId = ticketIdOf(job);
  return board.logRecordsSoFar().flatMap((record) => (record.kind === 'review-recorded' && record.ticketId === ticketId
    ? [{ round: record.fields.round, findings: record.fields.findings.map((finding) => ({ class: finding.class, file: finding.file })) }]
    : []));
}

function waiverProposalsPathOf(jobFolder: string): string {
  return join(jobFolder, WAIVER_PROPOSALS_FILE);
}

/** The step the review ran as has "A snapshot of the code" off, in the pipeline its ticket runs on. */
function reviewerHadNoCode(board: Board, job: Readonly<Job>): boolean {
  return JobAgentStepUtil.reviewIsWithoutTheCode(board.ticketPipelineViewOfJob(job), job);
}

/**
 * A reviewer without the code makes no fix: its review that does not hold ends, and the ticket goes back in progress, so the builder's
 * session is resumed with the review's findings, as the agent with the most recent knowledge of the code.
 */
function returnToTheBuilder(board: Board, job: Readonly<Job>, headCommit: string | null, at: string): LogRecord[] {
  const commit = headCommit === null ? {} : { commit: headCommit };
  return [
    ...board.endJob(job.id, { outcome: 'does-not-hold', ...commit, cause: REVIEWED_WITHOUT_THE_CODE_CAUSE }, at).logged,
    ...board.moveTicket(ticketIdOf(job), 'in-progress', { checksLegality: true }, at).logged,
  ];
}

/** In the hold after the reviewer's gate passed. */
function settleReviewPass(request: ReviewPassRequest): ReviewPassOutcome {
  const {
    board, at, job, report, worktreePath, reviewStartCommit
  } = request;
  const ticketId = ticketIdOf(job);
  const round = job.attempt;
  const logged: LogRecord[] = [];
  const reportedHead = textOf(report, 'headCommit');
  const headCommit = reportedHead === reviewStartCommit ? commitNoChanges(worktreePath, round, ticketId) ?? reportedHead : reportedHead;
  const reworkedLines = reworkedCodeLinesOf(worktreePath, reviewStartCommit, headCommit);
  const records = board.logRecordsSoFar();
  const claims = claimsOf(report);
  const findings = findingsOf(report, filedTicketIdResolver(records, job.id));

  const failed = claims.some((claim) => claim.result === 'does-not-hold');
  const proposals = listOf(report, 'claims')
    .filter((claim) => claim['result'] === 'waiver-proposed')
    .map((claim) => ({ item: String(claim['item']).trim(), reason: String(claim['note'] ?? '').trim() }));
  const roundLimits = RoundVerdictUtil.roundLimitsOf(board.appliedPipeline(), request.limits);
  const verdict = failed ? null : RoundVerdictUtil.nextRoundVerdictOf(recordedRoundsOf(board, job), { round, findings, reworkedLines }, roundLimits);
  const move: ReviewPassMove = failed ? 'fixer' : verdict?.granted === true ? 'fresh-reviewer' : proposals.length > 0 ? 'waiver' : 'merge-queued';
  const recordedVerdict = {
    'fixer': 'does-not-hold', 'fresh-reviewer': 'round-requested', 'waiver': 'not-released', 'merge-queued': 'released'
  } as const;
  const changeSize = readChangeSize(worktreePath, job.target ?? reviewStartCommit, reviewStartCommit);
  const builderChange = changeSize.verdict === 'read' ? changeSize : { changedFiles: 0, insertions: 0, deletions: 0 };
  if (!board.inProgressReviewOfIds().includes(ticketId)) logged.push(...board.startReviewBar(ticketId, { round, owner: job.id }, at).logged);
  logged.push(...board.recordReview(ticketId, {
    verdict:                 recordedVerdict[move],
    reviewStartCommit,
    fixReworkedCodeLines:    reworkedLines,
    rebaseReworkedCodeLines: 0,
    totalReworkedCodeLines:  reworkedLines,
    builderChangedFiles:     builderChange.changedFiles,
    builderInsertions:       builderChange.insertions,
    builderDeletions:        builderChange.deletions,
    claims,
    findings,
  }, at).logged);

  const withoutTheCode = reviewerHadNoCode(board, job) ? { cause: REVIEWED_WITHOUT_THE_CODE_CAUSE } : {};
  switch (move) {
    // The ticket stays in review: its next review job carries on this reviewer's session to fix its own findings.
    case 'fixer':
      if (reviewerHadNoCode(board, job)) {
        logged.push(...returnToTheBuilder(board, job, headCommit, at));
        break;
      }
      logged.push(...board.endJob(job.id, { outcome: 'does-not-hold', commit: headCommit }, at).logged);
      break;
    case 'fresh-reviewer':
      logged.push(...board.endJob(job.id, { outcome: 'round-granted', commit: headCommit, ...withoutTheCode }, at).logged);
      break;
    case 'waiver': {
      createWaiverProposalsWriter(waiverProposalsPathOf(request.jobFolder)).write(proposals);
      board.setTicketMergeQueued(ticketId, false, at);
      const draft: DecisionDraft = { kind: 'waiver', ticketIds: [ticketId], jobId: job.id };
      logged.push(...board.openDecision({
        ...draft, askedBy: 'reviewer', requestId: null, ...request.decisionWordingOf(draft)
      }, at).logged);
      logged.push(...board.moveJob(job.id, 'awaiting-answer', at).logged);
      break;
    }
    case 'merge-queued': {
      logged.push(...board.endJob(job.id, { outcome: 'reviewed', commit: headCommit, ...withoutTheCode }, at).logged);
      // The queue is the exit of the hook point after the review. A gate run that read a pipeline changed since leaves a green that is not
      // current: the ticket waits unqueued for its next review.
      const handedOver = { commit: headCommit, tree: request.headTree, target: job.target ?? '' };
      logged.push(...board.enterHookPoint(ticketId, { hookPoint: 'after-the-review', entry: 'reviewed', handedOver }, at).logged);
      break;
    }
  }
  return {
    move, reworkedLines, headCommit, logged
  };
}


/** What acting on a waiver answer did: its records, or the stored proposals a grant needed that could not be read, on which it did nothing. */
export type WaiverAnswerOutcome =
  | { verdict: 'acted'; logged: LogRecord[] }
  | { verdict: 'proposals-unreadable'; proposalsPath: string; problem: WaiverProposalsProblem };

/**
 * Acts on User's answer to the `waiver` decision: a grant writes each proposed item waived and queues the ticket while its green is current
 * on `headTree`; a refusal, or a grant with missing proposals, ends the pass as one that does not hold, which its reviewer fixes; a grant
 * with unreadable proposals leaves the job waiting, for its caller to open that file's incident.
 */
function actOnWaiverAnswer(
  board: Board, jobId: string, answers: readonly string[], jobFolder: string, headTree: string | null, at: string
): WaiverAnswerOutcome {
  const job = board.jobById(jobId);
  if (job === undefined) return { verdict: 'acted', logged: [] };
  const ticketId = ticketIdOf(job);
  const logged: LogRecord[] = [];
  const endAsFailedPass = (cause: string): WaiverAnswerOutcome => {
    logged.push(...board.endJob(job.id, { outcome: 'does-not-hold', cause }, at).logged);
    return { verdict: 'acted', logged };
  };
  const refused = answers.some((answer) => answer.trim().toLowerCase().startsWith(WAIVER_REFUSAL_ANSWER));
  if (refused && reviewerHadNoCode(board, job)) return { verdict: 'acted', logged: returnToTheBuilder(board, job, null, at) };
  if (refused) return endAsFailedPass('waiver-refused');
  const proposalsPath = waiverProposalsPathOf(jobFolder);
  const reading = new WaiverProposalsIngestion(proposalsPath).read();
  if (reading.verdict === 'unreadable') return { verdict: 'proposals-unreadable', proposalsPath, problem: reading.problem };
  if (reading.verdict === 'absent') return endAsFailedPass('waiver-proposals-unreadable');
  const reviewRound = reviewRoundOfTheNewestRecord(board, ticketId);
  for (const proposal of reading.proposals) {
    const acceptanceItem = Number(proposal.item.replace(ACCEPTANCE_ITEM_PREFIX, ''));
    if (Number.isInteger(acceptanceItem) && acceptanceItem >= 1) board.grantTicketWaiver({
      ticketId, acceptanceItem, reason: proposal.reason, reviewRound
    }, at);
  }
  logged.push(...board.endJob(job.id, { outcome: 'reviewed', ...(reviewerHadNoCode(board, job) ? { cause: REVIEWED_WITHOUT_THE_CODE_CAUSE } : {}) }, at).logged);
  // The answer's hold reads the tree alone, so the commit handed over is not known here.
  const handedOver = { commit: null, tree: headTree, target: job.target ?? '' };
  logged.push(...board.enterHookPoint(ticketId, { hookPoint: 'after-the-review', entry: 'reviewed', handedOver }, at).logged);
  return { verdict: 'acted', logged };
}

const ACCEPTANCE_ITEM_PREFIX = 'A';

/** The round of the ticket's newest review record, which proposed the waiver; the first round where none is recorded. */
function reviewRoundOfTheNewestRecord(board: Board, ticketId: string): number {
  const newest = board.logRecordsSoFar().findLast((record) => record.kind === 'review-recorded' && record.ticketId === ticketId);
  return newest?.kind === 'review-recorded' ? newest.fields.round : 1;
}

/** A failed pass takes no round verdict, and a granted one is converging: neither was refused another round. */
const VERDICTS_TAKING_NO_REFUSED_ROUND: readonly string[] = ['round-requested', 'does-not-hold'];

type ReviewRecordedRecord = Extract<LogRecord, { kind: 'review-recorded' }>;

/**
 * The tickets whose newest review reworked past the threshold yet was refused another round: the findings are not converging. Each newest
 * review is measured against the threshold of the pipeline's review; a review with no re-review grants no round, so no ticket of it is
 * refused one.
 */
function nonConvergingTicketIdsOf(records: readonly LogRecord[], pipeline: Readonly<AppliedPipeline> | null, fallbackLimits: RoundLimits): string[] {
  const thresholdLines = RoundVerdictUtil.roundLimitsOf(pipeline, fallbackLimits).REWORK_ROUND_THRESHOLD_LINES;
  const newestByTicketId = new Map<string, ReviewRecordedRecord>();
  for (const record of records) {
    if (record.kind === 'review-recorded') newestByTicketId.set(record.ticketId, record);
    if (record.kind === 'ticket-delivered' || record.kind === 'ticket-abandoned') newestByTicketId.delete(record.ticketId);
  }
  return [...newestByTicketId.values()]
    .filter((record) => thresholdLines !== null && record.fields.totalReworkedCodeLines > thresholdLines
      && !VERDICTS_TAKING_NO_REFUSED_ROUND.includes(record.fields.verdict))
    .map((record) => record.ticketId)
    .sort();
}

export const ReviewOutcome = Object.freeze({
  settleReviewPass,
  actOnWaiverAnswer,
  nonConvergingTicketIdsOf,
});
