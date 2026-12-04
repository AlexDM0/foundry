/**
 * A board whose applied version holds real hooks, for the specs of hook runs: the hooks of each hook point as the spec gives them, a pass of
 * the Playbook, and a restart from what the holds stored. Test-only: nothing that ships may import a `testing/` folder.
 */
import { boardWithAppliedVersions }              from '../../../testing/AppliedPipelineBoard.ts';
import { pipelineVersionFixture, ticketFixture } from '../../../testing/BoardFixtures.ts';
import type { HandedOverCode, HookPointName }    from '../@types/HookPoint.ts';
import type { Job, JobEnding }                   from '../@types/Job.ts';
import type { LogRecord }                        from '../@types/LogRecord.ts';
import type {
  AgentHook,
  Hook,
  HookId,
  PipelineVersionRecord,
  ScriptHook
} from '../@types/Pipeline.ts';
import type { PlaybookStep }                    from '../@types/PlaybookStep.ts';
import type { Ticket, TicketFrontmatter }       from '../@types/Ticket.ts';
import type { TicketRecordReading }             from '../@types/TicketRecord.ts';
import type { Board }                           from '../Board.ts';
import type { ReturnedHookWork }                from '../HookRuns.ts';
import { PipelineDefinitionUtil }               from '../utils/PipelineDefinitionUtil.ts';
import { FIXTURE_LIMITS, FIXTURE_OBSERVATIONS } from './LifecycleFixtures.ts';

export const HOOK_RUN_AT = '2026-12-04T11:00:00+01:00';

/** The log of a ticket whose first build ended built, whose builder a return resumes. */
export const BUILT_ONCE: readonly LogRecord[] = [
  {
    at:     HOOK_RUN_AT,
    kind:   'job-launched',
    jobId:  'J100',
    fields: {
      kind: 'build', role: 'builder', ticketIds: ['001'], attempt: 1, target: 'main', parentJobId: null
    },
  },
  {
    at: HOOK_RUN_AT, kind: 'job-ended', jobId: 'J100', fields: { outcome: 'built', deniedPermissions: [] }
  },
];

const WORLD_WORDING = {
  questions: [{
    question:    'Carry on?',
    header:      'Carry on',
    multiSelect: false,
    options:     [{ label: 'Yes', description: 'Carry on', isRecommended: false }, { label: 'No', description: 'Wait', isRecommended: false }],
  }],
  context: 'Example context',
};

export const HANDED_OVER_COMMIT = 'c0ffee0123456789abcdef0123456789abcdef01';

export const LATER_COMMIT = 'beef000123456789abcdef0123456789abcdef02';

export function handedOverAt(commit: string): HandedOverCode {
  return { commit, tree: 'e'.repeat(40), target: 'main' };
}

export function scriptHookOf(hookId: HookId, overrides: Partial<Omit<ScriptHook, 'hookId' | 'workDoneBy'>> = {}): ScriptHook {
  const fields = PipelineDefinitionUtil.newHookFieldsOf('script', `Example script ${hookId}`);
  if (fields.workDoneBy !== 'script') throw new Error('a new script hook is done by a script');
  return {
    hookId, ...fields, command: 'scripts/example-check.sh', ...overrides
  };
}

export function agentHookOf(hookId: HookId, overrides: Partial<Omit<AgentHook, 'hookId' | 'workDoneBy'>> = {}): AgentHook {
  const fields = PipelineDefinitionUtil.newHookFieldsOf('agent', `Example agent ${hookId}`);
  if (fields.workDoneBy !== 'agent') throw new Error('a new agent hook is done by an agent');
  return { hookId, ...fields, ...overrides };
}

/** Version 1 holding the hooks the spec places, each hook point's in the order given; the review phase on when asked, and User approving the code. */
export function versionWithHooks(hookPoints: Partial<Record<HookPointName, Hook[]>>, reviewIsOn = false): PipelineVersionRecord {
  const placed = Object.values(hookPoints).flat();
  const version = pipelineVersionFixture({ identifiersIssued: { hooks: placed.length, gates: 2, prepareSteps: 1 } });
  for (const [hookPoint, hooks] of Object.entries(hookPoints) as [HookPointName, Hook[]][]) version.definition.hookPoints[hookPoint] = hooks;
  version.definition.reviewPhase.enabled = reviewIsOn;
  version.definition.mergePhase.codeApprover = 'you-approve-the-code';
  return version;
}

export interface HookRunWorld {
  board:   Board;
  /** Everything the holds logged, in order. */
  records: LogRecord[];
  tickets: Ticket[];
  jobs:    () => readonly Readonly<Job>[];
  /** One pass of the Playbook; a returned work's message names the hook and its findings. */
  follow:  () => readonly PlaybookStep[];
  /** Ends the ticket's live hook job as its run would. */
  endRun:  (ending: JobEnding) => string;
  /** A fresh Board from what the holds stored, as Hephaestus starts again. */
  restart: () => HookRunWorld;
}

export interface HookRunWorldContents {
  version:               PipelineVersionRecord;
  ticket:                Partial<TicketFrontmatter>;
  ticketRecordReadings?: ReadonlyMap<string, TicketRecordReading>;
  storedLogRecords?:     LogRecord[];
  jobs?:                 Job[];
}

export function returnedWorkMessageOf(returned: ReturnedHookWork): string {
  return `${returned.hookName} said no: ${returned.findings.join('; ')}`;
}

export function hookRunWorldOf(contents: HookRunWorldContents): HookRunWorld {
  const tickets = [ticketFixture({ id: '001', pipelineVersion: 1, ...contents.ticket })];
  const applied = boardWithAppliedVersions([contents.version], {
    tickets,
    ...(contents.ticketRecordReadings === undefined ? {} : { ticketRecordReadings: contents.ticketRecordReadings }),
    ...(contents.storedLogRecords === undefined ? {} : { storedLogRecords: contents.storedLogRecords }),
    ...(contents.jobs === undefined ? {} : { jobs: contents.jobs }),
  });
  const { board, records, progress } = applied;
  progress.hephaestusState = 'running';
  const world: HookRunWorld = {
    board,
    records,
    tickets,
    jobs:   () => board.jobs(),
    follow: () => board.followPlaybook({ ...FIXTURE_LIMITS, now: HOOK_RUN_AT }, FIXTURE_OBSERVATIONS, () => WORLD_WORDING, returnedWorkMessageOf)
      .steps,
    endRun: (ending) => {
      const run = board.jobs().find((job) => job.hookId !== undefined);
      if (run === undefined) throw new Error('no hook run is live');
      board.endJob(run.id, ending, HOOK_RUN_AT);
      return run.id;
    },
    restart: () => hookRunWorldOf({
      ...contents,
      ticket:           structuredClone(tickets[0]?.frontmatter ?? {}),
      storedLogRecords: [...contents.storedLogRecords ?? [], ...records],
      jobs:             structuredClone([...progress.jobs ?? []]),
    }),
  };
  return world;
}
