/** How a track prints: its JSON row, its one-line listing entry and its `track show` summary, from the Board's facts of the track. */
import type { TrackFacts } from '../../src/domain/tracker-model/@types/Track.ts';

/** A track as `track list` and `track show` name it: its epic's key and title, its branch as git names it, and the Board's facts. */
export interface ShownTrack {
  facts:  TrackFacts;
  title:  string;
  branch: string;
}

const KIND_WORDS: Readonly<Record<TrackFacts['kind'], string>> = Object.freeze({ normal: 'normal track', proto: 'proto-track' });

function ticketListText(ticketIds: readonly string[]): string {
  return ticketIds.length === 0 ? '-' : ticketIds.map((ticketId) => `#${ticketId}`).join(', ');
}

export function trackDocumentOf(track: ShownTrack): Record<string, unknown> {
  const { epicKey, ...facts } = track.facts;
  return {
    key: epicKey, title: track.title, branch: track.branch, ...facts
  };
}

function stateText(facts: TrackFacts): string {
  return facts.mergeTicketId === null ? 'open' : `merging to main with #${facts.mergeTicketId}`;
}

export function trackListingLineOf(track: ShownTrack): string {
  const { facts } = track;
  const waiting   = facts.unsettledTicketIds.length === 0 ? 'nothing unsettled' : `waits on ${ticketListText(facts.unsettledTicketIds)}`;
  return `${facts.epicKey}  ${track.title}  ${KIND_WORDS[facts.kind]}  ${track.branch}  ${stateText(facts)}, ${waiting}`;
}

function pendingSwitchText(facts: TrackFacts): string {
  const pending = facts.pendingKindSwitch;
  return pending === null ? '-' : `becomes a ${KIND_WORDS[pending.kind]} after #${pending.afterTicketId} lands`;
}

function ticketGateSetsText(facts: TrackFacts): string {
  if (facts.ticketGateSets.length === 0) return '-';
  return facts.ticketGateSets.map((ticketGateSet) => `#${ticketGateSet.ticketId} ${ticketGateSet.gateSet}`).join(', ');
}

function dependenciesNotBroughtInText(facts: TrackFacts): string {
  if (facts.dependenciesNotBroughtIn.length === 0) return '-';
  return facts.dependenciesNotBroughtIn.map((pair) => `#${pair.ticketId} waits on #${pair.dependencyTicketId}`).join(', ');
}

export function trackSummaryOf(track: ShownTrack): string {
  const { facts } = track;
  return [
    `Track ${facts.epicKey}: ${track.title}`,
    `  kind:      ${KIND_WORDS[facts.kind]}`,
    `  branch:    ${track.branch}`,
    `  state:     ${stateText(facts)}`,
    `  switch:    ${pendingSwitchText(facts)}`,
    `  tickets:   ${ticketListText(facts.ticketIds)}`,
    `  unsettled: ${ticketListText(facts.unsettledTicketIds)}`,
    `  gate sets: ${ticketGateSetsText(facts)}`,
    `  main in:   ${facts.mainLastInAt}`,
    `  not in:    ${dependenciesNotBroughtInText(facts)}`,
  ].join('\n');
}
