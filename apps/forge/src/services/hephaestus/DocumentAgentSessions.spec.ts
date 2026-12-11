/**
 * A spec or plan agent's session as Hephaestus runs it, with the session's readings given as values and a planted child: its profile, its
 * messages one at a time while idle, Customs at each turn end on recorded git, and a snapshot of its own per document.
 */
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs';
import path, { join } from 'node:path';

import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { HephaestusLog, HephaestusLogRecord }                          from '../../adapters/@types/HephaestusLogRecord.ts';
import { HatchFormatUtil }                                                  from '../../adapters/hatch/utils/HatchFormatUtil.ts';
import { createSnapshotStartWriter }                                        from '../../adapters/snapshot-start/SnapshotStartWriter.ts';
import type { ChildInput }                                                  from '../../domain/talos/@types/TalosFrame.ts';
import type { EventLogEntry }                                               from '../../domain/talos/EventLog.ts';
import type { Job }                                                         from '../../domain/tracker-model/@types/Job.ts';
import type { LogRecord }                                                   from '../../domain/tracker-model/@types/LogRecord.ts';
import type { TicketStatus }                                                from '../../domain/tracker-model/@types/Ticket.ts';
import type { BoardRefusalDetail }                                          from '../../domain/tracker-model/BoardRefusal.ts';
import { DEFAULT_TURNS_UNTIL_FIRST_DELIVERY }                               from '../../domain/tracker-model/constants/PipelineDefaults.ts';
import type { WorkerProfile }                                               from '../../lib/agent-launch/WorkerProfile.ts';
import { REAL_WORKTREE_REMOVAL_PRIMITIVES, type WorktreeRemovalPrimitives } from '../../lib/git/GitWorktrees.ts';
import { boardWithAppliedVersions }                                         from '../../testing/AppliedPipelineBoard.ts';
import {
  boardFixture,
  pipelineVersionFixture,
  ticketFixture,
  type BoardFixture
} from '../../testing/BoardFixtures.ts';
import { ECHOED_CONTROL_CONTEXT }                               from '../../testing/EchoedControlContext.ts';
import { fakeAgentAdapter, fakeAssistantTurnLine }              from '../../testing/FakeAgentAdapter.ts';
import { createFixtureRecordAllocation, NO_UNREADABLE_RECORDS } from '../../testing/FixtureRecordAllocation.ts';
import { detailsLoggerOf }                                      from '../../testing/LoggedDetails.ts';
import { useRecordedGit }                                       from '../../testing/RecordedGit.ts';
import { DOCUMENT_AGENT_SNAPSHOT_FOLDER_NAME }                  from '../../testing/RecordedGitScenarioCalls.ts';
import { GIT_SCENARIOS }                                        from '../../testing/RecordedGitScenarios.ts';
import { createScratchDirectory, removeScratchDirectory }       from '../../testing/ScratchWorkspace.ts';
import {
  documentAgentJobFixture,
  DOCUMENT_FIXTURE_AT,
  documentMessageFixture,
  ticketDocumentsFixture,
  type TicketDocumentsFixture
} from '../../testing/TicketDocumentFixtures.ts';
import { testWhenGitIsRecorded }          from '../../testing/ToolGuard.ts';
import { launchSnapshotOf }               from '../lifecycle/CustomsLaunchSnapshot.ts';
import type { BoardTransaction }          from '../tracker/BoardTransaction.ts';
import { workspacePathsFor }              from '../tracker/Workspace.ts';
import type { BoardChildren }             from './BoardChildren.ts';
import { DocumentAgentSessions }          from './DocumentAgentSessions.ts';
import { jobFolderIn }                    from './HephaestusFiles.ts';
import { DOCUMENT_AGENT_SNAPSHOT_FOLDER } from './PipelineAgentSessions.ts';
import { SessionBounds }                  from './SessionBounds.ts';
import { SessionLabelledData }            from './SessionLabelledData.ts';

const AT = '2026-11-24T12:00:00.000Z';

const SPEC_TEXT = '# Basket\n\n## Outcome\n\nAlex Example sees the total.\n\n## Acceptance\n\n1. The total shows.\n';

const NEWER_SPEC_TEXT = `${SPEC_TEXT}2. The total updates.\n`;

const PLAN_TEXT = '# Plan\n\nChange `src/Basket.ts`.\n';

const START_COMMIT = '1'.repeat(40);

const recordedGit = useRecordedGit();

const scratchFolders: string[] = [];

afterEach(() => {
  for (const folder of scratchFolders.splice(0)) removeScratchDirectory(folder);
});

interface SessionFixture extends BoardFixture {
  rootDirectory:    string;
  trackerDirectory: string;
  children:         BoardChildren;
  sentLines:        () => string[];
  loggedRecords:    HephaestusLogRecord[];
  log:              HephaestusLog;
}

/** A board whose spec step also delivers `diagram.html`, the ticket filed under it in the spec-then-plan route. */
function boardWhoseSpecStepDeliversADiagram(record: TicketDocumentsFixture, jobs: Job[]): BoardFixture {
  const version = pipelineVersionFixture();
  version.definition.ticketPhase.route = 'spec-then-plan';
  version.definition.ticketPhase.specApproval.enabled = false;
  version.definition.ticketPhase.spec.delivers = [
    { fileName: 'spec.md', expects: { kind: 'exactly-one' } }, { fileName: 'diagram.html', expects: { kind: 'exactly-one' } },
  ];
  const ticket = ticketFixture({
    id: '004', status: 'draft', title: 'Show the basket total', pipelineVersion: 1
  });
  const { board, records, progress } = boardWithAppliedVersions([version], { tickets: [ticket], ticketDocuments: [record], jobs });
  return {
    board, records, tickets: [ticket], progress
  };
}

