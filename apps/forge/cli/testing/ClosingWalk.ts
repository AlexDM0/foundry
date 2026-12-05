/**
 * What the closing end to end and its twin share: the pipeline the setup's agent proposes beside its Build gates, the spec User saves on the
 * draft, the edit the spec's agent proposes on it, and a command posted as Gaia posts it to Hephaestus's API.
 */
import type { DraftEdit }                   from '../../src/domain/tracker-model/@types/PipelineDraftEdit.ts';
import { createLocalFilesBoardStore }       from '../../src/services/store/LocalFilesBoardStore.ts';
import { requireWorkspace }                 from '../../src/services/tracker/Workspace.ts';
import type { ControlCommand }              from '../../src/shared/@types/ControlCommand.ts';
import { fakeAgentAdapter }                 from '../../src/testing/FakeAgentAdapter.ts';
import { LIVE_HOLDERS_LOCK_TAKER }          from '../../src/testing/LockTakers.ts';
import { insideHephaestusControlContextOf } from '../CommandControlContext.ts';

/** The route "Spec, then plan", the review phase on, and the code approved by User. */
export const CLOSING_PIPELINE_EDITS: readonly DraftEdit[] = [
  { kind: 'set-ticket-route', route: 'spec-then-plan' },
  { kind: 'set-review-phase', enabled: true },
  { kind: 'set-code-approver', codeApprover: 'you-approve-the-code' },
];

export const CLOSING_TICKET_ID = '001';

const ACCEPTANCE_LINE = 'A1. The sheet holds a row for each role.';

/** The spec User saves on the draft, which opens its spec and its plan. */
export const CLOSING_SPEC_TEXT = `# Export the example roles\n\n## Acceptance\n\n${ACCEPTANCE_LINE}\n`;

type DocumentProposal = Omit<Extract<ControlCommand, { kind: 'ticket-document-agent-propose' }>, 'kind'>;

/** The spec's agent's edit of the line User wrote, on the version User saved. */
export const CLOSING_SPEC_PROPOSAL: DocumentProposal = {
  baseVersion: 1,
  edits:       [{
    fromLine: 5, toLine: 5, originalLines: [ACCEPTANCE_LINE], replacementLines: ['A1. The sheet holds a row for each role, named.']
  }],
  summary: 'Name the rows',
};

/** The plan its agent writes whole, as a plan made alone is written. */
export const CLOSING_PLAN_PROPOSAL: DocumentProposal = {
  baseVersion: null,
  edits:       [{
    fromLine: 1, toLine: 0, originalLines: [], replacementLines: ['# Plan', '', 'Write the sheet from the example roles.']
  }],
  summary: 'Plan the sheet',
};

const POSTED_AT = '2026-09-18T22:11:03+02:00';

/** A command as Gaia posts it to Hephaestus's API: applied to the board under its lock, which the next pass reads. */
export async function postCommand(repositoryDirectory: string, command: ControlCommand): Promise<void> {
  const boardStore = createLocalFilesBoardStore({ workspace: requireWorkspace(repositoryDirectory), now: () => new Date(POSTED_AT), lockTaker: LIVE_HOLDERS_LOCK_TAKER });
  const context = { ...insideHephaestusControlContextOf(fakeAgentAdapter()), commandChannel: 'api' as const };
  await boardStore.commands.apply({ command, at: POSTED_AT, context });
}

/** User's message on the spec, its agent's proposals applied as they arrive, as the spec's session in Gaia sends them. */
export async function askTheSpecAgent(repositoryDirectory: string): Promise<void> {
  const fileOfTheTicket = { ticketReference: CLOSING_TICKET_ID, fileName: 'spec.md' };
  await postCommand(repositoryDirectory, {
    kind: 'artifact-session-comment', ...fileOfTheTicket, anchor: null, text: 'Name the sheet.'
  });
  await postCommand(repositoryDirectory, { kind: 'artifact-session-mode-set', ...fileOfTheTicket, mode: 'auto-apply' });
}
