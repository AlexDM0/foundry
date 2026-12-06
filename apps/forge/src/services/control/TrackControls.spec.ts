/**
 * A track's own commands as the control service applies them: Merge to main and Bring main in word their ticket from the track's facts
 * through the context's wording, after any refusal the Board would meet; a relayed context has no wording and is refused; a switch after a
 * ticket resolves its reference. Git plays `src/testing/RecordedGit.ts`: the one call is the main line's read.
 */
import { afterEach, expect } from 'bun:test';

import type { TrackMergeKind }        from '../../domain/tracker-model/@types/Track.ts';
import type { Board }                 from '../../domain/tracker-model/Board.ts';
import type { ControlCommand }        from '../../shared/@types/ControlCommand.ts';
import type { ControlContext }        from '../../shared/@types/ControlContext.ts';
import type { TrackMergeTicketFacts } from '../../shared/@types/TrackMergeTicketWording.ts';
import { OperationRefusal }           from '../../shared/OperationRefusal.ts';
import { PRODUCT_NAMES }              from '../../shared/constants/ProductNames.ts';
import {
  boardFixture,
  epicFixture,
  refusalDetailOf,
  ticketFixture
} from '../../testing/BoardFixtures.ts';
import { ECHOED_CONTROL_CONTEXT }                               from '../../testing/EchoedControlContext.ts';
import { createFixtureRecordAllocation, NO_UNREADABLE_RECORDS } from '../../testing/FixtureRecordAllocation.ts';
import { definitionWith }                                       from '../../testing/PipelineRecordsOfDefinition.ts';
import { createPlantedRepository, currentBranchRead }           from '../../testing/RecordedAirlockGit.ts';
import { type RecordedGitStage, useRecordedGit }                from '../../testing/RecordedGit.ts';
import { removeScratchDirectory }                               from '../../testing/ScratchWorkspace.ts';
import { testWhenGitIsRecorded }                                from '../../testing/ToolGuard.ts';
import type { BoardTransaction }                                from '../tracker/BoardTransaction.ts';
import { workspacePathsFor }                                    from '../tracker/Workspace.ts';
import { ControlService }                                       from './ControlService.ts';

const AT = '2026-11-28T10:00:00+01:00';

const recordedGit = useRecordedGit();

let repository: string | null = null;

afterEach(() => {
  if (repository !== null) removeScratchDirectory(repository);
  repository = null;
});

interface WordedTicket {
  merge: TrackMergeKind;
  facts: TrackMergeTicketFacts;
}

interface Scenario {
  board:         Board;
  wordedTickets: WordedTicket[];
  apply:         (command: ControlCommand, stage: RecordedGitStage, context?: ControlContext) => Promise<unknown>;
}

/** Track `checkout` with #001 landed on it, #002 abandoned on it and #003 in progress on it; `plain` is a plain epic. */
function scenario(): Scenario {
  const root = createPlantedRepository('track-controls');
  repository = root;
  const { board } = boardFixture({
    definition: definitionWith(),
    tickets:    [
      ticketFixture({ id: '001', status: 'reviewed', epics: ['checkout'] }),
      ticketFixture({ id: '002', status: 'abandoned', epics: ['checkout'] }),
      ticketFixture({ id: '003', status: 'in-progress', epics: ['checkout', 'example-labels'] }),
    ],
    epics: [
      epicFixture({ key: 'checkout', title: 'Example checkout', track: { kind: 'normal' } }),
      epicFixture({ key: 'plain', title: 'Example plain epic', slot: 2 }),
    ],
  });
  const wordedTickets: WordedTicket[] = [];
  const wordingContext: ControlContext = {
    ...ECHOED_CONTROL_CONTEXT,
    trackMergeTicketWording: {
      textOf: (merge, facts) => {
        wordedTickets.push({ merge, facts });
        return { title: `Example ${merge} of ${facts.epicKey}`, body: '## Report\nAlex Example merges the track.\n' };
      },
    },
  };
  const change = {
    board, workspace: workspacePathsFor(root), at: AT, records: createFixtureRecordAllocation(board), unreadableRecords: NO_UNREADABLE_RECORDS
  } as unknown as BoardTransaction;
  return {
    board,
    wordedTickets,
    apply: (command, stage, context = wordingContext) => recordedGit.playStage(stage, () => Promise.resolve(ControlService.apply(command, change, context).result)),
  };
}

