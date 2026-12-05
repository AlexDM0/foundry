/**
 * Two pipeline versions that place different gates, for the specs of a ticket's gates by its own version: both run a review, version 1
 * runs the first gate in Build gates, version 2 moved Build gates to the second gate alone and switched Review gates off.
 */
import type { PipelineVersionRecord } from '../domain/tracker-model/@types/Pipeline.ts';
import { pipelineVersionFixture }     from './BoardFixtures.ts';

export function gateMovingVersions(): PipelineVersionRecord[] {
  const first = pipelineVersionFixture();
  const second = pipelineVersionFixture({ versionNumber: 2 });
  first.definition.reviewPhase.enabled = true;
  second.definition.reviewPhase.enabled = true;
  second.definition.buildPhase.buildGates.placedGateIds = ['gate-2'];
  second.definition.reviewPhase.reviewGates.enabled = false;
  return [first, second];
}
