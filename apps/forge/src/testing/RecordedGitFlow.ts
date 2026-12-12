/**
 * The stages of a ticket's flow through git, each one answer set of the calls Hephaestus makes in that stage, with the place each is asked in.
 * `src/lib/git/RecordedGitAnswers.integration.spec.ts` records them on a real repository; `src/testing/RecordedGit.ts` answers from them in
 * any order and as often as asked. Placeholders for the folder and the commit and tree ids are filled with fixed example ids on replay.
 */
import { join } from 'node:path';

import { CONSTITUTION_COMMITS_FOLDER }                                      from '../services/hephaestus/ConstitutionCommits.ts';
import { branchNamesOf }                                                    from '../shared/BranchNames.ts';
import { BOARD_CONSTITUTION_PATH, boardCopyPathOf, hookInstructionsPathOf } from '../shared/constants/BoardDocuments.ts';
import { PRODUCT_NAMES }                                                    from '../shared/constants/ProductNames.ts';
import { SCRATCH_COMMIT_IDENTITY_ARGUMENTS }                                from './ScratchWorkspace.ts';

export const RECORDED_FLOW_MAIN_LINE = 'master';
export const RECORDED_FLOW_TICKET_BRANCH = 'ticket-001';
/** The branch of the board's second ticket, which builds once the first waits. */
export const RECORDED_FLOW_SECOND_TICKET_BRANCH = 'ticket-002';
/** The `.gitignore` of the recorded repository, as `init` writes it: the data folder and the worktrees folder ignored. */
export const RECORDED_FLOW_IGNORE_FILE_TEXT = `${PRODUCT_NAMES.DATA_FOLDER}/\n${PRODUCT_NAMES.WORKTREES_FOLDER}/\n`;

export const RECORDED_FLOW_PLACEHOLDERS = {
  REPOSITORY:           '<repository>',
  MAIN_TIP:             '<main tip>',
  MAIN_TREE:            '<main tree>',
  TICKET_TIP:           '<ticket tip>',
  TICKET_TREE:          '<ticket tree>',
  /** The main line's tip once it moved past the ticket branch's fork point, and its tree. */
  MOVED_MAIN_TIP:       '<moved main tip>',
  MOVED_MAIN_TREE:      '<moved main tree>',
  /** The commit that merges the moved main line into the ticket branch, and its tree. */
  MERGED_TIP:           '<merged tip>',
  MERGED_TREE:          '<merged tree>',
  /** The tree git's own merge of the ticket branch and the moved main line writes, conflict markers and all. */
  AUTOMATIC_MERGE_TREE: '<automatic merge tree>',
  /** The commit an Airlock agent's fix of a red merged tree adds on the merge commit, and its tree. */
  FIXED_TIP:            '<fixed tip>',
  FIXED_TREE:           '<fixed tree>',
  /** The empty commit forge adds for a review round that changed nothing, on the ticket tip; its tree is the ticket tree. */
  REVIEWED_TIP:         '<reviewed tip>',
  /** The commit of a setup's Apply in its own worktree, on the main line's tip, before the main line takes it. */
  CONSTITUTION_TIP:     '<constitution tip>',
  CONSTITUTION_TREE:    '<constitution tree>',
  /** The second ticket's builder's commit on its own branch, and its tree. */
  SECOND_TICKET_TIP:    '<second ticket tip>',
  SECOND_TICKET_TREE:   '<second ticket tree>',
  /** The commit a reviewer whose review did not hold adds on its empty round commit to fix its own findings, and its tree. */
  REVIEWER_FIX_TIP:     '<reviewer fix tip>',
  REVIEWER_FIX_TREE:    '<reviewer fix tree>',
  /** The empty commit forge adds for a fresh reviewer's round that changed nothing, on the reviewer's fix; its tree is the fix's. */
  RE_REVIEWED_TIP:      '<re-reviewed tip>',
} as const;

type FlowPlaceholder = typeof RECORDED_FLOW_PLACEHOLDERS[keyof typeof RECORDED_FLOW_PLACEHOLDERS];
type ObjectPlaceholder = Exclude<FlowPlaceholder, typeof RECORDED_FLOW_PLACEHOLDERS.REPOSITORY>;

/** The ids a replay gives each recorded commit and tree; any 40 hexadecimal digits read as an object id. */
export const REPLAYED_OBJECT_IDS: Readonly<Record<ObjectPlaceholder, string>> = {
  [RECORDED_FLOW_PLACEHOLDERS.MAIN_TIP]:             '1'.repeat(40),
  [RECORDED_FLOW_PLACEHOLDERS.MAIN_TREE]:            '2'.repeat(40),
  [RECORDED_FLOW_PLACEHOLDERS.TICKET_TIP]:           '3'.repeat(40),
  [RECORDED_FLOW_PLACEHOLDERS.TICKET_TREE]:          '4'.repeat(40),
  [RECORDED_FLOW_PLACEHOLDERS.MOVED_MAIN_TIP]:       '5'.repeat(40),
  [RECORDED_FLOW_PLACEHOLDERS.MOVED_MAIN_TREE]:      '6'.repeat(40),
  [RECORDED_FLOW_PLACEHOLDERS.MERGED_TIP]:           '7'.repeat(40),
  [RECORDED_FLOW_PLACEHOLDERS.MERGED_TREE]:          '8'.repeat(40),
  [RECORDED_FLOW_PLACEHOLDERS.AUTOMATIC_MERGE_TREE]: '9'.repeat(40),
  [RECORDED_FLOW_PLACEHOLDERS.FIXED_TIP]:            'a'.repeat(40),
  [RECORDED_FLOW_PLACEHOLDERS.FIXED_TREE]:           'b'.repeat(40),
  [RECORDED_FLOW_PLACEHOLDERS.REVIEWED_TIP]:         'c'.repeat(40),
  [RECORDED_FLOW_PLACEHOLDERS.CONSTITUTION_TIP]:     'd'.repeat(40),
  [RECORDED_FLOW_PLACEHOLDERS.CONSTITUTION_TREE]:    'e'.repeat(40),
  [RECORDED_FLOW_PLACEHOLDERS.SECOND_TICKET_TIP]:    'ab'.repeat(20),
  [RECORDED_FLOW_PLACEHOLDERS.SECOND_TICKET_TREE]:   'cd'.repeat(20),
  [RECORDED_FLOW_PLACEHOLDERS.REVIEWER_FIX_TIP]:     'ef'.repeat(20),
  [RECORDED_FLOW_PLACEHOLDERS.REVIEWER_FIX_TREE]:    'fe'.repeat(20),
  [RECORDED_FLOW_PLACEHOLDERS.RE_REVIEWED_TIP]:      'ce'.repeat(20),
};

export const RECORDED_FLOW_PLACES = {
  MAIN_CHECKOUT:           'main checkout',
  SESSION_FOLDER:          'session folder',
  TICKET_WORKTREE:         'ticket worktree',
  SECOND_TICKET_WORKTREE:  'second ticket worktree',
  PIPELINE_AGENT_WORKTREE: 'pipeline agent worktree',
  DOCUMENT_AGENT_WORKTREE: 'document agent worktree',
  PLAN_AGENT_WORKTREE:     'plan agent worktree',
  TICKET_AGENT_WORKTREE:   'ticket agent worktree',
  CONSTITUTION_COMMIT:     'constitution commit worktree',
  HOOK_SNAPSHOT:           'hook snapshot',
  PROJECT_FOLDER:          'project folder',
  PROJECT_TICKET_WORKTREE: 'project ticket worktree',
  PROJECT_SESSION_FOLDER:  'project session folder',
} as const;

export type RecordedFlowPlace = typeof RECORDED_FLOW_PLACES[keyof typeof RECORDED_FLOW_PLACES];

const WORKTREES = join(RECORDED_FLOW_PLACEHOLDERS.REPOSITORY, PRODUCT_NAMES.WORKTREES_FOLDER);
const TICKET_WORKTREE_FOLDER = join(WORKTREES, RECORDED_FLOW_TICKET_BRANCH);
const SECOND_TICKET_WORKTREE_FOLDER = join(WORKTREES, RECORDED_FLOW_SECOND_TICKET_BRANCH);
/** The first setup's snapshot, which its pipeline agent reads. */
const PIPELINE_AGENT_WORKTREE_FOLDER = join(WORKTREES, 'pipeline-agent', 'S1');
/** The first ticket's spec snapshot, which its spec agent reads. */
const DOCUMENT_AGENT_WORKTREE_FOLDER = join(WORKTREES, 'document-agent', '001-spec');
/** The first ticket's plan snapshot, which its plan agent reads. */
const PLAN_AGENT_WORKTREE_FOLDER = join(WORKTREES, 'document-agent', '001-plan');
/** The first ticket's snapshot for the Ticket step's agent, named for the file it works on. */
const TICKET_AGENT_WORKTREE_FOLDER = join(WORKTREES, 'document-agent', '001-ticket.md');
/** The snapshot of the code a hook's run reads, the second job of a board whose first is the ticket's builder. */
const HOOK_SNAPSHOT_FOLDER = join(WORKTREES, 'sessions', 'J2', 'code');
/** The job of the first setup's Apply commit, the second job of a board whose first is the setup's pipeline agent. */
export const RECORDED_FLOW_CONSTITUTION_COMMIT_JOB_ID = 'J2';
/** The worktree the Apply commits in, on the main line's tip. */
const CONSTITUTION_COMMIT_WORKTREE_FOLDER = join(WORKTREES, CONSTITUTION_COMMITS_FOLDER, RECORDED_FLOW_CONSTITUTION_COMMIT_JOB_ID);

/** The tracker of the folder flow: its project folder below the repository and its branch namespace. */
export const RECORDED_FOLDER_FLOW_PROJECT = { prefix: 'apps/example', namespace: 'example' } as const;
export const RECORDED_FOLDER_FLOW_TICKET_BRANCH = branchNamesOf(RECORDED_FOLDER_FLOW_PROJECT.namespace).ticketBranchOf('001');

const PROJECT_FOLDER = join(RECORDED_FLOW_PLACEHOLDERS.REPOSITORY, RECORDED_FOLDER_FLOW_PROJECT.prefix);
const PROJECT_WORKTREES = join(PROJECT_FOLDER, PRODUCT_NAMES.WORKTREES_FOLDER);
const PROJECT_TICKET_WORKTREE_FOLDER = join(PROJECT_WORKTREES, branchNamesOf(null).ticketBranchOf('001'));

/** Each place's folder below the repository, longest first, so a folder is the place of the deepest one it lies in. */
export const RECORDED_FLOW_PLACE_FOLDERS: readonly (readonly [RecordedFlowPlace, string])[] = [
  [RECORDED_FLOW_PLACES.PROJECT_TICKET_WORKTREE, PROJECT_TICKET_WORKTREE_FOLDER],
  [RECORDED_FLOW_PLACES.PROJECT_SESSION_FOLDER, join(PROJECT_WORKTREES, 'sessions')],
  [RECORDED_FLOW_PLACES.PROJECT_FOLDER, PROJECT_FOLDER],
  [RECORDED_FLOW_PLACES.TICKET_WORKTREE, TICKET_WORKTREE_FOLDER],
  [RECORDED_FLOW_PLACES.SECOND_TICKET_WORKTREE, SECOND_TICKET_WORKTREE_FOLDER],
  [RECORDED_FLOW_PLACES.PIPELINE_AGENT_WORKTREE, PIPELINE_AGENT_WORKTREE_FOLDER],
  [RECORDED_FLOW_PLACES.DOCUMENT_AGENT_WORKTREE, DOCUMENT_AGENT_WORKTREE_FOLDER],
  [RECORDED_FLOW_PLACES.PLAN_AGENT_WORKTREE, PLAN_AGENT_WORKTREE_FOLDER],
  [RECORDED_FLOW_PLACES.TICKET_AGENT_WORKTREE, TICKET_AGENT_WORKTREE_FOLDER],
  [RECORDED_FLOW_PLACES.CONSTITUTION_COMMIT, CONSTITUTION_COMMIT_WORKTREE_FOLDER],
  [RECORDED_FLOW_PLACES.HOOK_SNAPSHOT, HOOK_SNAPSHOT_FOLDER],
  [RECORDED_FLOW_PLACES.SESSION_FOLDER, join(WORKTREES, 'sessions')],
  [RECORDED_FLOW_PLACES.MAIN_CHECKOUT, RECORDED_FLOW_PLACEHOLDERS.REPOSITORY],
];

