/**
 * `pipeline-setup.json` both ways: a written record reads back whole and writes back byte for byte, its own keys first and unknown ones
 * after in stored order, optional keys only once set; no file is `absent`, a record of format 5, which held its own draft, is refused as
 * older, and a file nobody could trust whole is `malformed` with a reason naming the offending part, never a throw.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join }                        from 'node:path';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
} from 'bun:test';

import type { PipelineSetup }                             from '../../domain/tracker-model/@types/PipelineSetup.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import { PipelineSetupFile }                              from './PipelineSetupFile.ts';
import { PipelineSetupProblemWording }                    from './PipelineSetupProblemWording.ts';

const EXAMPLE_SETUP: PipelineSetup = {
  formatVersion: 7,
  setupId:       'S2',
  stepStates:    {
    billing: 'done', research: 'done', constitution: 'needs-recheck', pipeline: 'in-progress', apply: 'not-started'
  },
  currentStep:     'pipeline',
  shownStep:       'research',
  leftAt:          '2026-11-12T10:30:00+01:00',
  billing:         { mode: 'api', maxBudgetUsd: 4.5 },
  agent:           { vendor: 'example-agent', program: { follows: 'machine' } },
  agentNotFound:   null,
  agentJobId:      'J7',
  snapshotCommit:  'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678',
  readyToContinue: ['pipeline'],
  findings:        [
    {
      findingId:   'F1',
      topic:       'scripts',
      label:       'Type check',
      value:       'bun run typecheck',
      sourcePaths: ['package.json'],
      script:      {
        name: 'typecheck', run: 'bun run typecheck', meaning: 'Checks the types', gateCandidate: 'gate', needs: []
      },
      needsRecheck: false,
    },
    {
      findingId: 'F2', topic: 'note', label: 'No CI', value: null, sourcePaths: [], script: null, needsRecheck: true
    },
  ],
  questions: [
    {
      questionId:  'Q1',
      step:        'pipeline',
      subject:     { kind: 'gate', reference: 'test' },
      question:    'Run the tests on merge?',
      context:     'Example Agency runs them in CI',
      options:     [{ letter: 'a', text: 'Yes' }, { letter: 'b', text: 'No' }],
      recommended: ['a'],
      multiple:    false,
      answer:      { letters: ['a'], answeredAt: '2026-11-12T10:00:00+01:00' },
    },
    {
      questionId:  'Q2',
      step:        'research',
      subject:     null,
      question:    'Which folder holds the docs?',
      context:     '',
      options:     [{ letter: 'a', text: 'docs/' }, { letter: 'b', text: 'site/' }],
      recommended: ['a'],
      multiple:    false,
      answer:      null,
    },
  ],
  replacesUnreadablePipeline: true,
  applyRequest:               {
    draftRevision: 4, resumesBoard: true, through: 'api', commitJobId: null, state: 'held', reason: 'dirty-checkout'
  },
  nextNumbers: { finding: 3, question: 3 },
  extra:       [['exampleLaterKey', { kept: true }], ['anotherKey', [1, 2]]],
};

const EXAMPLE_CHECKED: PipelineSetup = {
  ...EXAMPLE_SETUP,
  check: {
    draftRevision: 4,
    gateNames:     ['test'],
    state:         'checked',
    result:        {
      snapshotCommit: 'b2c3d4e5f60718293a4b5c6d7e8f9012345678a1',
      prepare:        { failedSteps: [null, null], output: '' },
      gates:          [{
        name: 'test', outcomes: ['failed', 'passed'], durationsMilliseconds: [4200, 3900], verdict: 'disagreeing', output: '1 test failed\n'
      }],
    },
    reason: null,
  },
};

let scratchDirectory = '';
let setupFilePath    = '';

beforeEach(() => {
  scratchDirectory = createScratchDirectory('pipeline-setup-file');
  setupFilePath    = join(scratchDirectory, 'pipeline-setup.json');
});

afterEach(() => {
  removeScratchDirectory(scratchDirectory);
});

function storedDocument(): Record<string, unknown> {
  return JSON.parse(PipelineSetupFile.contentsOf(EXAMPLE_SETUP)) as Record<string, unknown>;
}

function readingOfDocument(document: unknown): ReturnType<typeof PipelineSetupFile.read> {
  writeFileSync(setupFilePath, JSON.stringify(document));
  return PipelineSetupFile.read(setupFilePath);
}

describe('a readable record', () => {
  test('no file reads as absent', () => {
    expect(PipelineSetupFile.read(setupFilePath)).toEqual({ verdict: 'absent' });
  });

  test('a written record reads back whole, unknown keys and the markdown included, and writes back byte for byte', () => {
    const text = PipelineSetupFile.contentsOf(EXAMPLE_SETUP);
    writeFileSync(setupFilePath, text);

    const reading = PipelineSetupFile.read(setupFilePath);

    expect(reading).toEqual({ verdict: 'readable', setup: EXAMPLE_SETUP });
    if (reading.verdict !== 'readable') throw new Error('the record did not read');
    expect(PipelineSetupFile.contentsOf(reading.setup)).toBe(text);
    expect(readFileSync(setupFilePath, 'utf8')).toBe(text);
  });

  test('a record whose billing is not chosen yet reads back with none, and writes it as null', () => {
    const text = PipelineSetupFile.contentsOf({ ...EXAMPLE_SETUP, billing: null });
    writeFileSync(setupFilePath, text);

    expect(PipelineSetupFile.read(setupFilePath)).toEqual({ verdict: 'readable', setup: { ...EXAMPLE_SETUP, billing: null } });
    expect(text).toContain('"billing": null');
  });

  test('the record\'s own keys come first in a fixed order, then the unknown ones in stored order', () => {
    expect(Object.keys(storedDocument())).toEqual([
      'formatVersion',
      'setupId',
      'stepStates',
      'currentStep',
      'shownStep',
      'leftAt',
      'billing',
      'agent',
      'agentNotFound',
      'agentJobId',
      'snapshotCommit',
      'readyToContinue',
      'findings',
      'questions',
      'replacesUnreadablePipeline',
      'applyRequest',
      'nextNumbers',
      'exampleLaterKey',
      'anotherKey',
    ]);
  });

  test('a check reads back whole and writes back byte for byte, before nextNumbers', () => {
    const text = PipelineSetupFile.contentsOf(EXAMPLE_CHECKED);
    writeFileSync(setupFilePath, text);

    const reading = PipelineSetupFile.read(setupFilePath);

    expect(reading).toEqual({ verdict: 'readable', setup: EXAMPLE_CHECKED });
    if (reading.verdict !== 'readable') throw new Error('the record did not read');
    expect(PipelineSetupFile.contentsOf(reading.setup)).toBe(text);
    const keys = Object.keys(JSON.parse(text) as object);
    expect(keys.slice(keys.indexOf('applyRequest'), keys.indexOf('nextNumbers') + 1)).toEqual(['applyRequest', 'check', 'nextNumbers']);
  });

  test('a nested record built in another key order is written in the read\'s order', () => {
    const [firstFinding] = EXAMPLE_SETUP.findings;
    if (firstFinding === undefined) throw new Error('the example has a finding');
    const reversedFinding = Object.fromEntries(Object.entries(firstFinding).reverse()) as typeof firstFinding;
    const reordered: PipelineSetup = { ...EXAMPLE_SETUP, findings: [reversedFinding] };

    expect(PipelineSetupFile.contentsOf(reordered)).toBe(PipelineSetupFile.contentsOf({ ...EXAMPLE_SETUP, findings: [firstFinding] }));
  });
});

describe('a malformed record', () => {
  test.each<[string, (document: Record<string, unknown>) => unknown, string]>([
    ['not an object', () => [], 'the document is not a JSON object'],
    ['an older format version', (document) => ({ ...document, formatVersion: 1 }), 'formatVersion is 1, and this build reads 7'],
    ['a record of the format whose billing came before the agent', (document) => ({ ...document, formatVersion: 3 }), 'formatVersion is 3, and this build reads 7'],
    ['a record of the format that kept entities and tracks', (document) => ({ ...document, formatVersion: 4 }), 'formatVersion is 4, and this build reads 7'],
    ['a record of the format that held its own draft and six steps', (document) => ({ ...document, formatVersion: 5 }), 'formatVersion is 5, and this build reads 7'],
    ['a record of the format whose Apply could not be refused for a board document on main',
      (document) => ({ ...document, formatVersion: 6 }),
      'formatVersion is 6, and this build reads 7'],
    ['a shown step that is no step',
      (document) => ({ ...document, shownStep: 'design' }),
      'shownStep is "design", which is not one of billing, research, constitution, pipeline, apply'],
    ['a missing billing', (document) => Object.fromEntries(Object.entries(document).filter(([key]) => key !== 'billing')), 'billing is missing'],
    ['a missing key', ({ setupId: _setupId, ...rest }) => rest, 'setupId is missing'],
    ['a setup id of another shape', (document) => ({ ...document, setupId: 'D1' }), 'setupId is "D1", and it has to be a setup id such as S1'],
    ['an unknown step state',
      (document) => ({ ...document, stepStates: { ...(document['stepStates'] as object), pipeline: 'paused' } }),
      'stepStates.pipeline is "paused", which is not one of not-started, in-progress, done, needs-recheck'],
    ['a nested key the read does not know',
      (document) => ({
        ...document,
        nextNumbers: { finding: 1, question: 1, rule: 1 }
      }),
      'nextNumbers.rule is not a key of nextNumbers; the keys are finding, question'],
    ['an agent not found with no cause', (document) => ({ ...document, agentNotFound: { programPath: null } }), 'agentNotFound.cause is missing'],
    ['a check in an unknown state',
      (document) => ({
        ...document,
        check: {
          draftRevision: 1, gateNames: ['test'], state: 'paused', result: null, reason: null
        }
      }),
      'check.state is "paused", which is not one of queued, running, checked, cannot-run, stopped'],
    ['a checked gate with an unknown outcome',
      (document) => ({
        ...document,
        check: {
          draftRevision: 1,
          gateNames:     ['test'],
          state:         'checked',
          result:        {
            snapshotCommit: 'example',
            prepare:        { failedSteps: [null], output: '' },
            gates:          [{
              name: 'test', outcomes: ['flaky'], durationsMilliseconds: [1], verdict: 'red', output: ''
            }]
          },
          reason: null,
        }
      }),
      'check.result.gates[0].outcomes[0] is "flaky", which is not one of passed, failed, cannot-run'],
    ['a billing cap with a subscription',
      (document) => ({ ...document, billing: { mode: 'subscription', maxBudgetUsd: 2 } }),
      'billing.maxBudgetUsd is present with mode subscription'],
  ])('%s is malformed with its reason', (_case, documentOf, reason) => {
    const reading = readingOfDocument(documentOf(storedDocument()));

    expect(reading.verdict === 'malformed' ? PipelineSetupProblemWording.sentenceOf(reading.problem) : `read as ${reading.verdict}`).toBe(reason);
  });

  test('text that is not JSON is malformed, never a throw', () => {
    writeFileSync(setupFilePath, '{ "formatVersion": 1,');

    expect(PipelineSetupFile.read(setupFilePath).verdict).toBe('malformed');
  });
});
