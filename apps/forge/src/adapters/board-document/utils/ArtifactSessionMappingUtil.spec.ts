/**
 * A markdown file's edit session against the contract: every field is named, so a key the model gains reaches no reader; an open proposal
 * covers the lines its edits stand on at the current version; a hook's offer carries its maker; and a file the session never opened maps as
 * an empty session in the mode `ask-first`.
 */
import { describe, expect, test } from 'bun:test';

import type { ArtifactSessionOfFile, DocumentProposal }          from '../../../domain/tracker-model/@types/ArtifactSession.ts';
import { ArtifactSessionMappingUtil, type ArtifactSessionFacts } from './ArtifactSessionMappingUtil.ts';

const AT = '2026-11-24T10:00:00.000Z';
const NOTES_ONE = '# Notes\n\n1. Add the basket page.\n2. Add the total.\n3. Test the page.\n';
const NOTES_TWO = '# Notes\n\nRead the spec first.\n\n1. Add the basket page.\n2. Add the total.\n3. Test the page.\n';
const UNKNOWN_KEY = { addedLater: 'a key no mapper names' };

function proposalOf(changes: Partial<DocumentProposal>): DocumentProposal {
  return {
    proposalId: 'P1',
    jobId:      'J7',
    baseNumber: 1,
    edits:      [{
      fromLine: 4, toLine: 4, originalLines: ['2. Add the total.'], replacementLines: ['2. Add the total and the tax.']
    }],
    summary: 'Name the tax.',
    state:   'proposed',
    at:      AT,
    ...changes,
  };
}

const SESSION: ArtifactSessionOfFile = {
  messages: [
    {
      messageId:     'M1',
      commentNumber: 1,
      anchor:        {
        view:             'preview',
        versionNumber:    1,
        lines:            { from: 3, to: 3 },
        columns:          { from: 1, to: 12 },
        sectionPath:      ['Notes'],
        quote:            'Add the basket',
        surroundingLines: { from: 1, to: 5 },
        diagram:          {
          lines: { from: 3, to: 3 }, diagramKind: 'flowchart', nodeId: 'basket', nodeLabel: 'Basket'
        },
      },
      placement:      { from: 5, to: 5 },
      text:           'Name the total too.',
      from:           'person',
      state:          'applied',
      queuedAt:       AT,
      deliveryNumber: 1,
      agentTurn:      2,
      ...UNKNOWN_KEY,
    },
    {
      messageId: 'M2', orphaned: true, text: 'The page reads the basket.', from: 'board', state: 'queued', queuedAt: AT
    },
  ],
  proposals: [
    proposalOf({ proposalId: 'P1', answersMessageId: 'M1', ...UNKNOWN_KEY }),
    proposalOf({
      proposalId: 'P2',
      baseNumber: 2,
      edits:      [{
        fromLine: 3, toLine: 2, originalLines: [], replacementLines: ['Read the constitution.']
      }]
    }),
    proposalOf({
      proposalId: 'P3',
      edits:      [{
        fromLine: 2, toLine: 2, originalLines: ['1. Add the basket page.'], replacementLines: ['1. Add the basket.']
      }]
    }),
    proposalOf({ proposalId: 'P4', state: 'applied', appliedNumber: 2 }),
    proposalOf({
      proposalId: 'P5',
      baseNumber: 2,
      edits:      [],
      summary:    'The hook made a new version from changed inputs.',
      offer:      { version: 'f'.repeat(64), byteCount: 64, deliveredBy: { kind: 'script', rowId: 'hook-1', runIdentity: 'run-3' } },
    }),
  ],
  proposalMode:       'ask-first',
  readyAtNumber:      2,
  freshStart:         'clear',
  nextMessageNumber:  3,
  nextCommentNumber:  2,
  nextProposalNumber: 6,
};

const TEXT_OF_VERSION: Readonly<Record<number, string>> = { 1: NOTES_ONE, 2: NOTES_TWO };

const FACTS: ArtifactSessionFacts = {
  session:       SESSION,
  agentJobId:    'J7',
  textOfVersion: (versionNumber) => TEXT_OF_VERSION[versionNumber] ?? null,
  currentNumber: 2,
};

