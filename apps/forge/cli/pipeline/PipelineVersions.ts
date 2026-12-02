/**
 * `pipeline versions`: every applied version, lowest first, with who applied it, how and when, and the one draft with its revision and its
 * count of changes. Takes no lock and writes nothing; an unreadable pipeline is refused, as `gate list` refuses it.
 */
import type { PipelineDraftRecord, PipelineVersionRecord } from '../../src/domain/tracker-model/@types/Pipeline.ts';
import { OperationRefusal }                                from '../../src/shared/OperationRefusal.ts';
import { boardReadsOf }                                    from '../BoardStoreOf.ts';
import type { CommandContext }                             from '../CommandContext.ts';
import type { ArgumentParser }                             from '../arguments/ArgumentParser.ts';
import { OutputUtil }                                      from '../utils/OutputUtil.ts';
import { PIPELINE_USAGE }                                  from './constants/PipelineUsage.ts';

interface ListedVersion {
  versionNumber:  number;
  appliedAt:      string;
  appliedBy:      string;
  application:    string;
  appliedThrough: string;
  rolledBackTo:   number | null;
}

interface ListedDraft {
  baseVersionNumber: number | null;
  revision:          number;
  changeCount:       number;
}

function listedVersionOf(version: Readonly<PipelineVersionRecord>): ListedVersion {
  return {
    versionNumber:  version.versionNumber,
    appliedAt:      version.appliedAt,
    appliedBy:      version.appliedBy,
    application:    version.application,
    appliedThrough: version.appliedThrough,
    rolledBackTo:   version.rolledBackTo ?? null,
  };
}

function listedDraftOf(draft: Readonly<PipelineDraftRecord> | null): ListedDraft | null {
  return draft === null ? null : { baseVersionNumber: draft.baseVersionNumber, revision: draft.revision, changeCount: draft.changes.length };
}

function versionLineOf(version: ListedVersion, appliedVersionNumber: number): string {
  const rollback = version.rolledBackTo === null ? '' : `, rolled back to version ${version.rolledBackTo}`;
  const applied = version.versionNumber === appliedVersionNumber ? ' (applied)' : '';
  return `  ${version.versionNumber}${applied}: ${version.application} through the ${version.appliedThrough} at ${version.appliedAt}${rollback}`;
}

function draftLineOf(draft: ListedDraft | null): string {
  if (draft === null) return 'Draft: none';
  const base = draft.baseVersionNumber === null ? 'no version' : `version ${draft.baseVersionNumber}`;
  return `Draft: a copy of ${base} at revision ${draft.revision}, ${draft.changeCount} ${draft.changeCount === 1 ? 'change' : 'changes'}`;
}

export async function listPipelineVersions(commandArguments: ArgumentParser, context: CommandContext): Promise<void> {
  commandArguments.rejectUnknownOptions(['json'], PIPELINE_USAGE.versions);
  commandArguments.rejectExtraPositionals(1, PIPELINE_USAGE.versions);
  const reads = boardReadsOf(context);
  const versionsReading = reads.readPipelineVersions();
  if (versionsReading.verdict === 'older') throw new OperationRefusal('refused', { kind: 'older-pipeline', filePath: versionsReading.location });
  if (versionsReading.verdict === 'malformed') {
    throw new OperationRefusal('refused', { kind: 'malformed-pipeline', filePath: versionsReading.location, problem: versionsReading.problem });
  }
  const draftReading = reads.readPipelineDraft();
  const versions = versionsReading.verdict === 'readable' ? versionsReading.versions.map(listedVersionOf) : [];
  const draft = listedDraftOf(draftReading.verdict === 'readable' ? draftReading.draft : null);
  const appliedVersionNumber = versions.at(-1)?.versionNumber ?? 0;
  const versionLines = versions.length === 0 ? ['  none applied'] : versions.map((version) => versionLineOf(version, appliedVersionNumber));
  const draftUnreadable = draftReading.verdict === 'older' || draftReading.verdict === 'malformed';
  const draftLine = draftUnreadable ? `Draft: ${draftReading.location} cannot be read; pipeline discard drops it` : draftLineOf(draft);
  OutputUtil.printEntity(commandArguments, context, { versions, draft, draftIsReadable: !draftUnreadable }, ['Versions:', ...versionLines, draftLine].join('\n'));
}
