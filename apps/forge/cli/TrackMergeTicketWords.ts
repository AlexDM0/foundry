/** The title and body of a track-merge ticket, filled from its prompt in `resources/prompts/`: the prompt's first line is the title. */
import { readFileSync } from 'node:fs';

import type { TrackMergeKind, TrackMergeTicketText }           from '../src/domain/tracker-model/@types/Track.ts';
import type { TrackMergeTicketFacts, TrackMergeTicketWording } from '../src/shared/@types/TrackMergeTicketWording.ts';
import { filledTemplateOf }                                    from '../src/shared/FilledTemplate.ts';
import { resourceFilePathOf }                                  from '../src/shared/ResourceFilePath.ts';

const PROMPT_FILE_OF_MERGE: Readonly<Record<TrackMergeKind, string>> = Object.freeze({
  'merge-to-main': 'MergeToMainTicketBody.md',
  'bring-main-in': 'BringMainInTicketBody.md',
});

const TITLE_HEADING_PREFIX = '# ';

function ticketListOf(ticketIds: readonly string[]): string {
  return ticketIds.length === 0 ? 'No ticket is on the track yet.' : ticketIds.map((ticketId) => `- #${ticketId}`).join('\n');
}

function textOf(merge: TrackMergeKind, facts: TrackMergeTicketFacts): TrackMergeTicketText {
  const template = readFileSync(resourceFilePathOf('prompts', PROMPT_FILE_OF_MERGE[merge]), 'utf8');
  const filled   = filledTemplateOf(template, {
    epicKey:     facts.epicKey,
    epicTitle:   facts.epicTitle,
    trackBranch: facts.trackBranch,
    mainLine:    facts.mainLine,
    ticketList:  ticketListOf(facts.ticketIds),
  });
  const [titleLine = '', ...bodyLines] = filled.split('\n');
  const title = titleLine.startsWith(TITLE_HEADING_PREFIX) ? titleLine.slice(TITLE_HEADING_PREFIX.length) : titleLine;
  return { title: title.trim(), body: `${bodyLines.join('\n').trim()}\n` };
}

export const TRACK_MERGE_TICKET_WORDS: TrackMergeTicketWording = Object.freeze({ textOf });
