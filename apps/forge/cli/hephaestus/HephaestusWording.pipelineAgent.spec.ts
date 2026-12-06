/**
 * The pipeline agent's first message: the current step's block and the record's facts, so a fresh session starts from the record alone, plus the
 * confinement claims and the line grammar; the first line runs the setup skill.
 */
import { readFileSync }           from 'node:fs';
import { join }                   from 'node:path';
import { describe, expect, test } from 'bun:test';

import type { Job }                                                                            from '../../src/domain/tracker-model/@types/Job.ts';
import type { PipelineDraftRecord }                                                            from '../../src/domain/tracker-model/@types/Pipeline.ts';
import { PIPELINE_DEFINITION_FORMAT_VERSION, PIPELINE_DRAFT_FORMAT_VERSION }                   from '../../src/domain/tracker-model/@types/Pipeline.ts';
import type { PipelineSetup }                                                                  from '../../src/domain/tracker-model/@types/PipelineSetup.ts';
import { DEFAULT_GATE_RETURN_COUNT, DEFAULT_RE_REVIEW_THRESHOLD_LINES, NO_IDENTIFIERS_ISSUED } from '../../src/domain/tracker-model/constants/PipelineDefaults.ts';
import { PipelineDefinitionUtil }                                                              from '../../src/domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import type { ShellLineGrammar }                                                               from '../../src/lib/shell-line/ShellLine.ts';
import type { JobLaunchFacts }                                                                 from '../../src/services/hephaestus/@types/JobLaunchFacts.ts';
import type { PipelineAgentFacts }                                                             from '../../src/services/hephaestus/PipelineAgentSessions.ts';
import { filledTemplateOf, productNameTemplateValuesOf }                                       from '../../src/shared/FilledTemplate.ts';
import { PRODUCT_NAMES }                                                                       from '../../src/shared/constants/ProductNames.ts';
import { fakeAgentAdapter }                                                                    from '../../src/testing/FakeAgentAdapter.ts';
import { LINE_GRAMMAR_WORDING }                                                                from '../LineGrammarWording.ts';
import { HephaestusWording }                                                                   from './HephaestusWording.ts';

const AGENT_ADAPTER = fakeAgentAdapter();

const PROMPT_FILLS = AGENT_ADAPTER.promptFills;

const SKILL_LINE = AGENT_ADAPTER.instructionBundleLineOf(PRODUCT_NAMES.PIPELINE_SETUP_SKILL, '');

/** The skill as `init` installs it: filled with the product's names, its own installed name and the line that runs it. */
const SKILL_SOURCE_TEXT = readFileSync(join(import.meta.dir, '..', '..', 'skills', 'agent-pipeline', 'SKILL.md'), 'utf8');
const SKILL_TEXT = filledTemplateOf(SKILL_SOURCE_TEXT, { ...productNameTemplateValuesOf(PRODUCT_NAMES), skillName: PRODUCT_NAMES.PIPELINE_SETUP_SKILL, skillLine: SKILL_LINE });

const PIPELINE_AGENT_JOB = {
  id: 'J9', kind: 'pipeline-agent', ticketIds: [], attempt: 1
} as unknown as Readonly<Job>;

const CONSTITUTION_MARKDOWN = '# Constitution\n\n## Tests\n\n- Each module has a spec beside it.\n\n```ts\nconst example = 1;\n```\n';

/** The setup's draft: forge's default with one prepare step, the constitution written, and one change of the agent's. */
const SETUP_DRAFT: PipelineDraftRecord = {
  formatVersion:           PIPELINE_DRAFT_FORMAT_VERSION,
  definitionFormatVersion: PIPELINE_DEFINITION_FORMAT_VERSION,
  purpose:                 'setup',
  baseVersionNumber:       null,
  revision:                3,
  identifiersIssued:       { ...NO_IDENTIFIERS_ISSUED, prepareSteps: 1 },
  definition:              {
    ...PipelineDefinitionUtil.defaultDefinitionOf(),
    prepareSteps: [{
      prepareStepId: 'prepare-1', name: 'install', folder: null, command: 'bun install --frozen-lockfile', network: { kind: 'does-not-reach' }
    }],
  },
  changes: [{
    changeNumber: 1,
    by:           'pipeline-agent',
    through:      'command-line',
    editKinds:    ['add-prepare-step'],
    rows:         [{ kind: 'prepare-step', prepareStepId: 'prepare-1' }],
    at:           '2026-11-12T10:00:00+01:00',
  }],
  boardDocumentChanges: [{ document: { kind: 'constitution' }, change: { kind: 'write', markdown: CONSTITUTION_MARKDOWN }, mainBlobWhenStarted: null }],
  leftDialogs:          [],
};

