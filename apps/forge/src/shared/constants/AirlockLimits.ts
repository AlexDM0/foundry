/** The counts an Airlock decides by: when a moving target parks, and how much of a failed gate is kept. */
export const AIRLOCK_LIMITS = {
  TARGET_MOVED_MERGES_BEFORE_PARKING: 2,
  CHECK_OUTPUT_TAIL_LINES:            20,
} as const;

export type AirlockLimits = { readonly [Name in keyof typeof AIRLOCK_LIMITS]: number };
