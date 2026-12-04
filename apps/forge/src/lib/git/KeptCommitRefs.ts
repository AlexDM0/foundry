/**
 * Refs that keep commits reachable once their branch is gone: made, listed and dropped under one prefix, each change in one transaction of
 * `git update-ref --stdin`. Which prefix, and that it lies outside `refs/heads/` and `refs/tags/` so no ordinary push or fetch moves it, is
 * the caller's.
 */
import type { GitRunFailure } from './@types/GitProblem.ts';
import { GitProcess }         from './GitProcess.ts';

export interface KeptRef {
  refName: string;
  commit:  string;
}

export type KeepOutcome = { verdict: 'kept' } | { verdict: 'git-failed'; problem: GitRunFailure };

export type KeptRefsReading = { verdict: 'read'; keptRefs: KeptRef[] } | { verdict: 'git-failed'; problem: GitRunFailure };

export type DropOutcome = { verdict: 'dropped'; droppedRefs: KeptRef[] } | { verdict: 'git-failed'; problem: GitRunFailure };

const UPDATE_FROM_STANDARD_INPUT = ['update-ref', '--stdin'];

const FIELD_SEPARATOR = '\0';

/** git matches a pattern without its last slash from the start up to a slash, so `.../3` never lists `.../30/`. */
function patternOf(refPrefix: string): string {
  return refPrefix.endsWith('/') ? refPrefix.slice(0, -1) : refPrefix;
}

/** One transaction: every ref is made or none, and a ref already at its commit is left as it is; git refuses a ref named twice in one. */
function keepCommits(repositoryDirectory: string, keptRefs: readonly KeptRef[]): KeepOutcome {
  if (keptRefs.length === 0) return { verdict: 'kept' };
  const onceEach = [...new Map(keptRefs.map((keptRef) => [keptRef.refName, keptRef])).values()];
  const commands = onceEach.map((keptRef) => `update ${keptRef.refName} ${keptRef.commit}\n`).join('');
  const finishedRun = GitProcess.run(repositoryDirectory, UPDATE_FROM_STANDARD_INPUT, 'hooks-off', commands);
  if (!GitProcess.succeeded(finishedRun)) return { verdict: 'git-failed', problem: GitProcess.failureOf(finishedRun, UPDATE_FROM_STANDARD_INPUT) };
  return { verdict: 'kept' };
}

function keptRefsUnder(repositoryDirectory: string, refPrefix: string): KeptRefsReading {
  const listArguments = ['for-each-ref', '--format=%(refname)%00%(objectname)', patternOf(refPrefix)];
  const finishedRun = GitProcess.run(repositoryDirectory, listArguments);
  if (!GitProcess.succeeded(finishedRun)) return { verdict: 'git-failed', problem: GitProcess.failureOf(finishedRun, listArguments) };
  const keptRefs = finishedRun.standardOutput.split('\n').flatMap((line) => {
    const [refName, commit] = line.split(FIELD_SEPARATOR);
    return refName === undefined || commit === undefined || refName === '' ? [] : [{ refName, commit }];
  });
  return { verdict: 'read', keptRefs };
}

/** Each ref is deleted only at the commit it was listed at, in one transaction, so a ref moved meanwhile fails the drop rather than vanishing. */
function dropKeptRefs(repositoryDirectory: string, refPrefix: string): DropOutcome {
  const listing = keptRefsUnder(repositoryDirectory, refPrefix);
  if (listing.verdict === 'git-failed' || listing.keptRefs.length === 0) return listing.verdict === 'git-failed' ? listing : { verdict: 'dropped', droppedRefs: [] };
  const commands = listing.keptRefs.map((keptRef) => `delete ${keptRef.refName} ${keptRef.commit}\n`).join('');
  const finishedRun = GitProcess.run(repositoryDirectory, UPDATE_FROM_STANDARD_INPUT, 'hooks-off', commands);
  if (!GitProcess.succeeded(finishedRun)) return { verdict: 'git-failed', problem: GitProcess.failureOf(finishedRun, UPDATE_FROM_STANDARD_INPUT) };
  return { verdict: 'dropped', droppedRefs: listing.keptRefs };
}

export const KeptCommitRefs = {
  dropKeptRefs,
  keepCommits,
  keptRefsUnder,
} as const;
