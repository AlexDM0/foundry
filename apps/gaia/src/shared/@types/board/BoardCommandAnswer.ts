import type { BoardPipelineDraftRefusalPlace, BoardPipelineRecordCommandResult } from './BoardPipelineRecord.ts';
import type { BoardRefusal }                                                     from './BoardRefusal.ts';

export type BoardAppliedOutcome = 'done' | 'nothing-to-do';

/**
 * A forge's answer to a board command: the job an applied command started, the version a document's save left at the head, the draft or
 * version a command of the pipeline's draft left; a refused edit of that draft names its place. `unreadable` names the keys of a body that is
 * no answer the forge's contract describes, at the status it came with.
 */
export type BoardCommandAnswer =
  | {
    readonly outcome:              'applied';
    readonly applied:              BoardAppliedOutcome;
    readonly startedJobId:         string | null;
    readonly writtenVersionNumber: number | null;
    readonly pipelineRecordResult: BoardPipelineRecordCommandResult | null;
  }
  | { readonly outcome: 'refused'; readonly status: number; readonly refusal: BoardRefusal; readonly draftRefusalPlace: BoardPipelineDraftRefusalPlace | null }
  | { readonly outcome: 'install-held'; readonly refusal: BoardRefusal }
  | { readonly outcome: 'unreadable'; readonly status: number; readonly invalidKeys: readonly string[] };
