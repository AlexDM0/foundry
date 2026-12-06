/**
 * One applied version, `pipeline-versions/<number>.json`, read whole: its envelope, then its definition and the identifiers it issued through
 * the definition's validation. An earlier format is `older` and a damaged file malformed, never a throw.
 */
import {
  APPLIED_THROUGH_CHANNELS,
  PIPELINE_APPLICATION_KINDS,
  PIPELINE_DEFINITION_FORMAT_VERSION,
  type PipelineVersionRecord,
  type UserId
} from '../../domain/tracker-model/@types/Pipeline.ts';
import type { PipelineProblem }        from '../../domain/tracker-model/@types/PipelineProblem.ts';
import type { PipelineVersionReading } from '../../domain/tracker-model/@types/PipelineRecordReadings.ts';
import { PipelineFile }                from './PipelineFile.ts';
import { PipelineRecordFileUtil }      from './utils/PipelineRecordFileUtil.ts';

const VERSION_KEYS = [
  'formatVersion',
  'versionNumber',
  'appliedAt',
  'appliedBy',
  'application',
  'appliedThrough',
  'rolledBackTo',
  'identifiersIssued',
  'definition',
  'boardDocumentsCommit',
] as const satisfies readonly (keyof PipelineVersionRecord)[];

const USER_IDS: readonly UserId[] = ['USER'];

const LOWEST_VERSION_NUMBER = 1;

/** A rollback names the version it copies, and nothing else does. */
function rolledBackToOf(document: Record<string, unknown>, application: PipelineVersionRecord['application']): { value: number | undefined } | { problem: PipelineProblem } {
  const { rolledBackTo } = document;
  if (application !== 'rollback') {
    if (rolledBackTo === undefined) return { value: undefined };
    return { problem: { code: 'unknown-pipeline-key', key: 'rolledBackTo', knownKeys: VERSION_KEYS.filter((key) => key !== 'rolledBackTo') } };
  }
  if (rolledBackTo === undefined) return { problem: { code: 'missing', field: 'rolledBackTo' } };
  return PipelineRecordFileUtil.wholeNumberOf(rolledBackTo, 'rolledBackTo', LOWEST_VERSION_NUMBER);
}

function versionOf(document: Record<string, unknown>, versionNumberOfFileName: number): { value: PipelineVersionRecord } | { problem: PipelineProblem } {
  const unknownKey = PipelineRecordFileUtil.unknownKeyProblemOf(document, VERSION_KEYS);
  if (unknownKey !== null) return { problem: unknownKey };
  const versionNumber = PipelineRecordFileUtil.wholeNumberOf(document['versionNumber'], 'versionNumber', LOWEST_VERSION_NUMBER);
  if ('problem' in versionNumber) return versionNumber;
  // The file's name is the number every reader finds it by, so a file that says another is damage.
  if (versionNumber.value !== versionNumberOfFileName) return { problem: { code: 'not-one-of', field: 'versionNumber', choices: [String(versionNumberOfFileName)] } };
  const appliedAt = PipelineRecordFileUtil.nonBlankTextOf(document['appliedAt'], 'appliedAt');
  if ('problem' in appliedAt) return appliedAt;
  const appliedBy = PipelineRecordFileUtil.wordOf(document['appliedBy'], 'appliedBy', USER_IDS);
  if ('problem' in appliedBy) return appliedBy;
  const application = PipelineRecordFileUtil.wordOf(document['application'], 'application', PIPELINE_APPLICATION_KINDS);
  if ('problem' in application) return application;
  const appliedThrough = PipelineRecordFileUtil.wordOf(document['appliedThrough'], 'appliedThrough', APPLIED_THROUGH_CHANNELS);
  if ('problem' in appliedThrough) return appliedThrough;
  const rolledBackTo = rolledBackToOf(document, application.value);
  if ('problem' in rolledBackTo) return rolledBackTo;
  if (document['boardDocumentsCommit'] === undefined) return { problem: { code: 'missing', field: 'boardDocumentsCommit' } };
  const boardDocumentsCommit = PipelineRecordFileUtil.gitObjectNameOrNullOf(document['boardDocumentsCommit'], 'boardDocumentsCommit');
  if ('problem' in boardDocumentsCommit) return boardDocumentsCommit;
  const definition = PipelineFile.definitionReadingOf(document['definition'], 'definition');
  if (definition.verdict === 'malformed') return { problem: definition.problem };
  const identifiersIssued = PipelineFile.identifiersIssuedReadingOf(document['identifiersIssued'], 'identifiersIssued', definition.definition);
  if (identifiersIssued.verdict === 'malformed') return { problem: identifiersIssued.problem };
  return {
    value: {
      formatVersion:        PIPELINE_DEFINITION_FORMAT_VERSION,
      versionNumber:        versionNumber.value,
      appliedAt:            appliedAt.value,
      appliedBy:            appliedBy.value,
      application:          application.value,
      appliedThrough:       appliedThrough.value,
      ...(rolledBackTo.value === undefined ? {} : { rolledBackTo: rolledBackTo.value }),
      identifiersIssued:    identifiersIssued.identifiersIssued,
      definition:           definition.definition,
      boardDocumentsCommit: boardDocumentsCommit.value,
    },
  };
}

/** A version read from its parsed document; the writer maps through it, so what is written is what is read. */
function versionReadingOf(document: Record<string, unknown>, versionNumberOfFileName: number, location: string): PipelineVersionReading {
  const formatVersion = PipelineRecordFileUtil.formatVersionVerdictOf(document, PIPELINE_DEFINITION_FORMAT_VERSION);
  if (formatVersion.verdict === 'older') return { verdict: 'older', location };
  if (formatVersion.verdict === 'malformed') return { verdict: 'malformed', location, problem: formatVersion.problem };
  const version = versionOf(document, versionNumberOfFileName);
  return 'problem' in version ? { verdict: 'malformed', location, problem: version.problem } : { verdict: 'readable', version: version.value };
}

export class PipelineVersionFileIngestion {
  constructor(
    private readonly versionFilePath: string,
    /** The number the file's name holds. */
    private readonly versionNumberOfFileName: number,
  ) {}

  read(): PipelineVersionReading {
    const stored = PipelineRecordFileUtil.storedDocumentOf(this.versionFilePath);
    if (stored.verdict === 'absent') return stored;
    if (stored.verdict === 'malformed') return { verdict: 'malformed', location: this.versionFilePath, problem: stored.problem };
    return versionReadingOf(stored.document, this.versionNumberOfFileName, this.versionFilePath);
  }

  static readingOfDocument(document: Record<string, unknown>, versionNumberOfFileName: number, location: string): PipelineVersionReading {
    return versionReadingOf(document, versionNumberOfFileName, location);
  }
}