export type GitHookPolicyName = 'hooks-off' | 'repository-hooks';

export type RecordedFlowStageName =
  | 'tracker ready'
  | 'pipeline agent worktree made'
  | 'document agent worktree made'
  | 'ticket agent worktree made'
  | 'worktree made'
  | 'tree changed'
  | 'second worktree made'
  | 'second tree changed'
  | 'first of two landed'
  | 'second main merged in'
  | 'second merged branch landed'
  | 'hook snapshot made'
  | 'hook instructions committed'
  | 'hook instructions worktree made'
  | 'hook instructions tree changed'
  | 'hook instructions branch merged'
  | 'tree changed with trailer'
  | 'agent config changed'
  | 'branch merged'
  | 'review round committed'
  | 'reviewed branch landed'
  | 'builder file committed'
  | 'line endings normalised'
  | 'unnormalised worktree made'
  | 'builder copy committed'
  | 'builder copy worktree made'
  | 'ticket branch checked out elsewhere'
  | 'constitution commit worktree made'
  | 'constitution committed'
  | 'constitution landed'
  | 'setup applied'
  | 'constitution worktree made'
  | 'constitution spec agent worktree made'
  | 'constitution plan agent worktree made'
  | 'constitution plan agent alone'
  | 'constitution tree changed'
  | 'constitution review round committed'
  | 'constitution reviewed branch landed'
  | 'main moved'
  | 'main merged in'
  | 'merged branch landed'
  | 'branch conflicting with main'
  | 'merge conflicted'
  | 'conflict resolved'
  | 'resolved branch landed'
  | RecordedFolderFlowStageName
  | RecordedClosingWalkStageName;

/** The closing walk's later cases on the landed constitution: the reviewer's own fix, the bring-up, and a constitution changed before a resume. */
export type RecordedClosingWalkStageName =
  | 'constitution reviewer fix committed'
  | 'constitution reviewer fix landed'
  | 'constitution reviewer fix over the threshold committed'
  | 'constitution reviewer fix re-reviewed'
  | 'constitution re-reviewed fix landed'
  | 'constitution main moved during the review'
  | 'constitution main moved after the review'
  | 'constitution main brought up'
  | 'constitution brought-up branch landed'
  | 'constitution bring-up abandoned'
  | 'constitution changed after the build';

/**
 * The stages of the folder flow: a tracker in `apps/example` with the branch namespace `example`, from its `init` to a landing, a resolved
 * conflict, a red merged tree an Airlock agent fixes or a red handoff.
 */
export type RecordedFolderFlowStageName =
  | 'folder tracker ready'
  | 'folder worktree made'
  | 'folder tree changed'
  | 'folder branch merged'
  | 'folder branch conflicting with main'
  | 'folder merge conflicted'
  | 'folder conflict resolved'
  | 'folder resolved branch landed'
  | 'folder merged tree fixed'
  | 'folder fixed branch landed';

/** The file the main line gains past the ticket branch's fork point in the stage "main moved". */
export const RECORDED_FLOW_MOVED_MAIN_FILE = { path: 'moved-main.txt', text: 'so the merged tree is one no build gate judged\n' } as const;

/**
 * The builder instructions file a pipeline names, missing on the main line until the stage "builder file committed": the ticket worktree
 * made, and the main line it forks off holding the file.
 */
export const RECORDED_FLOW_BUILDER_FILE = { path: 'example-builder.md', text: 'Build ticket #{{ticketId}}.\n' } as const;

/** A board's copy of the builder's instructions, on the main line from the stage "builder copy committed" on. */
export const RECORDED_FLOW_BUILDER_COPY = { path: boardCopyPathOf('builder'), text: '# Example Agency builder\n\nBuild in small, tested steps.\n' } as const;

/** An agent hook's own instructions, on the main line from the stage "hook instructions committed" on, so its update applies at once. */
export const RECORDED_FLOW_HOOK_INSTRUCTIONS = {
  path: hookInstructionsPathOf('hook-1'),
  text: '# Example roles check\n\nSay yes when the roles sheet names every role.\n',
} as const;

/** A file stored with CRLF line endings, which `* text` in `.gitattributes` converts at checkout. */
export const RECORDED_FLOW_UNNORMALISED_FILE = { path: 'example.txt', text: 'first line\r\nsecond line\r\n', attributes: '* text\n' } as const;

/** The folder where the ticket branch is checked out in the stage "ticket branch checked out elsewhere". */
export const RECORDED_FLOW_ELSEWHERE_FOLDER = 'elsewhere';

/**
 * One call of a stage. `nextStage` is the stage its answer leaves the repository in, and `leavesFolder` the folder git makes for it, which a
 * replay makes too; `exitCode` is the one recorded, 0 unless named.
 */
export interface RecordedFlowCall {
  readonly place:          RecordedFlowPlace;
  readonly gitArguments:   readonly string[];
  readonly exitCode?:      number;
  readonly hookPolicy?:    GitHookPolicyName;
  readonly nextStage?:     RecordedFlowStageName;
  readonly leavesFolder?:  string;
  /** The folder git removes for it, which a replay removes too. */
  readonly removesFolder?: string;
}

const NEGATIVE = 1;
const FATAL = 128;
const NO_SUCH_REMOTE = 2;
const { MAIN_TIP, TICKET_TIP } = RECORDED_FLOW_PLACEHOLDERS;

function callsIn(place: RecordedFlowPlace, calls: readonly (readonly string[] | Omit<RecordedFlowCall, 'place'>)[]): RecordedFlowCall[] {
  return calls.map((call) => ('gitArguments' in call ? { place, ...call } : { place, gitArguments: call as readonly string[] }));
}

function resolved(revision: string): string[] {
  return ['rev-parse', '--verify', '--quiet', '--end-of-options', `${revision}^{commit}`];
}

const MAIN_CHECKOUT_READS = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [
  ['version'],
  // The fake agent child's own read of the commit its report names.
  ['rev-parse', 'HEAD'],
  ['rev-parse', '--git-common-dir'],
  ['rev-parse', '--path-format=absolute', '--git-common-dir'],
  ['rev-parse', '--absolute-git-dir'],
  ['rev-parse', '--abbrev-ref', 'HEAD'],
  ['symbolic-ref', '--quiet', '--short', 'HEAD'],
  ['config', '--bool', 'commit.gpgsign'],
  { gitArguments: ['remote', 'get-url', 'origin'], exitCode: NO_SUCH_REMOTE },
  resolved('HEAD'),
  resolved(RECORDED_FLOW_MAIN_LINE),
  resolved(`refs/heads/${RECORDED_FLOW_MAIN_LINE}`),
  ['rev-parse', '--verify', '--quiet', RECORDED_FLOW_MAIN_LINE],
  { gitArguments: resolved('main'), exitCode: NEGATIVE },
  { gitArguments: ['show', `${RECORDED_FLOW_MAIN_LINE}:${RECORDED_FLOW_BUILDER_FILE.path}`], exitCode: FATAL },
  ['for-each-ref', '--format=%(refname:short)', 'refs/heads/'],
  ['worktree', 'list', '--porcelain'],
  ['status', '--porcelain=v1', '-z', '--untracked-files=all'],
  // The keep of the commits a hold recorded, after the hold.
  ['update-ref', '--stdin'],
]);

const SESSION_FOLDER_READS = callsIn(RECORDED_FLOW_PLACES.SESSION_FOLDER, [
  ['rev-parse', 'HEAD'],
  ['rev-parse', '--absolute-git-dir'],
  resolved('HEAD'),
]);

const TICKET_BRANCH_MISSING = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [{ gitArguments: resolved(`refs/heads/${RECORDED_FLOW_TICKET_BRANCH}`), exitCode: NEGATIVE }]);
const TICKET_BRANCH_PRESENT = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [
  resolved(`refs/heads/${RECORDED_FLOW_TICKET_BRANCH}`),
  ['rev-parse', '--verify', '--quiet', `refs/heads/${RECORDED_FLOW_TICKET_BRANCH}^{tree}`],
]);

const TICKET_WORKTREE_READS = callsIn(RECORDED_FLOW_PLACES.TICKET_WORKTREE, [
  ['rev-parse', 'HEAD'],
  ['rev-parse', '--path-format=absolute', '--git-common-dir'],
  ['rev-parse', '--path-format=absolute', '--show-toplevel', '--git-common-dir'],
  ['rev-parse', '--absolute-git-dir'],
  { gitArguments: ['config', '--get', 'core.hooksPath'], exitCode: NEGATIVE, hookPolicy: 'repository-hooks' },
  ['status', '--porcelain=v1', '--untracked-files=all', '--no-renames'],
  ['status', '--porcelain=v1', '-z', '--untracked-files=all', '--no-renames'],
  ['status', '--porcelain=v1', '--untracked-files=all'],
  ['diff', '--no-ext-diff', 'HEAD', '--'],
  ['merge-base', RECORDED_FLOW_MAIN_LINE, 'HEAD'],
  ['merge-base', '--is-ancestor', MAIN_TIP, 'HEAD'],
  ['log', '--name-only', '--no-renames', '-z', '--format=', `${MAIN_TIP}..HEAD`, '--'],
  ['diff', '--name-only', '--no-renames', '-z', MAIN_TIP, 'HEAD', '--'],
  ['rev-list', `${MAIN_TIP}..HEAD`],
  resolved('HEAD'),
  resolved(MAIN_TIP),
  { gitArguments: resolved('MERGE_HEAD'), exitCode: NEGATIVE },
  ['rev-parse', '--verify', '--quiet', 'HEAD^{tree}'],
  ['for-each-ref', '--format=%(refname) %(objectname)'],
  ['worktree', 'list', '--porcelain'],
]);

/** What the worktree is asked once the session committed: the commit's message and tree, and how it stands to the main tip. */
const TICKET_COMMIT_READS = callsIn(RECORDED_FLOW_PLACES.TICKET_WORKTREE, [
  ['log', '-1', '--format=%B', TICKET_TIP],
  resolved(TICKET_TIP),
  ['merge-base', '--is-ancestor', MAIN_TIP, TICKET_TIP],
  ['merge-base', '--is-ancestor', TICKET_TIP, TICKET_TIP],
  ['rev-parse', '--verify', '--quiet', `${TICKET_TIP}^{tree}`],
  // A retry measures its work from the earlier attempt's start, which is this commit.
  ['merge-base', '--is-ancestor', TICKET_TIP, 'HEAD'],
  ['log', '--name-only', '--no-renames', '-z', '--format=', `${TICKET_TIP}..HEAD`, '--'],
  ['diff', '--name-only', '--no-renames', '-z', TICKET_TIP, 'HEAD', '--'],
  ['rev-list', `${TICKET_TIP}..HEAD`],
]);

const LANDING_READS = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [
  ['merge-tree', '--write-tree', '--name-only', '--no-messages', '-z', '--end-of-options', RECORDED_FLOW_MAIN_LINE, RECORDED_FLOW_TICKET_BRANCH],
  ['diff', '--name-only', '--no-renames', '-z', 'HEAD', TICKET_TIP, '--'],
]);

/** What a launch and a turn end read in an agent's snapshot: its start, and the Customs checks of its turn. */
function snapshotReadsIn(place: RecordedFlowPlace): RecordedFlowCall[] {
  return callsIn(place, [
    ['rev-parse', '--path-format=absolute', '--git-common-dir'],
    { gitArguments: ['config', '--get', 'core.hooksPath'], exitCode: NEGATIVE, hookPolicy: 'repository-hooks' },
    resolved('HEAD'),
    ['for-each-ref', '--format=%(refname) %(objectname)'],
    ['worktree', 'list', '--porcelain'],
    ['ls-tree', '-r', '-z', '--full-tree', 'HEAD'],
  ]);
}

const PIPELINE_AGENT_WORKTREE_READS = snapshotReadsIn(RECORDED_FLOW_PLACES.PIPELINE_AGENT_WORKTREE);