function sessionFixture(record: TicketDocumentsFixture, jobs: Job[], status: TicketStatus = 'draft', withDiagram = false): SessionFixture {
  const rootDirectory = createScratchDirectory('document-agent-sessions');
  scratchFolders.push(rootDirectory);
  const { trackerDirectory } = workspacePathsFor(rootDirectory);
  const fixture = withDiagram
    ? boardWhoseSpecStepDeliversADiagram(record, jobs)
    : boardFixture({ tickets: [ticketFixture({ id: '004', status, title: 'Show the basket total' })], ticketDocuments: [record] });
  fixture.progress.jobs = jobs;
  const inputs: ChildInput[] = [];
  const children = {
    jobFolderOf:   (jobId: string) => jobFolderIn(trackerDirectory, jobId),
    livenessOf:    () => ({ verdict: 'live' }),
    sendInputOnce: (markerPath: string, _folder: string, _instance: number, sent: readonly ChildInput[]) => {
      if (existsSync(markerPath)) return Promise.resolve(true);
      inputs.push(...sent);
      writeFileSync(markerPath, '');
      return Promise.resolve(true);
    },
  } as unknown as BoardChildren;
  const sentLines = (): string[] => inputs.flatMap((input) => (input.act === 'write-line' ? [input.line] : []));
  const loggedRecords: HephaestusLogRecord[] = [];
  return {
    ...fixture, rootDirectory, trackerDirectory, children, sentLines, loggedRecords, log: (record) => loggedRecords.push(record)
  };
}

/** The first message of instance 1 was taken, as `JobResumption.deliverFirstMessages` marks it, and the launch noted. */
function launched(fixture: SessionFixture, job: Readonly<Job>): void {
  DocumentAgentSessions.noteLaunch(fixture.trackerDirectory, fixture.board, job);
  writeFileSync(join(jobFolderIn(fixture.trackerDirectory, job.id), 'first-message-1.sent'), '');
}

const CHAT_ADAPTER = { chatLineOf: (text: string) => text };

const SPEC_WITH_MESSAGES = ticketDocumentsFixture('004', [{
  kind:     'spec',
  texts:    [SPEC_TEXT],
  messages: [
    documentMessageFixture('M1', { state: 'withdrawn' }),
    documentMessageFixture('M2', {
      commentNumber: 2,
      anchor:        {
        view:             'preview',
        versionNumber:    1,
        lines:            { from: 5, to: 5 },
        columns:          { from: 1, to: 12 },
        sectionPath:      ['Outcome'],
        quote:            'Alex Example',
        surroundingLines: { from: 3, to: 7 },
      },
      placement: { from: 5, to: 5 },
    }),
    documentMessageFixture('M3', { text: 'Name the total in the Acceptance.' }),
  ],
}]);

describe('the profile and the first message', () => {
  test('the agent writes only its Hatch, with no network, question or skill', () => {
    const sessionProfile = {
      writableRoots: ['/example/checkout'], shellNetworkDomains: ['example.com'], webNetworkDomains: 'any', askUser: true, skills: true
    } as unknown as WorkerProfile;
    const profile = DocumentAgentSessions.documentAgentProfileOf(sessionProfile, '/example/hatch/J9');
    expect(profile).toMatchObject({
      writableRoots: ['/example/hatch/J9'], shellNetworkDomains: [], webNetworkDomains: 'none', askUser: false, skills: false, networkDomainGuard: null
    });
  });

  test('a spec with no version asks for the first write, with the ticket and no head', () => {
    const fixture = sessionFixture(ticketDocumentsFixture('004', []), []);
    expect(DocumentAgentSessions.documentAgentFactsOf(fixture.board, fixture.trackerDirectory, documentAgentJobFixture('004', 'spec'))).toEqual({
      document:     'spec',
      ticket:       { id: '004', title: 'Show the basket total', body: fixture.board.tickets()[0]?.request ?? '' },
      request:      'write',
      head:         null,
      approvedSpec: null,
      conversation: null,
    });
  });

  test('a plan written for an older spec only reads its head, carrying the approved spec its attempt names', () => {
    const record = ticketDocumentsFixture('004', [
      { kind: 'spec', texts: [SPEC_TEXT, NEWER_SPEC_TEXT], approvals: [1, 2] },
      {
        kind:      'plan',
        texts:     [PLAN_TEXT],
        approvals: [1],
        proposals: [{
          proposalId: 'P1', jobId: 'J5', baseNumber: null, edits: [], summary: 'Plan', forSpecNumber: 1, state: 'applied', appliedNumber: 1, at: DOCUMENT_FIXTURE_AT
        }],
      },
    ]);
    const fixture = sessionFixture(record, []);
    const facts = DocumentAgentSessions.documentAgentFactsOf(fixture.board, fixture.trackerDirectory, documentAgentJobFixture('004', 'plan', { attempt: 2 }));
    expect(facts).toMatchObject({ request: 'read', head: { versionNumber: 1, text: PLAN_TEXT }, approvedSpec: { versionNumber: 2, text: NEWER_SPEC_TEXT } });
  });

  test('a job of another kind has no document agent facts', () => {
    const fixture = sessionFixture(ticketDocumentsFixture('004', []), []);
    const buildJob = documentAgentJobFixture('004', 'spec', { kind: 'build', role: 'builder' });
    expect(DocumentAgentSessions.documentAgentFactsOf(fixture.board, fixture.trackerDirectory, buildJob)).toBeNull();
  });
});

