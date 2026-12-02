/** The words of why the store lists a ticket, an epic, a draft or a ticket's session record as unreadable, for the line that reports it. */
import type { UnreadableTicketProblem } from '../shared/@types/UnreadableTicketProblem.ts';
import type {
  FileNameNamesAnotherKeyProblem,
  UnreadableArtifactSessionProblem,
  UnreadableDraftProblem,
  UnreadableEpicProblem
} from './@types/UnreadableRecordProblem.ts';
import { ArtifactSessionProblemWording } from './artifact-sessions/ArtifactSessionProblemWording.ts';
import { DraftFileProblemWording }       from './drafts/DraftFileProblemWording.ts';
import { EpicFileProblemWording }        from './epics/EpicFileProblemWording.ts';
import { TicketStateProblemWording }     from './ticket-states/TicketStateProblemWording.ts';

function fileNameSentenceOf(problem: FileNameNamesAnotherKeyProblem): string {
  return `the file name says ${problem.keyInFileName} but its \`${problem.field}\` is ${problem.storedKey}`;
}

function ticketSentenceOf(problem: UnreadableTicketProblem): string {
  return TicketStateProblemWording.sentenceOf(problem);
}

function epicSentenceOf(problem: UnreadableEpicProblem): string {
  return problem.code === 'file-name-names-another-key' ? fileNameSentenceOf(problem) : EpicFileProblemWording.sentenceOf(problem);
}

function draftSentenceOf(problem: UnreadableDraftProblem): string {
  return problem.code === 'file-name-names-another-key' ? fileNameSentenceOf(problem) : DraftFileProblemWording.sentenceOf(problem);
}

function artifactSessionSentenceOf(problem: UnreadableArtifactSessionProblem): string {
  return ArtifactSessionProblemWording.sentenceOf(problem);
}

export const UnreadableRecordProblemWording = Object.freeze({
  ticketSentenceOf, epicSentenceOf, draftSentenceOf, artifactSessionSentenceOf
});