/** A document agent's turn end also reads the snapshot's status and the work since its start, which is the main line's tip. */
function documentAgentWorktreeReadsIn(place: RecordedFlowPlace): RecordedFlowCall[] {
  return [...snapshotReadsIn(place), ...callsIn(place, [
    ['status', '--porcelain=v1', '--untracked-files=all'],
    ['status', '--porcelain=v1', '--untracked-files=all', '--no-renames'],
    ['status', '--porcelain=v1', '-z', '--untracked-files=all', '--no-renames'],
    ['ls-files', '-u'],
    ['merge-base', RECORDED_FLOW_MAIN_LINE, 'HEAD'],
    ['merge-base', '--is-ancestor', MAIN_TIP, 'HEAD'],
    ['diff', '--name-only', '--no-renames', '-z', MAIN_TIP, 'HEAD', '--'],
    ['log', '--name-only', '--no-renames', '-z', '--format=', `${MAIN_TIP}..HEAD`, '--'],
    ['rev-list', `${MAIN_TIP}..HEAD`],
    ['rev-list', '--merges', `${MAIN_TIP}..HEAD`],
    ['rev-list', '--merges', '--reverse', `${MAIN_TIP}..HEAD`],
  ])];
}

const DOCUMENT_AGENT_WORKTREE_READS = documentAgentWorktreeReadsIn(RECORDED_FLOW_PLACES.DOCUMENT_AGENT_WORKTREE);
const TICKET_AGENT_WORKTREE_READS = documentAgentWorktreeReadsIn(RECORDED_FLOW_PLACES.TICKET_AGENT_WORKTREE);

/** The ticket worktree added on a new branch off the main line, which leaves the repository in `nextStage`. */
function ticketWorktreeAddTo(nextStage: RecordedFlowStageName): RecordedFlowCall[] {
  return callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [{
    gitArguments: ['worktree', 'add', '-b', RECORDED_FLOW_TICKET_BRANCH, TICKET_WORKTREE_FOLDER, RECORDED_FLOW_MAIN_LINE],
    nextStage,
    leavesFolder: TICKET_WORKTREE_FOLDER,
  }]);
}

const TICKET_WORKTREE_ADD = ticketWorktreeAddTo('worktree made');

const PIPELINE_AGENT_WORKTREE_ADD = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [{
  gitArguments: ['worktree', 'add', '--quiet', '--detach', PIPELINE_AGENT_WORKTREE_FOLDER, MAIN_TIP],
  nextStage:    'pipeline agent worktree made',
  leavesFolder: PIPELINE_AGENT_WORKTREE_FOLDER,
}]);

const DOCUMENT_AGENT_WORKTREE_ADD = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [{
  gitArguments: ['worktree', 'add', '--quiet', '--detach', DOCUMENT_AGENT_WORKTREE_FOLDER, MAIN_TIP],
  nextStage:    'document agent worktree made',
  leavesFolder: DOCUMENT_AGENT_WORKTREE_FOLDER,
}]);

const TICKET_AGENT_WORKTREE_ADD = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [{
  gitArguments: ['worktree', 'add', '--quiet', '--detach', TICKET_AGENT_WORKTREE_FOLDER, MAIN_TIP],
  nextStage:    'ticket agent worktree made',
  leavesFolder: TICKET_AGENT_WORKTREE_FOLDER,
}]);

/** A setup's start and its Apply read main's constitution: the main line holds none. */
const MAIN_CONSTITUTION_READ = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [
  { gitArguments: ['rev-parse', '--verify', '--quiet', '--end-of-options', `${MAIN_TIP}:${BOARD_CONSTITUTION_PATH}`], exitCode: NEGATIVE },
]);

/** The agent's first proposal reads the snapshot commit's tree. */
const PIPELINE_SETUP_MAIN_READS = [...callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [['ls-tree', '-r', '-z', '--full-tree', MAIN_TIP]]), ...MAIN_CONSTITUTION_READ];

const PIPELINE_AGENT_WORKTREE_REMOVE = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [{
  gitArguments:  ['worktree', 'remove', '--force', PIPELINE_AGENT_WORKTREE_FOLDER],
  nextStage:     'tracker ready',
  removesFolder: PIPELINE_AGENT_WORKTREE_FOLDER,
}]);

const DOCUMENT_AGENT_WORKTREE_REMOVE = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [{
  gitArguments:  ['worktree', 'remove', '--force', DOCUMENT_AGENT_WORKTREE_FOLDER],
  nextStage:     'tracker ready',
  removesFolder: DOCUMENT_AGENT_WORKTREE_FOLDER,
}]);

const TICKET_AGENT_WORKTREE_REMOVE = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [{
  gitArguments:  ['worktree', 'remove', '--force', TICKET_AGENT_WORKTREE_FOLDER],
  nextStage:     'tracker ready',
  removesFolder: TICKET_AGENT_WORKTREE_FOLDER,
}]);

/** A hook that reads the code gets a snapshot detached at the commit its hook point handed over, the builder's. */
const HOOK_SNAPSHOT_ADD = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [{
  gitArguments: ['worktree', 'add', '--quiet', '--detach', HOOK_SNAPSHOT_FOLDER, TICKET_TIP],
  nextStage:    'hook snapshot made',
  leavesFolder: HOOK_SNAPSHOT_FOLDER,
}]);

/** What a run's launch reads in its snapshot: where it stands and whether it is clean, and the refs and hooks folder Customs holds. */
const HOOK_SNAPSHOT_READS = [
  ...snapshotReadsIn(RECORDED_FLOW_PLACES.HOOK_SNAPSHOT),
  ...callsIn(RECORDED_FLOW_PLACES.HOOK_SNAPSHOT, [
    ['rev-parse', 'HEAD'],
    ['rev-parse', '--absolute-git-dir'],
    ['status', '--porcelain=v1', '--untracked-files=all'],
  ]),
];

/** Once no run holds it, the snapshot goes, which leaves the ticket's flow where the builder's commit left it. */
const HOOK_SNAPSHOT_REMOVE = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [{
  gitArguments:  ['worktree', 'remove', '--force', HOOK_SNAPSHOT_FOLDER],
  nextStage:     'tree changed',
  removesFolder: HOOK_SNAPSHOT_FOLDER,
}]);

const FAST_FORWARD = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [{ gitArguments: ['merge', '--ff-only', '--quiet', TICKET_TIP], nextStage: 'branch merged' }]);

const { MOVED_MAIN_TIP, MERGED_TIP } = RECORDED_FLOW_PLACEHOLDERS;

const MOVED_MAIN_PREDICTION = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [
  ['merge-tree', '--write-tree', '--name-only', '--no-messages', '-z', '--end-of-options', RECORDED_FLOW_MAIN_LINE, RECORDED_FLOW_TICKET_BRANCH],
]);

/** The Airlock merges the moved main line into the ticket branch, which leaves a merge commit no gate judged yet. */
const MOVED_MAIN_MERGE_IN = callsIn(RECORDED_FLOW_PLACES.TICKET_WORKTREE, [
  resolved(MOVED_MAIN_TIP),
  { gitArguments: ['merge-base', '--is-ancestor', MOVED_MAIN_TIP, TICKET_TIP], exitCode: NEGATIVE },
  { gitArguments: ['merge-base', '--is-ancestor', MOVED_MAIN_TIP, 'HEAD'], exitCode: NEGATIVE },
  { gitArguments: ['merge', '--no-ff', '--no-edit', '--quiet', MOVED_MAIN_TIP], nextStage: 'main merged in' },
]);

const MERGED_IN_READS = [
  ...callsIn(RECORDED_FLOW_PLACES.TICKET_WORKTREE, [
    resolved(MOVED_MAIN_TIP),
    resolved(MERGED_TIP),
    ['merge-base', '--is-ancestor', MOVED_MAIN_TIP, 'HEAD'],
    ['merge-base', '--is-ancestor', MOVED_MAIN_TIP, MERGED_TIP],
    ['rev-parse', '--verify', '--quiet', `${MERGED_TIP}^{tree}`],
  ]),
  ...callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [
    ['merge-tree', '--write-tree', '--name-only', '--no-messages', '-z', '--end-of-options', RECORDED_FLOW_MAIN_LINE, RECORDED_FLOW_TICKET_BRANCH],
    ['diff', '--name-only', '--no-renames', '-z', 'HEAD', MERGED_TIP, '--'],
  ]),
];

const MERGED_FAST_FORWARD = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [{ gitArguments: ['merge', '--ff-only', '--quiet', MERGED_TIP], nextStage: 'merged branch landed' }]);

/** A stage of the session's commit, entered by the spec when the session commits, since the fake session makes no git call. */
export const RECORDED_FLOW_COMMITS = {
  'tree changed':                                           { path: 'built.txt', message: 'Build the example' },
  'tree changed with trailer':                              { path: 'built.txt', message: 'Build the example\n\nCo-Authored-By: Claude <noreply@example.com>' },
  'agent config changed':                                   { path: '.claude/settings.json', message: 'Build the example' },
  'constitution tree changed':                              { path: 'built.txt', message: 'Build the example' },
  'hook instructions tree changed':                         { path: 'built.txt', message: 'Build the example' },
  'second tree changed':                                    { path: 'second-built.txt', message: 'Build the second example' },
  'constitution reviewer fix committed':                    { path: 'reviewer-fixed.txt', message: 'Fix the review\'s findings' },
  'constitution reviewer fix over the threshold committed': { path: 'roles-sheet.ts', message: 'Fix the review\'s findings in the code' },
} as const;

type CommitStageName = keyof typeof RECORDED_FLOW_COMMITS;

/** The file a real session process writes before its commit, and the text it writes. */
export const RECORDED_FLOW_SESSION_FILE = { path: RECORDED_FLOW_COMMITS['tree changed'].path, text: 'built\n' } as const;

/**
 * The commit of a session that is a real process, which calls git itself: it stages the session file and commits it, which moves the flow
 * to the stage of that commit. The recording walk asks these once the session file is written.
 */
export const RECORDED_FLOW_SESSION_COMMIT = callsIn(RECORDED_FLOW_PLACES.TICKET_WORKTREE, [
  ['add', RECORDED_FLOW_SESSION_FILE.path],
  { gitArguments: [...SCRATCH_COMMIT_IDENTITY_ARGUMENTS, 'commit', '-q', '-m', RECORDED_FLOW_COMMITS['tree changed'].message], nextStage: 'tree changed' },
]);

/** The subject of the commit forge adds for the first review round of the ticket when the reviewer changed nothing. */
export const RECORDED_FLOW_REVIEW_ROUND_SUBJECT = 'Review round 1 of #001: no changes';

const REVIEW_ROUND_COMMIT = callsIn(RECORDED_FLOW_PLACES.TICKET_WORKTREE, [{
  gitArguments: ['commit', '--allow-empty', '--no-verify', '-q', '-m', RECORDED_FLOW_REVIEW_ROUND_SUBJECT],
  nextStage:    'review round committed',
}]);

const { REVIEWED_TIP } = RECORDED_FLOW_PLACEHOLDERS;

/** The options the rework of a review round is read with. */
const REVIEW_DIFF_OPTIONS = [
  '--no-color',
  '--no-ext-diff',
  '--no-textconv',
  '--no-relative',
  '--submodule=short',
  '--src-prefix=a/',
  '--dst-prefix=b/',
  '--find-renames',
  '--diff-algorithm=myers',
  '--indent-heuristic',
  '--unified=25',
];

/** What the review's end and the landing ask of the reviewed tip: the rework since the review's start, its tree and its place on the main line. */
const REVIEWED_COMMIT_READS = callsIn(RECORDED_FLOW_PLACES.TICKET_WORKTREE, [
  ['log', '-1', '--format=%B', REVIEWED_TIP],
  resolved(REVIEWED_TIP),
  ['merge-base', '--is-ancestor', MAIN_TIP, REVIEWED_TIP],
  ['merge-base', '--is-ancestor', REVIEWED_TIP, REVIEWED_TIP],
  ['merge-base', '--is-ancestor', TICKET_TIP, REVIEWED_TIP],
  ['rev-parse', '--verify', '--quiet', `${REVIEWED_TIP}^{tree}`],
  ['rev-list', '--merges', `${TICKET_TIP}..${REVIEWED_TIP}`],
  ['rev-list', '--reverse', `${TICKET_TIP}..${REVIEWED_TIP}`],
  ['log', '--patch', '--format=', '--no-show-signature', ...REVIEW_DIFF_OPTIONS, `${TICKET_TIP}..${REVIEWED_TIP}`],
  ['diff', '--shortstat', '--no-color', '--no-ext-diff', '--no-textconv', '--no-relative', '--find-renames', `${RECORDED_FLOW_MAIN_LINE}...${TICKET_TIP}`],
]);

