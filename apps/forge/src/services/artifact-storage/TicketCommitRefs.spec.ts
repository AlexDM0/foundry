/**
 * The kept refs of a ticket's commits, on recorded git. What matters is the name of each ref, by program, tracker and ticket, so two
 * trackers of one repository with the same ticket number never share one; that entries naming no commit run no git; that a failed keep is
 * returned per commit and tried ref by ref, never thrown; and that the sweep keeps only what has no ref at its own commit.
 */
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  expect,
  spyOn
} from 'bun:test';

import type { TicketRecordEntry } from '../../domain/tracker-model/@types/TicketRecord.ts';
import { KeptCommitRefs }         from '../../lib/git/KeptCommitRefs.ts';
import {
  GIT_CALL_SHAPES,
  type GitCallShape,
  RECORDED_PLACEHOLDERS,
  type RecordedGitStep,
  useRecordedGit
} from '../../testing/RecordedGit.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import { testWhenGitIsRecorded }                          from '../../testing/ToolGuard.ts';
import { createTicketCommitRefs, KEPT_COMMIT_REFS_ROOT }  from './TicketCommitRefs.ts';

const AT = '2026-12-05T10:00:00.000Z';
const FIRST_COMMIT = '1'.repeat(40);
const SECOND_COMMIT = '2'.repeat(40);
const TRACKER_ID = 'example-tracker';
const SIBLING_TRACKER_ID = 'example-sibling-tracker';
const TICKET = '003';
const TRACKER_PREFIX = `${KEPT_COMMIT_REFS_ROOT}${TRACKER_ID}`;
const TICKET_PREFIX = `${TRACKER_PREFIX}/${TICKET}`;

const recordedGit = useRecordedGit();

let repositoryDirectory = '';

beforeEach(() => {
  repositoryDirectory = createScratchDirectory('ticket-commit-refs');
});

afterEach(() => {
  removeScratchDirectory(repositoryDirectory);
});

function builderEntry(moment: 'start' | 'end', commit: string | null): TicketRecordEntry {
  return {
    entry:  'commit-recorded',
    moment,
    madeBy: {
      kind: 'step', rowId: 'builder', runIdentity: 'run-1', round: 1, jobId: 'J1'
    },
    commit,
    returnedBy: null,
    at:         AT,
  };
}

const UPDATE: readonly string[] = ['update-ref', '--stdin'];

const FILLED_IN = { [RECORDED_PLACEHOLDERS.REF_PREFIX]: TICKET_PREFIX, [RECORDED_PLACEHOLDERS.FIRST_TIP]: FIRST_COMMIT, [RECORDED_PLACEHOLDERS.SECOND_TIP]: SECOND_COMMIT };

function updateAnswered(answeredAs: GitCallShape): RecordedGitStep {
  return { gitArguments: UPDATE, answeredAs, filledIn: { ...FILLED_IN, [RECORDED_PLACEHOLDERS.COMMIT]: SECOND_COMMIT } };
}

function listedUnder(refPrefix: string, answeredAs: GitCallShape): RecordedGitStep {
  return { gitArguments: ['for-each-ref', '--format=%(refname)%00%(objectname)', refPrefix], answeredAs, filledIn: FILLED_IN };
}

let keptRefsWatch: ReturnType<typeof spyOn<typeof KeptCommitRefs, 'keepCommits'>>;

beforeAll(() => {
  keptRefsWatch = spyOn(KeptCommitRefs, 'keepCommits');
});

afterAll(() => {
  keptRefsWatch.mockRestore();
});

/** The ref names each keep of the case handed to git, in order; the recorded git answers each. */
function keptRefNamesSince(callCountBefore: number): string[][] {
  return keptRefsWatch.mock.calls.slice(callCountBefore).map(([, keptRefs]) => keptRefs.map((keptRef) => `${keptRef.refName} ${keptRef.commit}`));
}

function callCount(): number {
  return keptRefsWatch.mock.calls.length;
}

testWhenGitIsRecorded('each commit a record names is kept once, under the program, the tracker and the ticket, in one transaction', async () => {
  const refs = createTicketCommitRefs({ repositoryDirectory, trackerId: TRACKER_ID });
  const before = callCount();
  const entries = [builderEntry('start', FIRST_COMMIT), builderEntry('end', SECOND_COMMIT), builderEntry('start', SECOND_COMMIT)];
  const problems = await recordedGit.playStage([updateAnswered(GIT_CALL_SHAPES.KEPT_REFS_MADE)], async () => refs.keepRecordedCommits([{ ticketNumber: TICKET, entries }]));
  expect(problems).toEqual([]);
  expect(keptRefNamesSince(before)).toEqual([[`${TICKET_PREFIX}/${FIRST_COMMIT} ${FIRST_COMMIT}`, `${TICKET_PREFIX}/${SECOND_COMMIT} ${SECOND_COMMIT}`]]);
});