describe('ArtifactSessionMappingUtil.sessionOf', () => {
  const session = ArtifactSessionMappingUtil.sessionOf(FACTS);

  test('maps the session\'s mode, ready version, fresh start and agent', () => {
    expect([session.proposalMode, session.readyAtNumber, session.freshStart, session.agentJobId]).toEqual(['ask-first', 2, 'clear', 'J7']);
  });

  test('maps a message field by field, an absent optional field null, and a key the model gains reaches no reader', () => {
    expect(session.messages).toEqual([
      {
        messageId:     'M1',
        commentNumber: 1,
        decisionId:    null,
        answer:        null,
        anchor:        {
          view:             'preview',
          versionNumber:    1,
          lines:            { from: 3, to: 3 },
          columns:          { from: 1, to: 12 },
          sectionPath:      ['Notes'],
          quote:            'Add the basket',
          surroundingLines: { from: 1, to: 5 },
          diagram:          {
            lines: { from: 3, to: 3 }, diagramKind: 'flowchart', nodeId: 'basket', nodeLabel: 'Basket'
          },
        },
        placement:      { from: 5, to: 5 },
        orphaned:       false,
        text:           'Name the total too.',
        from:           'person',
        state:          'applied',
        queuedAt:       AT,
        deliveryNumber: 1,
        agentTurn:      2,
      },
      {
        messageId:      'M2',
        commentNumber:  null,
        decisionId:     null,
        answer:         null,
        anchor:         null,
        placement:      null,
        orphaned:       true,
        text:           'The page reads the basket.',
        from:           'board',
        state:          'queued',
        queuedAt:       AT,
        deliveryNumber: null,
        agentTurn:      null,
      },
    ]);
  });

  test('an open proposal covers the lines its edits stand on at the current version, moved by the lines changed since its base, and none whose lines moved away', () => {
    expect(session.proposals.map((proposal) => [proposal.proposalId, proposal.headLines])).toEqual([
      ['P1', { from: 6, to: 6 }],
      ['P2', { from: 3, to: 2 }],
      ['P3', null],
      ['P4', null],
      ['P5', null],
    ]);
  });

  test('maps a proposal field by field, with no offer on an agent\'s edit', () => {
    expect(session.proposals[0]).toEqual({
      proposalId: 'P1',
      jobId:      'J7',
      baseNumber: 1,
      edits:      [{
        fromLine: 4, toLine: 4, originalLines: ['2. Add the total.'], replacementLines: ['2. Add the total and the tax.']
      }],
      summary:          'Name the tax.',
      answersMessageId: 'M1',
      forSpecNumber:    null,
      state:            'proposed',
      appliedNumber:    null,
      offer:            null,
      at:               AT,
      headLines:        { from: 6, to: 6 },
    });
  });

  test('a hook\'s offer carries the version it made and its maker', () => {
    expect(session.proposals[4]?.offer).toEqual({ version: 'f'.repeat(64), byteCount: 64, deliveredBy: { kind: 'script', rowId: 'hook-1', runIdentity: 'run-3' } });
  });

  test('a proposal whose texts were not read covers no lines', () => {
    const unread = ArtifactSessionMappingUtil.sessionOf({ ...FACTS, textOfVersion: () => null });
    expect(unread.proposals.map((proposal) => proposal.headLines)).toEqual([null, null, null, null, null]);
  });

  test('a file the session never opened maps as an empty session in the mode ask-first', () => {
    expect(ArtifactSessionMappingUtil.sessionOf({
      session: null, agentJobId: null, textOfVersion: () => null, currentNumber: null
    })).toEqual({
      proposalMode: 'ask-first', readyAtNumber: null, freshStart: null, agentJobId: null, messages: [], proposals: []
    });
  });
});

describe('ArtifactSessionMappingUtil.versionNumbersReadBy', () => {
  test('names the base of each open proposal and the current version, once each', () => {
    expect([...ArtifactSessionMappingUtil.versionNumbersReadBy(SESSION, 2)].sort()).toEqual([1, 2]);
  });

  test('names none without an open proposal or a current version', () => {
    expect(ArtifactSessionMappingUtil.versionNumbersReadBy({ ...SESSION, proposals: [] }, 2)).toEqual([]);
    expect(ArtifactSessionMappingUtil.versionNumbersReadBy(SESSION, null)).toEqual([]);
    expect(ArtifactSessionMappingUtil.versionNumbersReadBy(null, 2)).toEqual([]);
  });
});
