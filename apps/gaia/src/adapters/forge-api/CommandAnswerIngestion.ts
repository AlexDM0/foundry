/**
 * The ingestion of a forge's answer to a board command (`POST /api/v3/commands`): 200 applied, with a pipeline command's result, 423 held, any
 * other status a refusal with the forge's code, fields and sentence unchanged and a refused draft edit's place, each under `controlVersion`
 * as `CONTRACT_VERSIONS` knows it. A body at another control version, or one that is no such answer, is `unreadable`.
 */
import type { PipelineDraftRefusalPlaceDocument, PipelineRecordCommandResultDocument } from 'forge-contracts/PipelineRecordDocuments';

import { DocumentShapeUtil, type ShapeOf }                                       from '../../lib/json-value/DocumentShapeUtil.ts';
import { JsonValueUtil }                                                         from '../../lib/json-value/JsonValueUtil.ts';
import type { BoardCommandAnswer }                                               from '../../shared/@types/board/BoardCommandAnswer.ts';
import type { BoardPipelineDraftRefusalPlace, BoardPipelineRecordCommandResult } from '../../shared/@types/board/BoardPipelineRecord.ts';
import { CONTRACT_VERSIONS }                                                     from '../../shared/constants/ContractVersions.ts';
import { ContractVersionUtil }                                                   from '../../shared/utils/ContractVersionUtil.ts';
import type { ForgeCommandAppliedAnswer, ForgeCommandRefusalAnswer }             from './@types/ForgeStreamDocuments.ts';
import { DRAFT_REFUSAL_PLACE_SHAPE, PIPELINE_RECORD_COMMAND_RESULT_SHAPES }      from './constants/PipelineRecordShapes.ts';
import { PipelineRecordMapUtil }                                                 from './utils/PipelineRecordMapUtil.ts';

const APPLIED_STATUS = 200;
const INSTALL_HELD_STATUS = 423;

const VERSION_KEYS = { majorKey: 'controlVersion' } as const;

const APPLIED_ANSWER_SHAPE = {
  controlVersion: 'whole-number',
  outcome:        { oneOf: ['done', 'nothing-to-do'] },
  result:         'passed-over',
} as const satisfies ShapeOf<ForgeCommandAppliedAnswer>;

const REFUSAL_ANSWER_SHAPE = {
  controlVersion: 'whole-number',
  refusal:        'text',
  fields:         { recordOf: 'json' },
  text:           'text',
} as const satisfies ShapeOf<ForgeCommandRefusalAnswer>;

/**
 * The job an applied command started, read as `result.job.id`, as an applied `intake-start` names its product owner; `null` from any other
 * result. The result is the forge's own record, which no contract declares, so this key and `versionNumber` are all Gaia reads of it.
 */
function startedJobIdOf(result: unknown): string | null {
  const resultRecord = JsonValueUtil.jsonObjectOf(result);
  const job = resultRecord === null ? null : JsonValueUtil.jsonObjectOf(JsonValueUtil.ownValueOf(resultRecord, 'job'));
  const jobId = job === null ? null : JsonValueUtil.ownValueOf(job, 'id');
  return typeof jobId === 'string' ? jobId : null;
}

/** The version an applied `ticket-document-save` left at the head, read as `result.versionNumber`; `null` from any other result. */
function writtenVersionNumberOf(result: unknown): number | null {
  const resultRecord = JsonValueUtil.jsonObjectOf(result);
  const versionNumber = resultRecord === null ? null : JsonValueUtil.ownValueOf(resultRecord, 'versionNumber');
  return typeof versionNumber === 'number' && Number.isSafeInteger(versionNumber) && versionNumber > 0 ? versionNumber : null;
}

const RESULT_KEY = 'result';
const PLACE_KEY = 'place';
const VERSION_KEY = 'version';
const DRAFT_KEY = 'draft';

type PipelineRecordResultReading =
  | { readonly verdict: 'none' }
  | { readonly verdict: 'read'; readonly result: BoardPipelineRecordCommandResult }
  | { readonly verdict: 'unreadable'; readonly invalidKeys: readonly string[] };

