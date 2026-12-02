/**
 * The pending Apply's model against hand-made `applyState` facts: the committing line, every hold and refusal reason as a sentence, when
 * Apply again and the constitution's text are offered, and the resume summary's line.
 */
import { describe, expect, test }       from 'bun:test';
import type { BoardApplyStateDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import type { BoardApplyRequestReason } from '../../../../@types/board/BoardVocabulary.ts';
import { ApplyPendingStateModel }       from './ApplyPendingStateModel.ts';

const EVERY_REASON: readonly BoardApplyRequestReason[] = [
  'interrupted',
  'not-on-target-branch',
  'dirty-checkout',
  'target-file-held',
  'git-failed',
  'constitution-commit-unsigned',
  'constitution-commit-unexpected-paths',
  'constitution-moved',
  'pipeline-moved',
];

function applyState(changes: Partial<BoardApplyStateDocument> & Pick<BoardApplyStateDocument, 'state'>): BoardApplyStateDocument {
  return {
    draftRevision: 7, resumesBoard: true, reason: null, blockingFiles: [], ticketIdHoldingMain: null, ...changes,
  };
}

describe('committing', () => {
  test('names the commit, or the ticket whose landing holds main, and offers no Apply', () => {
    expect(ApplyPendingStateModel.pendingViewOf(applyState({ state: 'committing' }))).toEqual({
      state: 'committing', text: 'Committing forge/constitution.md to main', nextStep: null, offersConstitutionText: false, offersApplyAgain: false,
    });
    expect(ApplyPendingStateModel.pendingViewOf(applyState({ state: 'committing', ticketIdHoldingMain: '14' })).text)
      .toBe('Waiting for the merge train: 14 is landing');
  });
});

describe('held and refused', () => {
  test('a hold names the blocking files and waits for main to be clean', () => {
    const view = ApplyPendingStateModel.pendingViewOf(applyState({ state: 'held', reason: 'dirty-checkout', blockingFiles: ['forge/constitution.md'] }));
    expect(view).toEqual({
      state:                  'held',
      text:                   'Main has uncommitted changes to forge/constitution.md.',
      nextStep:               'The commit runs on its own once main is clean. Cancel apply to change the draft.',
      offersConstitutionText: false,
      offersApplyAgain:       false,
    });
  });

  test('a commit a start found cut short waits for a resume, not for main', () => {
    expect(ApplyPendingStateModel.pendingViewOf(applyState({ state: 'held', reason: 'interrupted' }))).toEqual({
      state:                  'held',
      text:                   'The commit was cut short when the machine or Hephaestus went down, so it waits for a resume.',
      nextStep:               'Resume all interrupted work to commit again. Cancel apply to change the draft.',
      offersConstitutionText: false,
      offersApplyAgain:       false,
    });
  });

  test('every stored reason is worded as its own sentence', () => {
    const sentences = EVERY_REASON.map((reason) => ApplyPendingStateModel.pendingViewOf(applyState({ state: 'refused', reason })).text);
    expect(new Set(sentences).size).toBe(EVERY_REASON.length);
    expect(sentences.every((sentence) => sentence.endsWith('.'))).toBe(true);
  });

  test('only a signing failure offers the text of forge/constitution.md; every refusal offers Apply again', () => {
    const unsigned = ApplyPendingStateModel.pendingViewOf(applyState({ state: 'refused', reason: 'constitution-commit-unsigned' }));
    expect(unsigned).toMatchObject({ offersConstitutionText: true, offersApplyAgain: true });
    expect(unsigned.nextStep).toBe('Commit this text as forge/constitution.md on main by hand, signed, then press Apply again.');
    const moved = ApplyPendingStateModel.pendingViewOf(applyState({ state: 'refused', reason: 'constitution-moved' }));
    expect(moved).toMatchObject({ offersConstitutionText: false, offersApplyAgain: true });
  });
});

describe('the resume summary line and Cancel apply', () => {
  test('the summary line says the state and the reason', () => {
    expect(ApplyPendingStateModel.summaryTextOf(applyState({ state: 'committing' }))).toBe('Committing forge/constitution.md to main');
    expect(ApplyPendingStateModel.summaryTextOf(applyState({ state: 'held', reason: 'not-on-target-branch' })))
      .toBe('Held. The main checkout is not on the main branch.');
  });

  test('Cancel apply names the record', () => {
    expect(ApplyPendingStateModel.cancelCommandOf('S1')).toEqual({ boardCommandVersion: 4, kind: 'pipeline-apply-cancel', setupId: 'S1' });
  });
});