const REVIEWED_LANDING_READS = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [
  ['merge-tree', '--write-tree', '--name-only', '--no-messages', '-z', '--end-of-options', RECORDED_FLOW_MAIN_LINE, RECORDED_FLOW_TICKET_BRANCH],
  ['diff', '--name-only', '--no-renames', '-z', 'HEAD', REVIEWED_TIP, '--'],
]);

const REVIEWED_FAST_FORWARD = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [{ gitArguments: ['merge', '--ff-only', '--quiet', REVIEWED_TIP], nextStage: 'reviewed branch landed' }]);

const COMMITTED_STAGE_CALLS = [...MAIN_CHECKOUT_READS, ...SESSION_FOLDER_READS, ...TICKET_BRANCH_PRESENT, ...TICKET_WORKTREE_READS, ...TICKET_COMMIT_READS];

/** What User's approval of the code and a pass at Approve the code read: how far the branch is behind, its worktree, its tree, its kept ref. */
function codeApprovalReadsOf(tip: string): RecordedFlowCall[] {
  return [
    ...callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [
      ['rev-list', '--count', `${tip}..refs/heads/${RECORDED_FLOW_MAIN_LINE}`],
      ['merge-base', '--is-ancestor', tip, tip],
      ['rev-parse', '--verify', '--quiet', `${tip}^{tree}`],
    ]),
    ...callsIn(RECORDED_FLOW_PLACES.TICKET_WORKTREE, [['status', '--porcelain=v1', '-z', '--untracked-files=all']]),
  ];
}

const { SECOND_TICKET_TIP, SECOND_TICKET_TREE, TICKET_TREE } = RECORDED_FLOW_PLACEHOLDERS;

/** The first ticket's calls asked of the second: its branch, its worktree and its commit in place of the first's, each next stage as named. */
function asTheSecondTicket(calls: readonly RecordedFlowCall[], nextStageOf: Readonly<Partial<Record<RecordedFlowStageName, RecordedFlowStageName>>> = {}): RecordedFlowCall[] {
  const secondArgumentOf = (argument: string): string => argument.replaceAll(RECORDED_FLOW_TICKET_BRANCH, RECORDED_FLOW_SECOND_TICKET_BRANCH)
    .replaceAll(TICKET_TIP, SECOND_TICKET_TIP).replaceAll(TICKET_TREE, SECOND_TICKET_TREE);
  return calls.map((call) => {
    const place = call.place === RECORDED_FLOW_PLACES.TICKET_WORKTREE ? RECORDED_FLOW_PLACES.SECOND_TICKET_WORKTREE : call.place;
    const { nextStage: firstNextStage, leavesFolder, ...rest } = call;
    const nextStage = firstNextStage === undefined ? undefined : nextStageOf[firstNextStage];
    return {
      ...rest,
      place,
      gitArguments: call.gitArguments.map(secondArgumentOf),
      ...(nextStage === undefined ? {} : { nextStage }),
      ...(leavesFolder === undefined ? {} : { leavesFolder: secondArgumentOf(leavesFolder) }),
    };
  });
}

function callKeyOf(call: RecordedFlowCall): string {
  return `${call.place}\0${JSON.stringify(call.gitArguments)}`;
}

/** `calls` with each call of `replacements` in place of the call it names, and the others added. */
function withCallsReplaced(calls: readonly RecordedFlowCall[], replacements: readonly RecordedFlowCall[]): RecordedFlowCall[] {
  const replacementByKey = new Map(replacements.map((call) => [callKeyOf(call), call]));
  const keysOfCalls = new Set(calls.map(callKeyOf));
  return [...calls.map((call) => replacementByKey.get(callKeyOf(call)) ?? call), ...replacements.filter((call) => !keysOfCalls.has(callKeyOf(call)))];
}

/** The board's second ticket, which builds once the first's builder committed and its ticket waits, each call asked of its own branch. */
const SECOND_TICKET_BRANCH_MISSING = asTheSecondTicket(TICKET_BRANCH_MISSING);
const SECOND_TICKET_WORKTREE_ADD = asTheSecondTicket(TICKET_WORKTREE_ADD, { 'worktree made': 'second worktree made' });
const SECOND_WORKTREE_STANDING = asTheSecondTicket([...TICKET_BRANCH_PRESENT, ...TICKET_WORKTREE_READS]);
const SECOND_COMMITTED_STANDING = asTheSecondTicket([...TICKET_BRANCH_PRESENT, ...TICKET_WORKTREE_READS, ...TICKET_COMMIT_READS, ...codeApprovalReadsOf(TICKET_TIP)]);

/** The first ticket's landing while the second waits, which moves the main line to the first's commit. */
const FIRST_OF_TWO_FAST_FORWARD = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [{ gitArguments: ['merge', '--ff-only', '--quiet', TICKET_TIP], nextStage: 'first of two landed' }]);

/**
 * The second ticket's calls once the main line moved to the first's commit, which they name in place of the main line's first tip or a moved
 * one; the second's own commit is mapped first, so the first's commit stays the main line's.
 */
function asTheSecondTicketBehindTheFirst(
  calls: readonly RecordedFlowCall[], nextStageOf: Readonly<Partial<Record<RecordedFlowStageName, RecordedFlowStageName>>> = {},
): RecordedFlowCall[] {
  const { MAIN_TREE: FIRST_MAIN_TREE, MOVED_MAIN_TREE } = RECORDED_FLOW_PLACEHOLDERS;
  const movedArgumentOf = (argument: string): string => argument.replaceAll(MOVED_MAIN_TIP, TICKET_TIP).replaceAll(MOVED_MAIN_TREE, TICKET_TREE)
    .replaceAll(MAIN_TIP, TICKET_TIP).replaceAll(FIRST_MAIN_TREE, TICKET_TREE);
  return asTheSecondTicket(calls, nextStageOf).map((call) => ({ ...call, gitArguments: call.gitArguments.map(movedArgumentOf) }));
}

/** The calls that ask whether the first ticket's commit is an ancestor of one of `descendants`, answered no. */
function withTheFirstCommitNotAnAncestorOf(calls: readonly RecordedFlowCall[], descendants: readonly string[]): RecordedFlowCall[] {
  return calls.map((call) => {
    const [command, option, ancestor, descendant = ''] = call.gitArguments;
    const asksTheFirst = command === 'merge-base' && option === '--is-ancestor' && ancestor === TICKET_TIP && descendants.includes(descendant);
    return asksTheFirst ? { ...call, exitCode: NEGATIVE } : call;
  });
}

const SECOND_BEHIND_THE_FIRST_STANDING = withTheFirstCommitNotAnAncestorOf(
  asTheSecondTicketBehindTheFirst([...TICKET_BRANCH_PRESENT, ...TICKET_WORKTREE_READS, ...TICKET_COMMIT_READS, ...codeApprovalReadsOf(TICKET_TIP)]),
  ['HEAD', SECOND_TICKET_TIP],
);

/** The Airlock merges the main line, now the first ticket's commit, into the second's branch, and lands the merge. */
const SECOND_MERGE_IN = asTheSecondTicketBehindTheFirst([...MOVED_MAIN_PREDICTION, ...MOVED_MAIN_MERGE_IN], { 'main merged in': 'second main merged in' });
const SECOND_MERGED_IN_STANDING = withTheFirstCommitNotAnAncestorOf(
  asTheSecondTicketBehindTheFirst([...TICKET_BRANCH_PRESENT, ...TICKET_WORKTREE_READS, ...TICKET_COMMIT_READS, ...MERGED_IN_READS]),
  [SECOND_TICKET_TIP],
);
const SECOND_MERGED_FAST_FORWARD = asTheSecondTicketBehindTheFirst(MERGED_FAST_FORWARD, { 'merged branch landed': 'second merged branch landed' });

/** Once the ticket's commit landed on the main line, as the main checkout, the session folder and the ticket's worktree answer. */
const BRANCH_MERGED_STANDING = [...MAIN_CHECKOUT_READS, ...SESSION_FOLDER_READS, ...TICKET_BRANCH_PRESENT, ...TICKET_WORKTREE_READS, ...TICKET_COMMIT_READS];

const BUILDER_FILE_SHOWN = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [['show', `${RECORDED_FLOW_MAIN_LINE}:${RECORDED_FLOW_BUILDER_FILE.path}`]]);
const MAIN_LINE_STANDING = [...MAIN_CHECKOUT_READS, ...SESSION_FOLDER_READS, ...TICKET_BRANCH_MISSING];

/** A launch reads the board's copy at the main line's tip once the main checkout shows it: its blob, then its text. */
const BUILDER_COPY_READS = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [
  ['rev-parse', '--verify', '--quiet', '--end-of-options', `${MAIN_TIP}:${RECORDED_FLOW_BUILDER_COPY.path}`],
  ['show', `${MAIN_TIP}:${RECORDED_FLOW_BUILDER_COPY.path}`],
]);
const WORKTREE_STANDING = [...MAIN_CHECKOUT_READS, ...SESSION_FOLDER_READS, ...TICKET_BRANCH_PRESENT, ...TICKET_WORKTREE_READS];

/** The branch exists, so Hephaestus adds the worktree on it, which git refuses while another worktree holds the branch. */
const WORKTREE_ADD_REFUSED = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [{
  gitArguments: ['worktree', 'add', TICKET_WORKTREE_FOLDER, RECORDED_FLOW_TICKET_BRANCH],
  exitCode:     FATAL,
}]);

/** The file both the ticket branch and the moved main line change, each its own way, and the text that resolves the conflict. */
export const RECORDED_FLOW_CONFLICT = {
  path:         'roles.ts',
  branchText:   'export const roles = [\'builder\'];\n',
  mainLineText: 'export const roles = [\'reviewer\'];\n',
  resolvedText: 'export const roles = [\'builder\', \'reviewer\'];\n',
} as const;

const CONFLICT_PREDICTION = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [{
  gitArguments: ['merge-tree', '--write-tree', '--name-only', '--no-messages', '-z', '--end-of-options', RECORDED_FLOW_MAIN_LINE, RECORDED_FLOW_TICKET_BRANCH],
  exitCode:     NEGATIVE,
}]);

const CONFLICTED_MERGE_IN = callsIn(RECORDED_FLOW_PLACES.TICKET_WORKTREE, [
  resolved(MOVED_MAIN_TIP),
  { gitArguments: ['merge-base', '--is-ancestor', MOVED_MAIN_TIP, TICKET_TIP], exitCode: NEGATIVE },
  { gitArguments: ['merge-base', '--is-ancestor', MOVED_MAIN_TIP, 'HEAD'], exitCode: NEGATIVE },
  { gitArguments: ['merge', '--no-ff', '--no-edit', '--quiet', MOVED_MAIN_TIP], exitCode: NEGATIVE, nextStage: 'merge conflicted' },
]);

/** User's `merge update` aborts the merge-in it found conflicting, which leaves the ticket branch as it stood before the merge. */
const CONFLICTED_MERGE_ABORT = callsIn(RECORDED_FLOW_PLACES.TICKET_WORKTREE, [{ gitArguments: ['merge', '--abort'], nextStage: 'branch conflicting with main' }]);

/** What the worktree answers while the merge-in stands stopped on the conflict: the merge in progress and the unmerged file. */
const CONFLICTED_WORKTREE_READS = callsIn(RECORDED_FLOW_PLACES.TICKET_WORKTREE, [
  resolved('MERGE_HEAD'),
  resolved(MOVED_MAIN_TIP),
  ['diff', '--name-only', '--diff-filter=U', '-z'],
  ['ls-files', '-u'],
  { gitArguments: ['merge-base', '--is-ancestor', MOVED_MAIN_TIP, 'HEAD'], exitCode: NEGATIVE },
]);

/**
 * The commit of an Airlock agent that is a real process, which calls git itself: it stages the resolved file and commits the merge, which
 * moves the flow to "conflict resolved". The recording walk asks these once the resolved file is written.
 */
export const RECORDED_FLOW_CONFLICT_RESOLUTION = callsIn(RECORDED_FLOW_PLACES.TICKET_WORKTREE, [
  ['add', RECORDED_FLOW_CONFLICT.path],
  { gitArguments: [...SCRATCH_COMMIT_IDENTITY_ARGUMENTS, 'commit', '-q', '--no-edit'], nextStage: 'conflict resolved' },
]);

