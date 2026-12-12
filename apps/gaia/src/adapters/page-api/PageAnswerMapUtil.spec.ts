/**
 * The command answer the page reads: every verdict maps to its outcome at the known `answerVersion`, an untaken restart as restart pending;
 * a forge's refusal keeps its code and sentence unchanged, Gaia's own carries its code alone; a chosen path is a done answer's text; and an
 * unreadable command answers not-supported with the reason as its code.
 */
import { describe, expect, test } from 'bun:test';

import { PageAnswerMapUtil } from './PageAnswerMapUtil.ts';

describe('the command answer of a verdict', () => {
  test('maps done, nothing to do, unreachable, not supported and restart pending to their outcome with no refusal', () => {
    expect([
      PageAnswerMapUtil.commandAnswerOf({ verdict: 'done' }),
      PageAnswerMapUtil.commandAnswerOf({ verdict: 'nothing-to-do' }),
      PageAnswerMapUtil.commandAnswerOf({ verdict: 'unreachable' }),
      PageAnswerMapUtil.commandAnswerOf({ verdict: 'not-supported' }),
      PageAnswerMapUtil.commandAnswerOf({ verdict: 'restart-pending' }),
    ]).toEqual([
      {
        answerVersion: 3, outcome: 'done', refusal: null, text: null, repositoryRoot: null, forges: []
      },
      {
        answerVersion: 3, outcome: 'nothing-to-do', refusal: null, text: null, repositoryRoot: null, forges: []
      },
      {
        answerVersion: 3, outcome: 'unreachable', refusal: null, text: null, repositoryRoot: null, forges: []
      },
      {
        answerVersion: 3, outcome: 'not-supported', refusal: null, text: null, repositoryRoot: null, forges: []
      },
      {
        answerVersion: 3, outcome: 'restart-pending', refusal: null, text: null, repositoryRoot: null, forges: []
      },
    ]);
  });

  test('answers a chosen path as done, with the path as its text and the repository that holds it', () => {
    const chosen = { verdict: 'path-chosen', path: '/Users/example/Development/example-storefront', repositoryRoot: '/Users/example' } as const;
    expect(PageAnswerMapUtil.commandAnswerOf(chosen)).toEqual({
      answerVersion:  3,
      outcome:        'done',
      refusal:        null,
      text:           '/Users/example/Development/example-storefront',
      repositoryRoot: '/Users/example',
      forges:         [],
    });
  });

  test('passes a forge\'s refusal code and a sentence that names no command through unchanged', () => {
    const refusal = {
      verdict: 'refused', refusedBy: 'forge', refusal: 'hephaestus-held', text: 'Hephaestus is held by an install change.'
    } as const;
    expect(PageAnswerMapUtil.commandAnswerOf(refusal)).toEqual({
      answerVersion:  3,
      outcome:        'refused',
      refusal:        'hephaestus-held',
      text:           'Hephaestus is held by an install change.',
      repositoryRoot: null,
      forges:         [],
    });
  });

  test('passes a forge\'s refusal sentence that names a command through unchanged, with its code (decision 45)', () => {
    const sentences = ['The install version changed: run `forge update`.', 'It is a bare repository. Run `forge init` in a checkout of it.'];
    const answers = sentences.map((text) => PageAnswerMapUtil.commandAnswerOf({
      verdict: 'refused', refusedBy: 'forge', refusal: 'launches-held-by-install-change', text,
    }));
    expect(answers).toEqual(sentences.map((text) => ({
      answerVersion: 3, outcome: 'refused', refusal: 'launches-held-by-install-change', text, repositoryRoot: null, forges: [],
    })));
  });

  test('carries Gaia\'s own refusal as its code, with no sentence', () => {
    expect(PageAnswerMapUtil.commandAnswerOf({ verdict: 'refused', refusedBy: 'gaia', refusal: 'command-in-flight' })).toEqual({
      answerVersion:  3,
      outcome:        'refused',
      refusal:        'command-in-flight',
      text:           null,
      repositoryRoot: null,
      forges:         [],
    });
  });
});

describe('the command answer of the outage resume', () => {
  const RESUMED = {
    trackerId: 'example-storefront-7c41', outcome: 'resumed', resumedCount: 2, refusalText: null
  } as const;
  const REFUSED = {
    trackerId: 'invoice-service-2b9e', outcome: 'refused', resumedCount: 0, refusalText: 'The install version changed: run `forge update`.'
  } as const;
  const NOTHING = {
    trackerId: 'research-wiki-58d0', outcome: 'nothing-to-do', resumedCount: 0, refusalText: null
  } as const;

  test('is done with one answer per forge, a forge\'s sentence unchanged even where it names a command (decision 45)', () => {
    expect(PageAnswerMapUtil.commandAnswerOf({ verdict: 'outage-resume-answered', forges: [RESUMED, REFUSED, NOTHING] })).toEqual({
      answerVersion:  3,
      outcome:        'done',
      refusal:        null,
      text:           null,
      repositoryRoot: null,
      forges:         [RESUMED, REFUSED, NOTHING],
    });
  });

  test('is nothing to do when every forge held nothing, and with no forge at all', () => {
    expect(PageAnswerMapUtil.commandAnswerOf({ verdict: 'outage-resume-answered', forges: [NOTHING] }).outcome).toBe('nothing-to-do');
    expect(PageAnswerMapUtil.commandAnswerOf({ verdict: 'outage-resume-answered', forges: [] }).outcome).toBe('nothing-to-do');
  });
});

describe('the command answer of a command Gaia could not read', () => {
  test('is not supported, with the reason as its code', () => {
    expect([
      PageAnswerMapUtil.unreadableCommandAnswerOf({ verdict: 'other-version', commandVersion: 1 }),
      PageAnswerMapUtil.unreadableCommandAnswerOf({ verdict: 'malformed', invalidKeys: ['trackerId'] }),
    ]).toEqual([
      {
        answerVersion: 3, outcome: 'not-supported', refusal: 'other-version', text: null, repositoryRoot: null, forges: []
      },
      {
        answerVersion: 3, outcome: 'not-supported', refusal: 'malformed', text: null, repositoryRoot: null, forges: []
      },
    ]);
  });
});
