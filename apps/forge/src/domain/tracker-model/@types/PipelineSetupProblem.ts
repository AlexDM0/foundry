import type { PipelineProblem }     from './PipelineProblem.ts';
import type { StoredRecordProblem } from './StoredRecordProblem.ts';

/** Why a stored `pipeline-setup.json` cannot be read; its billing and agent are read as the board settings store them, with their problems. */
export type PipelineSetupProblem =
  | StoredRecordProblem
  | PipelineProblem
  | { readonly code: 'neither-null-nor-a-text'; readonly field: string }
  | { readonly code: 'not-a-list-of-texts'; readonly field: string }
  | { readonly code: 'not-a-setup-id'; readonly field: 'setupId'; readonly storedValue: unknown };
