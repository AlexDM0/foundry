/**
 * The old call budgets, which no launch reads and a stored red handoff still records, the rework threshold with no pipeline, the brief
 * paths, and the agent type the retired worker definition was named for, which `update` removes by that name. It imports only the product
 * names.
 */
import { PRODUCT_NAMES } from './ProductNames.ts';

export const DISPATCH_PROTOCOL = {
  BUILDER_API_CALL_BUDGET:          150,
  REVIEWER_API_CALL_BUDGET:         75,
  REWORK_ROUND_THRESHOLD_LINES:     750,
  AGENT_BRIEF_PATH_IN_REPOSITORY:   `${PRODUCT_NAMES.DATA_FOLDER}/agent-brief.md`,
  BUILDER_BRIEF_PATH_IN_REPOSITORY: `${PRODUCT_NAMES.DATA_FOLDER}/builder-brief.md`,
  REVIEW_BRIEF_PATH_IN_REPOSITORY:  `${PRODUCT_NAMES.DATA_FOLDER}/review-brief.md`,
  WORKER_AGENT_TYPE:                `${PRODUCT_NAMES.PROGRAM}-worker`,
} as const;