describe('the messages', () => {
  test('an idle agent takes the oldest queued message, never a withdrawn one, and only one per turn', async () => {
    const job     = documentAgentJobFixture('004', 'spec');
    const fixture = sessionFixture(structuredClone(SPEC_WITH_MESSAGES), [job]);
    launched(fixture, job);

    DocumentAgentSessions.deliverWhenIdle(fixture.board, [{
      jobId: 'J9', instance: 1, results: 1, turns: 1
    }], fixture.trackerDirectory, [], AT);
    DocumentAgentSessions.deliverWhenIdle(fixture.board, [{
      jobId: 'J9', instance: 1, results: 1, turns: 1
    }], fixture.trackerDirectory, [], AT);
    await DocumentAgentSessions.sendDeliveries(fixture.children, fixture.trackerDirectory, fixture.board, CHAT_ADAPTER, fixture.log);

    const messages = fixture.board.ticketDocuments().documentOf('004', 'spec')?.session.messages ?? [];
    expect(messages.map((message) => [message.messageId, message.state, message.deliveryNumber, message.agentTurn]))
      .toEqual([['M1', 'withdrawn', undefined, undefined], ['M2', 'sent', 1, 2], ['M3', 'queued', undefined, undefined]]);
    expect(fixture.sentLines()).toHaveLength(1);
  });

  test('an agent mid-turn takes nothing', () => {
    const job     = documentAgentJobFixture('004', 'spec');
    const fixture = sessionFixture(structuredClone(SPEC_WITH_MESSAGES), [job]);
    launched(fixture, job);
    DocumentAgentSessions.deliverWhenIdle(fixture.board, [{
      jobId: 'J9', instance: 1, results: 0, turns: 0
    }], fixture.trackerDirectory, [], AT);
    expect(fixture.board.ticketDocuments().nextQueuedMessageOf('004', 'spec')?.messageId).toBe('M2');
    expect(fixture.board.jobById('J9')?.state).toBe('running');
  });

  test('the line carries the comment\'s lines at the head, the version it was sent on and its surrounding lines, once', async () => {
    const job     = documentAgentJobFixture('004', 'spec');
    const fixture = sessionFixture(structuredClone(SPEC_WITH_MESSAGES), [job]);
    launched(fixture, job);
    DocumentAgentSessions.deliverWhenIdle(fixture.board, [{
      jobId: 'J9', instance: 1, results: 1, turns: 1
    }], fixture.trackerDirectory, [], AT);

    await DocumentAgentSessions.sendDeliveries(fixture.children, fixture.trackerDirectory, fixture.board, CHAT_ADAPTER, fixture.log);
    await DocumentAgentSessions.sendDeliveries(fixture.children, fixture.trackerDirectory, fixture.board, CHAT_ADAPTER, fixture.log);

    expect(fixture.sentLines().map((line) => JSON.parse(line) as unknown)).toEqual([{
      messageId:     'M2',
      comment:       'C2',
      view:          'preview',
      document:      'spec',
      version:       1,
      sentOnVersion: 1,
      lines:         [5, 5],
      columns:       [1, 12],
      section:       ['Outcome'],
      quote:         'Alex Example',
      around:        [3, 7],
      text:          'Example comment M2',
    }]);
  });

  test('an idle agent of a held ticket takes no queued message and has its input closed, so no turn starts while the ticket is held', async () => {
    const job     = documentAgentJobFixture('004', 'spec');
    const held    = { ...structuredClone(SPEC_WITH_MESSAGES), ticketRecordReading: { verdict: 'damaged', problem: { code: 'seal-differs' } } } as const;
    const fixture = sessionFixture(held, [job]);
    launched(fixture, job);

    DocumentAgentSessions.deliverWhenIdle(fixture.board, [{
      jobId: 'J9', instance: 1, results: 1, turns: 1
    }], fixture.trackerDirectory, [], AT);
    await DocumentAgentSessions.sendDeliveries(fixture.children, fixture.trackerDirectory, fixture.board, CHAT_ADAPTER, fixture.log);

    expect(fixture.board.ticketDocuments().nextQueuedMessageOf('004', 'spec')?.messageId).toBe('M2');
    expect(fixture.sentLines()).toEqual([]);
    expect(fixture.board.jobById('J9')?.state).toBe('stopping');
  });

  test('an idle agent with nothing queued has its input closed, then waits for its next message', () => {
    const job     = documentAgentJobFixture('004', 'spec');
    const fixture = sessionFixture(ticketDocumentsFixture('004', [{ kind: 'spec', texts: [SPEC_TEXT] }]), [job]);
    launched(fixture, job);

    DocumentAgentSessions.deliverWhenIdle(fixture.board, [{
      jobId: 'J9', instance: 1, results: 1, turns: 1
    }], fixture.trackerDirectory, [], AT);
    expect(fixture.board.jobById('J9')?.state).toBe('stopping');

    DocumentAgentSessions.settleEndedSession(fixture.board, fixture.trackerDirectory, fixture.board.jobById('J9') ?? job, AT);
    expect(fixture.board.jobById('J9')?.state).toBe('awaiting-answer');
  });

  test('an agent whose document is approved with no edit open ends closed, waiting or once its session ended', () => {
    const approved = ticketDocumentsFixture('004', [{ kind: 'spec', texts: [SPEC_TEXT], approvals: [1] }]);
    const waiting  = sessionFixture(approved, [documentAgentJobFixture('004', 'spec', { state: 'awaiting-answer' })]);
    DocumentAgentSessions.deliverWhenIdle(waiting.board, [], waiting.trackerDirectory, [], AT);
    expect(waiting.board.jobs()).toEqual([]);

    const stopping = sessionFixture(structuredClone(approved), [documentAgentJobFixture('004', 'spec', { state: 'stopping' })]);
    DocumentAgentSessions.settleEndedSession(stopping.board, stopping.trackerDirectory, stopping.board.jobById('J9') ?? documentAgentJobFixture('004', 'spec'), AT);
    expect(stopping.records.findLast((record) => record.kind === 'job-ended')).toMatchObject({ jobId: 'J9', fields: { outcome: 'closed' } });
  });

  test('an instance resumed from waiting opens with the next message in place of the resume line, which no later pass sends mid-turn', async () => {
    const job     = documentAgentJobFixture('004', 'spec', { childInstance: 2 });
    const fixture = sessionFixture(structuredClone(SPEC_WITH_MESSAGES), [job]);
    launched(fixture, job);

    DocumentAgentSessions.deliverWhenIdle(fixture.board, [], fixture.trackerDirectory, ['J9'], AT);

    expect(DocumentAgentSessions.opensWithAMessage(fixture.trackerDirectory, fixture.board, job)).toBe(true);
    await DocumentAgentSessions.sendDeliveries(fixture.children, fixture.trackerDirectory, fixture.board, CHAT_ADAPTER, fixture.log);
    expect(fixture.sentLines()).toHaveLength(1);
    expect(DocumentAgentSessions.opensWithAMessage(fixture.trackerDirectory, fixture.board, job)).toBe(true);
  });

  test('the message that opens a resumed instance carries the constitution its launch found changed, once, and records it as given', async () => {
    const job     = documentAgentJobFixture('004', 'spec', { childInstance: 2 });
    const fixture = sessionFixture(structuredClone(SPEC_WITH_MESSAGES), [job]);
    launched(fixture, job);
    const jobFolder = jobFolderIn(fixture.trackerDirectory, job.id);
    const changedConstitution = '\n\n## The constitution of the board\n\nAlex Example names every total.\n';
    SessionLabelledData.storeResumeNotice(jobFolder, job.childInstance, changedConstitution);

    DocumentAgentSessions.deliverWhenIdle(fixture.board, [], fixture.trackerDirectory, ['J9'], AT);
    await DocumentAgentSessions.sendDeliveries(fixture.children, fixture.trackerDirectory, fixture.board, CHAT_ADAPTER, fixture.log);
    DocumentAgentSessions.deliverWhenIdle(fixture.board, [{
      jobId: job.id, instance: job.childInstance, results: 1, turns: 1
    }], fixture.trackerDirectory, [], AT);
    await DocumentAgentSessions.sendDeliveries(fixture.children, fixture.trackerDirectory, fixture.board, CHAT_ADAPTER, fixture.log);

    expect(fixture.sentLines()).toHaveLength(2);
    expect(fixture.sentLines()[0]).toEndWith(changedConstitution);
    expect(fixture.sentLines()[1]).not.toContain('Alex Example names every total.');
    expect(SessionLabelledData.changedSinceGiven(jobFolder, changedConstitution)).toBe(false);
  });

  test('a launch note that cannot be read opens the unreadable file\'s incident on the job and retires it: it takes no message and stops', async () => {
    const job     = documentAgentJobFixture('004', 'spec');
    const fixture = sessionFixture(structuredClone(SPEC_WITH_MESSAGES), [job]);
    launched(fixture, job);
    writeFileSync(join(jobFolderIn(fixture.trackerDirectory, 'J9'), 'document-agent-launch.json'), '{"deliveryBase":0}\n');

    DocumentAgentSessions.deliverWhenIdle(fixture.board, [{
      jobId: 'J9', instance: 1, results: 1, turns: 1
    }], fixture.trackerDirectory, [], AT);
    DocumentAgentSessions.deliverWhenIdle(fixture.board, [{
      jobId: 'J9', instance: 1, results: 1, turns: 1
    }], fixture.trackerDirectory, [], AT);
    await DocumentAgentSessions.sendDeliveries(fixture.children, fixture.trackerDirectory, fixture.board, CHAT_ADAPTER, fixture.log);

    expect(fixture.board.incidents().map((incident) => [incident.kind, incident.ticketIds, incident.jobId, incident.facts])).toEqual([[
      'system-file-unreadable', ['004'], 'J9', {
        file: 'jobs/J9/document-agent-launch.json', problem: 'version-differs', field: 'version', expectedVersion: '1'
      },
    ]]);
    expect(fixture.board.ticketDocuments().nextQueuedMessageOf('004', 'spec')?.messageId).toBe('M2');
    expect(fixture.board.jobById('J9')?.state).toBe('stopping');
    expect(fixture.sentLines()).toEqual([]);
  });

  test('a retired agent whose session ended ends replaced, its queued message left for a fresh agent', () => {
    const job     = documentAgentJobFixture('004', 'spec');
    const fixture = sessionFixture(structuredClone(SPEC_WITH_MESSAGES), [job]);
    launched(fixture, job);
    writeFileSync(join(jobFolderIn(fixture.trackerDirectory, 'J9'), 'document-agent-launch.json'), '{"deliveryBase":0}\n');
    DocumentAgentSessions.deliverWhenIdle(fixture.board, [{
      jobId: 'J9', instance: 1, results: 1, turns: 1
    }], fixture.trackerDirectory, [], AT);

    DocumentAgentSessions.settleEndedSessions(fixture.board, fixture.trackerDirectory, ['J9'], AT);

    expect(fixture.records.findLast((record) => record.kind === 'job-ended'))
      .toMatchObject({ jobId: 'J9', fields: { outcome: 'replaced', cause: 'system-file-unreadable' } });
    expect(fixture.board.jobs()).toEqual([]);
    expect(fixture.board.ticketDocuments().nextQueuedMessageOf('004', 'spec')?.messageId).toBe('M2');
  });

  test('a seen head that cannot be read is logged, the line carries the head again, and the seen head is written anew', async () => {
    const job     = documentAgentJobFixture('004', 'spec');
    const fixture = sessionFixture(structuredClone(SPEC_WITH_MESSAGES), [job]);
    launched(fixture, job);
    const seenHeadFilePath = join(jobFolderIn(fixture.trackerDirectory, 'J9'), 'document-agent-seen-head.json');
    const seenHeadAtLaunch = readFileSync(seenHeadFilePath, 'utf8');
    writeFileSync(seenHeadFilePath, '{');
    DocumentAgentSessions.deliverWhenIdle(fixture.board, [{
      jobId: 'J9', instance: 1, results: 1, turns: 1
    }], fixture.trackerDirectory, [], AT);

    await DocumentAgentSessions.sendDeliveries(fixture.children, fixture.trackerDirectory, fixture.board, CHAT_ADAPTER, fixture.log);

    expect(fixture.loggedRecords).toEqual([{ kind: 'seen-head-unreadable', seenHeadFilePath, problem: { code: 'not-json', parserError: expect.any(String) } }]);
    expect(fixture.sentLines()).toHaveLength(1);
    expect(fixture.sentLines()[0]).toContain('The spec at version 1:');
    expect(readFileSync(seenHeadFilePath, 'utf8')).toBe(seenHeadAtLaunch);
    expect(fixture.board.incidents()).toEqual([]);
  });
});

