/**
 * A gate is known by the id its definition was issued, `gate-<n>` counting from 1: a stored job file, a merged tree's gate outcome and a gate
 * profile agree on it.
 */
export const GATE_ID_PATTERN = /^gate-[1-9][0-9]*$/u;
