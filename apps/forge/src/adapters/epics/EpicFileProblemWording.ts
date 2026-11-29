import { FrontmatterProblemWording } from '../tickets/FrontmatterProblemWording.ts';
import type { EpicFileProblem }      from './@types/EpicFileProblem.ts';

function sentenceOf(problem: EpicFileProblem): string {
  switch (problem.code) {
    case 'not-an-epic-key':   return `\`${problem.field}\` is not an epic key: ${problem.storedValue}`;
    case 'not-a-colour-slot': return `\`${problem.field}\` is not a colour slot from ${problem.firstSlot} to ${problem.lastSlot}: ${problem.storedValue}`;
    case 'not-a-track-kind':  return `\`${problem.field}\` is neither \`normal\` nor \`proto\`: ${problem.storedValue}`;
    case 'pending-switch-incomplete':
      return `\`${problem.field}\` stands without \`${problem.field === 'pendingTrackKind' ? 'pendingTrackKindAfter' : 'pendingTrackKind'}\`, and a waiting switch needs both`;
    case 'pending-switch-without-a-track':  return 'a waiting kind switch stands on an epic without `track`';
    case 'not-a-ticket-number':             return `\`${problem.field}\` is not a ticket number: ${problem.storedValue}`;
    case 'merged-to-main-not-a-timestamp':  return `\`${problem.field}\` is not a timestamp: ${problem.storedValue}`;
    case 'track-beside-merged-to-main':     return '`track` stands beside `mergedToMainAt`, and a track that merged to main is a plain epic';
    default:                  return FrontmatterProblemWording.sentenceOf(problem);
  }
}

export const EpicFileProblemWording = Object.freeze({ sentenceOf });
