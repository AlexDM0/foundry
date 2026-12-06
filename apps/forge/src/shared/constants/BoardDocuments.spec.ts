/**
 * The board documents' paths: each document the draft may change has a file of its own under `forge/`, a copy's origin sits beside it under
 * `copied-from/`, and a hook's own instructions are named by its stable id, never by a name that a rename would change.
 */
import { describe, expect, test } from 'bun:test';

import { COPYABLE_AGENT_STEPS }      from '../../domain/tracker-model/@types/Pipeline.ts';
import {
  boardDocumentPathOf,
  copiedFromPathOfStep,
  hookInstructionsPathOf,
  INSTRUCTIONS_FILE_NAMES_OF_STEPS
} from './BoardDocuments.ts';

describe('a board document\'s path', () => {
  test('of the constitution is the board\'s constitution', () => {
    expect(boardDocumentPathOf({ kind: 'constitution' })).toBe('forge/constitution.md');
  });

  test('of a step\'s copy is its default\'s file name under the board\'s agents, and its origin sits under copied-from', () => {
    expect(boardDocumentPathOf({ kind: 'instructions-copy', agentStep: 're-review' })).toBe('forge/agents/re-reviewer.md');
    expect(copiedFromPathOfStep('re-review')).toBe('forge/agents/copied-from/re-reviewer.md');
  });

  test('of a hook\'s own instructions is named by its id', () => {
    expect(boardDocumentPathOf({ kind: 'hook-instructions', hookId: 'hook-3' })).toBe(hookInstructionsPathOf('hook-3'));
    expect(hookInstructionsPathOf('hook-3')).toBe('forge/agents/hook-3.md');
  });

  test('of the six copies are six files, none of which a hook\'s id could name', () => {
    const copyPaths = COPYABLE_AGENT_STEPS.map((agentStep) => boardDocumentPathOf({ kind: 'instructions-copy', agentStep }));
    expect(new Set(copyPaths).size).toBe(COPYABLE_AGENT_STEPS.length);
    expect(Object.values(INSTRUCTIONS_FILE_NAMES_OF_STEPS).some((fileName) => fileName.startsWith('hook-'))).toBe(false);
  });
});