function transactionOf(fixture: SessionFixture): BoardTransaction {
  return {
    board:                          fixture.board,
    workspace:                      workspacePathsFor(fixture.rootDirectory),
    at:                             AT,
    records:                        createFixtureRecordAllocation(fixture.board),
    unreadableRecords:              NO_UNREADABLE_RECORDS,
    unreadablePipeline:             null,
    storedLogEntryCount:            0,
    storedLogRecords:               [],
    deleteAllTicketFilesAfterwards: () => undefined,
  };
}

function turnEndContextOf(fixture: SessionFixture, worktreesRoot: string): Parameters<typeof DocumentAgentSessions.verifyTurnEnds>[1] {
  return {
    workspace:   workspacePathsFor(fixture.rootDirectory),
    worktreesRoot,
    branchNames: { ticketBranchOf: (ticketId: string) => `ticket/${ticketId}`, trackBranchPrefix: 'track/', trackBranchOf: (epicKey: string) => `track/${epicKey}` },
    mainLine:    'main',
    pathStyle:   { pathModule: path, foldsCase: false },
    agentNaming: fakeAgentAdapter(),
  } as unknown as Parameters<typeof DocumentAgentSessions.verifyTurnEnds>[1];
}

/** The snapshot of the job's current instance stands untouched at the start commit, on recorded git. */
function untouchedSnapshotFor(fixture: SessionFixture): void {
  const repositoryDirectory = fixture.rootDirectory;
  mkdirSync(join(repositoryDirectory, '.git', 'hooks'), { recursive: true });
  mkdirSync(join(repositoryDirectory, DOCUMENT_AGENT_SNAPSHOT_FOLDER_NAME), { recursive: true });
  recordedGit.enterScenario(GIT_SCENARIOS.DOCUMENT_AGENT_SNAPSHOT_UNTOUCHED, { repositoryDirectory, commits: { '<start>': START_COMMIT } });
  const jobFolder = jobFolderIn(fixture.trackerDirectory, 'J9');
  mkdirSync(jobFolder, { recursive: true });
  const launchSnapshot = launchSnapshotOf(join(repositoryDirectory, DOCUMENT_AGENT_SNAPSHOT_FOLDER_NAME));
  if (launchSnapshot === null) throw new Error('the recorded snapshot answers its refs');
  createSnapshotStartWriter(join(jobFolder, 'document-agent-start.json')).write({ startCommit: START_COMMIT, launchSnapshot });
}

