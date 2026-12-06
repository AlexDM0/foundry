/**
 * Where a ticket stands and the pipeline it runs on, as its artifacts serve them. What matters: the current step at each phase, an approval
 * and the merge queue among them; an approval reads the lists of the version the ticket was filed under; a passed hook point keeps the hooks
 * of the version it passed with.
 */
import { describe, expect, test } from 'bun:test';

import type { HookPointName }                       from '../../domain/tracker-model/@types/HookPoint.ts';
import type { CodeApprover, PipelineVersionRecord } from '../../domain/tracker-model/@types/Pipeline.ts';
import type { Ticket, TicketStatus }                from '../../domain/tracker-model/@types/Ticket.ts';
import type { Board }                               from '../../domain/tracker-model/Board.ts';
import { PipelineDefinitionUtil }                   from '../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { storedRecordsOfVersions }                  from '../../testing/AppliedPipelineBoard.ts';
import {
  boardFixture,
  pipelineVersionFixture,
  taskFixture,
  ticketFixture,
  type BoardFixture
} from '../../testing/BoardFixtures.ts';
import { EXAMPLE_GREEN_TREE }                        from '../../testing/GreenQueue.ts';
import { TicketArtifactsAssembly, type TicketPlace } from './TicketArtifactsAssembly.ts';

const AT = '2026-12-05T10:00:00+01:00';
const HEAD_COMMIT = 'c0ffee0123456789abcdef0123456789abcdef01';

/** A version whose scan, or audit, runs after the build, with the code's approver it names. */
function versionOf(versionNumber: number, hookName: string, codeApprover: CodeApprover = 'airlock-only'): PipelineVersionRecord {
  const version = pipelineVersionFixture({ versionNumber, identifiersIssued: { hooks: versionNumber, gates: 2, prepareSteps: 1 } });
  version.definition.hookPoints['after-the-build'] = [{ hookId: `hook-${versionNumber}`, ...PipelineDefinitionUtil.newHookFieldsOf('agent', hookName) }];
  version.definition.mergePhase.codeApprover = codeApprover;
  return version;
}

function ticketIn(status: TicketStatus): Ticket {
  return ticketFixture({ status, task: 1, pipelineVersion: 1 });
}

function boardFixtureOf(versions: readonly PipelineVersionRecord[], ticket: Ticket, mergeQueued = false): BoardFixture {
  const { status } = ticket.frontmatter;
  const taskStatus = status === 'draft' || status === 'ready-for-review' ? 'committed' : status;
  return boardFixture({
    tickets: [ticket],
    tasks:   [taskFixture({
      id: 1, ticket: '001', status: taskStatus, ...(mergeQueued ? { mergeQueued } : {})
    })],
    pipelineRecords: storedRecordsOfVersions(versions),
  });
}

function placeOf(versions: readonly PipelineVersionRecord[], ticket: Ticket, mergeQueued = false): TicketPlace {
  return TicketArtifactsAssembly.ticketPlaceOf(boardFixtureOf(versions, ticket, mergeQueued).board, ticket);
}

function entersAfterTheBuild(board: Board): void {
  board.enterHookPoint('001', { hookPoint: 'after-the-build', entry: 'built', handedOver: { commit: HEAD_COMMIT, tree: EXAMPLE_GREEN_TREE, target: 'main' } }, AT);
}

function hookPointOf(place: Readonly<TicketPlace>, hookPoint: HookPointName): unknown[] {
  const list = place.pipeline.hookPoints.find((candidate) => candidate.hookPoint === hookPoint);
  return [list?.standing, list?.pipelineVersion, list?.hooks.map((hook) => hook.hookId)];
}

