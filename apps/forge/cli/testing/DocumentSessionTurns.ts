/**
 * A turn on a ticket file's session in a drive pass spec: User's command posted as Gaia posts it to Hephaestus's API, the file agent's
 * request written to its Hatch folder, and the agent's fake session that takes one scripted turn and then stays idle.
 */
import { randomUUID } from 'node:crypto';

import { writeHatchRequest }          from '../../src/adapters/hatch/HatchFolder.ts';
import { HatchFormatUtil }            from '../../src/adapters/hatch/utils/HatchFormatUtil.ts';
import { HatchInbox }                 from '../../src/services/hephaestus/HatchInbox.ts';
import { createLocalFilesBoardStore } from '../../src/services/store/LocalFilesBoardStore.ts';
import { requireWorkspace }           from '../../src/services/tracker/Workspace.ts';
import type { ControlCommand }        from '../../src/shared/@types/ControlCommand.ts';
import {
  fakeAgentAdapter,
  type FakeAgentStep,
  fakeResultLine,
  fakeStartedLine
} from '../../src/testing/FakeAgentAdapter.ts';
import { LIVE_HOLDERS_LOCK_TAKER }          from '../../src/testing/LockTakers.ts';
import { insideHephaestusControlContextOf } from '../CommandControlContext.ts';

const POSTED_AT = '2026-09-18T22:11:03+02:00';

const MESSAGES_A_SESSION_READS = 24;

/** A command as Gaia posts it to Hephaestus's API: applied to the board under its lock, which the next pass reads. */
export async function postCommand(repositoryDirectory: string, command: ControlCommand): Promise<void> {
  const boardStore = createLocalFilesBoardStore({ workspace: requireWorkspace(repositoryDirectory), now: () => new Date(POSTED_AT), lockTaker: LIVE_HOLDERS_LOCK_TAKER });
  const context = { ...insideHephaestusControlContextOf(fakeAgentAdapter()), commandChannel: 'api' as const };
  await boardStore.commands.apply({ command, at: POSTED_AT, context });
}

/** A request of the agent of job `jobId`, as its verbs write it to its Hatch folder. */
export function writeAgentRequest(repositoryDirectory: string, jobId: string, command: ControlCommand): void {
  writeHatchRequest(HatchInbox.hatchDirectoryOf(repositoryDirectory, jobId), HatchFormatUtil.requestOf(randomUUID(), command));
}

/**
 * Its turn on User's message runs `turnCommand`; it answers the line its message is delivered on again with a second result, so it is idle
 * and Hephaestus may close it, and reads later lines without an answer.
 */
export function sessionTakingOneTurn(sessionId: string, turnCommand: string): readonly FakeAgentStep[] {
  return [
    { kind: 'print', line: fakeStartedLine(sessionId) },
    { kind: 'shell', command: turnCommand },
    { kind: 'print', line: fakeResultLine(null) },
    { kind: 'await-line' },
    { kind: 'print', line: fakeResultLine(null) },
    ...Array.from({ length: MESSAGES_A_SESSION_READS }, () => ({ kind: 'await-line' as const })),
  ];
}