function setupAt(currentStep: PipelineSetup['currentStep']): PipelineSetup {
  return {
    formatVersion: 7,
    setupId:       'S1',
    stepStates:    {
      billing: 'done', research: 'done', constitution: 'in-progress', pipeline: 'not-started', apply: 'not-started'
    },
    currentStep,
    shownStep:       currentStep,
    leftAt:          '2026-11-12T10:00:00+01:00',
    billing:         { mode: 'subscription' },
    agent:           { vendor: 'example-agent', program: { follows: 'machine' } },
    agentNotFound:   null,
    agentJobId:      'J9',
    snapshotCommit:  null,
    readyToContinue: [],
    findings:        [{
      findingId:   'F1',
      topic:       'scripts',
      label:       'Unit tests',
      value:       null,
      sourcePaths: ['package.json'],
      script:      {
        name: 'test', run: 'bun test', meaning: 'Runs the unit tests', gateCandidate: 'gate', needs: []
      },
      needsRecheck: true,
    }],
    questions: [{
      questionId:  'Q1',
      step:        'research',
      subject:     { kind: 'finding', reference: 'F1' },
      question:    'May the tests reach the network?',
      context:     '',
      options:     [{ letter: 'a', text: 'No' }, { letter: 'b', text: 'Yes, the registry only' }],
      recommended: ['a'],
      multiple:    false,
      answer:      { letters: ['b'], answeredAt: '2026-11-12T10:00:00+01:00' },
    }],
    replacesUnreadablePipeline: false,
    applyRequest:               null,
    nextNumbers:                { finding: 2, question: 2 },
    extra:                      [],
  };
}

function factsWith(pipelineAgent: Partial<PipelineAgentFacts>, confinement: JobLaunchFacts['confinement'] = 'confined'): JobLaunchFacts {
  return {
    confinement,
    tickets:                [],
    nextGateStep:           null,
    earlierSessionReplaced: false,
    intake:                 null,
    airlock:                null,
    assistant:              null,
    pipelineAgent:          {
      firstLine:             SKILL_LINE,
      setup:                 null,
      setupDraft:            null,
      installedConstitution: null,
      lineGrammar:           'posix-shell',
      ...pipelineAgent,
    },
    instructions: '',
  };
}

function firstMessageOf(facts: JobLaunchFacts): string {
  return HephaestusWording.launchTextOf(PIPELINE_AGENT_JOB, facts, PROMPT_FILLS).firstMessage;
}

function pipelineAgentMessageOf(lineGrammar: ShellLineGrammar, confinement: JobLaunchFacts['confinement'] = 'confined'): string {
  return firstMessageOf(factsWith({ lineGrammar }, confinement));
}

test('claims the pipeline agent has no network and writes only its Hatch folder where its sandbox enforces it', () => {
  expect(pipelineAgentMessageOf('posix-shell', 'confined')).toContain('You may write only your Hatch folder, and you have no network.');
});

test('gives the Hatch-only and no-network limits as rules, never as limits a sandbox enforces, in a session unconfined by design', () => {
  const message = pipelineAgentMessageOf('windows-cmd', 'unconfined-by-design');
  expect(message).toContain('Write only to your Hatch folder, and do not use the network. No sandbox runs on this machine');
  expect(message).not.toContain('you have no network');
});