describe('a turn end whose snapshot Customs finds untouched', () => {
  testWhenGitIsRecorded('applies the turn\'s requests', () => {
    const job     = documentAgentJobFixture('004', 'spec');
    const fixture = sessionFixture(ticketDocumentsFixture('004', [{ kind: 'spec', texts: [SPEC_TEXT.replace('1. The', 'A1. The')] }]), [job]);
    const repositoryDirectory = fixture.rootDirectory;
    untouchedSnapshotFor(fixture);
    const reading = HatchFormatUtil.requestReadingOf(JSON.stringify(HatchFormatUtil.requestOf('R1', { kind: 'ticket-document-agent-ready' })));
    const request = { jobId: 'J9', requestId: 'R1', reading };

    const replies = DocumentAgentSessions.verifyTurnEnds(transactionOf(fixture), turnEndContextOf(fixture, repositoryDirectory), ['J9'], [request], ECHOED_CONTROL_CONTEXT);

    expect(replies.map((reply) => reply.reply.outcome)).toEqual(['done']);
    expect(fixture.board.ticketDocuments().documentOf('004', 'spec')?.session.readyAtNumber).toBe(1);
    expect(fixture.board.incidents()).toEqual([]);
    expect(fixture.board.jobById('J9')?.state).toBe('running');
  });
});

describe('a turn end whose snapshot Customs finds untouched, at the agent\'s ready', () => {
  testWhenGitIsRecorded('V21 refuses the ready and ends the job as a failed run while a file of its step is missing', () => {
    const job     = documentAgentJobFixture('004', 'spec');
    const fixture = sessionFixture(ticketDocumentsFixture('004', [{ kind: 'spec', texts: [SPEC_TEXT.replace('1. The', 'A1. The')] }]), [job], 'draft', true);
    const repositoryDirectory = fixture.rootDirectory;
    untouchedSnapshotFor(fixture);
    const reading = HatchFormatUtil.requestReadingOf(JSON.stringify(HatchFormatUtil.requestOf('R1', { kind: 'ticket-document-agent-ready' })));

    const request = { jobId: 'J9', requestId: 'R1', reading };
    const replies = DocumentAgentSessions.verifyTurnEnds(transactionOf(fixture), turnEndContextOf(fixture, repositoryDirectory), ['J9'], [request], ECHOED_CONTROL_CONTEXT);

    expect(replies.map((reply) => reply.reply.outcome)).toEqual(['refused']);
    expect(fixture.board.ticketDocuments().documentOf('004', 'spec')?.session.readyAtNumber).toBeUndefined();
    expect(fixture.board.jobById('J9')).toBeUndefined();
  });

  testWhenGitIsRecorded('a held ticket refuses the ready as held and keeps the job running, since its record cannot be judged', () => {
    const job     = documentAgentJobFixture('004', 'spec');
    const record  = ticketDocumentsFixture('004', [{ kind: 'spec', texts: [SPEC_TEXT.replace('1. The', 'A1. The')] }]);
    const held    = { ...record, ticketRecordReading: { verdict: 'damaged', problem: { code: 'seal-differs' } } } as const;
    const fixture = sessionFixture(held, [job], 'draft', true);
    const repositoryDirectory = fixture.rootDirectory;
    untouchedSnapshotFor(fixture);
    const reading = HatchFormatUtil.requestReadingOf(JSON.stringify(HatchFormatUtil.requestOf('R1', { kind: 'ticket-document-agent-ready' })));

    const request = { jobId: 'J9', requestId: 'R1', reading };
    const replies = DocumentAgentSessions.verifyTurnEnds(transactionOf(fixture), turnEndContextOf(fixture, repositoryDirectory), ['J9'], [request], ECHOED_CONTROL_CONTEXT);

    expect(replies.map((reply) => reply.reply.outcome)).toEqual(['refused']);
    expect(JSON.stringify(replies[0]?.reply)).toContain('ticket-record-unusable');
    expect(fixture.board.jobById('J9')?.state).toBe('running');
  });
});

