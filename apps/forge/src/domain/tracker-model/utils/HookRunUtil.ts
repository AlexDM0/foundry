/**
 * A hook's runs at a ticket's hook point as a log reading: the version of what the hook reads, where its newest run of that version stands,
 * and how many times its no returned the work. Pure, so a restart reads the same.
 */
import type { HandedOverCode, HookPointName } from '../@types/HookPoint.ts';
import type { LogRecord }                     from '../@types/LogRecord.ts';
import type {
  ContextEntry,
  Hook,
  HookId,
  WhenItSaysNo
} from '../@types/Pipeline.ts';
import type { TicketRecord }    from '../@types/TicketRecord.ts';
import { ArtifactStepUtil }     from './ArtifactStepUtil.ts';
import { DeliversMatchingUtil } from './DeliversMatchingUtil.ts';

/**
 * Where a hook stands at the ticket's present wait: due to run, running, passed, or stopped on a blocking no or a run that could not run.
 * A no that does not block passes, and so does a run that could not run of a hook that neither blocks nor delivers.
 */
export type HookRunStanding =
  | { standing: 'due' }
  | { standing: 'running'; jobId: string }
  | { standing: 'passed' }
  | { standing: 'said-no'; jobId: string; findings: readonly string[] }
  | { standing: 'could-not-run'; jobId: string; cause: string | null };

export interface HookRunReading {
  ticketId:     string;
  hook:         Readonly<Hook>;
  hookPoint:    HookPointName;
  /** The version of what the hook reads now; `null` for a hook that reads nothing of the ticket. */
  readsVersion: string | null;
  logRecords:   readonly LogRecord[];
}

/** What stands for the code of a hook that reads code where neither a commit nor a tree was handed over, so its version still names the code. */
const NO_CODE = 'none';

/** What stands for the version of a file a hook reads that the ticket does not hold yet. */
const NO_FILE = 'none';

function readEntriesOf(hook: Readonly<Hook>): readonly ContextEntry[] {
  return hook.workDoneBy === 'agent' ? hook.context : hook.reads;
}

function hookBlocks(hook: Readonly<Hook>): boolean {
  return hook.whenItSaysNo.kind !== 'never-blocks';
}

/** A no returns the work where its hook point lets it: after the ticket a no only halts for User, and after the merge no hook blocks. */
function noReturnsTheWorkAt(hookPoint: HookPointName, whenItSaysNo: WhenItSaysNo): boolean {
  return whenItSaysNo.kind === 'returns-the-work' && hookPoint !== 'after-the-ticket' && hookPoint !== 'after-the-merge';
}

/** A hook that neither blocks nor delivers is only recorded when it could not run, and the flow goes on. */
function couldNotRunPassesOn(hook: Readonly<Hook>): boolean {
  return !hookBlocks(hook) && hook.delivers.length === 0;
}

/** The code handed over as a version names it: the commit, else the green tree that Approve the code hands over without one. */
function codeVersionOf(handedOver: Readonly<HandedOverCode> | null): string {
  const commit = handedOver?.commit ?? null;
  const tree = handedOver?.tree ?? null;
  if (commit !== null) return `code ${commit}`;
  return tree === null ? `code ${NO_CODE}` : `code tree ${tree}`;
}

/**
 * The version of what a hook reads: each delivered file it names, at the version the ticket's record holds now, and the code handed over
 * when it reads code. `null` for a hook that reads nothing of the ticket, which runs once for each pass through its hook point; the
 * constitution is read at the main line and is no file of the ticket.
 */