/** The Assistant plays the same fake steps in its session folder, where the resolved file is a path the `.gitignore` ignores. */
const SESSION_FOLDER_CONFLICT_ADD = callsIn(RECORDED_FLOW_PLACES.SESSION_FOLDER, [{ gitArguments: ['add', RECORDED_FLOW_CONFLICT.path], exitCode: NEGATIVE }]);

/** What the Airlock checks of the committed resolution before the landing. */
const RESOLUTION_READS = callsIn(RECORDED_FLOW_PLACES.TICKET_WORKTREE, [
  ['ls-files', '-u'],
  ['rev-list', '--merges', '--reverse', `${TICKET_TIP}..HEAD`, `^${MOVED_MAIN_TIP}`],
  { gitArguments: ['config', '--get', 'core.whitespace'], exitCode: NEGATIVE },
  ['-c', 'core.whitespace=cr-at-eol', 'diff', '--check', TICKET_TIP, 'HEAD', '--', RECORDED_FLOW_CONFLICT.path],
  ['rev-list', '--parents', '-n', '1', MERGED_TIP],
]);

const RESOLVED_FAST_FORWARD = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [{ gitArguments: ['merge', '--ff-only', '--quiet', MERGED_TIP], nextStage: 'resolved branch landed' }]);


/** The constitution a setup's pipeline agent drafts, which the setup's Apply commits to the main line. */
export const RECORDED_FLOW_SETUP_CONSTITUTION = { path: BOARD_CONSTITUTION_PATH, text: '# Example Agency\n\n## Rules\n- Keep the basket page fast.\n' } as const;

/** The constitution the main line holds from the stage "constitution changed after the build" on, one rule added to the setup's. */
export const RECORDED_FLOW_CHANGED_CONSTITUTION = {
  path: BOARD_CONSTITUTION_PATH,
  text: `${RECORDED_FLOW_SETUP_CONSTITUTION.text}- Name every role in full.\n`,
} as const;

const { CONSTITUTION_TIP, CONSTITUTION_TREE, MAIN_TREE } = RECORDED_FLOW_PLACEHOLDERS;

/** The calls a stage asks once the constitution's commit landed: the main line's tip and tree are that commit's. */
function onTheLandedConstitution(calls: readonly RecordedFlowCall[]): RecordedFlowCall[] {
  const landedArgumentOf = (argument: string): string => argument.replaceAll(MAIN_TIP, CONSTITUTION_TIP).replaceAll(MAIN_TREE, CONSTITUTION_TREE);
  return calls.map((call) => ({ ...call, gitArguments: call.gitArguments.map(landedArgumentOf) }));
}

/** The setup's Apply commits its board documents in a worktree of its own, detached at the main line's tip. */
const CONSTITUTION_COMMIT_WORKTREE_ADD = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [{
  gitArguments: ['worktree', 'add', '--quiet', '--detach', CONSTITUTION_COMMIT_WORKTREE_FOLDER, MAIN_TIP],
  nextStage:    'constitution commit worktree made',
  leavesFolder: CONSTITUTION_COMMIT_WORKTREE_FOLDER,
}]);

/** The constitution written into that worktree, staged and committed; the commit is the main line's tip one ahead. */
const CONSTITUTION_COMMIT = callsIn(RECORDED_FLOW_PLACES.CONSTITUTION_COMMIT, [
  ['add', '--', RECORDED_FLOW_SETUP_CONSTITUTION.path],
  { gitArguments: ['commit', '--no-verify', '-q', '-m', 'Add the repository constitution'], nextStage: 'constitution committed' },
]);

/** What the Apply's job asks of its commit, and its landing: the paths, the blob, the main checkout, and the fast-forward. */
const CONSTITUTION_COMMIT_READS = [
  ...callsIn(RECORDED_FLOW_PLACES.CONSTITUTION_COMMIT, [
    resolved('HEAD'),
    ['diff', '--name-only', '--no-renames', '-z', MAIN_TIP, CONSTITUTION_TIP, '--'],
  ]),
  ...callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [
    ['rev-parse', '--verify', '--quiet', '--end-of-options', `${CONSTITUTION_TIP}:${RECORDED_FLOW_SETUP_CONSTITUTION.path}`],
    { gitArguments: ['merge-base', '--is-ancestor', CONSTITUTION_TIP, MAIN_TIP], exitCode: NEGATIVE },
    ['status', '--porcelain=v1', '--untracked-files=no'],
    ['diff', '--name-only', '--no-renames', '-z', 'HEAD', CONSTITUTION_TIP, '--'],
    { gitArguments: ['merge', '--ff-only', '--quiet', CONSTITUTION_TIP], nextStage: 'constitution landed' },
  ]),
];

/** Once the main line holds the constitution: its blob and its text at the main line's tip. */
const LANDED_CONSTITUTION_READS = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [
  ['rev-parse', '--verify', '--quiet', '--end-of-options', `${CONSTITUTION_TIP}:${RECORDED_FLOW_SETUP_CONSTITUTION.path}`],
  ['show', `${CONSTITUTION_TIP}:${RECORDED_FLOW_SETUP_CONSTITUTION.path}`],
  ['status', '--porcelain=v1', '--untracked-files=no'],
]);

/** The Apply's worktree goes after its landing; the setup's snapshot once its pipeline agent stopped. */
const CONSTITUTION_COMMIT_WORKTREE_REMOVE = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [{
  gitArguments:  ['worktree', 'remove', '--force', CONSTITUTION_COMMIT_WORKTREE_FOLDER],
  removesFolder: CONSTITUTION_COMMIT_WORKTREE_FOLDER,
}]);

const APPLIED_SETUP_AGENT_WORKTREE_REMOVE = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [{
  gitArguments:  ['worktree', 'remove', '--force', PIPELINE_AGENT_WORKTREE_FOLDER],
  nextStage:     'setup applied',
  removesFolder: PIPELINE_AGENT_WORKTREE_FOLDER,
}]);

/** A launch after a version committed the board's documents asks git for the board's copy of its instructions, which the main line lacks. */
const BUILDER_COPY_READ_ARGUMENTS = ['rev-parse', '--verify', '--quiet', '--end-of-options', `${CONSTITUTION_TIP}:${boardCopyPathOf('builder')}`];
const BUILDER_COPY_MISSING = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [{ gitArguments: BUILDER_COPY_READ_ARGUMENTS, exitCode: NEGATIVE }]);

/** The board's copies of the agents' instructions at the landed constitution's commit, which the main line lacks. */
function landedCopiesMissingOf(instructionsFileNames: readonly string[]): RecordedFlowCall[] {
  const copyReadOf = (fileName: string): string[] => ['rev-parse', '--verify', '--quiet', '--end-of-options', `${CONSTITUTION_TIP}:${boardCopyPathOf(fileName)}`];
  return callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, instructionsFileNames.map((instructionsFileName) => ({ gitArguments: copyReadOf(instructionsFileName), exitCode: NEGATIVE })));
}

/** A launch of the spec's or the plan's agent after the Apply asks for the board's copy of its instructions, which the main line lacks. */
const DOCUMENT_AGENT_COPIES_MISSING = landedCopiesMissingOf(['spec-writer', 'planner']);

/** The snapshot of a document's agent once the main line holds the constitution, detached at its commit, which `nextStage` names. */
function landedSnapshotAddOf(folder: string, nextStage: RecordedFlowStageName): RecordedFlowCall[] {
  return callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [{ gitArguments: ['worktree', 'add', '--quiet', '--detach', folder, CONSTITUTION_TIP], nextStage, leavesFolder: folder }]);
}

function landedSnapshotRemoveOf(folder: string, nextStage: RecordedFlowStageName): RecordedFlowCall[] {
  return callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [{ gitArguments: ['worktree', 'remove', '--force', folder], nextStage, removesFolder: folder }]);
}

const LANDED_MAIN_LINE_STANDING = [...onTheLandedConstitution(MAIN_LINE_STANDING), ...LANDED_CONSTITUTION_READS, ...DOCUMENT_AGENT_COPIES_MISSING];
const LANDED_SPEC_AGENT_WORKTREE_READS = onTheLandedConstitution(DOCUMENT_AGENT_WORKTREE_READS);
const LANDED_PLAN_AGENT_WORKTREE_READS = onTheLandedConstitution(documentAgentWorktreeReadsIn(RECORDED_FLOW_PLACES.PLAN_AGENT_WORKTREE));

/** The ticket's flow once the main line holds the constitution, each stage named for the one it follows on the main line's first tip. */
const LANDED_TICKET_STAGE_NAMES: Readonly<Partial<Record<RecordedFlowStageName, RecordedFlowStageName>>> = {
  'tree changed':           'constitution tree changed',
  'review round committed': 'constitution review round committed',
  'reviewed branch landed': 'constitution reviewed branch landed',
};

/** A launch of the builder's or the reviewer's agent after the Apply asks for the board's copy of its instructions, which the main line lacks. */
const TICKET_AGENT_COPIES_MISSING = landedCopiesMissingOf(['builder', 'reviewer']);

function landedTicketStageOf(calls: readonly RecordedFlowCall[]): RecordedFlowCall[] {
  const landedCalls = onTheLandedConstitution(calls).map((call) => {
    const landedNextStage = call.nextStage === undefined ? undefined : LANDED_TICKET_STAGE_NAMES[call.nextStage];
    return landedNextStage === undefined ? call : { ...call, nextStage: landedNextStage };
  });
  return [...landedCalls, ...LANDED_CONSTITUTION_READS, ...TICKET_AGENT_COPIES_MISSING];
}

const SETUP_AGENT_STANDING = [...MAIN_LINE_STANDING, ...PIPELINE_AGENT_WORKTREE_READS];

const LANDED_SETUP_AGENT_STANDING = onTheLandedConstitution(SETUP_AGENT_STANDING);

/** The file the folder flow's builder commits in the project folder, and the message of its commit. */
export const RECORDED_FOLDER_FLOW_COMMIT = { path: `${RECORDED_FOLDER_FLOW_PROJECT.prefix}/built.txt`, text: 'built\n', message: 'Build the example' } as const;
/** The file the folder flow's ticket branch and moved main line both change, each its own way, in the project folder. */
export const RECORDED_FOLDER_FLOW_CONFLICT_PATH = `${RECORDED_FOLDER_FLOW_PROJECT.prefix}/${RECORDED_FLOW_CONFLICT.path}`;
/** The file an Airlock agent's fix of the red merged tree commits in the project folder, and the message of its commit. */
export const RECORDED_FOLDER_FLOW_MERGED_TREE_FIX = { path: `${RECORDED_FOLDER_FLOW_PROJECT.prefix}/fixed.txt`, text: 'fixed\n', message: 'Fix the merged tree' } as const;
/** The folder the agent adapter installs each skill in, and the skills `init` installs, in its order. */
const RECORDED_FLOW_SKILLS_FOLDER = '.claude/skills';
const RECORDED_FLOW_INSTALLED_SKILLS = [PRODUCT_NAMES.PRODUCT_OWNER_SKILL, PRODUCT_NAMES.PIPELINE_SETUP_SKILL];
/** The `.gitignore` lines `init` adds to the project folder's own for the skills it installs, which are not ignored yet. */
export const RECORDED_FOLDER_FLOW_SKILL_IGNORE_TEXT = RECORDED_FLOW_INSTALLED_SKILLS.map((skill) => `${RECORDED_FLOW_SKILLS_FOLDER}/${skill}/\n`).join('');

const { MOVED_MAIN_TIP: FOLDER_MOVED_MAIN_TIP, MERGED_TIP: FOLDER_MERGED_TIP, AUTOMATIC_MERGE_TREE } = RECORDED_FLOW_PLACEHOLDERS;

/** `init` in the project folder: the repository it lies in, the branches its namespace must leave room for, and the ignored folders. */
const FOLDER_INIT_READS = [
  ...callsIn(RECORDED_FLOW_PLACES.PROJECT_FOLDER, [
    ['rev-parse', '--git-common-dir'],
    ['version'],
    ['check-ignore', '-q', `${PRODUCT_NAMES.DATA_FOLDER}/`],
    ['check-ignore', '-q', `${PRODUCT_NAMES.WORKTREES_FOLDER}/`],
    ...RECORDED_FLOW_INSTALLED_SKILLS.map((skill) => ({ gitArguments: ['check-ignore', '-q', `${RECORDED_FLOW_SKILLS_FOLDER}/${skill}/`], exitCode: NEGATIVE })),
  ]),
  ...callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [['for-each-ref', '--format=%(refname:short)', 'refs/heads']]),
];

