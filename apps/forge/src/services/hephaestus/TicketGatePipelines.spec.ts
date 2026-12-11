/**
 * The pipeline a job's gates run on: in a hold, the Board's reading of its ticket's version, the applied one for a ticket the board no
 * longer holds; outside a hold, the same reading from the store, which lists the tickets only where more than one version exists and once
 * for every job that asks. A job's agent and script hook lines find the tools its ticket's version names. The gate catalogue Customs
 * guards is the union of the applied version's gates and the ticket's version's, so a gate a later version removed stays guarded for a
 * ticket that still runs it, and the applied gates stay guarded for every ticket.
 */
import { describe, expect, test } from 'bun:test';

import type { AppliedPipeline, PipelineVersionRecord } from '../../domain/tracker-model/@types/Pipeline.ts';
import { boardWithAppliedVersions }                    from '../../testing/AppliedPipelineBoard.ts';
import { pipelineVersionFixture, ticketFixture }       from '../../testing/BoardFixtures.ts';
import { gateMovingBoard }                             from '../../testing/GateMovingBoard.ts';
import { gateMovingVersions }                          from '../../testing/GateMovingVersions.ts';
import { TicketGatePipelines }                         from './TicketGatePipelines.ts';

function buildGateIdsOf(pipeline: Readonly<AppliedPipeline> | null): readonly string[] | null {
  return pipeline?.definition.buildPhase.buildGates.placedGateIds ?? null;
}

describe('in a hold', () => {
  test('a job runs its ticket\'s version, and a job of a ticket the board no longer holds the applied one', () => {
    const board = gateMovingBoard();

    expect(buildGateIdsOf(TicketGatePipelines.pipelineOfJobOnBoard(board, { ticketIds: ['001'] }))).toEqual(['gate-1']);
    expect(buildGateIdsOf(TicketGatePipelines.pipelineOfJobOnBoard(board, { ticketIds: ['002'] }))).toEqual(['gate-2']);
    expect(buildGateIdsOf(TicketGatePipelines.pipelineOfJobOnBoard(board, { ticketIds: ['009'] }))).toEqual(['gate-2']);
    expect(buildGateIdsOf(TicketGatePipelines.pipelineOfJobOnBoard(board, { ticketIds: [] }))).toEqual(['gate-2']);
  });

  test('no applied pipeline is none', () => {
    const { board } = boardWithAppliedVersions([], { tickets: [ticketFixture({ id: '001' })] });

    expect(TicketGatePipelines.pipelineOfTicketOnBoard(board, '001')).toBeNull();
  });
});

describe('outside a hold', () => {
  function readsOf(versions: readonly PipelineVersionRecord[], listings: { count: number }) {
    return {
      readPipelineVersions: () => ({ verdict: 'readable' as const, versions }),
      listTickets:          () => {
        listings.count += 1;
        return { tickets: [ticketFixture({ id: '001', pipelineVersion: 1 }), ticketFixture({ id: '002', pipelineVersion: 2 })], unreadable: [] };
      },
    };
  }

  const versions = gateMovingVersions();
  const applied = gateMovingBoard().appliedPipeline();

  test('a job runs its ticket\'s version, the tickets listed once for every job that asks', () => {
    const listings = { count: 0 };
    const pipelineOf = TicketGatePipelines.storedPipelineOfJobOf(readsOf(versions, listings), applied);

    expect(buildGateIdsOf(pipelineOf({ ticketIds: ['001'] }))).toEqual(['gate-1']);
    expect(buildGateIdsOf(pipelineOf({ ticketIds: ['002'] }))).toEqual(['gate-2']);
    expect(buildGateIdsOf(pipelineOf({ ticketIds: ['009'] }))).toEqual(['gate-2']);
    expect(listings.count).toBe(1);
  });

  test('with one version every job runs it and no ticket is listed', () => {
    const listings = { count: 0 };
    const pipelineOf = TicketGatePipelines.storedPipelineOfJobOf(readsOf(versions.slice(0, 1), listings), applied);

    expect(pipelineOf({ ticketIds: ['001'] })).toBe(applied);
    expect(listings.count).toBe(0);
  });

  test('no applied pipeline is none', () => {
    expect(TicketGatePipelines.storedPipelineOfJobOf(readsOf(versions, { count: 0 }), null)({ ticketIds: ['001'] })).toBeNull();
  });
});