describe('the ticket\'s current step', () => {
  const version = versionOf(1, 'Example scan');

  test('is its Ticket step as a draft, its approval once ready, and the builder once claimed', () => {
    expect(placeOf([version], ticketIn('draft')).currentStep).toBe('ticket');
    expect(placeOf([version], ticketIn('ready-for-review')).currentStep).toBe('approve-the-ticket');
    expect(placeOf([version], ticketIn('in-progress')).currentStep).toBe('builder');
  });

  test('is the hook point it waits at, which stands waiting here with its version\'s hooks', () => {
    const ticket = ticketIn('in-progress');
    const { board } = boardFixtureOf([version], ticket);
    entersAfterTheBuild(board);
    const place = TicketArtifactsAssembly.ticketPlaceOf(board, ticket);
    expect(place.currentStep).toBe('after-the-build');
    expect(hookPointOf(place, 'after-the-build')).toEqual(['waiting-here', 1, ['hook-1']]);
  });

  test('is the reviewer in review, Approve the code once queued under merge approval, and Airlock merge once queued without it', () => {
    expect(placeOf([version], ticketIn('in-review')).currentStep).toBe('reviewer');
    const atApproveTheCode = placeOf([versionOf(1, 'Example scan', 'you-approve-the-code')], ticketIn('in-review'), true);
    expect(atApproveTheCode.currentStep).toBe('approve-the-code');
    expect(hookPointOf(atApproveTheCode, 'after-the-review')).toEqual(['passed', null, []]);
    expect(hookPointOf(atApproveTheCode, 'after-approve-the-code')[0]).toBe('ahead');
    expect(placeOf([version], ticketIn('in-review'), true).currentStep).toBe('airlock-merge');
  });

  test('is done on main once delivered', () => {
    expect(placeOf([version], ticketIn('delivered')).currentStep).toBe('done-on-main');
  });
});

describe('an approval of a ticket filed under an earlier version', () => {
  test('reads the lists of the version the ticket was filed under, not those of the applied one', () => {
    const later = versionOf(2, 'Example audit');
    later.definition.ticketPhase.ticketApproval.alsoSee = [{ kind: 'delivered-file', fileName: 'notes.md' }];
    const place = placeOf([versionOf(1, 'Example scan'), later], ticketIn('ready-for-review'));
    expect(place.currentStep).toBe('approve-the-ticket');
    expect(place.pipeline.filedUnderVersion).toBe(1);
    expect(place.pipeline.phases.ticketPhase.ticketApproval.alsoSee).toEqual([]);
  });
});

describe('a hook point the ticket passed', () => {
  test('keeps the hooks of the version it waited with, though a later version changed the list', () => {
    const before = boardFixtureOf([versionOf(1, 'Example scan')], ticketIn('in-progress'));
    entersAfterTheBuild(before.board);
    const entered = before.records.filter((record) => record.kind === 'hook-point-entered');
    expect(entered).toHaveLength(1);

    const reviewed = ticketIn('in-review');
    const after = boardFixture({
      tickets:          [reviewed],
      tasks:            [taskFixture({ id: 1, ticket: '001', status: 'in-review' })],
      pipelineRecords:  storedRecordsOfVersions([versionOf(1, 'Example scan'), versionOf(2, 'Example audit')]),
      storedLogRecords: entered,
    });
    const place = TicketArtifactsAssembly.ticketPlaceOf(after.board, reviewed);
    expect(hookPointOf(place, 'after-the-build')).toEqual(['passed', 1, ['hook-1']]);
    expect(place.pipeline.hookPoints.find((list) => list.hookPoint === 'after-the-build')?.hooks[0]?.name).toBe('Example scan');
  });

  test('passed without waiting lists none, though the applied version lists a hook there', () => {
    expect(hookPointOf(placeOf([versionOf(1, 'Example scan')], ticketIn('in-review')), 'after-the-build')).toEqual(['passed', null, []]);
  });

  test('passed after the review without waiting lists none at Approve the code, though the applied version lists a hook there', () => {
    const applied = versionOf(2, 'Example scan', 'you-approve-the-code');
    applied.definition.hookPoints['after-the-review'] = [{ hookId: 'hook-3', ...PipelineDefinitionUtil.newHookFieldsOf('agent', 'Example audit') }];
    applied.identifiersIssued = { ...applied.identifiersIssued, hooks: 3 };
    const place = placeOf([versionOf(1, 'Example scan'), applied], ticketIn('in-review'), true);
    expect(place.currentStep).toBe('approve-the-code');
    expect(hookPointOf(place, 'after-the-review')).toEqual(['passed', null, []]);
  });
});
