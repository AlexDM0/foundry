/**
 * A ticket's pipeline is the version it was filed under, whatever version is applied since; a ticket that names no version, or one that no
 * longer exists, runs the lowest. The board settings are always the applied ones, and no applied pipeline means none.
 */
import { describe, expect, test } from 'bun:test';

import { boardSettingsFixture, pipelineDefinitionFixture } from '../../../testing/BoardFixtures.ts';
import { gateMovingVersions }                              from '../../../testing/GateMovingVersions.ts';
import type { AppliedPipeline }                            from '../@types/Pipeline.ts';
import { TicketPipelineVersionUtil }                       from './TicketPipelineVersionUtil.ts';

const versions = gateMovingVersions();
const applied: AppliedPipeline = { definition: pipelineDefinitionFixture(), boardSettings: boardSettingsFixture({ assistant: true }) };

describe('the version a ticket runs on', () => {
  test('is the one it was filed under', () => {
    expect(TicketPipelineVersionUtil.versionOfTicketOf(versions, 1)?.versionNumber).toBe(1);
    expect(TicketPipelineVersionUtil.versionOfTicketOf(versions, 2)?.versionNumber).toBe(2);
  });

  test('is the lowest for a ticket filed before any version or under a version that no longer exists', () => {
    expect(TicketPipelineVersionUtil.versionOfTicketOf(versions, undefined)?.versionNumber).toBe(1);
    expect(TicketPipelineVersionUtil.versionOfTicketOf(versions, null)?.versionNumber).toBe(1);
    expect(TicketPipelineVersionUtil.versionOfTicketOf(versions, 7)?.versionNumber).toBe(1);
    expect(TicketPipelineVersionUtil.versionOfTicketOf([], 1)).toBeNull();
  });
});

describe('the pipeline a ticket\'s gates run', () => {
  test('is its own version\'s definition with the applied board settings', () => {
    const pipeline = TicketPipelineVersionUtil.pipelineOfTicketOf({ ...applied, definition: versions[1]?.definition ?? applied.definition }, versions, 1);

    expect(pipeline?.definition.buildPhase.buildGates.placedGateIds).toEqual(['gate-1']);
    expect(pipeline?.boardSettings).toEqual(boardSettingsFixture({ assistant: true }));
  });

  test('is none while no pipeline is applied', () => {
    expect(TicketPipelineVersionUtil.pipelineOfTicketOf(null, versions, 1)).toBeNull();
  });
});