testWhenGitIsRecorded('two trackers of one repository keep the same ticket number\'s commits under refs of their own', async () => {
  const before = callCount();
  const entries = [builderEntry('end', FIRST_COMMIT)];
  await recordedGit.playStage([updateAnswered(GIT_CALL_SHAPES.KEPT_REFS_MADE), updateAnswered(GIT_CALL_SHAPES.KEPT_REFS_MADE)], async () => {
    createTicketCommitRefs({ repositoryDirectory, trackerId: TRACKER_ID }).keepRecordedCommits([{ ticketNumber: TICKET, entries }]);
    createTicketCommitRefs({ repositoryDirectory, trackerId: SIBLING_TRACKER_ID }).keepRecordedCommits([{ ticketNumber: TICKET, entries }]);
  });
  expect(keptRefNamesSince(before)).toEqual([
    [`${TICKET_PREFIX}/${FIRST_COMMIT} ${FIRST_COMMIT}`],
    [`${KEPT_COMMIT_REFS_ROOT}${SIBLING_TRACKER_ID}/${TICKET}/${FIRST_COMMIT} ${FIRST_COMMIT}`],
  ]);
});

testWhenGitIsRecorded('entries that name no commit, an end with none among them, run no git', async () => {
  const refs = createTicketCommitRefs({ repositoryDirectory, trackerId: TRACKER_ID });
  const problems = await recordedGit.playStage([], async () => refs.keepRecordedCommits([{ ticketNumber: TICKET, entries: [builderEntry('end', null)] }]));
  expect(problems).toEqual([]);
});

testWhenGitIsRecorded('a keep that fails is tried ref by ref, and each commit git does not hold is returned with git\'s problem', async () => {
  const refs = createTicketCommitRefs({ repositoryDirectory, trackerId: TRACKER_ID });
  const entries = [builderEntry('start', FIRST_COMMIT), builderEntry('end', SECOND_COMMIT)];
  const stage = [
    updateAnswered(GIT_CALL_SHAPES.KEPT_REF_OF_A_MISSING_COMMIT),
    updateAnswered(GIT_CALL_SHAPES.KEPT_REFS_MADE),
    updateAnswered(GIT_CALL_SHAPES.KEPT_REF_OF_A_MISSING_COMMIT),
  ];
  const problems = await recordedGit.playStage(stage, async () => refs.keepRecordedCommits([{ ticketNumber: TICKET, entries }]));
  const unkept = problems.map((problem) => (problem.action === 'keep' ? [problem.ticketNumber, problem.commit, problem.failure.code] : []));
  expect(unkept).toEqual([[TICKET, SECOND_COMMIT, 'git-exited']]);
});

testWhenGitIsRecorded('a drop lists the refs under the ticket\'s prefix and deletes them; a repository git cannot open is returned as a problem', async () => {
  const refs = createTicketCommitRefs({ repositoryDirectory, trackerId: TRACKER_ID });
  const listed = listedUnder(TICKET_PREFIX, GIT_CALL_SHAPES.KEPT_REFS_LISTED);
  const listedOutside = listedUnder(TICKET_PREFIX, GIT_CALL_SHAPES.KEPT_REFS_LISTED_OUTSIDE);
  expect(await recordedGit.playStage([listed, updateAnswered(GIT_CALL_SHAPES.KEPT_REFS_DROPPED)], async () => refs.dropKeptCommitsOf(TICKET))).toBeNull();
  expect((await recordedGit.playStage([listedOutside], async () => refs.dropKeptCommitsOf(TICKET)))?.action).toBe('drop');
});

testWhenGitIsRecorded('the sweep keeps only the commits that have no ref, across every ticket, after one listing', async () => {
  const refs = createTicketCommitRefs({ repositoryDirectory, trackerId: TRACKER_ID });
  const listed = listedUnder(TRACKER_PREFIX, GIT_CALL_SHAPES.KEPT_REFS_LISTED);
  const unkeptCommit = '3'.repeat(40);
  const records = [
    { ticketNumber: TICKET, entries: [builderEntry('start', FIRST_COMMIT), builderEntry('end', SECOND_COMMIT)] },
    { ticketNumber: '004', entries: [builderEntry('end', unkeptCommit)] },
    { ticketNumber: '005', entries: [] },
  ];
  const before = callCount();
  const problems = await recordedGit.playStage([listed, updateAnswered(GIT_CALL_SHAPES.KEPT_REFS_MADE)], async () => refs.keepUnkeptCommits(records));
  expect(problems).toEqual([]);
  expect(keptRefNamesSince(before)).toEqual([[`${TRACKER_PREFIX}/004/${unkeptCommit} ${unkeptCommit}`]]);
});

testWhenGitIsRecorded('the sweep over records that name no commit runs no git', async () => {
  const refs = createTicketCommitRefs({ repositoryDirectory, trackerId: TRACKER_ID });
  expect(await recordedGit.playStage([], async () => refs.keepUnkeptCommits([{ ticketNumber: TICKET, entries: [] }]))).toEqual([]);
});