test.each(['posix-shell', 'windows-cmd'] as const)('names the %s grammar as the one each line is written in', (lineGrammar) => {
  expect(pipelineAgentMessageOf(lineGrammar)).toContain(`Write each prepare and gate line in the grammar it runs in on this machine: ${LINE_GRAMMAR_WORDING[lineGrammar]}.`);
  expect(pipelineAgentMessageOf(lineGrammar)).not.toContain('{{');
});

test('the first message runs the pipeline setup skill by its installed name, on its first line', () => {
  const message = pipelineAgentMessageOf('posix-shell');

  expect(message.startsWith(`${SKILL_LINE}\n\n`)).toBe(true);
  expect(SKILL_LINE).toContain(PRODUCT_NAMES.PIPELINE_SETUP_SKILL);
  expect(message).toContain(`runs the \`${PRODUCT_NAMES.PIPELINE_SETUP_SKILL}\` skill on the setup`);
  expect(message).not.toContain('board page');
});

test('the skill names the five relayed commands and the question rule, and the message leaves them to it', () => {
  for (const verb of ['finding', 'ask', 'draft-constitution', 'propose', 'ready <step>']) expect(SKILL_TEXT).toContain(`pipeline ${verb}\``);
  expect(SKILL_TEXT).toContain('Give two to four options.');
  expect(SKILL_TEXT).toContain('Do not give an "Other" option.');
  expect(pipelineAgentMessageOf('posix-shell')).not.toContain('Give two to four options.');
});

describe('the current step\'s block', () => {
  test.each([
    ['billing', '### Research'],
    ['research', '### Research'],
    ['constitution', '### Constitution'],
    ['pipeline', '### Pipeline'],
    ['apply', '### Pipeline'],
  ] as const)('at the %s step it is %s', (currentStep, heading) => {
    const message = firstMessageOf(factsWith({ setup: setupAt(currentStep) }));

    expect(message).toContain(`## Your step\n\n${heading}\n`);
    expect(message).not.toContain('{{');
  });

  test('the research block names the instruction file by the adapter\'s fill, which with Claude Code\'s reads as before', () => {
    expect(firstMessageOf(factsWith({}))).toContain('The instruction file of your agent is\n`CLAUDE.md`.');
    expect(HephaestusWording.launchTextOf(PIPELINE_AGENT_JOB, factsWith({}), { ...PROMPT_FILLS, instructionFile: 'EXAMPLE.md' }).firstMessage)
      .toContain('The instruction file of your agent is\n`EXAMPLE.md`.');
  });

  test('an agent no record names reads the research block with no pipeline stored', () => {
    expect(firstMessageOf(factsWith({}))).toContain('## Your step\n\n### Research\n');
  });

  test('each step block names its step of the skill only', () => {
    const stepNames = [['research', 'research'], ['constitution', 'constitution'], ['pipeline', 'pipeline']] as const;
    for (const [currentStep, stepName] of stepNames) {
      expect(firstMessageOf(factsWith({ setup: setupAt(currentStep) }))).toContain(`Do the ${stepName} step of the \`${PRODUCT_NAMES.PIPELINE_SETUP_SKILL}\` skill.`);
    }
  });

  test('the skill\'s constitution step asks for one whole document as forge/constitution.md, and names no source', () => {
    expect(SKILL_TEXT).toContain('Write one whole document.');
    expect(SKILL_TEXT).toContain('Send the whole document each time');
    expect(SKILL_TEXT).toContain('Do not write a source into the text');
    expect(SKILL_TEXT).toContain('as `forge/constitution.md`');
    expect(SKILL_TEXT).toContain('`{markdown}`');
    for (const outdated of ['sources', 'SOURCES', 'CONSTITUTION.md']) expect(SKILL_TEXT).not.toContain(outdated);
  });

  test('the skill walks the five steps, readies the pipeline step, and names no design, Entities or agent step, nor a track\'s level', () => {
    expect(SKILL_TEXT).toContain('The setup has five steps: billing, research, constitution, pipeline and apply.');
    expect(SKILL_TEXT).toContain(`\`${PRODUCT_NAMES.PROGRAM} pipeline ready pipeline\``);
    expect(SKILL_TEXT).toContain('### Pipeline\n');
    for (const outdated of ['`design`', 'ready design', 'ntities', 'level', 'role:<role>', 'approval:<approval>']) expect(SKILL_TEXT).not.toContain(outdated);
  });

  test('the skill proposes the approvals as lists of files, and the draft\'s edit kinds', () => {
    expect(SKILL_TEXT).toContain('An approval has two lists of files');
    for (const editKind of ['set-review-phase', 'set-ticket-route', 'define-gate', 'save-gate-step', 'add-prepare-step', 'add-hook', 'save-approval-step', 'copy-instructions']) {
      expect(SKILL_TEXT).toContain(`\`${editKind}\``);
    }
  });

  test('the skill keeps out of a proposal what the default holds out, unless User asks, and test criteria come with their hook', () => {
    expect(SKILL_TEXT).toContain('Do not propose these items. Propose one only when the user asks for it:');
    expect(SKILL_TEXT).toContain('- A file that the builder, the reviewer or the re-review delivers.');
    expect(SKILL_TEXT).toContain('- A file in the Context of the reviewer or the re-review that the builder or an earlier reviewer delivers.');
    expect(SKILL_TEXT).toContain('a hook that delivers\n  `test-criteria.md`');
    expect(SKILL_TEXT).toContain('Tell the user in the conversation why you copied');
  });

  test('the skill\'s copies of the default gate returns and re-review threshold equal forge\'s own defaults', () => {
    expect(SKILL_TEXT).toContain(`Each gate step returns the work at most ${DEFAULT_GATE_RETURN_COUNT} times.`);
    expect(SKILL_TEXT).toContain(`when the change is more than ${DEFAULT_RE_REVIEW_THRESHOLD_LINES} lines`);
  });

  test('the skill names pipeline write for a board document of the draft', () => {
    expect(SKILL_TEXT).toContain(`\`${PRODUCT_NAMES.PROGRAM} pipeline write <document> -- <text>\``);
    expect(SKILL_TEXT).toContain('A write is a save\n  of the pipeline\'s draft.');
  });

  test('the skill names the setup record under a job and outside one, and no board page', () => {
    expect(SKILL_TEXT).toContain('Under a pipeline agent job, the verbs name no setup record');
    expect(SKILL_TEXT).toContain('Outside a job, the first word after the verb names the record');
    expect(SKILL_TEXT).toContain(`\`${PRODUCT_NAMES.PROGRAM} pipeline setup --agent machine\``);
    expect(SKILL_TEXT).not.toContain('advise');
    expect(SKILL_TEXT).not.toContain('board page');
    expect(SKILL_TEXT).not.toContain('{{');
  });
});

