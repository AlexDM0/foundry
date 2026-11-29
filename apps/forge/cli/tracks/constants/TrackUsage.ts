import { PRODUCT_NAMES } from '../../../src/shared/constants/ProductNames.ts';

export const TRACK_USAGE = [
  'list [--json]',
  'show <key> [--json]',
  'merge <key> [--at <when>] [--json]',
  'bring-main-in <key> [--at <when>] [--json]',
  'kind <key> normal|proto [--after <id>] [--at <when>] [--json]',
  'cancel-switch <key> [--at <when>] [--json]',
].map((usage) => `${PRODUCT_NAMES.PROGRAM} track ${usage}`).join('\n         ');
