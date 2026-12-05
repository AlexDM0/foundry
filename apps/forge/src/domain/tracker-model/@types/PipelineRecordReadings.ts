/**
 * The stored pipeline record as the store reads it, its applied versions, its one draft and the board settings, each a verdict naming the
 * file it judged; and what one hold writes of it.
 */
import type {
  AppliedPipeline,
  BoardSettingsRecord,
  PipelineDraftRecord,
  PipelineVersionRecord
} from './Pipeline.ts';
import type { PipelineProblem } from './PipelineProblem.ts';

/** A record of an earlier format, or one that cannot be read, names the file it was judged by, for the report a repair needs. */
export type UnreadablePipelineRecordReading =
  | { verdict: 'older'; location: string }
  | { verdict: 'malformed'; location: string; problem: PipelineProblem };

export type PipelineVersionReading =
  | { verdict: 'absent' }
  | { verdict: 'readable'; version: PipelineVersionRecord }
  | UnreadablePipelineRecordReading;

/** Every readable applied version, lowest number first, so the applied one is the last; `absent` while no version is applied. */
export type PipelineVersionsReading =
  | { verdict: 'absent' }
  | { verdict: 'readable'; versions: readonly PipelineVersionRecord[] }
  | UnreadablePipelineRecordReading;

export type PipelineDraftReading =
  | { verdict: 'absent' }
  | { verdict: 'readable'; draft: PipelineDraftRecord }
  | UnreadablePipelineRecordReading;

export type BoardSettingsFileReading =
  | { verdict: 'absent' }
  | { verdict: 'readable'; boardSettings: BoardSettingsRecord }
  | UnreadablePipelineRecordReading;

/** The three records as one hold opens them. */
export interface StoredPipelineRecords {
  versionsReading:      PipelineVersionsReading;
  draftReading:         PipelineDraftReading;
  boardSettingsReading: BoardSettingsFileReading;
}

/**
 * The pipeline the board runs, as the store read it: the applied version with the board settings. Unreadable versions or settings make it
 * unreadable, naming the file judged; `absent` while no version is applied.
 */
export type AppliedPipelineReading =
  | { verdict: 'absent' }
  | { verdict: 'readable'; appliedPipeline: AppliedPipeline }
  | UnreadablePipelineRecordReading;

export type PipelineDraftWrite =
  | { write: 'unchanged' }
  | { write: 'written'; draft: PipelineDraftRecord }
  | { write: 'removed' };

/** What a hold writes of the pipeline record, all of it in that one hold or none of it. */
export interface PipelineRecordWrites {
  /** The version a move applied: written once, beside every earlier one, and never rewritten. */
  appliedVersion:             PipelineVersionRecord | null;
  draft:                      PipelineDraftWrite;
  /** `null` leaves the stored board settings as they are. */
  boardSettings:              BoardSettingsRecord | null;
  /** An Apply over an older or malformed pipeline: `pipeline.json` and every file of the versions' folder go in the same hold. */
  removesUnreadablePipeline:  boolean;
  /** An Apply: a `constitution-sources.json` an older setup stored goes in the same hold, as nothing reads it any more. */
  removesConstitutionSources: boolean;
}
