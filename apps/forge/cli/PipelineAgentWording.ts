/**
 * The words the pipeline setup agent reads about its record: the step blocks it works under, and the message for each move User or a
 * check makes on the record, and the end of a benchmark of its draft. Both the command line's control context and Hephaestus's send these messages.
 */
import { readFileSync } from 'node:fs';

import type { GateProfileRunEnding } from '../src/domain/tracker-model/@types/GateProfile.ts';
import type { RowReference }         from '../src/domain/tracker-model/@types/Pipeline.ts';
import type {
  CheckedGate,
  PipelineCheck,
  PipelineCheckResult,
  PipelineSetupStep
} from '../src/domain/tracker-model/@types/PipelineSetup.ts';
import type { AgentAdapter }   from '../src/lib/agent-launch/AgentAdapter.ts';
import type { SetupMessage }   from '../src/shared/@types/ControlContext.ts';
import { filledTemplateOf }    from '../src/shared/FilledTemplate.ts';
import { resourceFilePathOf }  from '../src/shared/ResourceFilePath.ts';
import { boardDocumentPathOf } from '../src/shared/constants/BoardDocuments.ts';
import { PRODUCT_NAMES }       from '../src/shared/constants/ProductNames.ts';

type PromptFills = AgentAdapter['promptFills'];

function promptOf(fileName: string): string {
  return readFileSync(resourceFilePathOf('prompts', fileName), 'utf8');
}

/** The shortest fence markdown reads as one. */
const MARKDOWN_FENCE_LENGTH = 3;

