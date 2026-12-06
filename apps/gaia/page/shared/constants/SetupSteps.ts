import type { BoardSetupStep } from '../../@types/board/BoardVocabulary.ts';

/** The five steps a setup walks, in their order: the board's setup frame and the rail's "step 3 of 5" count them alike. */
export const SETUP_STEPS: readonly BoardSetupStep[] = ['billing', 'research', 'constitution', 'pipeline', 'apply'];
