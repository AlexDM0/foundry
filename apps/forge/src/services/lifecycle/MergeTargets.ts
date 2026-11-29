/** Where a ticket lands: its track's branch, or the main line for a ticket on no track and a track's merge-to-main ticket. */
import type { MergeTargetOf } from '../../domain/tracker-model/AirlockClaims.ts';
import { TicketLineUtil }     from '../../domain/tracker-model/utils/TicketLineUtil.ts';
import { GitProcess }         from '../../lib/git/GitProcess.ts';

const DEFAULT_MAIN_LINE = 'main';

/** The branch the main checkout has out is the main line Hephaestus lands onto; a detached or unreadable HEAD reads as `main`. */
export function mainLineOf(repositoryRoot: string): string {
  const head = GitProcess.run(repositoryRoot, ['symbolic-ref', '--quiet', '--short', 'HEAD']);
  return GitProcess.succeeded(head) && head.standardOutput.trim() !== '' ? head.standardOutput.trim() : DEFAULT_MAIN_LINE;
}

export function mergeTargetRuleOf(mainLine: string, trackBranchPrefix: string): MergeTargetOf {
  return (line) => TicketLineUtil.targetBranchOf(line, { mainLine, trackBranchPrefix });
}
