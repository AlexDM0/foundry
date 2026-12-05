/**
 * Example Storefront's board artifacts as Gaia's relay serves them: the constitution, Builder's and Reviewer's copies with forge's newer
 * default beside the one Builder's copy was made from, forge's defaults of the other steps, and the agent hooks' own instructions, with
 * who uses each in version 3 and in its draft; a stand-in for the relay's reads of them. Test-only.
 */
import type {
  BoardAgentInstructionsDocument,
  BoardArtifactsDocument,
  BoardArtifactsOfADefinitionDocument,
  BoardArtifactsReadingDocument,
  BoardArtifactStateDocument,
  BoardArtifactTextDocument,
  BoardArtifactVersionReadingDocument,
  BoardArtifactVersionsReadingDocument,
  BoardStepInstructionsDocument
} from '../../@types/board/BoardArtifactsDocuments.ts';
import type { BoardAgentStepKeyDocument, BoardArtifactReferenceDocument, BoardRowReferenceDocument } from '../../@types/board/BoardPipelineRecordDocuments.ts';
import type { BoardArtifactsClient }                                                                 from '../api/BoardArtifactsClient.ts';

/** A content hash whose first four digits a screen shows. */
function hashOf(digits: string): string {
  return digits.padEnd(64, '0');
}

function textOf(markdown: string, digits: string): BoardArtifactTextDocument {
  return { markdown, contentHash: hashOf(digits) };
}

export const CONSTITUTION_TEXT = textOf([
  '# Example Agency constitution',
  '',
  '## Code',
  '- Use TypeScript in strict mode.',
  '- Name every identifier in full words.',
  '',
  '## Tests',
  '- Put each spec beside its module.',
  '',
].join('\n'), '9b3e');

const BUILDER_DEFAULT_BEFORE = [
  '# Builder',
  '',
  '## How you work',
  '- Read the plan and the constitution first.',
  '- Build in small commits, each one green.',
  '',
  '## What you deliver',
  '',
  'The code on the ticket\'s branch.',
  '',
].join('\n');

export const BUILDER_DEFAULT_TEXT = textOf(BUILDER_DEFAULT_BEFORE.replace('- Build in small commits, each one green.', [
  '- Build in small commits, each one green and named for what it does.',
  '- Run the gates before you hand the work over.',
].join('\n')), 'c4d9');

/** The default Builder's copy was made from. */
export const BUILDER_DEFAULT_COPIED_TEXT = textOf(BUILDER_DEFAULT_BEFORE, 'a71f');

export const BUILDER_COPY_TEXT = textOf(BUILDER_DEFAULT_BEFORE.replace('- Read the plan and the constitution first.', [
  '- Read the plan and the constitution first.',
  '- Keep the storefront\'s checkout untouched unless the plan names it.',
].join('\n')), 'e85a');

const REVIEWER_COPY_TEXT = textOf('# Reviewer\n\n## How you review\n- Read the test criteria before the code.\n', 'd210');

const PLANNER_DEFAULT_TEXT = textOf([
  '# Planner',
  '',
  '## How you plan',
  '- Read the spec and the constitution.',
  '- Split the work into steps a builder can finish in one session.',
  '',
  '## What you deliver',
  '',
  '- `plan.md`, the plan.',
  '- `illustration-*.html`, a picture of each screen that changes.',
  '- `notes-*.md`, what you learned on the way.',
  '- `risks.md`, what could go wrong.',
  '',
].join('\n'), 'b61e');

const PLANNER_DELIVERED_NAMES = ['plan.md', 'illustration-*.html', 'notes-*.md', 'risks.md'];

function defaultTextOf(stepKey: BoardAgentStepKeyDocument): BoardArtifactTextDocument {
  if (stepKey === 'plan') return PLANNER_DEFAULT_TEXT;
  if (stepKey === 'builder') return BUILDER_DEFAULT_TEXT;
  return textOf(`# Forge's default for ${stepKey}\n\nDo the step's work.\n`, '5e0d');
}

const DEFAULT_NAMES: Readonly<Record<BoardAgentStepKeyDocument, string>> = {
  'spec':      'spec-writer',
  'ticket':    'ticket-writer',
  'plan':      'planner',
  'builder':   'builder',
  'reviewer':  'reviewer',
  're-review': 're-reviewer',
};

const APPLIED_BY_VERSION_THREE = {
  by: 'version', versionNumber: 3, appliedAt: '2026-11-12T08:30:00+00:00', commit: '7c1d2e4f'
} as const;

