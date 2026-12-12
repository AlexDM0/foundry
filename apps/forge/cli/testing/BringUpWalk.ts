/**
 * The closing walk's bring-up before the approval, which its cases share: the main line moves while the review's gate runs, the ticket waits
 * at Approve the code behind it, and the reviewer's session merges the main line in once User asks for the bring-up.
 */
import { expect } from 'bun:test';

import { PipelineDefinitionUtil } from '../../src/domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import type { DrivePass }         from '../../src/services/hephaestus/DrivePass.ts';
import { readPipelineVersions }   from '../../src/services/tracker/PipelineRecordStore.ts';
import { requireWorkspace }       from '../../src/services/tracker/Workspace.ts';
import {
  FAKE_HEAD_PLACEHOLDER,
  fakeResultLine,
  fakeStartedLine,
  type FakeAgentStep
} from '../../src/testing/FakeAgentAdapter.ts';
import type { RecordedGit }                                 from '../../src/testing/RecordedGit.ts';
import type { RecordedFlowStageName }                       from '../../src/testing/RecordedGitFlow.ts';
import type { RecordedTalosStages }                         from '../../src/testing/RecordedTalosStages.ts';
import type { BuildJobDrive }                               from './BuildJobDrive.ts';
import { CLOSING_REVIEW_GATE, CLOSING_REVIEW_GATE_DEFINED } from './ClosingWalkToTheBuild.ts';
import type { createClosingWalkToTheBuild }                 from './ClosingWalkToTheBuild.ts';

/** The stage the main line moves in while the review's gate runs, and the one the agent's merge of it leaves. */
export interface BringUpStages {
  movedDuringTheReview: RecordedFlowStageName;
  broughtUp:            RecordedFlowStageName;
}

const BRINGS_THE_MAIN_LINE_IN = 'merge the main line in';

export function createBringUpWalk(
  drive: BuildJobDrive, world: RecordedTalosStages, recordedGit: RecordedGit, closingWalk: ReturnType<typeof createClosingWalkToTheBuild>
) {
  const { buildCase } = drive;
  const { loggedFieldsOf } = closingWalk;

  /**
   * The review's gate line ends green; its first run, once the reviewer's session ended, is where another ticket lands on the main line, after
   * the review's catch-up found the branch holding it, so the ticket reaches Approve the code behind it.
   */
  function scriptTheReviewGateWhileTheMainLineMoves(movedDuringTheReview: RecordedFlowStageName): void {
    let mainLineMoved = false;
    world.scriptLine(CLOSING_REVIEW_GATE.command, {
      readsSeen: () => {
        if (mainLineMoved) return;
        mainLineMoved = true;
        recordedGit.enterFlowStage(movedDuringTheReview, buildCase.repositoryDirectory);
      },
    });
  }

  /** The bring-up's agent merges the main line in, in the ticket's worktree only, and reports the merge resolved with the files it fixed. */
  function agentMergingTheMainLine(broughtUp: RecordedFlowStageName, resolvedFiles: readonly string[]): FakeAgentStep[] {
    world.scriptShell(BRINGS_THE_MAIN_LINE_IN, (workingDirectory) => {
      if (workingDirectory.includes('/ticket-')) recordedGit.enterFlowStage(broughtUp, buildCase.repositoryDirectory);
    });
    const notes = resolvedFiles.length === 0 ? 'Merged the main line; nothing conflicted.' : `Merged the main line; fixed ${resolvedFiles.join(', ')}.`;
    const report = {
      role: 'reviewer', outcome: 'resolved', headCommit: FAKE_HEAD_PLACEHOLDER, resolvedFiles, notes, reportKind: null,
    };
    return [
      { kind: 'print', line: fakeStartedLine('fake-review-session') },
      { kind: 'shell', command: BRINGS_THE_MAIN_LINE_IN },
      { kind: 'print', line: fakeResultLine(report) },
      { kind: 'await-line' },
    ];
  }

  /** How many times a red of the review's gate step returns the work, in the version the ticket runs on. */
  function reviewGateStepResumesAllowed(): number {
    const reading = readPipelineVersions(requireWorkspace(buildCase.repositoryDirectory));
    const definition = reading.verdict === 'readable' ? reading.versions.at(-1)?.definition : undefined;
    if (definition === undefined) throw new Error(`no applied version: ${reading.verdict}`);
    return PipelineDefinitionUtil.redResumesAllowedOf(PipelineDefinitionUtil.gateStepOfPhase(definition, 'review').whenAGateFails);
  }

  /** The walk to Approve the code with the review held and the main line moved past the branch, the approval waiting for User's choice. */
  async function untilTheApprovalWaitsBehind(stages: BringUpStages, resolvedFiles: readonly string[] = []): Promise<DrivePass> {
    const pass = await closingWalk.walkToTheBuild([CLOSING_REVIEW_GATE_DEFINED]);
    scriptTheReviewGateWhileTheMainLineMoves(stages.movedDuringTheReview);
    buildCase.sessionStepsOfReportTitle = {
      ...buildCase.sessionStepsOfReportTitle,
      'builder report':       drive.buildingSession('constitution tree changed'),
      'reviewer report':      drive.reviewerHoldingEveryClaim(),
      'airlock agent report': agentMergingTheMainLine(stages.broughtUp, resolvedFiles),
    };
    await drive.passUntil(pass, () => loggedFieldsOf('job-ended').some((fields) => fields['outcome'] === 'reviewed'), 'the review held');
    await drive.passUntil(pass, () => true, 'a pass at Approve the code, the branch behind the main line');
    expect(drive.loggedEntries('code-review-started')).toEqual([]);
    return pass;
  }

  /** User asks for the bring-up, whose merge the review's gate judges red every time, until the approval starts after its abandon. */
  async function bringUpGatedRedUntilAbandoned(pass: DrivePass, ticketId: string): Promise<void> {
    world.scriptLine(CLOSING_REVIEW_GATE.command, { exitCode: 1, output: 'expected 2, received 3\n' });
    await drive.run(['code', 'bring-up', ticketId]);
    await drive.passUntil(pass, () => drive.loggedEntries('code-review-started').length > 0, 'the approval started after the bring-up was abandoned');
  }

  return {
    untilTheApprovalWaitsBehind,
    reviewGateStepResumesAllowed,
    bringUpGatedRedUntilAbandoned,
  };
}
