/** The words of the message a blocking hook's no queues for the agent of a ticket's document when it returns that file: the hook, and its findings. */
import type { ReturnedHookWork } from '../../domain/tracker-model/HookRuns.ts';
import { PRODUCT_NAMES }         from '../../shared/constants/ProductNames.ts';

function findingsTextOf(findings: readonly string[]): string {
  return findings.length === 0 ? 'The hook gave no findings.' : ['The hook found these problems:', ...findings.map((finding) => `- ${finding}`)].join('\n');
}

/** In ASD-STE100, as every message an agent gets; it names the file the agent makes, `the document` where none is known. */
function documentAgentMessageOf(returned: ReturnedHookWork): string {
  const file = returned.fileName ?? 'the document';
  return [
    `The hook "${returned.hookName}" (${returned.hookId}) checked ${file} and said no. Change ${file} to correct the problems.`,
    findingsTextOf(returned.findings),
    `When ${file} is correct, tell ${PRODUCT_NAMES.PROGRAM} that it is ready. The hooks then check ${file} again.`,
  ].join('\n\n');
}

export const HookReturnWordingUtil = Object.freeze({
  findingsTextOf,
  documentAgentMessageOf,
  /** The name the Hephaestus pass still calls it by, until it calls `documentAgentMessageOf`. */
  plannerMessageOf: documentAgentMessageOf,
});