describe('a turn end whose snapshot start cannot be read', () => {
  test('opens the unreadable file\'s incident on the job, once, answers no request, and keeps the job running', () => {
    const job     = documentAgentJobFixture('004', 'spec');
    const fixture = sessionFixture(ticketDocumentsFixture('004', [{ kind: 'spec', texts: [SPEC_TEXT] }]), [job]);
    const jobFolder = jobFolderIn(fixture.trackerDirectory, 'J9');
    mkdirSync(jobFolder, { recursive: true });
    writeFileSync(join(jobFolder, 'document-agent-start.json'), 'not JSON');
    const readyText = JSON.stringify(HatchFormatUtil.requestOf('R1', { kind: 'ticket-document-agent-ready' }));
    const request = { jobId: 'J9', requestId: 'R1', reading: HatchFormatUtil.requestReadingOf(readyText) };
    const context = turnEndContextOf(fixture, join(fixture.rootDirectory, 'worktrees'));

    const replies = DocumentAgentSessions.verifyTurnEnds(transactionOf(fixture), context, ['J9', 'J9'], [request], ECHOED_CONTROL_CONTEXT);

    expect(replies).toEqual([]);
    expect(fixture.board.incidents().map((incident) => [incident.kind, incident.jobId, incident.facts['file']])).toEqual([
      ['system-file-unreadable', 'J9', 'jobs/J9/document-agent-start.json'],
    ]);
    expect(fixture.records.some((record) => record.kind === 'ticket-document-snapshot-touched')).toBe(false);
    expect(fixture.board.jobById('J9')?.state).toBe('running');
  });
});

describe('a stopping agent whose session ended', () => {
  testWhenGitIsRecorded('settles only after its last turn\'s requests applied: a proposal on its approved spec, past its step, is refused and it ends', () => {
    const job     = documentAgentJobFixture('004', 'spec', { state: 'stopping' });
    const fixture = sessionFixture(ticketDocumentsFixture('004', [{ kind: 'spec', texts: [SPEC_TEXT], approvals: [1] }]), [job]);
    untouchedSnapshotFor(fixture);
    const proposal = {
      kind:        'ticket-document-agent-propose',
      baseVersion: 1,
      edits:       [{
        fromLine: 1, toLine: 1, originalLines: ['# Basket'], replacementLines: ['# Basket total']
      }],
      summary: 'Name the total'
    };
    const request = { jobId: 'J9', requestId: 'R1', reading: HatchFormatUtil.requestReadingOf(JSON.stringify(HatchFormatUtil.requestOf('R1', proposal as never))) };

    const replies = DocumentAgentSessions.verifyTurnEnds(transactionOf(fixture), turnEndContextOf(fixture, fixture.rootDirectory), ['J9'], [request], ECHOED_CONTROL_CONTEXT);
    DocumentAgentSessions.settleEndedSessions(fixture.board, fixture.trackerDirectory, ['J9'], AT);

    expect(replies.map((reply) => reply.reply.outcome)).toEqual(['refused']);
    expect(fixture.board.ticketDocuments().documentOf('004', 'spec')?.session.proposals).toEqual([]);
    expect(fixture.board.jobById('J9')).toBeUndefined();
  });
});

describe('a turn end whose snapshot fails Customs', () => {
  test('refuses the turn\'s requests, logs it, opens one incident on the ticket and ends the job failed', () => {
    const job     = documentAgentJobFixture('004', 'spec');
    const fixture = sessionFixture(ticketDocumentsFixture('004', [{ kind: 'spec', texts: [SPEC_TEXT] }]), [job]);
    const change = transactionOf(fixture);
    mkdirSync(jobFolderIn(fixture.trackerDirectory, 'J9'), { recursive: true });
    const reading = HatchFormatUtil.requestReadingOf(JSON.stringify(HatchFormatUtil.requestOf('R1', { kind: 'ticket-document-agent-ready' })));
    const request = { jobId: 'J9', requestId: 'R1', reading };
    const context = turnEndContextOf(fixture, join(fixture.rootDirectory, 'worktrees'));

    const replies = DocumentAgentSessions.verifyTurnEnds(change, context, ['J9', 'J9'], [request], ECHOED_CONTROL_CONTEXT);

    const refusal: BoardRefusalDetail = {
      reason: 'document-snapshot-touched', ticketId: '004', document: 'spec', jobId: 'J9', checks: ['V16']
    };
    expect(replies.map((reply) => reply.reply)).toEqual([{
      hatchFormatVersion: 2, requestId: 'R1', outcome: 'refused', status: 'refused', detail: { kind: 'board-refusal', boardRefusal: refusal }
    }]);
    expect(fixture.records.filter((record) => record.kind === 'ticket-document-snapshot-touched')).toEqual([{
      kind: 'ticket-document-snapshot-touched', ticketId: '004', fields: { document: 'spec', jobId: 'J9', checks: ['V16'] }, at: AT
    }]);
    expect(fixture.board.incidents().map((incident) => [incident.kind, incident.ticketIds, incident.jobId])).toEqual([['document-snapshot-touched', ['004'], 'J9']]);
    expect(fixture.board.jobs()).toEqual([]);
  });
});

describe('a document\'s snapshot', () => {
  /** Git's removal as the primitives see it: the folder goes, and each removal is noted. */
  function removalThatSucceeds(removed: string[]): WorktreeRemovalPrimitives {
    return {
      ...REAL_WORKTREE_REMOVAL_PRIMITIVES,
      pause:  () => undefined,
      runGit: (_directory, gitArguments) => {
        const snapshot = gitArguments.at(-1) ?? '';
        removed.push(snapshot);
        rmSync(snapshot, { recursive: true, force: true });
        return { exitCode: 0, standardOutput: '', standardError: '' };
      },
    };
  }

  test('is removed once no agent of the document holds it, a waiting one included, and again after a later agent held it', () => {
    const waiting  = documentAgentJobFixture('004', 'spec', { state: 'awaiting-answer' });
    const fixture  = sessionFixture(ticketDocumentsFixture('004', [{ kind: 'spec', texts: [SPEC_TEXT] }]), [waiting]);
    const context  = { workspace: workspacePathsFor(fixture.rootDirectory), worktreesRoot: join(fixture.rootDirectory, 'worktrees') };
    const snapshot = join(context.worktreesRoot, DOCUMENT_AGENT_SNAPSHOT_FOLDER, '004-spec');
    const removed: string[] = [];
    const logged: string[] = [];
    const tried = new Set<string>();
    const removeUnheld = (): void => DocumentAgentSessions.removeUnheldSnapshots(fixture.board, context, tried, detailsLoggerOf(logged), removalThatSucceeds(removed));
    mkdirSync(snapshot, { recursive: true });

    removeUnheld();
    expect(removed).toEqual([]);

    fixture.board.endJob('J9', { outcome: 'closed' }, AT);
    removeUnheld();
    expect(removed).toEqual([snapshot]);
    expect(existsSync(snapshot)).toBe(false);

    mkdirSync(snapshot, { recursive: true });
    fixture.progress.jobs = [documentAgentJobFixture('004', 'spec', { id: 'J10' })];
    removeUnheld();
    fixture.progress.jobs = [];
    removeUnheld();
    expect(removed).toEqual([snapshot, snapshot]);
    expect(logged).toEqual([]);
  });

  test('is the document\'s own: the spec\'s and the plan\'s agents of one ticket read two, and one goes while the other is held', () => {
    const specAgent = documentAgentJobFixture('004', 'spec', { state: 'awaiting-answer' });
    const planAgent = documentAgentJobFixture('004', 'plan', { id: 'J10' });
    const fixture   = sessionFixture(ticketDocumentsFixture('004', [{ kind: 'spec', texts: [SPEC_TEXT] }]), [specAgent, planAgent]);
    const context   = { workspace: workspacePathsFor(fixture.rootDirectory), worktreesRoot: join(fixture.rootDirectory, 'worktrees') };
    const specSnapshot = DocumentAgentSessions.snapshotDirectoryOf(context.worktreesRoot, specAgent);
    const planSnapshot = DocumentAgentSessions.snapshotDirectoryOf(context.worktreesRoot, planAgent);
    expect(specSnapshot).not.toBe(planSnapshot);
    const removed: string[] = [];
    mkdirSync(specSnapshot, { recursive: true });
    mkdirSync(planSnapshot, { recursive: true });

    fixture.board.endJob('J10', { outcome: 'closed' }, AT);
    DocumentAgentSessions.removeUnheldSnapshots(fixture.board, context, new Set(), () => undefined, removalThatSucceeds(removed));

    expect(removed).toEqual([planSnapshot]);
    expect(existsSync(specSnapshot)).toBe(true);
  });
});

