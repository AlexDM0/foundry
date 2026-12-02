/** The check and the copy of a hand-over's `madeFrom`, shared by the stored log's validation and its mapping back. */
import type { MadeFrom }         from '../../../domain/tracker-model/@types/MadeFrom.ts';
import { JsonRecordUtil }        from '../../../lib/json-record/JsonRecordUtil.ts';
import type { LogRecordProblem } from '../../../shared/@types/LogFileProblem.ts';

function textProblem(value: unknown, path: string): LogRecordProblem | null {
  return typeof value === 'string' && value.trim() !== '' ? null : { code: 'field-blank', field: path };
}

function fileProblem(file: unknown, path: string): LogRecordProblem | null {
  if (!JsonRecordUtil.valueIsAPlainObject(file)) return { code: 'field-not-an-object', field: path };
  return textProblem(file['fileName'], `${path}.fileName`) ?? textProblem(file['version'], `${path}.version`);
}

function madeFromProblem(value: unknown, path: string): LogRecordProblem | null {
  if (!JsonRecordUtil.valueIsAPlainObject(value)) return { code: 'field-not-an-object', field: path };
  const { files } = value;
  if (!Array.isArray(files)) return { code: 'field-not-a-list', field: `${path}.files` };
  for (const [index, file] of (files as unknown[]).entries()) {
    const problem = fileProblem(file, `${path}.files[${index}]`);
    if (problem !== null) return problem;
  }
  return value['mainCommit'] === null ? null : textProblem(value['mainCommit'], `${path}.mainCommit`);
}

/** `madeFrom` is a value `madeFromProblem` passed; only the known keys are kept, in stored order. */
function madeFromCopyOf(madeFrom: unknown): MadeFrom {
  const stored = madeFrom as MadeFrom;
  return { files: stored.files.map((file) => ({ fileName: file.fileName, version: file.version })), mainCommit: stored.mainCommit };
}

export const MadeFromFieldsUtil = Object.freeze({ madeFromProblem, madeFromCopyOf });
