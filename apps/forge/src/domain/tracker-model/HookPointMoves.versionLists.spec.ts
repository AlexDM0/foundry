/**
 * A hook point's list read from the version itself, with no list a spec hands in: a ticket entering a hook point that the applied version
 * lists hooks at waits there with that version's hook ids, and one entering a hook point that is empty or dormant in it passes on.
 */
import { describe, expect, test } from 'bun:test';

import { boardWithAppliedVersions }              from '../../testing/AppliedPipelineBoard.ts';
import { pipelineVersionFixture, ticketFixture } from '../../testing/BoardFixtures.ts';
import { EXAMPLE_GREEN_TREE }                    from '../../testing/GreenQueue.ts';
import type { HookPointName }                    from './@types/HookPoint.ts';
import type { PipelineVersionRecord }            from './@types/Pipeline.ts';
import { PipelineDefinitionUtil }                from './utils/PipelineDefinitionUtil.ts';

const AT = '2026-12-04T10:00:00+01:00';

const HEAD_COMMIT = 'c0ffee0123456789abcdef0123456789abcdef01';

function versionWithAHookAt(hookPoint: HookPointName): PipelineVersionRecord {
  const version = pipelineVersionFixture({ identifiersIssued: { hooks: 1, gates: 2, prepareSteps: 1 } });
  version.definition.hookPoints[hookPoint] = [{ hookId: 'hook-1', ...PipelineDefinitionUtil.newHookFieldsOf('agent', 'Architecture check') }];
  return version;
}

function builtTicketEnters(version: PipelineVersionRecord, hookPoint: HookPointName) {
  const ticket = ticketFixture({ status: 'in-progress', branch: 'forge/001', pipelineVersion: 1 });
  const { board } = boardWithAppliedVersions([version], { tickets: [ticket] });
  board.enterHookPoint('001', { hookPoint, entry: 'built', handedOver: { commit: HEAD_COMMIT, tree: EXAMPLE_GREEN_TREE, target: 'main' } }, AT);
  return board;
}

describe('a hook point\'s list from the applied version', () => {
  test('holds a ticket at a hook point the version lists a hook at, with that version', () => {
    const board = builtTicketEnters(versionWithAHookAt('after-the-build'), 'after-the-build');
    expect(board.hookPointOfTicket('001')).toMatchObject({ hookPoint: 'after-the-build', entry: 'built', pipelineVersion: 1 });
  });

  test('passes a ticket on at a hook point the version lists none at', () => {
    const board = builtTicketEnters(versionWithAHookAt('after-the-merge'), 'after-the-build');
    expect(board.hookPointOfTicket('001')).toBeNull();
  });

  test('passes a ticket on at a dormant hook point, whose hooks the version keeps', () => {
    const version = versionWithAHookAt('after-the-review');
    expect(version.definition.reviewPhase.enabled).toBe(false);
    const board = builtTicketEnters(version, 'after-the-review');
    expect(board.hookPointOfTicket('001')).toBeNull();
  });
});
