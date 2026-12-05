/**
 * The profile of a reviewer whose step gives it no snapshot of the code. What matters: it neither reads nor writes the ticket's worktree, so
 * it gets no code and can make no fix, and it may still ask User, as every reviewer may.
 */
import { describe, expect, test } from 'bun:test';

import type { WorkerProfile } from '../../lib/agent-launch/WorkerProfile.ts';
import { LaunchProfile }      from './LaunchProfile.ts';

describe('a reviewer without the code', () => {
  const sessionProfile = {
    writableRoots:          ['/example/repository/.claude/worktrees/sessions/J7'],
    deniedWritableRoots:    ['/example/repository/.forge'],
    deniedReadableRoots:    ['/home/example/.ssh'],
    shellNetworkDomains:    [],
    webNetworkDomains:      'none',
    extraWritableDirectory: '/example/repository/.claude/worktrees/hatch/J7',
    askUser:                true,
    skills:                 false,
    instructionsRoot:       '/example/repository',
    networkDomainGuard:     null,
  } as unknown as WorkerProfile;
  const facts = {
    hatchDirectory: '/example/repository/.claude/worktrees/hatch/J7',
    repositoryRoot: '/example/repository',
    sessionFolder:  '/example/repository/.claude/worktrees/sessions/J7',
    ticketWorktree: '/example/repository/.claude/worktrees/001',
  };

  test('neither reads nor writes the ticket\'s worktree, and writes only its Hatch folder', () => {
    const profile = LaunchProfile.reviewerWithoutTheCodeProfileOf(sessionProfile, facts);

    expect(profile.deniedReadableRoots).toContain(facts.ticketWorktree);
    expect(profile.deniedWritableRoots).toContain(facts.ticketWorktree);
    expect(profile.writableRoots).toEqual([facts.hatchDirectory]);
  });

  test('may still ask User', () => {
    expect(LaunchProfile.reviewerWithoutTheCodeProfileOf(sessionProfile, facts).askUser).toBe(true);
  });
});