/** A fence longer than any run of backticks in the text, so a document holding a fence of its own is shown whole. */
function fencedBlockOf(text: string, language: string): string {
  const longestRun = Math.max(0, ...[...text.matchAll(/`+/gu)].map((run) => run[0].length));
  const fence = '`'.repeat(Math.max(MARKDOWN_FENCE_LENGTH, longestRun + 1));
  return `${fence}${language}\n${text.endsWith('\n') ? text : `${text}\n`}${fence}`;
}

/**
 * The step blocks a step works under: the research block also while billing is open, since the agent starts reading at once; the pipeline
 * block also at Apply, so the agent still answers User's changes there.
 */
function stepPromptFilesOf(step: PipelineSetupStep): readonly string[] {
  switch (step) {
    case 'billing':
    case 'research':
      return ['PipelineAgentResearch.md'];
    case 'constitution':
      return ['PipelineAgentConstitution.md'];
    case 'pipeline':
    case 'apply':
      return ['PipelineAgentPipeline.md'];
  }
}

function stepInstructionsOf(step: PipelineSetupStep, promptFills: PromptFills): string {
  const fills = { ...promptFills, program: PRODUCT_NAMES.PROGRAM, pipelineSetupSkill: PRODUCT_NAMES.PIPELINE_SETUP_SKILL };
  return stepPromptFilesOf(step).map((fileName) => filledTemplateOf(promptOf(fileName), fills).trim()).join('\n\n');
}

/** A Continue carries the next step's block, unless the agent already works under it. */
function stepContinuedMessageOf(step: PipelineSetupStep, currentStep: PipelineSetupStep, promptFills: PromptFills): string {
  const moved = `User completed the ${step} step. The current step is ${currentStep}.`;
  const nextInstructions = stepInstructionsOf(currentStep, promptFills);
  return nextInstructions === stepInstructionsOf(step, promptFills) ? moved : `${moved}\n\n${nextInstructions}`;
}

/** A row of the draft as the agent reads it: a step by its key, a hook, gate or prepare step by its id, a document by its path. */
function rowTextOf(row: Readonly<RowReference>): string {
  switch (row.kind) {
    case 'step':           return `step ${row.stepKey}`;
    case 'hook':           return `hook ${row.hookId}`;
    case 'gate':           return `gate ${row.gateId}`;
    case 'prepare-step':   return `prepare step ${row.prepareStepId}`;
    case 'phase':          return `the ${row.phase} phase's switch`;
    case 'board-document': return boardDocumentPathOf(row.document);
  }
}

function checkedGateLinesOf(gate: Readonly<CheckedGate>): string {
  const heading = `- \`${gate.name}\`: ${gate.verdict}. Runs: ${gate.outcomes.join(', ')}.`;
  return gate.output === '' ? heading : `${heading} The end of the output:\n\n${fencedBlockOf(gate.output, '')}`;
}

function prepareResultOf(prepare: Readonly<PipelineCheckResult['prepare']>): string {
  const failedSteps = prepare.failedSteps.map((step, index) => (step === null ? `run ${index + 1} passed` : `run ${index + 1} failed at \`${step}\``));
  const result = `${failedSteps.join(', ')}.`;
  return prepare.output === '' ? result : `${result} The end of the output:\n\n${fencedBlockOf(prepare.output, '')}`;
}

/** The check's result for the agent, or why it could not run; a check that has no result yet tells nothing. */
function checkEndedMessageOf(check: Readonly<PipelineCheck>): string {
  if (check.result === null) {
    return `User's check of draft revision ${check.draftRevision} could not run: ${check.reason ?? 'no reason was recorded'}. `
      + 'Tell User. Do not run a gate or a script yourself.';
  }
  return filledTemplateOf(promptOf('PipelineAgentCheck.md'), {
    draftRevision:  String(check.draftRevision),
    snapshotCommit: check.result.snapshotCommit,
    prepareResult:  prepareResultOf(check.result.prepare),
    gateResults:    check.result.gates.map(checkedGateLinesOf).join('\n'),
    program:        PRODUCT_NAMES.PROGRAM,
  }).trim();
}

const PROFILE_ENDING_PHRASES: Readonly<Record<GateProfileRunEnding, string>> = {
  'passed':     'passed',
  'red':        'was red',
  'cannot-run': 'could not run',
  'timed-out':  'did not finish in the time limit of the benchmark',
};

const MILLISECONDS_PER_SECOND = 1000;

/** A benchmark of User's that ended by itself: the agent may ask User about a slow, red or unfinished gate, and runs nothing itself. */
function profileEndedMessageOf(message: Extract<SetupMessage, { kind: 'profile-ended' }>): string {
  const seconds = Math.round(message.elapsedMilliseconds / MILLISECONDS_PER_SECOND);
  return `The benchmark of gate ${message.gateId} (\`${message.gateName}\`) in the ${message.phase} phase ${PROFILE_ENDING_PHRASES[message.ending]} `
    + `after ${seconds} seconds. If this gate is slow, red or did not finish, you can ask User about it. Do not run a gate or a script yourself.`;
}

/** User's change of the setup's draft: the rows it changed, and the constitution's whole text where the change wrote it. */
function setupDraftChangedMessageOf(message: Extract<SetupMessage, { kind: 'setup-draft-changed' }>): string {
  const rows = message.rows.length === 0 ? 'no row' : message.rows.map(rowTextOf).join(', ');
  const lines = [
    `User changed the draft. The draft is now at revision ${message.draftRevision}. User changed: ${rows}. Do not undo the change of User in your next proposal.`
  ];
  if (message.constitution !== null) lines.push('The full text of the constitution is now:', fencedBlockOf(message.constitution, 'markdown'));
  return lines.join('\n\n');
}

/**
 * What the pipeline agent reads when User answers, continues, changes the setup's draft or asks for a check on its setup record, and when
 * User's check or a benchmark of the draft ends. The agent has no read of the record, so each message carries what changed.
 */
function setupMessageWordingOf(message: SetupMessage, promptFills: PromptFills): string {
  switch (message.kind) {
    case 'question-answered':
      return 'letters' in message.reply
        ? `User answered ${message.questionId}: ${message.reply.letters.join(', ')}.`
        : `User answered ${message.questionId}: ${message.reply.text}`;
    case 'step-continued':
      return stepContinuedMessageOf(message.step, message.currentStep, promptFills);
    case 'setup-draft-changed':
      return setupDraftChangedMessageOf(message);
    case 'setup-resumed':
      if (message.mainMovedByCommits === 0) return 'User resumed the setup. Main did not move.';
      return filledTemplateOf(promptOf('PipelineAgentMainMoved.md'), {
        count:        String(message.mainMovedByCommits),
        commits:      message.mainMovedByCommits === 1 ? 'commit' : 'commits',
        changedPaths: message.changedPaths.length === 0 ? 'none' : message.changedPaths.join(', '),
      }).trim().replaceAll('\n', ' ');
    case 'check-requested':
      return `User asked for a check of draft revision ${message.draftRevision}. Hephaestus runs these gates two times in a fresh worktree `
        + `of main: ${message.gateNames.join(', ')}. You get the result in a later message. Do not run a gate or a script yourself.`;
    case 'check-ended':
      return checkEndedMessageOf(message.check);
    case 'profile-ended':
      return profileEndedMessageOf(message);
  }
}

export const PipelineAgentWording = Object.freeze({
  setupMessageWordingOf,
  stepInstructionsOf,
  fencedBlockOf,
});
