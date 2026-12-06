import { writeFileAtomically }          from '../../lib/atomic-file/AtomicFile.ts';
import { JsonTextUtil }                 from '../../shared/utils/JsonTextUtil.ts';
import { SESSION_BOUND_FORMAT_VERSION } from './SessionBoundIngestion.ts';

export function createSessionBoundWriter(sessionBoundFilePath: string): { write(boundTurns: number): void } {
  function write(boundTurns: number): void {
    writeFileAtomically(sessionBoundFilePath, JsonTextUtil.storedFileTextOf({ version: SESSION_BOUND_FORMAT_VERSION, boundTurns }));
  }
  return { write };
}
