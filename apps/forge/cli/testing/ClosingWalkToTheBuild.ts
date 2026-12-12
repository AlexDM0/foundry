/**
 * The closing walk on a build job drive up to its ticket's build, which the closing end to end and its later cases share: an empty board set
 * up to version 1 on "Spec, then plan", one ticket filed, its spec's and its plan's agents scripted, and User's sign-offs of both.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join }                     from 'node:path';

import type { DraftEdit, GateFields }      from '../../src/domain/tracker-model/@types/PipelineDraftEdit.ts';
import type { DrivePass }                  from '../../src/services/hephaestus/DrivePass.ts';
import { HatchInbox }                      from '../../src/services/hephaestus/HatchInbox.ts';
import { JobArtifactFolder }               from '../../src/services/hephaestus/JobArtifactFolder.ts';
import type { RecordedTalosStages }        from '../../src/testing/RecordedTalosStages.ts';
import type { BuildJobDrive, LoggedEntry } from './BuildJobDrive.ts';
import {
  askTheSpecAgent,
  CLOSING_PIPELINE_EDITS,
  CLOSING_PLAN_PROPOSAL,
  CLOSING_SPEC_PROPOSAL,
  CLOSING_SPEC_TEXT,
  CLOSING_TICKET_ID
} from './ClosingWalk.ts';
import { sessionTakingOneTurn, writeAgentRequest } from './DocumentSessionTurns.ts';
import type { createSetupWalk }                    from './SetupWalk.ts';
import { storedTicketStateIn }                     from './StoredTicketState.ts';

/** The illustration a plan delivers beside `plan.md`, which the plan agent leaves in its folder and hands over. */
const PLAN_ILLUSTRATION = { fileName: 'illustration-1.html', text: '<p>The sheet, one row per role.</p>\n' };

/** The board's two Build gates, as the setup's agent proposed them; each line ends green. */
export const CLOSING_BUILD_GATE_LINES = ['bun run typecheck', 'bun test'];

/** A gate of the review's gate step, which runs on each review's commit and on a bring-up's merge; a case defines it in its setup. */
export const CLOSING_REVIEW_GATE: GateFields = {
  name: 'checks', folder: null, command: 'bun run check', fixCommand: null, network: { kind: 'does-not-reach' }, writesOutsideWorktree: [], definedBy: [],
};

export const CLOSING_REVIEW_GATE_DEFINED: DraftEdit = { kind: 'define-gate', gate: CLOSING_REVIEW_GATE, placeInGateStep: 'review-gates' };

/** The document agent proposes on its document in its turn and calls it ready, each request written to its Hatch folder. */
const DOCUMENT_AGENT_WORKS = 'document agent works';

