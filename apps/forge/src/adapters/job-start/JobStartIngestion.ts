/** `start.json`, what a worktree job's first launch kept for its verification, read into the job's start: read, validate, map. */
import type { LaunchSnapshot }    from '../@types/LaunchSnapshot.ts';
import { JobFileShapeUtil }       from '../utils/JobFileShapeUtil.ts';
import { StoredJsonDocumentUtil } from '../utils/StoredJsonDocumentUtil.ts';
import type { JobStartProblem }   from './@types/JobStartProblem.ts';

export const JOB_START_FORMAT_VERSION = 1;

export interface JobStart {
  startCommit:               string;
  contentHashAtLaunch:       string;
  /** The ticket's document heads at launch, which `ticketDocumentsUnchanged` compares with; absent for a ticket without documents. */
  documentVersionsAtLaunch?: string;
  launchSnapshot:            LaunchSnapshot;
}

export type JobStartReading =
  | { verdict: 'readable'; start: JobStart }
  | { verdict: 'absent' }
  | { verdict: 'unreadable'; problem: JobStartProblem };

export class JobStartIngestion {
  constructor(private readonly startFilePath: string) {}

  /** Never throws: a start that cannot be read whole is `unreadable`, and none of its fields is handed out. */
  read(): JobStartReading {
    const stored = StoredJsonDocumentUtil.documentAt(this.startFilePath, JOB_START_FORMAT_VERSION);
    if (stored.verdict !== 'readable') return stored;
    const { document } = stored;
    const problem = JobFileShapeUtil.firstMistypedFieldOf(document, {
      startCommit:              [JobFileShapeUtil.valueIsText, 'text'],
      contentHashAtLaunch:      [JobFileShapeUtil.valueIsText, 'text'],
      documentVersionsAtLaunch: [JobFileShapeUtil.optional(JobFileShapeUtil.valueIsText), 'text'],
    }) ?? JobFileShapeUtil.launchSnapshotMistypedFieldOf(document['launchSnapshot']);
    if (problem !== null) return { verdict: 'unreadable', problem };
    const snapshot = document['launchSnapshot'] as LaunchSnapshot;
    const documentVersionsAtLaunch = document['documentVersionsAtLaunch'] as string | undefined;
    return {
      verdict: 'readable',
      start:   {
        startCommit:         document['startCommit'] as string,
        contentHashAtLaunch: document['contentHashAtLaunch'] as string,
        ...(documentVersionsAtLaunch === undefined ? {} : { documentVersionsAtLaunch }),
        launchSnapshot:      { refs: { ...snapshot.refs }, hooksFolderDigest: snapshot.hooksFolderDigest },
      },
    };
  }
}