async function refusalOf(attempt: Promise<unknown>): Promise<unknown> {
  let refusal: unknown = null;
  await attempt.catch((error: unknown) => {
    refusal = error instanceof OperationRefusal ? error.detail : refusalDetailOf(() => {
      throw error;
    });
  });
  return refusal;
}

const MAIN_LINE_READ = currentBranchRead('main');

testWhenGitIsRecorded('Bring main in words its ticket from the track: its title, branch, the main line and the tickets it carries', async () => {
  const { board, wordedTickets, apply } = scenario();
  const filed = await apply({ kind: 'track-bring-main-in', epicKey: 'checkout' }, [MAIN_LINE_READ]) as { ticketId: string };
  expect(wordedTickets).toEqual([{
    merge: 'bring-main-in',
    facts: {
      epicKey: 'checkout', epicTitle: 'Example checkout', trackBranch: 'track-checkout', mainLine: 'main', ticketIds: ['001', '003']
    },
  }]);
  expect(board.ticketByReference(filed.ticketId)?.frontmatter).toMatchObject({ title: 'Example bring-main-in of checkout', trackMerge: 'bring-main-in' });
});

testWhenGitIsRecorded('the track branch carries the board\'s namespace', async () => {
  const { board, wordedTickets, apply } = scenario();
  board.setBranchNamespace('storefront', AT);
  await apply({ kind: 'track-bring-main-in', epicKey: 'checkout' }, [MAIN_LINE_READ]);
  expect(wordedTickets[0]?.facts.trackBranch).toBe(`${PRODUCT_NAMES.PROGRAM}/storefront/track-checkout`);
});

testWhenGitIsRecorded('Merge to main with an unsettled ticket is refused by the Board before git or the wording is asked', async () => {
  const { wordedTickets, apply } = scenario();
  const boardRefusal = { reason: 'track-has-unsettled-tickets', epicKey: 'checkout', ticketIds: ['003'] };
  expect(await refusalOf(apply({ kind: 'track-merge-to-main', epicKey: 'checkout' }, []))).toEqual({ kind: 'board-refusal', boardRefusal });
  expect(wordedTickets).toEqual([]);
});

testWhenGitIsRecorded('a merge of an epic that is no track is refused not-a-track', async () => {
  const { apply } = scenario();
  expect(await refusalOf(apply({ kind: 'track-bring-main-in', epicKey: 'plain' }, [])))
    .toEqual({ kind: 'board-refusal', boardRefusal: { reason: 'not-a-track', epicKey: 'plain' } });
});

testWhenGitIsRecorded('a context without the wording, a relayed one, is refused and files nothing', async () => {
  const { board, apply } = scenario();
  const ticketsBefore = board.tickets();
  expect(await refusalOf(apply({ kind: 'track-bring-main-in', epicKey: 'checkout' }, [], ECHOED_CONTROL_CONTEXT)))
    .toEqual({ kind: 'role-command-refused', reason: 'command-not-allowed-for-role', commandKind: 'track-bring-main-in' });
  expect(board.tickets()).toEqual(ticketsBefore);
});

testWhenGitIsRecorded('a kind switch after a ticket resolves its reference and waits; cancelling it clears the switch', async () => {
  const { board, apply } = scenario();
  await apply({
    kind: 'track-kind-set', epicKey: 'checkout', trackKind: 'proto', afterTicketReference: '#3'
  }, []);
  expect(board.trackFactsOf('checkout')?.pendingKindSwitch).toEqual({ kind: 'proto', afterTicketId: '003' });
  await apply({ kind: 'track-kind-switch-cancel', epicKey: 'checkout' }, []);
  expect(board.trackFactsOf('checkout')?.pendingKindSwitch).toBeNull();
});
