/**
 * The board's documents: files that belong to the board and to no ticket, committed at the tracker's own folder and written by forge alone,
 * through git. Paths here are the project's, so a tracker in a folder keeps its documents in that folder.
 */
import { PRODUCT_NAMES } from './ProductNames.ts';

export const BOARD_DOCUMENTS_FOLDER = PRODUCT_NAMES.PROGRAM;

export const BOARD_CONSTITUTION_PATH = `${BOARD_DOCUMENTS_FOLDER}/constitution.md`;
