/** The words of the message a blocking hook's no queues for the planner when it returns the plan: the hook, and its findings. */
import type { ReturnedHookWork } from '../../domain/tracker-model/HookRuns.ts';

/** In ASD-STE100, as every message an agent gets. */
function plannerMessageOf(returned: ReturnedHookWork): string {
  const findings = returned.findings.length === 0
    ? 'The hook gave no findings.'
    : ['The hook found these problems:', ...returned.findings.map((finding) => `- ${finding}`)].join('\n');
  return [
    `The hook "${returned.hookName}" (${returned.hookId}) checked the plan and said no. Change the plan to correct the problems.`,
    findings,
    'When the plan is correct, tell forge that the plan is ready. The hooks then check the plan again.',
  ].join('\n\n');
}

export const HookReturnWordingUtil = Object.freeze({ plannerMessageOf });