/** The result of a command of the pipeline's draft, which names its kind; any other result is none, and a misshapen one names its keys. */
function pipelineRecordResultOf(result: unknown): PipelineRecordResultReading {
  const resultRecord = JsonValueUtil.jsonObjectOf(result);
  const kind = resultRecord === null ? undefined : JsonValueUtil.ownValueOf(resultRecord, 'kind');
  if (typeof kind !== 'string' || !Object.hasOwn(PIPELINE_RECORD_COMMAND_RESULT_SHAPES, kind)) return { verdict: 'none' };
  const shape = PIPELINE_RECORD_COMMAND_RESULT_SHAPES[kind as PipelineRecordCommandResultDocument['kind']];
  const invalidKeys = DocumentShapeUtil.invalidKeysOf(result, shape);
  if (invalidKeys.length > 0) return { verdict: 'unreadable', invalidKeys: invalidKeys.map((key) => `${RESULT_KEY}.${key}`) };
  // An update answers the version it applied or the draft that waits for its board documents' commit: one of the two, never neither.
  if (resultRecord !== null && !Object.hasOwn(resultRecord, VERSION_KEY) && !Object.hasOwn(resultRecord, DRAFT_KEY)) {
    return { verdict: 'unreadable', invalidKeys: [`${RESULT_KEY}.${VERSION_KEY}`] };
  }
  return { verdict: 'read', result: PipelineRecordMapUtil.commandResultOf(result as PipelineRecordCommandResultDocument) };
}

/** The place a refused edit of the draft falls; a refusal without one, or with one Gaia cannot read, is shown at the top. */
function draftRefusalPlaceOf(fields: Readonly<Record<string, unknown>>): BoardPipelineDraftRefusalPlace | null {
  if (!Object.hasOwn(fields, PLACE_KEY)) return null;
  const place = fields[PLACE_KEY];
  if (DocumentShapeUtil.invalidKeysOf(place, DRAFT_REFUSAL_PLACE_SHAPE).length > 0) return null;
  return PipelineRecordMapUtil.refusalPlaceOf(place as PipelineDraftRefusalPlaceDocument);
}

export class CommandAnswerIngestion {
  public answerOf(status: number, body: unknown): BoardCommandAnswer {
    if (ContractVersionUtil.readMajorOf(body, VERSION_KEYS, CONTRACT_VERSIONS.forgeControl) === null) {
      return { outcome: 'unreadable', status, invalidKeys: [VERSION_KEYS.majorKey] };
    }
    if (status === APPLIED_STATUS) {
      const invalidKeys = DocumentShapeUtil.invalidKeysOf(body, APPLIED_ANSWER_SHAPE);
      if (invalidKeys.length > 0) return { outcome: 'unreadable', status, invalidKeys };
      const applied = body as ForgeCommandAppliedAnswer;
      const pipelineRecordResult = pipelineRecordResultOf(applied.result);
      if (pipelineRecordResult.verdict === 'unreadable') return { outcome: 'unreadable', status, invalidKeys: pipelineRecordResult.invalidKeys };
      return {
        outcome:              'applied',
        applied:              applied.outcome,
        startedJobId:         startedJobIdOf(applied.result),
        writtenVersionNumber: writtenVersionNumberOf(applied.result),
        pipelineRecordResult: pipelineRecordResult.verdict === 'read' ? pipelineRecordResult.result : null,
      };
    }
    const invalidKeys = DocumentShapeUtil.invalidKeysOf(body, REFUSAL_ANSWER_SHAPE);
    if (invalidKeys.length > 0) return { outcome: 'unreadable', status, invalidKeys };
    const answer = body as ForgeCommandRefusalAnswer;
    const refusal = { code: answer.refusal, fields: answer.fields, sentence: answer.text };
    if (status === INSTALL_HELD_STATUS) return { outcome: 'install-held', refusal };
    return {
      outcome: 'refused', status, refusal, draftRefusalPlace: draftRefusalPlaceOf(answer.fields)
    };
  }
}