test('carries the record\'s facts and its draft\'s: findings, questions with answers, the constitution, the draft and its changes', () => {
  const message = firstMessageOf(factsWith({ setup: setupAt('constitution'), setupDraft: SETUP_DRAFT, installedConstitution: '# Installed default\n' }));

  expect(message).toContain('Setup S1. The current step is constitution.');
  expect(message).toContain('- F1 scripts, Unit tests; script `test` runs `bun test`: Runs the unit tests (gate) [package.json] Needs a recheck.');
  expect(message).toContain('- Q1 (research, finding F1): May the tests reach the network?\n  a) No (recommended)\n  b) Yes, the registry only\n  Answer: b');
  expect(message).toContain(`\`\`\`\`markdown\n${CONSTITUTION_MARKDOWN}\`\`\`\``);
  expect(message).toContain('Revision 3. The next new gate gets the id `gate-1`, the next prepare step `prepare-2` and the next hook `hook-1`.');
  expect(message).toContain('"name": "install"');
  expect(message).toContain('- Change 1 by pipeline-agent: add-prepare-step');
  expect(message).toContain('# Installed default');
  expect(message).not.toContain('SOURCES');
});

test('a draft that does not change the constitution yet says so', () => {
  const message = firstMessageOf(factsWith({ setup: setupAt('constitution'), setupDraft: { ...SETUP_DRAFT, boardDocumentChanges: [] } }));

  expect(message).toContain('The draft does not change forge/constitution.md yet.');
});