export function createClosingWalkToTheBuild(drive: BuildJobDrive, world: RecordedTalosStages, walk: ReturnType<typeof createSetupWalk>) {
  const { buildCase, run } = drive;

  function documentAgentLaunches(): LoggedEntry[] {
    return drive.loggedEntries('job-launched').filter((entry) => entry.fields['kind'] === 'document-agent');
  }

  function loggedFieldsOf(kind: string): Record<string, unknown>[] {
    return drive.loggedEntries(kind).map((entry) => entry.fields);
  }

  function ticketStatus(): unknown {
    return storedTicketStateIn(buildCase.repositoryDirectory, CLOSING_TICKET_ID)['status'];
  }

  /** The spec's agent edits User's line; the plan's writes the plan whole and hands over its illustration; each then calls its document ready. */
  function scriptTheDocumentAgents(): void {
    world.scriptShell(DOCUMENT_AGENT_WORKS, () => {
      const launched = documentAgentLaunches().at(-1);
      const jobId = String(launched?.jobId);
      const writesThePlan = launched?.fields['fileName'] === 'plan.md';
      if (writesThePlan) {
        const artifactFolder = JobArtifactFolder.artifactFolderOf(HatchInbox.hatchDirectoryOf(buildCase.repositoryDirectory, jobId));
        mkdirSync(artifactFolder, { recursive: true });
        writeFileSync(join(artifactFolder, PLAN_ILLUSTRATION.fileName), PLAN_ILLUSTRATION.text);
        writeAgentRequest(buildCase.repositoryDirectory, jobId, { kind: 'artifact-hand-over' });
      }
      writeAgentRequest(buildCase.repositoryDirectory, jobId, { kind: 'ticket-document-agent-propose', ...(writesThePlan ? CLOSING_PLAN_PROPOSAL : CLOSING_SPEC_PROPOSAL) });
      writeAgentRequest(buildCase.repositoryDirectory, jobId, { kind: 'ticket-document-agent-ready' });
    });
  }

  /**
   * The setup from an empty board to version 1 on "Spec, then plan", the review phase on and the code approved by User, with the further
   * edits a case names, landed.
   */
  async function applyVersionOne(furtherEdits: readonly DraftEdit[] = []): Promise<void> {
    await walk.startAtBilling();
    await walk.walkResearch();
    await walk.walkConstitution();
    await walk.walkPipeline([...CLOSING_PIPELINE_EDITS, ...furtherEdits]);
    await walk.applyAndLand();
  }

  /** The ticket filed with User's spec, and User's message to its spec's agent; the pass that serves it. */
  async function fileTheTicketAndAskItsSpec(): Promise<DrivePass> {
    await run(['ticket', 'add', '--type', 'ticket', 'Export the example roles']);
    await run(['artifact', 'edit', CLOSING_TICKET_ID, 'spec.md', '--text', CLOSING_SPEC_TEXT]);
    scriptTheDocumentAgents();
    buildCase.sessionStepsOfReportTitle = { '': sessionTakingOneTurn('fake-document-session', DOCUMENT_AGENT_WORKS) };
    await askTheSpecAgent(buildCase.repositoryDirectory);
    return walk.startPass();
  }

  async function untilTheSpecIsApplied(pass: DrivePass): Promise<void> {
    await drive.passUntil(pass, () => loggedFieldsOf('ticket-document-proposal-settled').length > 0, 'the spec agent\'s proposal applied');
    await drive.passUntil(pass, () => true, 'a pass at Approve the spec');
  }

  /** User signs the spec off, and its plan's agent writes the plan. */
  async function signOffTheSpecUntilThePlan(pass: DrivePass): Promise<void> {
    await run(['ticket', 'sign-off', CLOSING_TICKET_ID, 'spec.md']);
    await drive.passUntil(pass, () => loggedFieldsOf('ticket-document-versioned').some((fields) => fields['document'] === 'plan'), 'the plan written');
    await drive.passUntil(pass, () => true, 'a pass at Approve the plan');
  }

  /** User signs the plan off, which commits the ticket to its build; each Build gate's line ends green. */
  async function signOffThePlan(): Promise<void> {
    await run(['ticket', 'sign-off', CLOSING_TICKET_ID, 'plan.md']);
    for (const line of CLOSING_BUILD_GATE_LINES) world.scriptLine(line, {});
  }

  /** The whole walk up to the committed ticket, for a case that starts at its build. */
  async function walkToTheBuild(furtherEdits: readonly DraftEdit[] = []): Promise<DrivePass> {
    await applyVersionOne(furtherEdits);
    const pass = await fileTheTicketAndAskItsSpec();
    await untilTheSpecIsApplied(pass);
    await signOffTheSpecUntilThePlan(pass);
    await signOffThePlan();
    return pass;
  }

  return {
    documentAgentLaunches,
    loggedFieldsOf,
    ticketStatus,
    applyVersionOne,
    fileTheTicketAndAskItsSpec,
    untilTheSpecIsApplied,
    signOffTheSpecUntilThePlan,
    signOffThePlan,
    walkToTheBuild,
  };
}