function absentState(path: string): BoardArtifactStateDocument {
  return { path, onMainLine: null, inDraft: null };
}

function onMainLineState(path: string, text: BoardArtifactTextDocument): BoardArtifactStateDocument {
  return { path, onMainLine: { text, applier: APPLIED_BY_VERSION_THREE }, inDraft: null };
}

const COPIED_STEPS: ReadonlySet<BoardAgentStepKeyDocument> = new Set(['builder', 'reviewer']);

function stepInstructionsOf(stepKey: BoardAgentStepKeyDocument): BoardStepInstructionsDocument {
  const copyPath = `forge/agents/${DEFAULT_NAMES[stepKey]}.md`;
  const forgeDefault = { path: `.forge/agents/${DEFAULT_NAMES[stepKey]}.md`, text: defaultTextOf(stepKey) };
  if (stepKey === 'builder') {
    return {
      agentStep:                 stepKey,
      forgeDefault,
      copy:                      onMainLineState(copyPath, BUILDER_COPY_TEXT),
      origin:                    { from: 'main-line', text: BUILDER_DEFAULT_COPIED_TEXT },
      defaultChangedSinceCopied: true,
    };
  }
  if (stepKey === 'reviewer') {
    return {
      agentStep:                 stepKey,
      forgeDefault,
      copy:                      onMainLineState(copyPath, REVIEWER_COPY_TEXT),
      origin:                    { from: 'main-line', text: forgeDefault.text },
      defaultChangedSinceCopied: false,
    };
  }
  return {
    agentStep: stepKey, forgeDefault, copy: absentState(copyPath), origin: { from: 'none' }, defaultChangedSinceCopied: false,
  };
}

const STEP_ORDER: readonly BoardAgentStepKeyDocument[] = ['spec', 'ticket', 'plan', 'builder', 'reviewer', 're-review'];

const STEP_NAMES: Readonly<Record<BoardAgentStepKeyDocument, string>> = {
  'spec':      'Spec',
  'ticket':    'Ticket',
  'plan':      'Plan',
  'builder':   'Builder',
  'reviewer':  'Reviewer',
  're-review': 'Re-review',
};

function stepEntryOf(stepKey: BoardAgentStepKeyDocument): BoardAgentInstructionsDocument {
  const steps = stepInstructionsOf(stepKey);
  const isCopied = COPIED_STEPS.has(stepKey);
  return {
    agent:          { kind: 'step', stepKey },
    name:           STEP_NAMES[stepKey],
    inUse:          stepKey !== 'ticket',
    source:         isCopied ? 'board-copy' : 'forge-default',
    path:           isCopied ? steps.copy.path : steps.forgeDefault?.path ?? steps.copy.path,
    contentHash:    isCopied ? steps.copy.onMainLine?.text.contentHash ?? null : steps.forgeDefault?.text.contentHash ?? null,
    deliveredNames: stepKey === 'plan' ? PLANNER_DELIVERED_NAMES : null,
  };
}

const HOOK_TEXTS = {
  'hook-1': textOf('# Test criteria\n\n## What you deliver\n\n- `test-criteria.md`\n', '3f20'),
  'hook-2': textOf('# Architecture check\n\n## What you deliver\n\n- `architecture-report.md`\n', '61ad'),
} as const;

/** Changelog note has no instructions yet, as "Update pipeline" refuses it. */
const HOOK_NAMES = { 'hook-1': 'Test criteria', 'hook-2': 'Architecture check', 'hook-4': 'Changelog note' } as const;

function hookEntryOf(hookId: keyof typeof HOOK_NAMES): BoardAgentInstructionsDocument {
  const text = hookId === 'hook-4' ? null : HOOK_TEXTS[hookId];
  return {
    agent:          { kind: 'hook', hookId },
    name:           HOOK_NAMES[hookId],
    inUse:          true,
    source:         'hook-own',
    path:           `forge/agents/${hookId}.md`,
    contentHash:    text?.contentHash ?? null,
    deliveredNames: hookId === 'hook-4' ? null : [hookId === 'hook-1' ? 'test-criteria.md' : 'architecture-report.md'],
  };
}

const CONSTITUTION_USED_BY: readonly BoardRowReferenceDocument[] = (['spec', 'plan', 'builder', 'reviewer', 're-review'] as const).map((stepKey) => ({ kind: 'step', stepKey }));

