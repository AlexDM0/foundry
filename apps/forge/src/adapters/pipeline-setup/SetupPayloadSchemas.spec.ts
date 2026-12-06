/**
 * The closed shapes of the setup payloads: a well-formed payload reads to the typed value the Board takes, every missing, misshapen or
 * unknown field is named, never thrown, paths stay inside the repository, the constitution's markdown is kept byte for byte, and a
 * proposal is the draft's closed edit kinds.
 */
import { describe, expect, test } from 'bun:test';

import type { ResearchScript } from '../../domain/tracker-model/@types/PipelineSetup.ts';
import { SetupPayloadSchemas } from './SetupPayloadSchemas.ts';

const QUESTION = {
  step:        'pipeline',
  subject:     { kind: 'gate', reference: 'test' },
  question:    'Run the tests before each review?',
  context:     'Example Agency runs them in CI.',
  options:     ['Yes', 'Only on merge'],
  recommended: ['a'],
  multiple:    false,
};

describe('a finding', () => {
  test('reads with its script, and with only a label and topic', () => {
    const script: ResearchScript = {
      name: 'test', run: 'bun test', meaning: 'Runs the unit tests', gateCandidate: 'gate', needs: ['network']
    };
    expect(SetupPayloadSchemas.findingReadingOf({
      topic: 'scripts', label: 'Unit tests', value: 'bun test', sourcePaths: ['package.json'], script
    })).toEqual({
      verdict: 'read',
      value:   {
        topic: 'scripts', label: 'Unit tests', value: 'bun test', sourcePaths: ['package.json'], script
      },
    });
    expect(SetupPayloadSchemas.findingReadingOf({ topic: 'note', label: 'No CI' })).toEqual({
      verdict: 'read',
      value:   {
        topic: 'note', label: 'No CI', value: null, sourcePaths: [], script: null
      },
    });
  });

  test.each([
    ['payload', 'scripts'],
    ['topic', { topic: 'gossip', label: 'x' }],
    ['label', { topic: 'note', label: ' ' }],
    ['value', { topic: 'note', label: 'x', value: 3 }],
    ['sourcePaths[0]', { topic: 'note', label: 'x', sourcePaths: ['../outside.md'] }],
    ['sourcePaths[0]', { topic: 'note', label: 'x', sourcePaths: ['/etc/passwd'] }],
    ['script.gateCandidate', {
      topic:  'scripts',
      label:  'x',
      script: {
        name: 'dev', run: 'bun dev', meaning: 'Serves', gateCandidate: 'maybe'
      }
    }],
    ['severity', { topic: 'note', label: 'x', severity: 'high' }],
  ])('names %s', (field, payload) => {
    expect(SetupPayloadSchemas.findingReadingOf(payload)).toEqual({ verdict: 'malformed', field });
  });
});

describe('a question', () => {
  test('reads to the Board\'s asking, its options lettered in order', () => {
    expect(SetupPayloadSchemas.questionReadingOf(QUESTION)).toEqual({
      verdict: 'read',
      value:   {
        step:               'pipeline',
        subject:            { kind: 'gate', reference: 'test' },
        question:           QUESTION.question,
        context:            QUESTION.context,
        optionTexts:        ['Yes', 'Only on merge'],
        recommendedLetters: ['a'],
        multiple:           false,
      },
    });
  });

  test.each(['Other', 'other: write your own', 'Other (say which)', 'OTHER.'])('refuses the option "%s"', (option) => {
    expect(SetupPayloadSchemas.questionReadingOf({ ...QUESTION, options: ['Yes', option] })).toEqual({ verdict: 'malformed', field: 'options[1]' });
  });

  test('an option that only starts with the word is kept', () => {
    expect(SetupPayloadSchemas.questionReadingOf({ ...QUESTION, options: ['Yes', 'Otherwise skip it'] }).verdict).toBe('read');
  });

  test.each([
    ['step', { ...QUESTION, step: 'billing' }],
    ['subject.kind', { ...QUESTION, subject: { kind: 'ticket', reference: '7' } }],
    ['multiple', { ...QUESTION, multiple: 'yes' }],
    ['recommended', { ...QUESTION, recommended: 'a' }],
    ['options[0]', { ...QUESTION, options: [3, 'No'] }],
    ['other', { ...QUESTION, other: true }],
  ])('names %s', (field, payload) => {
    expect(SetupPayloadSchemas.questionReadingOf(payload)).toEqual({ verdict: 'malformed', field });
  });
});

describe('the constitution', () => {
  const markdown = '# Example Agency\r\n\r\n- Keep it small.\r\n';

  test('keeps the markdown byte for byte, with no source beside it', () => {
    expect(SetupPayloadSchemas.constitutionReadingOf({ markdown })).toEqual({ verdict: 'read', value: { markdown } });
  });

  test.each([
    ['markdown', {}],
    ['sources', { markdown, sources: [] }],
  ])('names %s', (field, payload) => {
    expect(SetupPayloadSchemas.constitutionReadingOf(payload)).toEqual({ verdict: 'malformed', field });
  });
});

describe('a proposal', () => {
  test('reads each edit of the draft\'s closed kinds, a board document\'s among them', () => {
    const edits = [
      { kind: 'set-review-phase', enabled: true },
      { kind: 'write-board-document', document: { kind: 'constitution' }, markdown: '# Example Agency\n' },
    ];
    expect<unknown>(SetupPayloadSchemas.proposalReadingOf({ edits })).toEqual({ verdict: 'read', value: edits });
  });

  test.each([
    ['edits', { edits: [] }],
    ['edits[0].kind', { edits: [{ field: 'review', value: null, summary: 'Review every ticket.' }] }],
    ['summary', { edits: [{ kind: 'set-review-phase', enabled: true }], summary: 'Review every ticket.' }],
  ])('names %s', (field, payload) => {
    expect(SetupPayloadSchemas.proposalReadingOf(payload)).toEqual({ verdict: 'malformed', field });
  });
});

describe('a ready step', () => {
  test('is one the agent works on', () => {
    expect(SetupPayloadSchemas.readyStepReadingOf({ step: 'pipeline' })).toEqual({ verdict: 'read', value: 'pipeline' });
    expect(SetupPayloadSchemas.readyStepReadingOf({ step: 'design' })).toEqual({ verdict: 'malformed', field: 'step' });
    expect(SetupPayloadSchemas.readyStepReadingOf({ step: 'apply' })).toEqual({ verdict: 'malformed', field: 'step' });
  });
});