/** What a folder tracker reads of its main checkout in every stage: the repository, the main line, the project's instruction file. */
const FOLDER_MAIN_CHECKOUT_READS = [
  ...callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [
    ['rev-parse', '--git-common-dir'],
    ['rev-parse', '--path-format=absolute', '--git-common-dir'],
    ['rev-parse', '--absolute-git-dir'],
    ['config', '--bool', 'commit.gpgsign'],
    ['for-each-ref', '--format=%(refname:short)', 'refs/heads/'],
    ['worktree', 'list', '--porcelain'],
    resolved('HEAD'),
    resolved(RECORDED_FLOW_MAIN_LINE),
    ['update-ref', '--stdin'],
  ]),
  ...callsIn(RECORDED_FLOW_PLACES.PROJECT_SESSION_FOLDER, [resolved('HEAD')]),
];

const FOLDER_TICKET_BRANCH_MISSING = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [
  { gitArguments: resolved(`refs/heads/${RECORDED_FOLDER_FLOW_TICKET_BRANCH}`), exitCode: NEGATIVE },
]);
const FOLDER_TICKET_BRANCH_PRESENT = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [
  resolved(`refs/heads/${RECORDED_FOLDER_FLOW_TICKET_BRANCH}`),
  ['rev-parse', '--verify', '--quiet', `refs/heads/${RECORDED_FOLDER_FLOW_TICKET_BRANCH}^{tree}`],
]);

const FOLDER_TICKET_WORKTREE_READS = callsIn(RECORDED_FLOW_PLACES.PROJECT_TICKET_WORKTREE, [
  ['rev-parse', '--path-format=absolute', '--git-common-dir'],
  ['rev-parse', '--path-format=absolute', '--show-toplevel', '--git-common-dir'],
  ['rev-parse', '--absolute-git-dir'],
  { gitArguments: ['config', '--get', 'core.hooksPath'], exitCode: NEGATIVE, hookPolicy: 'repository-hooks' },
  ['status', '--porcelain=v1', '--untracked-files=all', '--no-renames'],
  ['status', '--porcelain=v1', '-z', '--untracked-files=all', '--no-renames'],
  ['merge-base', RECORDED_FLOW_MAIN_LINE, 'HEAD'],
  ['log', '--name-only', '--no-renames', '-z', '--format=', `${MAIN_TIP}..HEAD`, '--'],
  ['diff', '--name-only', '--no-renames', '-z', MAIN_TIP, 'HEAD', '--'],
  resolved('HEAD'),
  ['for-each-ref', '--format=%(refname) %(objectname)'],
  ['worktree', 'list', '--porcelain'],
]);

/** What the worktree is asked once the builder committed: the work since the fork point, the commit's message and tree, Customs' checks. */
const FOLDER_TICKET_COMMIT_READS = callsIn(RECORDED_FLOW_PLACES.PROJECT_TICKET_WORKTREE, [
  ['status', '--porcelain=v1', '--untracked-files=all'],
  ['diff', '--no-ext-diff', 'HEAD', '--'],
  ['merge-base', '--is-ancestor', MAIN_TIP, 'HEAD'],
  ['rev-list', `${MAIN_TIP}..HEAD`],
  ['log', '--name-only', '--no-renames', '--format=', `${MAIN_TIP}..HEAD`, `^${RECORDED_FLOW_MAIN_LINE}`, '--'],
  ['diff', '--name-only', '--no-renames', MAIN_TIP, 'HEAD', '--'],
  ['rev-parse', '--verify', '--quiet', 'HEAD^{tree}'],
  ['log', '-1', '--format=%B', TICKET_TIP],
  resolved(MAIN_TIP),
  { gitArguments: resolved('MERGE_HEAD'), exitCode: NEGATIVE },
  ['merge-base', '--is-ancestor', MAIN_TIP, TICKET_TIP],
  ['rev-parse', '--verify', '--quiet', `${TICKET_TIP}^{tree}`],
]);

const FOLDER_COMMITTED_STAGE_CALLS = [...FOLDER_MAIN_CHECKOUT_READS, ...FOLDER_TICKET_BRANCH_PRESENT, ...FOLDER_TICKET_WORKTREE_READS, ...FOLDER_TICKET_COMMIT_READS];

/** The main line as the landing asks it: the paths a fast-forward to `tip` changes, the checkout's state and the branch. */
function folderLandingReadsOf(tip: string): RecordedFlowCall[] {
  return callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [
    resolved(`refs/heads/${RECORDED_FLOW_MAIN_LINE}`),
    ['symbolic-ref', '--quiet', '--short', 'HEAD'],
    ['status', '--porcelain=v1', '-z', '--untracked-files=all'],
    ['diff', '--name-only', '--no-renames', '-z', 'HEAD', tip, '--'],
  ]);
}

function folderMergePredictionOf(exitCode: number): RecordedFlowCall[] {
  return callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [{
    gitArguments: ['merge-tree', '--write-tree', '--name-only', '--no-messages', '-z', '--end-of-options', RECORDED_FLOW_MAIN_LINE, RECORDED_FOLDER_FLOW_TICKET_BRANCH],
    exitCode,
  }]);
}

const FOLDER_TICKET_WORKTREE_ADD = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [{
  gitArguments: ['worktree', 'add', '-b', RECORDED_FOLDER_FLOW_TICKET_BRANCH, PROJECT_TICKET_WORKTREE_FOLDER, RECORDED_FLOW_MAIN_LINE],
  nextStage:    'folder worktree made',
  leavesFolder: PROJECT_TICKET_WORKTREE_FOLDER,
}]);

const FOLDER_FAST_FORWARD = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [{ gitArguments: ['merge', '--ff-only', '--quiet', TICKET_TIP], nextStage: 'folder branch merged' }]);

const FOLDER_CONFLICTED_MERGE_IN = callsIn(RECORDED_FLOW_PLACES.PROJECT_TICKET_WORKTREE, [
  resolved(FOLDER_MOVED_MAIN_TIP),
  { gitArguments: ['merge-base', '--is-ancestor', FOLDER_MOVED_MAIN_TIP, TICKET_TIP], exitCode: NEGATIVE },
  { gitArguments: ['merge-base', '--is-ancestor', FOLDER_MOVED_MAIN_TIP, 'HEAD'], exitCode: NEGATIVE },
  { gitArguments: ['merge', '--no-ff', '--no-edit', '--quiet', FOLDER_MOVED_MAIN_TIP], exitCode: NEGATIVE, nextStage: 'folder merge conflicted' },
]);

/** What the worktree answers while the merge-in stands stopped on the conflict: the merge in progress and the unmerged file. */
const FOLDER_CONFLICTED_WORKTREE_READS = callsIn(RECORDED_FLOW_PLACES.PROJECT_TICKET_WORKTREE, [
  resolved('MERGE_HEAD'),
  resolved(FOLDER_MOVED_MAIN_TIP),
  ['diff', '--name-only', '--diff-filter=U', '-z'],
  ['ls-files', '-u'],
  { gitArguments: ['merge-base', '--is-ancestor', FOLDER_MOVED_MAIN_TIP, 'HEAD'], exitCode: NEGATIVE },
]);

/** For a tracker in a folder, the scope checks on what the commits since the branch tip changed against git's own merge of the two tips. */
const FOLDER_SCOPE_READS = callsIn(RECORDED_FLOW_PLACES.PROJECT_TICKET_WORKTREE, [
  ['rev-list', '--merges', `${TICKET_TIP}..HEAD`, `^${FOLDER_MOVED_MAIN_TIP}`],
  { gitArguments: ['merge-tree', '--write-tree', '--no-messages', TICKET_TIP, FOLDER_MOVED_MAIN_TIP], exitCode: NEGATIVE },
  ['log', '--name-only', '--no-renames', '-z', '--format=', `${TICKET_TIP}..HEAD`, `^${FOLDER_MOVED_MAIN_TIP}`, '--'],
  ['diff', '--name-only', '--no-renames', '-z', AUTOMATIC_MERGE_TREE, 'HEAD', '--'],
]);

/** What the Airlock checks of the committed resolution before the landing: the resolution check, then the scope reads. */
const FOLDER_RESOLUTION_READS = [
  ...callsIn(RECORDED_FLOW_PLACES.PROJECT_TICKET_WORKTREE, [
    resolved(FOLDER_MOVED_MAIN_TIP),
    ['ls-files', '-u'],
    ['rev-list', '--merges', '--reverse', `${TICKET_TIP}..HEAD`, `^${FOLDER_MOVED_MAIN_TIP}`],
    { gitArguments: ['config', '--get', 'core.whitespace'], exitCode: NEGATIVE },
    ['-c', 'core.whitespace=cr-at-eol', 'diff', '--check', TICKET_TIP, 'HEAD', '--', RECORDED_FOLDER_FLOW_CONFLICT_PATH],
    ['rev-list', '--parents', '-n', '1', FOLDER_MERGED_TIP],
  ]),
  ...FOLDER_SCOPE_READS,
];

const FOLDER_RESOLVED_FAST_FORWARD = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [
  { gitArguments: ['merge', '--ff-only', '--quiet', FOLDER_MERGED_TIP], nextStage: 'folder resolved branch landed' },
]);

const { FIXED_TIP } = RECORDED_FLOW_PLACEHOLDERS;

const FOLDER_FIXED_FAST_FORWARD = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [
  { gitArguments: ['merge', '--ff-only', '--quiet', FIXED_TIP], nextStage: 'folder fixed branch landed' },
]);

/** An agent hook's launch, and the update that names it, read its instructions at the main line: their blob, then their text. */
const HOOK_INSTRUCTIONS_READS = callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [
  ['rev-parse', '--verify', '--quiet', '--end-of-options', `${MAIN_TIP}:${RECORDED_FLOW_HOOK_INSTRUCTIONS.path}`],
  ['show', `${MAIN_TIP}:${RECORDED_FLOW_HOOK_INSTRUCTIONS.path}`],
  ['rev-parse', '--verify', '--quiet', '--end-of-options', `${RECORDED_FLOW_MAIN_LINE}:${RECORDED_FLOW_HOOK_INSTRUCTIONS.path}`],
  ['show', `${RECORDED_FLOW_MAIN_LINE}:${RECORDED_FLOW_HOOK_INSTRUCTIONS.path}`],
]);

/** The ticket's flow on a main line that holds an agent hook's instructions, each stage named for the one it follows on a main line without. */
const HOOK_INSTRUCTIONS_STAGE_NAMES: Readonly<Partial<Record<RecordedFlowStageName, RecordedFlowStageName>>> = {
  'worktree made': 'hook instructions worktree made',
  'tree changed':  'hook instructions tree changed',
  'branch merged': 'hook instructions branch merged',
};

function hookInstructionsStageOf(calls: readonly RecordedFlowCall[]): RecordedFlowCall[] {
  const renamed = calls.map((call) => {
    const nextStage = call.nextStage === undefined ? undefined : HOOK_INSTRUCTIONS_STAGE_NAMES[call.nextStage];
    return nextStage === undefined ? call : { ...call, nextStage };
  });
  return [...renamed, ...HOOK_INSTRUCTIONS_READS];
}

