/**
 * Hephaestus's side of a product-owner intake: the session's confinement (skills on, web fetches and searches
 * only, shell commands with no domain), what its first message is filled from and the pictures it carries, and the end of a closed intake.
 */

import type { Job, PictureReference } from '../../domain/tracker-model/@types/Job.ts';
import type { Board }                 from '../../domain/tracker-model/Board.ts';
import type { AgentAdapter }          from '../../lib/agent-launch/AgentAdapter.ts';
import type { WorkerProfile }         from '../../lib/agent-launch/WorkerProfile.ts';
import { PRODUCT_NAMES }              from '../../shared/constants/ProductNames.ts';
import type { ChildLiveness }         from './BoardChildren.ts';

export const PRODUCT_OWNER_KIND = 'product-owner';


/** What a product owner's first message is filled from; a fresh session after a replaced one also gets its drafts and answers. */
export interface IntakeFacts {
  text:           string;
  /** The line that runs the product-owner instruction bundle on User's request, as the session's agent words it. */
  firstLine:      string;
  drafts:         readonly { id: string; title: string }[];
  carriedAnswers: readonly Readonly<Record<string, string>>[];
}

function isIntakeJob(job: Readonly<Job>): boolean {
  return job.kind === PRODUCT_OWNER_KIND;
}

/** Writes only its session folder and its Hatch folder; the slash command loads the product-owner skill, so skills stay on. */
function productOwnerProfileOf(sessionProfile: WorkerProfile): WorkerProfile {
  return {
    ...sessionProfile, shellNetworkDomains: [], webNetworkDomains: 'any', askUser: true, skills: true, networkDomainGuard: null
  };
}

function intakeFactsOf(board: Board, job: Readonly<Job>, agentAdapter: Pick<AgentAdapter, 'instructionBundleLineOf'>): IntakeFacts | null {
  if (!isIntakeJob(job)) return null;
  const freshAfterReplacement = job.parentJobId !== null;
  const text = job.intake?.text ?? '';
  return {
    text,
    firstLine:      agentAdapter.instructionBundleLineOf(PRODUCT_NAMES.PRODUCT_OWNER_SKILL, text),
    drafts:         freshAfterReplacement ? board.draftsFiledByIntakeOf(job.id).map((ticket) => ({ id: ticket.frontmatter.id, title: ticket.frontmatter.title })) : [],
    carriedAnswers: job.intake?.carriedAnswers ?? [],
  };
}

/** A product owner's first message carries the pictures of User's request, a fresh session after a replaced one too; no other job's does. */
function firstMessagePicturesOf(job: Readonly<Job>): readonly PictureReference[] {
  return isIntakeJob(job) ? job.intake?.pictures ?? [] : [];
}

/**
 * A product owner whose input was closed, by `intake close` or `job stop`, ends `closed` once no child of it is live, a child that never
 * started included.
 */
function endClosedIntakes(board: Board, livenessOf: (job: Readonly<Job>) => ChildLiveness, at: string): void {
  for (const job of board.jobs().filter((candidate) => isIntakeJob(candidate) && candidate.state === 'stopping')) {
    if (livenessOf(job).verdict === 'live') continue;
    board.endIntakeJob(job.id, at);
  }
}

export const IntakeSessions = Object.freeze({
  isIntakeJob, productOwnerProfileOf, intakeFactsOf, firstMessagePicturesOf, endClosedIntakes
});
