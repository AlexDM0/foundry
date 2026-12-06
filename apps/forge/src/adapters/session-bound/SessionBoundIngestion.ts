/** `session-bound.json` in a job's folder, the turns its step allowed the session at the job's first launch: read, validate, map. */
import { StoredJsonDocumentUtil }   from '../utils/StoredJsonDocumentUtil.ts';
import type { SessionBoundProblem } from './@types/SessionBoundProblem.ts';

export const SESSION_BOUND_FORMAT_VERSION = 1;

export type SessionBoundReading =
  | { verdict: 'readable'; boundTurns: number }
  | { verdict: 'absent' }
  | { verdict: 'unreadable'; problem: SessionBoundProblem };

export class SessionBoundIngestion {
  constructor(private readonly sessionBoundFilePath: string) {}

  /** Never throws: a file that exists but cannot be read, parsed or trusted whole is `unreadable`, never `absent`. */
  read(): SessionBoundReading {
    const stored = StoredJsonDocumentUtil.documentAt(this.sessionBoundFilePath, SESSION_BOUND_FORMAT_VERSION);
    if (stored.verdict !== 'readable') return stored;
    const { boundTurns } = stored.document;
    if (typeof boundTurns !== 'number' || !Number.isInteger(boundTurns) || boundTurns < 1) {
      return { verdict: 'unreadable', problem: { code: 'not-a-count', field: 'boundTurns' } };
    }
    return { verdict: 'readable', boundTurns };
  }
}
