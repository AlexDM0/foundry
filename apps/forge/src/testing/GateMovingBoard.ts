/**
 * A board on the two versions of `GateMovingVersions.ts` with ticket `001` filed under version 1 and `002` under version 2, both in review,
 * and the review stamp of either version, for the specs of a ticket's green judged by its own version.
 */
import type { GateRunStamp }        from '../domain/tracker-model/@types/GatePhase.ts';
import type { Board }               from '../domain/tracker-model/Board.ts';
import { PipelineDefinitionUtil }   from '../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { boardWithAppliedVersions } from './AppliedPipelineBoard.ts';
import { ticketFixture }            from './BoardFixtures.ts';
import { gateMovingVersions }       from './GateMovingVersions.ts';

export const GATE_MOVING_BOARD_AT = '2026-12-05T10:00:00.000Z';
export const GATED_TREE = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';

export function gateMovingBoard(): Board {
  const tickets = [ticketFixture({ id: '001', status: 'in-review', pipelineVersion: 1 }), ticketFixture({ id: '002', status: 'in-review', pipelineVersion: 2 })];
  return boardWithAppliedVersions(gateMovingVersions(), { tickets }).board;
}

/** The stamp a review gate run of the version records. */
export function reviewStampOfVersion(versionNumber: 1 | 2): GateRunStamp | null {
  const definition = gateMovingVersions().find((version) => version.versionNumber === versionNumber)?.definition;
  return definition === undefined ? null : PipelineDefinitionUtil.gateRunStampOf(definition, 'review');
}
