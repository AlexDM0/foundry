/**
 * The constitution step's model: whether the agent writes the first draft, read from forge's hold alone.
 */
import { describe, expect, test } from 'bun:test';

import { ConstitutionStepModel } from './ConstitutionStepModel.ts';

describe('the agent', () => {
  test('writes the first draft while forge holds Continue on its writing', () => {
    expect(ConstitutionStepModel.agentWrites({ continueHold: { kind: 'agent-writing' } })).toBe(true);
    expect(ConstitutionStepModel.agentWrites({ continueHold: { kind: 'questions-open', count: 1 } })).toBe(false);
    expect(ConstitutionStepModel.agentWrites({ continueHold: null })).toBe(false);
  });
});