describe('the gate catalogue Customs guards for a job', () => {
  /** Version 1 runs the tests gate, defined by its setup script; version 2 removed it and changed the lint gate's definition files. */
  function boardWithTheTestsGateRemoved(): ReturnType<typeof boardWithAppliedVersions>['board'] {
    const first = pipelineVersionFixture();
    const [lintGate, testsGate] = first.definition.gates;
    if (lintGate === undefined || testsGate === undefined) throw new Error('The fixture holds two gates.');
    testsGate.definedBy = ['scripts/example-test-setup.ts'];
    const second = pipelineVersionFixture({ versionNumber: 2, definition: structuredClone(first.definition) });
    second.definition.gates = [{ ...structuredClone(lintGate), definedBy: ['eslint.config.js'] }];
    second.definition.mergePhase.airlockMerge.placedGateIds = ['gate-1'];
    const tickets = [ticketFixture({ id: '001', pipelineVersion: 1 }), ticketFixture({ id: '002', pipelineVersion: 2 })];
    return boardWithAppliedVersions([first, second], { tickets }).board;
  }

  function definitionFilesGuardedFor(ticketIds: string[]): string[] {
    return TicketGatePipelines.guardedGatesOfJobOnBoard(boardWithTheTestsGateRemoved(), { ticketIds }).flatMap((gate) => gate.definedBy ?? []);
  }

  test('of a ticket on an earlier version holds its version\'s gates beside the applied ones, the removed gate too', () => {
    expect(definitionFilesGuardedFor(['001'])).toEqual(['eslint.config.js', 'scripts/example-test-setup.ts']);
  });

  test('of a ticket on the applied version holds the applied gates alone, each once', () => {
    expect(TicketGatePipelines.guardedGatesOfJobOnBoard(boardWithTheTestsGateRemoved(), { ticketIds: ['002'] }).map((gate) => gate.name)).toEqual(['Example lint']);
    expect(definitionFilesGuardedFor(['002'])).toEqual(['eslint.config.js']);
  });

  test('of a job of no ticket holds the applied gates, and with no pipeline applied none', () => {
    expect(definitionFilesGuardedFor([])).toEqual(['eslint.config.js']);
    expect(TicketGatePipelines.guardedGatesOfJobOnBoard(boardWithAppliedVersions([], { tickets: [ticketFixture({ id: '001' })] }).board, { ticketIds: ['001'] })).toEqual([]);
  });
});

describe('the tools a job\'s agent and script hook lines find', () => {
  /** Version 1's tests gate runs an audit tool that version 2's gates no longer name. */
  function boardWithTheAuditToolDropped(): ReturnType<typeof boardWithAppliedVersions>['board'] {
    const first = pipelineVersionFixture();
    const [, testsGate] = first.definition.gates;
    if (testsGate === undefined) throw new Error('The fixture holds two gates.');
    testsGate.command = 'example-audit --strict';
    const second = pipelineVersionFixture({ versionNumber: 2, definition: structuredClone(first.definition) });
    second.definition.gates = second.definition.gates.filter((gate) => gate.gateId !== 'gate-2');
    second.definition.mergePhase.airlockMerge.placedGateIds = ['gate-1'];
    const tickets = [ticketFixture({ id: '001', pipelineVersion: 1 }), ticketFixture({ id: '002', pipelineVersion: 2 })];
    return boardWithAppliedVersions([first, second], { tickets }).board;
  }

  function gateCommandsNamingToolsFor(ticketIds: string[]): string[] {
    return TicketGatePipelines.toolNamingStepsOfJobOnBoard(boardWithTheAuditToolDropped(), { ticketIds })?.gates.map((gate) => gate.run) ?? [];
  }

  test('are named by the gates of the version its ticket runs on, a tool a later version dropped too', () => {
    expect(gateCommandsNamingToolsFor(['001'])).toEqual(['bun run lint', 'example-audit --strict']);
    expect(gateCommandsNamingToolsFor(['002'])).toEqual(['bun run lint']);
  });

  test('of a job of no ticket are named by the applied version, and with no pipeline applied by none', () => {
    expect(gateCommandsNamingToolsFor([])).toEqual(['bun run lint']);
    expect(TicketGatePipelines.toolNamingStepsOfJobOnBoard(boardWithAppliedVersions([]).board, { ticketIds: [] })).toBeNull();
  });
});
