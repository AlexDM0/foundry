/**
 * What a ticket at an approval or at a hook done by User waits for: each file of "You must sign off" its record holds, and the code where the
 * list names it, with its current version and the version signed off at it in this pass. Pure, so the flow and a view read the same.
 */
import type { LogRecord }                    from '../@types/LogRecord.ts';
import type { ApprovalEntry }                from '../@types/Pipeline.ts';
import type { SignOffSubject, TicketRecord } from '../@types/TicketRecord.ts';
import { ArtifactStepUtil }                  from './ArtifactStepUtil.ts';
import { DeliversMatchingUtil }              from './DeliversMatchingUtil.ts';

/** `asked-again`: signed off at a version that is no longer the current one. */
export type ApprovalFileStanding = 'to-sign-off' | 'signed-off' | 'asked-again';

export interface ApprovalFile {
  subject:        SignOffSubject;
  /** The file's current version, or the commit of the code. */
  currentVersion: string;
  /** The newest version signed off at the approval in this pass; `null` for none. */
  signedVersion:  string | null;
  standing:       ApprovalFileStanding;
}

export interface SignOffOfThisPass {
  subject: SignOffSubject;
  version: string;
}

export interface ApprovalWaitReading {
  mustSignOff: readonly ApprovalEntry[];
  record:      Readonly<TicketRecord> | null;
  /** The commit of the code where the list names it; `null` where none was handed over, so nothing asks for the code. */
  codeVersion: string | null;
  signOffs:    readonly SignOffOfThisPass[];
}

function subjectsAreOne(first: Readonly<SignOffSubject>, second: Readonly<SignOffSubject>): boolean {
  if (first.kind === 'code' || second.kind === 'code') return first.kind === second.kind;
  return DeliversMatchingUtil.namesAreOne(first.fileName, second.fileName);
}

/** The record's files whose current entry is a version, each once, in the order the record first names them. */
function currentFileNamesOf(record: Readonly<TicketRecord> | null): string[] {
  if (record === null) return [];
  const names: string[] = [];
  for (const entry of record.entries) {
    if (entry.entry !== 'artifact-version' || names.some((name) => DeliversMatchingUtil.namesAreOne(name, entry.fileName))) continue;
    names.push(entry.fileName);
  }
  return names.filter((name) => ArtifactStepUtil.currentVersionOf(record, name) !== null);
}

/** The subjects the list asks for, with their current version: an entry that matches no file of the record asks for nothing. */
function subjectsToSignOffOf(reading: Readonly<ApprovalWaitReading>): { subject: SignOffSubject; currentVersion: string }[] {
  const { record } = reading;
  const fileNames = currentFileNamesOf(record);
  const subjects: { subject: SignOffSubject; currentVersion: string }[] = [];
  for (const entry of reading.mustSignOff) {
    if (entry.kind === 'the-code') {
      const codeIsListed = subjects.some(({ subject }) => subject.kind === 'code');
      if (reading.codeVersion !== null && !codeIsListed) subjects.push({ subject: { kind: 'code' }, currentVersion: reading.codeVersion });
      continue;
    }
    if (entry.kind !== 'delivered-file' || record === null) continue;
    for (const fileName of fileNames.filter((name) => DeliversMatchingUtil.patternMatches(entry.fileName, name))) {
      const subject: SignOffSubject = { kind: 'artifact', fileName };
      const current = ArtifactStepUtil.currentVersionOf(record, fileName);
      if (current === null || subjects.some((known) => subjectsAreOne(known.subject, subject))) continue;
      subjects.push({ subject, currentVersion: current.version });
    }
  }
  return subjects;
}

/** Each file and the code the approval asks for now, in the list's order. */
function filesOf(reading: Readonly<ApprovalWaitReading>): ApprovalFile[] {
  return subjectsToSignOffOf(reading).map(({ subject, currentVersion }) => {
    const signedVersion = reading.signOffs.findLast((signOff) => subjectsAreOne(signOff.subject, subject))?.version ?? null;
    const standing: ApprovalFileStanding = signedVersion === null ? 'to-sign-off' : signedVersion === currentVersion ? 'signed-off' : 'asked-again';
    return {
      subject, currentVersion, signedVersion, standing
    };
  });
}

/** The approval passes once every file it asks for has a sign-off at its current version; one that asks for nothing passes at once. */
function hasPassed(files: readonly ApprovalFile[]): boolean {
  return files.every((file) => file.standing === 'signed-off');
}

/** How the log names a sign-off's subject: the file's name, or `null` for the code. */
function loggedFileOf(subject: Readonly<SignOffSubject>): string | null {
  return subject.kind === 'artifact' ? subject.fileName : null;
}

function subjectOfLoggedFile(file: string | null): SignOffSubject {
  return file === null ? { kind: 'code' } : { kind: 'artifact', fileName: file };
}

/** The sign-offs at an approval of the merge since the ticket's newest queue or ask again, which starts its pass; all of them before a queue. */
function signOffsOfThisMergePassOf(logRecords: readonly LogRecord[], ticketId: string, approvalRowId: string): SignOffOfThisPass[] {
  const passStart = logRecords.findLastIndex((record) => (record.kind === 'merge-queued' || record.kind === 'code-asked-again') && record.ticketId === ticketId);
  return logRecords.slice(passStart + 1).flatMap((record) => (record.kind === 'sign-off' && record.ticketId === ticketId && record.fields.approval === approvalRowId
    ? [{ subject: subjectOfLoggedFile(record.fields.file), version: record.fields.version }]
    : []));
}

export const ApprovalWaitUtil = Object.freeze({
  filesOf,
  hasPassed,
  subjectsAreOne,
  loggedFileOf,
  subjectOfLoggedFile,
  signOffsOfThisMergePassOf,
});