/** Version 3's agents in run order: the steps, then the agent hooks, the Ticket step on the route not taken last of the steps. */
const OF_VERSION_THREE: BoardArtifactsOfADefinitionDocument = {
  constitutionUsedBy: CONSTITUTION_USED_BY,
  instructions:       [
    stepEntryOf('spec'),
    stepEntryOf('plan'),
    hookEntryOf('hook-1'),
    stepEntryOf('builder'),
    hookEntryOf('hook-2'),
    stepEntryOf('reviewer'),
    stepEntryOf('re-review'),
    hookEntryOf('hook-4'),
    stepEntryOf('ticket'),
  ],
};

export const EXAMPLE_BOARD_ARTIFACTS: BoardArtifactsDocument = {
  constitution:     onMainLineState('forge/constitution.md', CONSTITUTION_TEXT),
  stepInstructions: STEP_ORDER.map(stepInstructionsOf),
  hookInstructions: [
    { hookId: 'hook-1', artifact: onMainLineState('forge/agents/hook-1.md', HOOK_TEXTS['hook-1']) },
    { hookId: 'hook-2', artifact: onMainLineState('forge/agents/hook-2.md', HOOK_TEXTS['hook-2']) },
    { hookId: 'hook-4', artifact: absentState('forge/agents/hook-4.md') },
  ],
  applied: OF_VERSION_THREE,
  draft:   OF_VERSION_THREE,
};

export const EXAMPLE_BOARD_ARTIFACTS_READING: BoardArtifactsReadingDocument = { readingVerdict: 'readable', artifacts: EXAMPLE_BOARD_ARTIFACTS };

/** The constitution's earlier versions on the main line, newest first: version 3's, then version 1's. */
export const CONSTITUTION_VERSIONS: BoardArtifactVersionsReadingDocument = {
  readingVerdict: 'readable',
  path:           'forge/constitution.md',
  versions:       [
    { commit: '7c1d2e4f', contentHash: CONSTITUTION_TEXT.contentHash, applier: APPLIED_BY_VERSION_THREE },
    {
      commit:      '1a2b3c4d',
      contentHash: hashOf('a71f'),
      applier:     {
        by: 'version', versionNumber: 1, appliedAt: '2026-11-03T09:00:00+00:00', commit: '1a2b3c4d',
      },
    },
  ],
};

export const EARLIER_CONSTITUTION_TEXT = textOf(CONSTITUTION_TEXT.markdown.replace('- Name every identifier in full words.\n', ''), 'a71f');

/** A stand-in for the relay's reads of the board artifacts: the example's, each document's versions and the constitution's earlier text. */
export function fakeBoardArtifactsClient(reading: BoardArtifactsReadingDocument = EXAMPLE_BOARD_ARTIFACTS_READING): BoardArtifactsClient & { readonly readCount: () => number } {
  let readCount = 0;
  return {
    readCount:     () => readCount,
    readArtifacts: () => {
      readCount += 1;
      return Promise.resolve({ verdict: 'read', reading });
    },
    readVersions: (artifact: BoardArtifactReferenceDocument) => Promise.resolve(artifact.kind === 'constitution'
      ? { verdict: 'read', reading: CONSTITUTION_VERSIONS }
      : { verdict: 'read', reading: { readingVerdict: 'readable', path: 'forge/agents/builder.md', versions: [] } }),
    readVersion: (_artifact: BoardArtifactReferenceDocument, commit: string): Promise<{ readonly verdict: 'read'; readonly reading: BoardArtifactVersionReadingDocument }> => (
      Promise.resolve({
        verdict: 'read',
        reading: {
          readingVerdict: 'readable', path: 'forge/constitution.md', commit, text: EARLIER_CONSTITUTION_TEXT
        }
      })
    ),
  };
}

/** The example with the constitution and Builder's copy saved in the draft, as the editor's screens draw them: "Draft saved". */
export const EDITED_BOARD_ARTIFACTS_READING: BoardArtifactsReadingDocument = {
  readingVerdict: 'readable',
  artifacts:      {
    ...EXAMPLE_BOARD_ARTIFACTS,
    constitution:     { ...EXAMPLE_BOARD_ARTIFACTS.constitution, inDraft: { change: 'write', text: CONSTITUTION_TEXT } },
    stepInstructions: EXAMPLE_BOARD_ARTIFACTS.stepInstructions.map((step) => (step.agentStep === 'builder'
      ? { ...step, copy: { ...step.copy, inDraft: { change: 'write', text: BUILDER_COPY_TEXT } } }
      : step)),
  },
};