test('a fresh session in place of a replaced one gets the same first message, after its note', () => {
  const facts = factsWith({ setup: setupAt('pipeline'), setupDraft: SETUP_DRAFT });
  const replaced = firstMessageOf({ ...facts, earlierSessionReplaced: true });

  expect(replaced.endsWith(`\n\n${firstMessageOf(facts)}`)).toBe(true);
});

describe('the board documents the edit draft changes', () => {
  const documents = [
    { path: 'forge/constitution.md', markdown: '# Example constitution\n\nKeep specs beside modules.\n' },
    { path: 'forge/agents/hook-3.md', markdown: '# Example hook\n\nRead the plan.\n' },
  ];

  test('each reaches the first message as labelled data by its path, with the verb that writes one, after the constitution', () => {
    const facts = { ...factsWith({ boardDocumentsInTheDraft: documents }), constitution: '# Example board rules\n' };
    const message = firstMessageOf(facts);

    for (const document of documents) expect(message).toContain(`### ${document.path}\n\n${document.markdown.trim()}`);
    expect(message).toContain(`\`${PRODUCT_NAMES.PROGRAM} pipeline write constitution -- <text>\``);
    expect(message.indexOf('# Example board rules')).toBeLessThan(message.indexOf('### forge/constitution.md'));
  });

  test('are the labelled data a resume gives again once they changed, as the constitution is; none with no draft documents', () => {
    const facts = { ...factsWith({ boardDocumentsInTheDraft: documents }), constitution: '# Example board rules\n' };
    const labelledData = HephaestusWording.launchTextOf(PIPELINE_AGENT_JOB, facts, PROMPT_FILLS).labelledData ?? '';

    expect(labelledData).toContain('# Example board rules');
    expect(labelledData).toContain('### forge/agents/hook-3.md');
    expect(HephaestusWording.launchTextOf(PIPELINE_AGENT_JOB, factsWith({}), PROMPT_FILLS).labelledData).toBe('');
  });
});

describe('the board document User started the agent beside', () => {
  const besideDocument = {
    path: 'forge/agents/builder.md', documentName: 'builder', markdown: '# Example builder\n\nKeep the change small.\n', writes: 'ask-first'
  } as const;

  test('reaches the first message as labelled data with its text, the verb that writes it, and how a write lands', () => {
    const message = firstMessageOf(factsWith({ besideDocument }));

    expect(message).toContain('### forge/agents/builder.md\n\n# Example builder');
    expect(message).toContain(`\`${PRODUCT_NAMES.PROGRAM} pipeline write builder -- <text>\``);
    expect(message).toContain('Each write waits for User');
    expect(firstMessageOf(factsWith({ besideDocument: { ...besideDocument, markdown: null, writes: 'auto-apply' } })))
      .toContain('The document has no text yet.');
  });

  test('runs no setup step: its own prompt holds no setup record and no step, and names the one document it may change', () => {
    const message = firstMessageOf(factsWith({ besideDocument }));

    expect(message.startsWith(`${SKILL_LINE}\n\n`)).toBe(true);
    expect(message).toContain('follow its\nsection "Beside a board document"');
    expect(message).toContain('You can change only this document');
    expect(message).toContain('A write is a save of the pipeline\'s draft.');
    expect(message).not.toContain('## Your step');
    expect(message).not.toContain('## The setup record');
    expect(message).not.toContain('{{');
  });

  test('is labelled data a resume gives again once it changed', () => {
    const labelledData = HephaestusWording.launchTextOf(PIPELINE_AGENT_JOB, factsWith({ besideDocument }), PROMPT_FILLS).labelledData ?? '';
    expect(labelledData).toContain('### forge/agents/builder.md');
  });
});

test('the role brief names the three setup steps and pipeline write beside a board document', () => {
  const brief = readFileSync(join(import.meta.dir, '..', '..', 'resources', 'templates', 'PipelineAgentBrief.md'), 'utf8');

  expect(brief).toContain('research, constitution and pipeline');
  expect(brief).toContain('`{{program}} pipeline write`');
  expect(brief).not.toContain('design');
});