describe('the bound in turns', () => {
  test('stops an agent past its turns before its first delivery, and bounds none once it called a version ready', () => {
    const undelivered = sessionFixture(ticketDocumentsFixture('004', [{ kind: 'spec', texts: [SPEC_TEXT] }]), [documentAgentJobFixture('004', 'spec')]);
    const pastTheBound = {
      jobId: 'J9', instance: 1, results: 0, turns: DEFAULT_TURNS_UNTIL_FIRST_DELIVERY + 1
    };
    DocumentAgentSessions.deliverWhenIdle(undelivered.board, [pastTheBound], undelivered.trackerDirectory, [], AT);
    expect(undelivered.board.jobById('J9')?.state).toBe('stopping');

    const delivered = sessionFixture(ticketDocumentsFixture('004', [{ kind: 'spec', texts: [SPEC_TEXT], readyAtNumber: 1 }]), [documentAgentJobFixture('004', 'spec')]);
    DocumentAgentSessions.deliverWhenIdle(delivered.board, [pastTheBound], delivered.trackerDirectory, [], AT);
    expect(delivered.board.jobById('J9')?.state).toBe('running');
  });

  test('stops an agent past its own step\'s turns, as its job\'s first launch recorded them, not the default', () => {
    const undelivered = sessionFixture(ticketDocumentsFixture('004', [{ kind: 'spec', texts: [SPEC_TEXT] }]), [documentAgentJobFixture('004', 'spec')]);
    SessionBounds.recordSessionBound(jobFolderIn(undelivered.trackerDirectory, 'J9'), 5);
    const withinTheDefault = {
      jobId: 'J9', instance: 1, results: 0, turns: 6
    };
    DocumentAgentSessions.deliverWhenIdle(undelivered.board, [withinTheDefault], undelivered.trackerDirectory, [], AT);
    expect(undelivered.board.jobById('J9')?.state).toBe('stopping');
  });

  test('bounds none once a ready entered the document\'s hook point, also after a hook\'s return took that ready away', () => {
    const enteredAtReady: LogRecord = {
      at: AT, kind: 'hook-point-entered', ticketId: '004', fields: { hookPoint: 'after-the-spec-or-ticket-step', entry: 'document-ready', pipelineVersion: 1 },
    };
    const returned = boardFixture({
      tickets:          [ticketFixture({ id: '004', status: 'draft', title: 'Show the basket total' })],
      ticketDocuments:  [ticketDocumentsFixture('004', [{ kind: 'spec', texts: [SPEC_TEXT] }])],
      storedLogRecords: [enteredAtReady],
    });
    returned.progress.jobs = [documentAgentJobFixture('004', 'spec')];
    const rootDirectory = createScratchDirectory('document-agent-sessions');
    scratchFolders.push(rootDirectory);
    const pastTheBound = {
      jobId: 'J9', instance: 1, results: 0, turns: DEFAULT_TURNS_UNTIL_FIRST_DELIVERY + 1
    };
    DocumentAgentSessions.deliverWhenIdle(returned.board, [pastTheBound], workspacePathsFor(rootDirectory).trackerDirectory, [], AT);
    expect(returned.board.jobById('J9')?.state).toBe('running');
  });

  test('counts the top-level turns of the current instance only, so an agent stopped at its bound takes User\'s next message afresh', () => {
    const entriesOf = (instance: number): EventLogEntry[] => (instance === 1
      ? [{ sequence: 1, origin: 'agent', line: fakeAssistantTurnLine('m1') }, { sequence: 2, origin: 'agent', line: fakeAssistantTurnLine('m2') }]
      : [{ sequence: 1, origin: 'agent', line: fakeAssistantTurnLine('m3') }]);
    const children = { jobFolderOf: (jobId: string) => `/example/jobs/${jobId}`, eventsAfter: (_folder: string, instance: number) => entriesOf(instance) };
    const resumed = documentAgentJobFixture('004', 'spec', { childInstance: 2 });
    expect(DocumentAgentSessions.readingsOf(children as unknown as BoardChildren, fakeAgentAdapter(), [resumed])).toEqual([{
      jobId: 'J9', instance: 2, results: 0, turns: 1
    }]);
  });
});

