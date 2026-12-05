/**
 * The model of editing an applied pipeline, pure: the footer's count and version, the panel head, the board note, the change cards and the
 * commands of Ask the pipeline agent to check and Discard.
 */
import { PAGE_CONTRACT_VERSIONS }                            from '../../../../../src/shared/constants/PageContractVersions.ts';
import type { BoardCommandDocument }                         from '../../../../@types/board/BoardCommandDocument.ts';
import { CountTextUtil }                                     from '../../../../shared/utils/CountTextUtil.ts';
import type { PanelStatus }                                  from '../PipelinePanel.tsx';
import type { PipelineViewFacts }                            from '../PipelineViewModel.ts';
import { NOT_LAUNCHED_PANEL_STATUS, type AgentSessionState } from '../agent-panel/AgentSessionModel.ts';
import type { ChangeListEditing }                            from '../apply/ChangeListModel.ts';

/** "4 changes · version 2 → 3"; only the count for a pipeline that no Apply numbered. */
function footerSummaryOf(changeCount: number, appliedRevision: number | null): string {
  const countText = CountTextUtil.countedPhrase(changeCount, 'change', 'changes');
  return appliedRevision === null ? countText : `${countText} · version ${appliedRevision} → ${appliedRevision + 1}`;
}

/** "Version 2 → 3" beside the Changes panel's name; null for a pipeline no Apply numbered. */
function versionStepTextOf(appliedRevision: number | null): string | null {
  return appliedRevision === null ? null : `Version ${appliedRevision} → ${appliedRevision + 1}`;
}

/** The Pipeline agent tab's dot and word: whether the agent's job runs, or that forge did not start it. */
function agentStatusOf(sessionState: AgentSessionState): PanelStatus {
  if (sessionState === 'not-launched') return NOT_LAUNCHED_PANEL_STATUS;
  return sessionState === 'stopped' ? { tone: 'idle', text: 'Not running' } : { tone: 'working', text: 'Running' };
}

/** "The board keeps running on version 2 until Apply." */
function boardNoteOf(appliedRevision: number | null): string {
  const version = appliedRevision === null ? 'the applied pipeline' : `version ${appliedRevision}`;
  return `The board keeps running on ${version} until Apply.`;
}

/** What the change cards read beside the change list: the flow, the applied pipeline, the draft and the profile runs. */
function changeListEditingOf(facts: PipelineViewFacts): ChangeListEditing | null {
  const flow = facts.pipeline.flow ?? null;
  if (flow === null) return null;
  return {
    flow,
    base:        facts.pipeline.applied.readingVerdict === 'readable' ? facts.pipeline.applied.pipeline : null,
    draft:       facts.pipeline.setup?.record.draft ?? null,
    profileRuns: facts.pipeline.profileRuns ?? [],
    defaults:    facts.limits,
  };
}

/** "Changes, 10 changes": what the tab's count means. */
function changesTabNameOf(changeCount: number): string {
  return `Changes, ${CountTextUtil.countedPhrase(changeCount, 'change', 'changes')}`;
}

function checkCommandOf(setupId: string): BoardCommandDocument {
  return { boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'pipeline-check', setupId };
}

function discardCommandOf(setupId: string): BoardCommandDocument {
  return { boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'pipeline-draft-discard', setupId };
}

export const PipelineEditingModel = Object.freeze({
  footerSummaryOf,
  versionStepTextOf,
  agentStatusOf,
  boardNoteOf,
  changeListEditingOf,
  changesTabNameOf,
  checkCommandOf,
  discardCommandOf,
});
