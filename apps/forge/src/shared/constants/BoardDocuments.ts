/**
 * The board's documents: files that belong to the board and to no ticket, committed at the tracker's own folder and written by forge alone,
 * through git. Paths here are the project's, so a tracker in a folder keeps its documents in that folder.
 */
import type { HookId }   from '../../domain/tracker-model/@types/Pipeline.ts';
import { PRODUCT_NAMES } from './ProductNames.ts';

export const BOARD_DOCUMENTS_FOLDER = PRODUCT_NAMES.PROGRAM;

export const BOARD_CONSTITUTION_PATH = `${BOARD_DOCUMENTS_FOLDER}/constitution.md`;

/** A board's copies of forge's default instructions and its hooks' own instructions. */
export const BOARD_AGENTS_FOLDER = `${BOARD_DOCUMENTS_FOLDER}/agents`;

/** Forge's bookkeeping beside the copies: the default's text each copy was made from. No `HookId` and no instructions file name holds a `/`. */
export const BOARD_COPIED_FROM_FOLDER = `${BOARD_AGENTS_FOLDER}/copied-from`;

/** A board's copy of one default, by the default's file name without its extension (`builder`). */
export function boardCopyPathOf(instructionsFileName: string): string {
  return `${BOARD_AGENTS_FOLDER}/${instructionsFileName}.md`;
}

/** The default's text a copy was made from, committed beside it. */
export function copiedFromPathOf(instructionsFileName: string): string {
  return `${BOARD_COPIED_FROM_FOLDER}/${instructionsFileName}.md`;
}

/** A hook's own instructions, named by its stable id so a renamed hook keeps them; no default's file name starts with `hook-`. */
export function hookInstructionsPathOf(hookId: HookId): string {
  return `${BOARD_AGENTS_FOLDER}/${hookId}.md`;
}