const FOLDER_FLOW_STAGES: Readonly<Record<RecordedFolderFlowStageName, readonly RecordedFlowCall[]>> = {
  'folder tracker ready':                [...FOLDER_INIT_READS, ...FOLDER_MAIN_CHECKOUT_READS, ...FOLDER_TICKET_BRANCH_MISSING, ...FOLDER_TICKET_WORKTREE_ADD],
  'folder worktree made':                [...FOLDER_MAIN_CHECKOUT_READS, ...FOLDER_TICKET_BRANCH_PRESENT, ...FOLDER_TICKET_WORKTREE_READS],
  'folder tree changed':                 [...FOLDER_COMMITTED_STAGE_CALLS, ...folderMergePredictionOf(0), ...folderLandingReadsOf(TICKET_TIP), ...FOLDER_FAST_FORWARD],
  'folder branch merged':                FOLDER_MAIN_CHECKOUT_READS,
  'folder branch conflicting with main': [
    ...FOLDER_COMMITTED_STAGE_CALLS, ...folderMergePredictionOf(NEGATIVE), ...folderLandingReadsOf(TICKET_TIP), ...FOLDER_CONFLICTED_MERGE_IN,
  ],
  'folder merge conflicted':  [...withCallsReplaced(FOLDER_COMMITTED_STAGE_CALLS, FOLDER_CONFLICTED_WORKTREE_READS), ...folderMergePredictionOf(NEGATIVE)],
  'folder conflict resolved': [
    ...FOLDER_COMMITTED_STAGE_CALLS, ...FOLDER_RESOLUTION_READS, ...folderLandingReadsOf(FOLDER_MERGED_TIP), ...FOLDER_RESOLVED_FAST_FORWARD,
  ],
  'folder resolved branch landed': FOLDER_MAIN_CHECKOUT_READS,
  // The fix is not a resolution, so the resolution check asks nothing of it; the scope reads judge it before its merged tree is gated again.
  'folder merged tree fixed':      [...FOLDER_COMMITTED_STAGE_CALLS, ...FOLDER_SCOPE_READS, ...folderLandingReadsOf(FIXED_TIP), ...FOLDER_FIXED_FAST_FORWARD],
  'folder fixed branch landed':    FOLDER_MAIN_CHECKOUT_READS,
};

const { REVIEWER_FIX_TIP } = RECORDED_FLOW_PLACEHOLDERS;

/** What a review that starts on `startTip` asks of the work since it: its place below HEAD, its commits and paths, and the builder's change. */
function reviewStartReadsOf(startTip: string): RecordedFlowCall[] {
  return callsIn(RECORDED_FLOW_PLACES.TICKET_WORKTREE, [
    ['merge-base', '--is-ancestor', startTip, 'HEAD'],
    ['rev-list', `${startTip}..HEAD`],
    ['log', '--name-only', '--no-renames', '-z', '--format=', `${startTip}..HEAD`, '--'],
    ['diff', '--name-only', '--no-renames', '-z', startTip, 'HEAD', '--'],
    ['diff', '--shortstat', '--no-color', '--no-ext-diff', '--no-textconv', '--no-relative', '--find-renames', `${RECORDED_FLOW_MAIN_LINE}...${startTip}`],
  ]);
}

/** What a review's end and the landing ask of `tip`, a review's commit on `startTip`: the rework since, its tree and its place on the main line. */
function reviewCommitReadsOf(startTip: string, tip: string): RecordedFlowCall[] {
  return [
    ...reviewStartReadsOf(startTip),
    ...callsIn(RECORDED_FLOW_PLACES.TICKET_WORKTREE, [
      ['log', '-1', '--format=%B', tip],
      resolved(tip),
      ['merge-base', '--is-ancestor', MAIN_TIP, tip],
      ['merge-base', '--is-ancestor', tip, tip],
      ['merge-base', '--is-ancestor', TICKET_TIP, tip],
      ['merge-base', '--is-ancestor', startTip, tip],
      ['rev-parse', '--verify', '--quiet', `${tip}^{tree}`],
      ['rev-list', '--merges', `${startTip}..${tip}`],
      ['rev-list', '--reverse', `${startTip}..${tip}`],
      ['log', '--patch', '--format=', '--no-show-signature', ...REVIEW_DIFF_OPTIONS, `${startTip}..${tip}`],
    ]),
  ];
}

/** The landing of `tip`: the merge the main line would make, the paths a fast-forward changes, and the fast-forward into `nextStage`. */
function landingOf(tip: string, nextStage: RecordedFlowStageName): RecordedFlowCall[] {
  return callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [
    ['merge-tree', '--write-tree', '--name-only', '--no-messages', '-z', '--end-of-options', RECORDED_FLOW_MAIN_LINE, RECORDED_FLOW_TICKET_BRANCH],
    ['diff', '--name-only', '--no-renames', '-z', 'HEAD', tip, '--'],
    { gitArguments: ['merge', '--ff-only', '--quiet', tip], nextStage },
  ]);
}

/** Once the reviewer committed its fix on its empty round commit: that round's reads, the fix's, its approval and its landing. */
const REVIEWER_FIX_STANDING = [...COMMITTED_STAGE_CALLS, ...REVIEWED_COMMIT_READS, ...reviewCommitReadsOf(REVIEWED_TIP, REVIEWER_FIX_TIP)];

/**
 * The calls a stage asks once the main line moved past the landed constitution: the fork point stays the constitution's commit, and what the
 * main line's tip holds is read at the moved tip.
 */
function onTheMovedLandedConstitution(calls: readonly RecordedFlowCall[]): RecordedFlowCall[] {
  const movedArgumentOf = (argument: string): string => argument.replaceAll(CONSTITUTION_TIP, MOVED_MAIN_TIP);
  const atTheMovedTip = [...LANDED_CONSTITUTION_READS, ...TICKET_AGENT_COPIES_MISSING].map((call) => ({ ...call, gitArguments: call.gitArguments.map(movedArgumentOf) }));
  return [...onTheLandedConstitution(calls), ...atTheMovedTip];
}

function reviewRoundCommitTo(nextStage: RecordedFlowStageName): RecordedFlowCall[] {
  return REVIEW_ROUND_COMMIT.map((call) => ({ ...call, nextStage }));
}

/** The moved main line's tip is asked of each commit on the branch before the bring-up's merge, and none holds it. */
function movedMainNotHeldBy(commits: readonly string[]): RecordedFlowCall[] {
  return callsIn(RECORDED_FLOW_PLACES.TICKET_WORKTREE, commits.map((commit) => ({ gitArguments: ['merge-base', '--is-ancestor', MOVED_MAIN_TIP, commit], exitCode: NEGATIVE })));
}

const REVIEWED_STANDING = [...COMMITTED_STAGE_CALLS, ...REVIEWED_COMMIT_READS];

/** What the agent's merge of the moved main line into the reviewed branch is asked: its commit, its tree, and what it holds. */
const BROUGHT_UP_READS = [
  ...callsIn(RECORDED_FLOW_PLACES.TICKET_WORKTREE, [
    resolved(MOVED_MAIN_TIP),
    resolved(MERGED_TIP),
    resolved(`refs/heads/${RECORDED_FLOW_MAIN_LINE}`),
    ['merge-base', '--is-ancestor', MOVED_MAIN_TIP, 'HEAD'],
    ['merge-base', '--is-ancestor', MOVED_MAIN_TIP, MERGED_TIP],
    ['merge-base', '--is-ancestor', `refs/heads/${RECORDED_FLOW_MAIN_LINE}`, 'HEAD'],
    ['merge-base', '--is-ancestor', REVIEWED_TIP, 'HEAD'],
    ['merge-base', '--is-ancestor', REVIEWED_TIP, MERGED_TIP],
    ['rev-parse', '--verify', '--quiet', `${MERGED_TIP}^{tree}`],
    ['status', '--porcelain=v1', '-z', '--untracked-files=all'],
    ['rev-list', '--count', `${REVIEWED_TIP}..HEAD`],
    ['rev-list', '--count', `${REVIEWED_TIP}..${MERGED_TIP}`],
    ['rev-list', `${REVIEWED_TIP}..HEAD`],
    ['log', '--name-only', '--no-renames', '-z', '--format=', `${REVIEWED_TIP}..HEAD`, '--'],
    ['diff', '--name-only', '--no-renames', '-z', REVIEWED_TIP, 'HEAD', '--'],
    ['log', '--name-only', '--no-renames', '-z', '--format=', `${MOVED_MAIN_TIP}..HEAD`, '--'],
    ['diff', '--name-only', '--no-renames', '-z', MOVED_MAIN_TIP, 'HEAD', '--'],
    ['rev-list', `${MOVED_MAIN_TIP}..HEAD`],
    ['rev-list', '--merges', `${MOVED_MAIN_TIP}..HEAD`],
    ['rev-list', '--merges', '--reverse', `${MOVED_MAIN_TIP}..HEAD`],
    ['ls-files', '-u'],
    ['rev-list', '--merges', `${REVIEWED_TIP}..HEAD`, `^${MOVED_MAIN_TIP}`],
    ['rev-list', '--merges', '--reverse', `${REVIEWED_TIP}..HEAD`, `^${MOVED_MAIN_TIP}`],
    ['log', '--name-only', '--no-renames', '-z', '--format=', `${REVIEWED_TIP}..HEAD`, `^${MOVED_MAIN_TIP}`, '--'],
    { gitArguments: ['config', '--get', 'core.whitespace'], exitCode: NEGATIVE },
    ['rev-list', '--parents', '-n', '1', MERGED_TIP],
  ]),
  ...callsIn(RECORDED_FLOW_PLACES.MAIN_CHECKOUT, [
    ['merge-base', '--is-ancestor', MERGED_TIP, MERGED_TIP],
  ]),
];

const BROUGHT_UP_STANDING = [...REVIEWED_STANDING, ...BROUGHT_UP_READS, ...codeApprovalReadsOf(MERGED_TIP)];

/** The reviewed branch one commit behind the moved main line, before a bring-up and again once an abandoned one was reset. */
const MOVED_AFTER_THE_REVIEW_STANDING = [
  ...REVIEWED_STANDING, ...codeApprovalReadsOf(REVIEWED_TIP), ...movedMainNotHeldBy([TICKET_TIP, REVIEWED_TIP, 'HEAD']), ...MOVED_MAIN_PREDICTION,
];

/** An abandoned bring-up's branch goes back to where the bring-up started, the reviewed commit. */
const BRING_UP_RESET = callsIn(RECORDED_FLOW_PLACES.TICKET_WORKTREE, [
  { gitArguments: ['reset', '--hard', '--quiet', REVIEWED_TIP], nextStage: 'constitution bring-up abandoned' },
]);

/** The two code lines of a reviewer's fix over the lowest re-review threshold a board may set. */
export const RECORDED_FLOW_REVIEWER_FIX_IN_THE_CODE_TEXT = 'export const roles = [\'builder\'];\nexport const everyRoleIsNamed = true;\n';

/** The subject of the commit forge adds for the ticket's second review round when its fresh reviewer changed nothing. */
const RECORDED_FLOW_SECOND_REVIEW_ROUND_SUBJECT = 'Review round 2 of #001: no changes';

const { RE_REVIEWED_TIP } = RECORDED_FLOW_PLACEHOLDERS;

/** A fix over the re-review threshold gets a fresh reviewer, whose round that changed nothing forge commits on the fix. */
const SECOND_REVIEW_ROUND_COMMIT = callsIn(RECORDED_FLOW_PLACES.TICKET_WORKTREE, [{
  gitArguments: ['commit', '--allow-empty', '--no-verify', '-q', '-m', RECORDED_FLOW_SECOND_REVIEW_ROUND_SUBJECT],
  nextStage:    'constitution reviewer fix re-reviewed',
}]);

/** A fresh reviewer's launch asks for the board's copy of its instructions, which the main line lacks. */
const RE_REVIEWER_COPY_MISSING = landedCopiesMissingOf(['re-reviewer']);

const RE_REVIEWED_STANDING = [...REVIEWER_FIX_STANDING, ...reviewCommitReadsOf(REVIEWER_FIX_TIP, RE_REVIEWED_TIP), ...RE_REVIEWER_COPY_MISSING];

