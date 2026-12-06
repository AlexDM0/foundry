/**
 * Whether User may choose a proto-track: the forge runs one only beside a pipeline it reads, and refuses it otherwise, so a ticket's Where
 * it lands and the intake's proposed track offer it alike.
 */
import type { BoardDocument } from '../../../@types/board/BoardDocument.ts';

function protoTrackIsOfferedOn(board: Pick<BoardDocument, 'pipeline'>): boolean {
  return board.pipeline.record.appliedVersion.readingVerdict === 'readable';
}

export const ProtoTrackOfferUtil = Object.freeze({ protoTrackIsOfferedOn });
