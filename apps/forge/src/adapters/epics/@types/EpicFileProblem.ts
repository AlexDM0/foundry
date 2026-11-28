import type { FrontmatterProblem }    from '../../../shared/@types/FrontmatterProblem.ts';
import type { RecordFileReadProblem } from '../../../shared/@types/RecordFileReadProblem.ts';
import type { StoredFileProblem }     from '../../../shared/@types/StoredFileProblem.ts';

/** Why an epic file could not be read; `field` is the frontmatter key, `storedValue` its raw value. */
export type EpicFileProblem =
  | RecordFileReadProblem
  | FrontmatterProblem
  | StoredFileProblem<'not-an-epic-key'> & { readonly field: 'key'; readonly storedValue: string }
  | StoredFileProblem<'not-a-colour-slot'> & { readonly field: 'slot'; readonly storedValue: string; readonly firstSlot: number; readonly lastSlot: number }
  | StoredFileProblem<'not-a-track-kind'> & { readonly field: 'track' | 'pendingTrackKind'; readonly storedValue: string }
  | StoredFileProblem<'pending-switch-incomplete'> & { readonly field: 'pendingTrackKind' | 'pendingTrackKindAfter' }
  | StoredFileProblem<'pending-switch-without-a-track'>
  | StoredFileProblem<'not-a-ticket-number'> & { readonly field: 'pendingTrackKindAfter'; readonly storedValue: string }
  | StoredFileProblem<'merged-to-main-not-a-timestamp'> & { readonly field: 'mergedToMainAt'; readonly storedValue: string }
  | StoredFileProblem<'track-beside-merged-to-main'>;
