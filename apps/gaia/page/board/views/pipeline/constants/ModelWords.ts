import type { BoardAgentModel } from '../../../../@types/board/BoardVocabulary.ts';

/** Each model as a step's dialog and its Details name it. */
export const MODEL_WORDS: Readonly<Record<BoardAgentModel, string>> = {
  haiku:  'Haiku',
  sonnet: 'Sonnet',
  opus:   'Opus',
  fable:  'Fable',
};