function readsVersionOf(hook: Readonly<Hook>, handedOver: Readonly<HandedOverCode> | null, record: Readonly<TicketRecord> | null): string | null {
  const parts: string[] = [];
  if (hook.codeAccess !== 'none') parts.push(codeVersionOf(handedOver));
  const recordFileNames = record === null ? [] : [...new Set(record.entries.flatMap((entry) => (entry.entry === 'artifact-version' ? [entry.fileName] : [])))];
  for (const entry of readEntriesOf(hook)) {
    if (entry.kind !== 'delivered-file') continue;
    const matching = recordFileNames.filter((fileName) => DeliversMatchingUtil.patternMatches(entry.fileName, fileName));
    const versions = matching.flatMap((fileName) => {
      const current = record === null ? null : ArtifactStepUtil.currentVersionOf(record, fileName);
      return current === null ? [] : [`${current.fileName} ${current.version}`];
    });
    parts.push(...(versions.length === 0 ? [`${entry.fileName} ${NO_FILE}`] : versions));
  }
  return parts.length === 0 ? null : [...new Set(parts)].toSorted().join('\n');
}

function endedStandingOf(hook: Readonly<Hook>, ended: Extract<LogRecord, { kind: 'job-ended' }>): HookRunStanding {
  const { outcome } = ended.fields;
  if (outcome === 'said-yes') return { standing: 'passed' };
  if (outcome === 'said-no') return hookBlocks(hook) ? { standing: 'said-no', jobId: ended.jobId, findings: ended.fields.findings ?? [] } : { standing: 'passed' };
  // Any other end of a hook's run reached no verdict, which is a run that could not run.
  return couldNotRunPassesOn(hook) ? { standing: 'passed' } : { standing: 'could-not-run', jobId: ended.jobId, cause: ended.fields.cause ?? null };
}

/**
 * The newest event of the hook at its present version decides: a run's launch or end, User's run again, User's move past. A hook that
 * reads something counts every event of the same version, from any earlier wait too; one that reads nothing only those of this wait.
 */
function standingOf(reading: HookRunReading): HookRunStanding {
  const {
    ticketId, hook, logRecords, readsVersion
  } = reading;
  const waitEnteredAt = logRecords.findLastIndex((record) => record.kind === 'hook-point-entered' && record.ticketId === ticketId && record.fields.hookPoint === reading.hookPoint);
  const countsNow = (index: number, version: string | null): boolean => (readsVersion === null ? index > waitEnteredAt : version === readsVersion);
  const countedRunIds = new Set<string>();
  let standing: HookRunStanding = { standing: 'due' };
  for (const [index, record] of logRecords.entries()) {
    if (record.kind === 'job-launched' && record.fields.hookId === hook.hookId && record.fields.ticketIds[0] === ticketId) {
      if (!countsNow(index, record.fields.readsVersion ?? null)) continue;
      countedRunIds.add(record.jobId);
      standing = { standing: 'running', jobId: record.jobId };
    }
    if (record.kind === 'job-ended' && countedRunIds.has(record.jobId)) standing = endedStandingOf(hook, record);
    const byHand = (record.kind === 'hook-run-again-asked' || record.kind === 'hook-moved-past') && record.ticketId === ticketId && record.fields.hookId === hook.hookId;
    if (!byHand || !countsNow(index, record.fields.readsVersion ?? null)) continue;
    standing = record.kind === 'hook-moved-past' ? { standing: 'passed' } : { standing: 'due' };
  }
  return standing;
}

/** The times the hook's no returned the ticket's work since User last unheld it, which gives its count back. */
function returnsSoFarOf(logRecords: readonly LogRecord[], ticketId: string, hookId: HookId): number {
  let returns = 0;
  for (const record of logRecords) {
    if (record.kind === 'ticket-unheld' && record.ticketId === ticketId) returns = 0;
    if (record.kind === 'hook-point-left' && record.ticketId === ticketId && record.fields.how === 'returned' && record.fields.hookId === hookId) returns += 1;
  }
  return returns;
}

/** The runs of the hook launched on the ticket so far, which number its next run. */
function runsLaunchedOf(logRecords: readonly LogRecord[], ticketId: string, hookId: HookId): number {
  return logRecords.filter((record) => record.kind === 'job-launched' && record.fields.hookId === hookId && record.fields.ticketIds[0] === ticketId).length;
}

export const HookRunUtil = Object.freeze({
  couldNotRunPassesOn,
  hookBlocks,
  noReturnsTheWorkAt,
  readsVersionOf,
  returnsSoFarOf,
  runsLaunchedOf,
  standingOf,
});
