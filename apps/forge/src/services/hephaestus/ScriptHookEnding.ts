/**
 * How a run of a script hook ended: its exit status is its verdict, 0 yes and any other no; a bound that stopped it, a line that never ran
 * or was lost, and an expected file still missing or too large once its folder was handed over are "could not run".
 */
import type { ChildEnd }                               from '../../domain/talos/ChildRecord.ts';
import type { DeliversEntry }                          from '../../domain/tracker-model/@types/Pipeline.ts';
import type { TicketRecord }                           from '../../domain/tracker-model/@types/TicketRecord.ts';
import { ExpectedArtifactsUtil, type RunEndShortfall } from '../../domain/tracker-model/utils/ExpectedArtifactsUtil.ts';
import type { ScriptHookVerdict }                      from './@types/ScriptHookRun.ts';
import { JobArtifactFolder }                           from './JobArtifactFolder.ts';

const EXIT_STATUS_OF_YES = 0;

/** Only a program that exited by itself delivered what its folder holds; a stopped one leaves a part of its work. */
function handsOverAt(end: ChildEnd | 'lost'): boolean {
  return end !== 'lost' && end.reason === 'exited';
}

/** What the hook's Delivers still expect of its row once its folder was handed over, with the folder's files larger than forge stores. */
function shortfallOf(delivers: readonly DeliversEntry[], recordAfterHandOver: Readonly<TicketRecord> | null, hookRowId: string, deliveriesFolder: string): RunEndShortfall {
  return ExpectedArtifactsUtil.shortfallAtRunEndOf(delivers, recordAfterHandOver, hookRowId, JobArtifactFolder.tooLargeFileNamesIn(deliveriesFolder));
}

/** A shortfall outweighs the exit status: a program that crashed before it wrote what it delivers never reached its answer. */
function verdictOf(end: ChildEnd | 'lost', shortfall: RunEndShortfall): ScriptHookVerdict {
  if (end === 'lost') return { verdict: 'could-not-run', failure: { cause: 'line-lost' } };
  switch (end.reason) {
    case 'time-bound':
      return { verdict: 'could-not-run', failure: { cause: 'time-bound', runMilliseconds: end.runMilliseconds } };
    case 'spawn-failed':
      return { verdict: 'could-not-run', failure: { cause: 'spawn-failed', detail: end.detail } };
    case 'signalled':
    case 'lease-ended':
    case 'paused':
      return { verdict: 'could-not-run', failure: { cause: 'stopped', endReason: end.reason, signal: end.signal } };
    case 'exited':
      break;
  }
  if (!ExpectedArtifactsUtil.shortfallIsNone(shortfall)) {
    return { verdict: 'could-not-run', failure: { cause: 'delivery-short', missing: shortfall.missing, tooLarge: shortfall.tooLarge } };
  }
  if (end.exitCode === EXIT_STATUS_OF_YES) return { verdict: 'yes' };
  if (end.exitCode === null) return { verdict: 'could-not-run', failure: { cause: 'stopped', endReason: 'signalled', signal: end.signal } };
  return { verdict: 'no', exitCode: end.exitCode };
}

export const ScriptHookEnding = Object.freeze({ handsOverAt, shortfallOf, verdictOf });