const CLOSING_WALK_STAGES: Readonly<Record<RecordedClosingWalkStageName, readonly RecordedFlowCall[]>> = {
  'constitution reviewer fix committed': landedTicketStageOf([
    ...REVIEWER_FIX_STANDING, ...codeApprovalReadsOf(REVIEWER_FIX_TIP), ...landingOf(REVIEWER_FIX_TIP, 'constitution reviewer fix landed'),
  ]),
  'constitution reviewer fix landed':                       landedTicketStageOf(REVIEWER_FIX_STANDING),
  'constitution reviewer fix over the threshold committed': landedTicketStageOf([
    ...REVIEWER_FIX_STANDING, ...reviewStartReadsOf(REVIEWER_FIX_TIP), ...RE_REVIEWER_COPY_MISSING, ...SECOND_REVIEW_ROUND_COMMIT,
  ]),
  'constitution reviewer fix re-reviewed': landedTicketStageOf([
    ...RE_REVIEWED_STANDING, ...codeApprovalReadsOf(RE_REVIEWED_TIP), ...landingOf(RE_REVIEWED_TIP, 'constitution re-reviewed fix landed'),
  ]),
  'constitution re-reviewed fix landed':       landedTicketStageOf(RE_REVIEWED_STANDING),
  'constitution main moved during the review': onTheMovedLandedConstitution([
    ...COMMITTED_STAGE_CALLS,
    ...codeApprovalReadsOf(TICKET_TIP),
    ...movedMainNotHeldBy([TICKET_TIP, 'HEAD']),
    ...MOVED_MAIN_PREDICTION,
    ...reviewRoundCommitTo('constitution main moved after the review'),
  ]),
  'constitution main moved after the review': onTheMovedLandedConstitution(MOVED_AFTER_THE_REVIEW_STANDING),
  'constitution main brought up':             onTheMovedLandedConstitution([
    ...BROUGHT_UP_STANDING, ...landingOf(MERGED_TIP, 'constitution brought-up branch landed'), ...BRING_UP_RESET,
  ]),
  'constitution brought-up branch landed': onTheMovedLandedConstitution(BROUGHT_UP_STANDING),
  'constitution bring-up abandoned':       onTheMovedLandedConstitution(MOVED_AFTER_THE_REVIEW_STANDING),
  // The main line's move is a commit of a changed constitution, made after the builder's launch and before its resume.
  'constitution changed after the build':  onTheMovedLandedConstitution([
    ...COMMITTED_STAGE_CALLS, ...codeApprovalReadsOf(TICKET_TIP), ...movedMainNotHeldBy([TICKET_TIP, 'HEAD']), ...MOVED_MAIN_PREDICTION,
  ]),
};

export const RECORDED_FLOW_STAGES: Readonly<Record<RecordedFlowStageName, readonly RecordedFlowCall[]>> = {
  'tracker ready': [
    ...MAIN_CHECKOUT_READS,
    ...SESSION_FOLDER_READS,
    ...TICKET_BRANCH_MISSING,
    ...MAIN_CONSTITUTION_READ,
    ...PIPELINE_AGENT_WORKTREE_ADD,
    ...DOCUMENT_AGENT_WORKTREE_ADD,
    ...TICKET_AGENT_WORKTREE_ADD,
    ...TICKET_WORKTREE_ADD,
  ],
  'pipeline agent worktree made': [
    ...MAIN_CHECKOUT_READS,
    ...SESSION_FOLDER_READS,
    ...TICKET_BRANCH_MISSING,
    ...PIPELINE_AGENT_WORKTREE_READS,
    ...PIPELINE_SETUP_MAIN_READS,
    ...PIPELINE_AGENT_WORKTREE_REMOVE,
    ...CONSTITUTION_COMMIT_WORKTREE_ADD,
  ],
  'document agent worktree made': [
    ...MAIN_CHECKOUT_READS, ...SESSION_FOLDER_READS, ...TICKET_BRANCH_MISSING, ...DOCUMENT_AGENT_WORKTREE_READS, ...DOCUMENT_AGENT_WORKTREE_REMOVE,
  ],
  'ticket agent worktree made': [
    ...MAIN_CHECKOUT_READS, ...SESSION_FOLDER_READS, ...TICKET_BRANCH_MISSING, ...TICKET_AGENT_WORKTREE_READS, ...TICKET_AGENT_WORKTREE_REMOVE,
  ],
  'worktree made': [...MAIN_CHECKOUT_READS, ...SESSION_FOLDER_READS, ...TICKET_BRANCH_PRESENT, ...TICKET_WORKTREE_READS, ...RECORDED_FLOW_SESSION_COMMIT],
  'tree changed':  [
    ...COMMITTED_STAGE_CALLS,
    ...codeApprovalReadsOf(TICKET_TIP),
    ...LANDING_READS,
    ...FAST_FORWARD,
    ...REVIEW_ROUND_COMMIT,
    ...HOOK_SNAPSHOT_ADD,
    ...SECOND_TICKET_BRANCH_MISSING,
    ...SECOND_TICKET_WORKTREE_ADD,
  ],
  'second worktree made':         [...COMMITTED_STAGE_CALLS, ...codeApprovalReadsOf(TICKET_TIP), ...SECOND_WORKTREE_STANDING],
  'second tree changed':          [...COMMITTED_STAGE_CALLS, ...codeApprovalReadsOf(TICKET_TIP), ...LANDING_READS, ...FIRST_OF_TWO_FAST_FORWARD, ...SECOND_COMMITTED_STANDING],
  'first of two landed':          [...BRANCH_MERGED_STANDING, ...SECOND_BEHIND_THE_FIRST_STANDING, ...SECOND_MERGE_IN],
  'second main merged in':        [...BRANCH_MERGED_STANDING, ...SECOND_MERGED_IN_STANDING, ...SECOND_MERGED_FAST_FORWARD],
  'second merged branch landed':  [...BRANCH_MERGED_STANDING, ...SECOND_MERGED_IN_STANDING],
  'hook snapshot made':           [...COMMITTED_STAGE_CALLS, ...HOOK_SNAPSHOT_READS, ...HOOK_SNAPSHOT_REMOVE],
  'tree changed with trailer':    COMMITTED_STAGE_CALLS,
  'agent config changed':         COMMITTED_STAGE_CALLS,
  'branch merged':                BRANCH_MERGED_STANDING,
  'review round committed':       [...COMMITTED_STAGE_CALLS, ...REVIEWED_COMMIT_READS, ...codeApprovalReadsOf(REVIEWED_TIP), ...REVIEWED_LANDING_READS, ...REVIEWED_FAST_FORWARD],
  'reviewed branch landed':       [...COMMITTED_STAGE_CALLS, ...REVIEWED_COMMIT_READS],
  'builder file committed':       withCallsReplaced(WORKTREE_STANDING, BUILDER_FILE_SHOWN),
  'main moved':                   [...COMMITTED_STAGE_CALLS, ...codeApprovalReadsOf(TICKET_TIP), ...MOVED_MAIN_PREDICTION, ...MOVED_MAIN_MERGE_IN],
  'main merged in':               [...COMMITTED_STAGE_CALLS, ...MERGED_IN_READS, ...MERGED_FAST_FORWARD],
  'merged branch landed':         [...COMMITTED_STAGE_CALLS, ...MERGED_IN_READS],
  'branch conflicting with main': [...COMMITTED_STAGE_CALLS, ...codeApprovalReadsOf(TICKET_TIP), ...SESSION_FOLDER_CONFLICT_ADD, ...CONFLICT_PREDICTION, ...CONFLICTED_MERGE_IN],
  'merge conflicted':             [
    ...withCallsReplaced(COMMITTED_STAGE_CALLS, CONFLICTED_WORKTREE_READS),
    ...SESSION_FOLDER_CONFLICT_ADD,
    ...CONFLICT_PREDICTION,
    ...RECORDED_FLOW_CONFLICT_RESOLUTION,
    ...CONFLICTED_MERGE_ABORT,
  ],
  'conflict resolved':                   [...COMMITTED_STAGE_CALLS, ...SESSION_FOLDER_CONFLICT_ADD, ...MERGED_IN_READS, ...RESOLUTION_READS, ...RESOLVED_FAST_FORWARD],
  'resolved branch landed':              [...COMMITTED_STAGE_CALLS, ...SESSION_FOLDER_CONFLICT_ADD, ...MERGED_IN_READS, ...RESOLUTION_READS],
  'hook instructions committed':         hookInstructionsStageOf([...MAIN_LINE_STANDING, ...MAIN_CONSTITUTION_READ, ...TICKET_WORKTREE_ADD]),
  'hook instructions worktree made':     hookInstructionsStageOf(WORKTREE_STANDING),
  'hook instructions tree changed':      hookInstructionsStageOf([...COMMITTED_STAGE_CALLS, ...codeApprovalReadsOf(TICKET_TIP), ...LANDING_READS, ...FAST_FORWARD]),
  'hook instructions branch merged':     hookInstructionsStageOf(BRANCH_MERGED_STANDING),
  'line endings normalised':             [...MAIN_LINE_STANDING, ...ticketWorktreeAddTo('unnormalised worktree made')],
  'unnormalised worktree made':          WORKTREE_STANDING,
  'builder copy committed':              [...MAIN_LINE_STANDING, ...MAIN_CONSTITUTION_READ, ...BUILDER_COPY_READS, ...ticketWorktreeAddTo('builder copy worktree made')],
  'builder copy worktree made':          [...WORKTREE_STANDING, ...BUILDER_COPY_READS],
  'ticket branch checked out elsewhere': [...MAIN_CHECKOUT_READS, ...SESSION_FOLDER_READS, ...TICKET_BRANCH_PRESENT, ...WORKTREE_ADD_REFUSED],
  'constitution commit worktree made':   CONSTITUTION_COMMIT,
  'constitution committed':              [...SETUP_AGENT_STANDING, ...PIPELINE_SETUP_MAIN_READS, ...CONSTITUTION_COMMIT_READS],
  // The Apply's worktree is removed last in the stage, as Hephaestus removes it right after the landing's hold.
  'constitution landed':                 [
    ...LANDED_SETUP_AGENT_STANDING, ...LANDED_CONSTITUTION_READS, ...CONSTITUTION_COMMIT_WORKTREE_REMOVE, ...APPLIED_SETUP_AGENT_WORKTREE_REMOVE,
  ],
  'setup applied': [
    ...LANDED_MAIN_LINE_STANDING,
    ...landedSnapshotAddOf(DOCUMENT_AGENT_WORKTREE_FOLDER, 'constitution spec agent worktree made'),
    ...landedSnapshotAddOf(PLAN_AGENT_WORKTREE_FOLDER, 'constitution plan agent alone'),
    ...ticketWorktreeAddTo('constitution worktree made'),
  ],
  'constitution spec agent worktree made': [
    ...LANDED_MAIN_LINE_STANDING,
    ...LANDED_SPEC_AGENT_WORKTREE_READS,
    ...landedSnapshotRemoveOf(DOCUMENT_AGENT_WORKTREE_FOLDER, 'setup applied'),
    ...landedSnapshotAddOf(PLAN_AGENT_WORKTREE_FOLDER, 'constitution plan agent worktree made'),
  ],
  'constitution plan agent worktree made': [
    ...LANDED_MAIN_LINE_STANDING,
    ...LANDED_SPEC_AGENT_WORKTREE_READS,
    ...LANDED_PLAN_AGENT_WORKTREE_READS,
    ...landedSnapshotRemoveOf(DOCUMENT_AGENT_WORKTREE_FOLDER, 'constitution plan agent alone'),
    ...landedSnapshotRemoveOf(PLAN_AGENT_WORKTREE_FOLDER, 'constitution spec agent worktree made'),
  ],
  'constitution plan agent alone': [
    ...LANDED_MAIN_LINE_STANDING,
    ...LANDED_PLAN_AGENT_WORKTREE_READS,
    ...landedSnapshotRemoveOf(PLAN_AGENT_WORKTREE_FOLDER, 'setup applied'),
  ],
  'constitution worktree made':          [...onTheLandedConstitution(WORKTREE_STANDING), ...LANDED_CONSTITUTION_READS, ...BUILDER_COPY_MISSING],
  'constitution tree changed':           landedTicketStageOf([...COMMITTED_STAGE_CALLS, ...codeApprovalReadsOf(TICKET_TIP), ...LANDING_READS, ...REVIEW_ROUND_COMMIT]),
  'constitution review round committed': landedTicketStageOf([
    ...COMMITTED_STAGE_CALLS, ...REVIEWED_COMMIT_READS, ...codeApprovalReadsOf(REVIEWED_TIP), ...REVIEWED_LANDING_READS, ...REVIEWED_FAST_FORWARD,
  ]),
  'constitution reviewed branch landed': landedTicketStageOf([...COMMITTED_STAGE_CALLS, ...REVIEWED_COMMIT_READS]),
  ...FOLDER_FLOW_STAGES,
  ...CLOSING_WALK_STAGES,
};

export type RecordedFlowCommitStageName = CommitStageName;

/** The key a stage's recorded answer is stored under. */
export function recordedFlowCallShapeOf(stage: RecordedFlowStageName, place: RecordedFlowPlace, gitArguments: readonly string[]): string {
  return `flow stage "${stage}", in the ${place}: git ${gitArguments.join(' ')}`;
}