describe('Compact and Clear', () => {
  test.each([['compact', 'compacted by User'], ['clear', 'cleared by User']] as const)(
    'a %s ends the agent replaced once its session ended, and its mark on the session goes', (freshStart, cause) => {
      const fixture = sessionFixture(ticketDocumentsFixture('004', [{ kind: 'spec', texts: [SPEC_TEXT] }]), [documentAgentJobFixture('004', 'spec')]);
      fixture.board.startDocumentAgentAfresh('004', 'spec', freshStart, AT);
      expect(fixture.board.jobById('J9')?.state).toBe('stopping');
      DocumentAgentSessions.settleEndedSessions(fixture.board, fixture.trackerDirectory, ['J9'], AT);
      expect(fixture.board.jobById('J9')).toBeUndefined();
      expect(fixture.records.findLast((record) => record.kind === 'job-ended')).toMatchObject({ jobId: 'J9', fields: { outcome: 'replaced', cause } });
      expect(fixture.board.ticketDocuments().documentOf('004', 'spec')?.session.freshStart).toBeUndefined();
    }
  );

  test('an agent with no session ends at once; the next agent is given the conversation after a Compact, and none after a Clear', () => {
    const conversationAfter = (freshStart: 'compact' | 'clear'): unknown => {
      const record = structuredClone(SPEC_WITH_MESSAGES);
      const sent = record.sessionRecord.files['spec.md']?.messages[1];
      if (sent !== undefined) Object.assign(sent, { state: 'sent', deliveryNumber: 1 });
      const fixture = sessionFixture(record, []);
      const { job } = fixture.board.launchJob({
        kind: 'document-agent', role: 'spec-agent', ticketIds: ['004'], parentJobId: null, attempt: 1, target: null
      }, AT);
      fixture.board.startDocumentAgentAfresh('004', 'spec', freshStart, AT);
      expect(fixture.board.jobById(job.id)).toBeUndefined();
      return DocumentAgentSessions.documentAgentFactsOf(fixture.board, fixture.trackerDirectory, documentAgentJobFixture('004', 'spec', { id: 'J10' }))?.conversation;
    };
    expect(conversationAfter('clear')).toBeNull();
    expect(conversationAfter('compact')).toEqual([{ from: 'person', text: 'Example comment M2' }]);
  });

  test('an agent that ended with no cause after a Compact gives the next agent no conversation', () => {
    const record = structuredClone(SPEC_WITH_MESSAGES);
    const sent = record.sessionRecord.files['spec.md']?.messages[1];
    if (sent !== undefined) Object.assign(sent, { state: 'sent', deliveryNumber: 1 });
    const fixture = sessionFixture(record, []);
    const launchAgent = (): Readonly<Job> => fixture.board.launchJob({
      kind: 'document-agent', role: 'spec-agent', ticketIds: ['004'], parentJobId: null, attempt: 1, target: null
    }, AT).job;
    launchAgent();
    fixture.board.startDocumentAgentAfresh('004', 'spec', 'compact', AT);
    const stoppedAgent = launchAgent();
    fixture.board.endJob(stoppedAgent.id, { outcome: 'stopped' }, AT);

    const conversation = DocumentAgentSessions.documentAgentFactsOf(fixture.board, fixture.trackerDirectory, documentAgentJobFixture('004', 'spec', { id: 'J10' }))?.conversation;

    expect(conversation).toBeNull();
  });

  test('a Compact after a Clear gives the next agent only the messages and proposals of the agents since the Clear', () => {
    const record = structuredClone(SPEC_WITH_MESSAGES);
    const specSession = record.sessionRecord.files['spec.md'];
    const beforeClear = specSession?.messages[1];
    if (beforeClear !== undefined) Object.assign(beforeClear, { state: 'sent', deliveryNumber: 1 });
    const fixture = sessionFixture(record, []);
    const launchAgent = (): Readonly<Job> => fixture.board.launchJob({
      kind: 'document-agent', role: 'spec-agent', ticketIds: ['004'], parentJobId: null, attempt: 1, target: null
    }, AT).job;
    const clearedAgent = launchAgent();
    fixture.board.startDocumentAgentAfresh('004', 'spec', 'clear', AT);
    const compactedAgent = launchAgent();
    DocumentAgentSessions.noteLaunch(fixture.trackerDirectory, fixture.board, compactedAgent);
    fixture.board.artifactSessions().markMessageSent('004', 'spec.md', 'M3', 2, 2);
    const session = fixture.board.ticketDocuments().documentOf('004', 'spec')?.session;
    session?.proposals.push(
      {
        proposalId: 'P1', jobId: clearedAgent.id, baseNumber: 1, edits: [], summary: 'Before the Clear', state: 'discarded', at: AT
      },
      {
        proposalId: 'P2', jobId: compactedAgent.id, baseNumber: 1, edits: [], summary: 'After the Clear', state: 'discarded', at: AT
      },
    );
    fixture.board.startDocumentAgentAfresh('004', 'spec', 'compact', AT);
    DocumentAgentSessions.settleEndedSessions(fixture.board, fixture.trackerDirectory, [compactedAgent.id], AT);

    const conversation = DocumentAgentSessions.documentAgentFactsOf(fixture.board, fixture.trackerDirectory, documentAgentJobFixture('004', 'spec', { id: 'J10' }))?.conversation;

    expect(conversation).toEqual([{ from: 'person', text: 'Name the total in the Acceptance.' }, { from: 'agent', text: 'After the Clear' }]);
  });

  test('a Compact of one file\'s agent gives the next agent of another file of the same role no conversation', () => {
    const record = structuredClone(SPEC_WITH_MESSAGES);
    const sent = record.sessionRecord.files['spec.md']?.messages[1];
    if (sent !== undefined) Object.assign(sent, { state: 'sent', deliveryNumber: 1 });
    const fixture = sessionFixture(record, []);
    fixture.board.launchJob({
      kind: 'document-agent', role: 'spec-agent', ticketIds: ['004'], parentJobId: null, attempt: 1, target: null, fileName: 'spec.md'
    }, AT);
    fixture.board.startDocumentAgentAfresh('004', 'spec', 'compact', AT);
    const otherFile = documentAgentJobFixture('004', 'spec', { id: 'J10', fileName: 'notes-example.md' });
    expect(fixture.records.findLast((record) => record.kind === 'job-launched')).toMatchObject({ fields: { fileName: 'spec.md' } });
    expect(DocumentAgentSessions.documentAgentFactsOf(fixture.board, fixture.trackerDirectory, otherFile)?.conversation ?? null).toBeNull();
  });
});
