/**
 * A ticket's change as "Open the diff" shows it, pure: git's unified diff cut into its files, each line signed as added, removed, a hunk's
 * head or context, and the commits with who in the ticket's runs made each; or why no diff can be read. The diff is only ever text.
 */
import type { BoardTicketPipelineDocument } from '../../../@types/board/TicketArtifactsDocuments.ts';
import type {
  BoardAirlockMergePartDocument,
  BoardCodeChangingStepDocument,
  BoardCommitMakerDocument,
  GaiaTicketCodeChangeDocument
} from '../../../@types/board/TicketCodeChangeDocuments.ts';
import { TicketPipelineUtil } from './utils/TicketPipelineUtil.ts';

export type DiffLineSign = 'added' | 'removed' | 'hunk' | 'context';

export interface DiffLineModel {
  readonly sign: DiffLineSign;
  readonly text: string;
}

export interface DiffFileModel {
  readonly path:  string;
  readonly lines: readonly DiffLineModel[];
}

export type CodeDiffModel =
  | { readonly kind: 'read'; readonly files: readonly DiffFileModel[] }
  | { readonly kind: 'not-read'; readonly sentence: string };

/** Who made each commit, by its full name, in the words the code's row shows. */
export type CommitMakerNames = Readonly<Record<string, string>>;

const NO_BRANCH_SENTENCE = 'The ticket\'s branch is gone, so its change cannot be read.';

const UNREADABLE_SENTENCE = 'Forge could not read the change of this ticket\'s branch.';

const FILE_HEAD = 'diff --git ';

/** Lines of a file's head that name its paths and modes; the list names the file already. */
const FILE_HEAD_LINE_LEADS = ['index ', '--- ', '+++ ', 'new file mode', 'deleted file mode', 'old mode', 'new mode', 'similarity index', 'rename ', 'Binary files'];

const QUOTED_AFTER_MARKER = ' "b/';

/** "a/src/x.ts b/src/x.ts" names the file by its path after the change; git quotes a path that holds a special character. */
function pathOfFileHead(line: string): string {
  const paths = line.slice(FILE_HEAD.length);
  const quotedAfterMarker = paths.endsWith('"') ? paths.lastIndexOf(QUOTED_AFTER_MARKER) : -1;
  if (quotedAfterMarker !== -1) return paths.slice(quotedAfterMarker + QUOTED_AFTER_MARKER.length, -1);
  const afterMarker = paths.lastIndexOf(' b/');
  return afterMarker === -1 ? paths : paths.slice(afterMarker + ' b/'.length);
}

function signOf(line: string): DiffLineSign {
  if (line.startsWith('@@')) return 'hunk';
  if (line.startsWith('+')) return 'added';
  if (line.startsWith('-')) return 'removed';
  return 'context';
}

function filesOfDiff(diffText: string): DiffFileModel[] {
  const files: { path: string; lines: DiffLineModel[] }[] = [];
  for (const line of diffText.split('\n')) {
    if (line.startsWith(FILE_HEAD)) {
      files.push({ path: pathOfFileHead(line), lines: [] });
      continue;
    }
    const file = files.at(-1);
    if (file === undefined || (file.lines.length === 0 && FILE_HEAD_LINE_LEADS.some((lead) => line.startsWith(lead)))) continue;
    if (line === '' || line.startsWith('\\')) continue;
    file.lines.push({ sign: signOf(line), text: line });
  }
  return files;
}

function diffOf(codeChange: GaiaTicketCodeChangeDocument): CodeDiffModel {
  switch (codeChange.reading.verdict) {
    case 'read':
      return { kind: 'read', files: filesOfDiff(codeChange.reading.diffText) };
    case 'no-branch':
      return { kind: 'not-read', sentence: NO_BRANCH_SENTENCE };
    default:
      return { kind: 'not-read', sentence: UNREADABLE_SENTENCE };
  }
}

/** The fixed rows of the flow by their names; a step of the pipeline, `null` here, by the name the ticket's pipeline gives it. */
const FIXED_ROW_NAMES: Readonly<Record<BoardCodeChangingStepDocument, string | null>> = {
  'builder':                            null,
  'merge-main-into-the-tree-in-build':  'Merge main into the tree',
  'builder-fixes-the-merge':            'Builder fixes the merge',
  'merge-main-into-the-tree-in-review': 'Merge main into the tree',
  'reviewer':                           null,
  're-review':                          null,
};

const AGENT_NAMES_OF_ROLES: Readonly<Record<string, string>> = { 'builder': 'Builder', 'reviewer': 'Reviewer', 're-reviewer': 'Reviewer' };

const BRING_UP_NAME = 'Bring up to date';

function agentNameOf(role: string | null): string | null {
  return role !== null && Object.hasOwn(AGENT_NAMES_OF_ROLES, role) ? AGENT_NAMES_OF_ROLES[role] ?? null : null;
}

/** The Airlock's merge and landing are its own; a fix at the merge is its agent's, and the re-review of that fix the Re-review's. */
function airlockMakerNameOf(part: BoardAirlockMergePartDocument, agentName: string | null, pipeline: BoardTicketPipelineDocument | null): string {
  if (part === 'conflict-re-review') return TicketPipelineUtil.rowNameOf('re-review', pipeline);
  if (part === 'agent-change' && agentName !== null) return agentName;
  return TicketPipelineUtil.rowNameOf('airlock-merge', pipeline);
}

/** A commit's maker in words: the step, hook or agent by the ticket's own pipeline, the person as "You". */
function makerNameOf(maker: BoardCommitMakerDocument, pipeline: BoardTicketPipelineDocument | null, roleOfJob: (jobId: string) => string | null): string {
  switch (maker.kind) {
    case 'step':
      return FIXED_ROW_NAMES[maker.step] ?? TicketPipelineUtil.rowNameOf(maker.step, pipeline);
    case 'hook':
      return TicketPipelineUtil.rowNameOf(maker.hookId, pipeline);
    case 'bring-up':
      return agentNameOf(roleOfJob(maker.jobId)) ?? BRING_UP_NAME;
    case 'airlock':
      return airlockMakerNameOf(maker.part, agentNameOf(roleOfJob(maker.jobId)), pipeline);
    default:
      return 'You';
  }
}

/** Who made each commit of the change, by its full name; a commit no run of the ticket made keeps git's author. */
function makerNamesOf(
  codeChange: GaiaTicketCodeChangeDocument | null,
  pipeline: BoardTicketPipelineDocument | null,
  roleOfJob: (jobId: string) => string | null,
): CommitMakerNames {
  if (codeChange?.reading.verdict !== 'read') return {};
  return Object.fromEntries(codeChange.reading.commits.map((commit) => [
    commit.commit,
    commit.madeBy === null ? commit.authorName : makerNameOf(commit.madeBy, pipeline, roleOfJob),
  ]));
}

export const CodeDiffModel = Object.freeze({ diffOf, makerNamesOf });
