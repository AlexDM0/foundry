/**
 * Whether User may choose a proto-track: the forge runs one only beside a pipeline it reads and that has no entities, and refuses it
 * otherwise, so a ticket's Where it lands and the intake's proposed track offer it alike.
 */
import type { BoardDocument } from '../../../@types/board/BoardDocument.ts';

function protoTrackIsOfferedOn(board: Pick<BoardDocument, 'pipeline'>): boolean {
  const { applied } = board.pipeline;
  return applied.readingVerdict === 'readable' && applied.pipeline.entities === null;
}

export const ProtoTrackOfferUtil = Object.freeze({ protoTrackIsOfferedOn });
