/**
 * The labelled data a session was last given, the constitution among it, kept in the folder of the job that owns the session, so the message
 * that resumes the session carries it again once it changed. A resumed instance's text waits in its own job folder for its resume line.
 */
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join }                                from 'node:path';

import { writeFileAtomically } from '../../lib/atomic-file/AtomicFile.ts';

const GIVEN_FILE = 'labelled-data-given.md';

function resumeNoticePathOf(jobFolder: string, instance: number): string {
  return join(jobFolder, `labelled-data-${instance}.md`);
}

/** `null` when nothing was recorded, or the record cannot be read, so the data is given again. */
function givenTextOf(sessionOwnerJobFolder: string): string | null {
  try {
    return readFileSync(join(sessionOwnerJobFolder, GIVEN_FILE), 'utf8');
  } catch {
    return null;
  }
}

/** Whether a resumed session must be given the data again: it holds some, and the session was given other data or none it can tell. */
function changedSinceGiven(sessionOwnerJobFolder: string, labelledData: string): boolean {
  return labelledData.trim() !== '' && givenTextOf(sessionOwnerJobFolder) !== labelledData;
}

/** Recorded only once the session that takes the data launched, so a launch tried again gives it again. */
function recordGiven(sessionOwnerJobFolder: string, labelledData: string): void {
  mkdirSync(sessionOwnerJobFolder, { recursive: true });
  writeFileAtomically(join(sessionOwnerJobFolder, GIVEN_FILE), labelledData);
}

function storeResumeNotice(jobFolder: string, instance: number, labelledData: string): void {
  mkdirSync(jobFolder, { recursive: true });
  writeFileAtomically(resumeNoticePathOf(jobFolder, instance), labelledData);
}

/** The data a resumed instance's line carries after it; empty when its launch found nothing changed. */
function resumeNoticeOf(jobFolder: string, instance: number): string {
  const noticePath = resumeNoticePathOf(jobFolder, instance);
  if (!existsSync(noticePath)) return '';
  try {
    return readFileSync(noticePath, 'utf8');
  } catch {
    return '';
  }
}

export const SessionLabelledData = Object.freeze({
  changedSinceGiven, recordGiven, storeResumeNotice, resumeNoticeOf
});
