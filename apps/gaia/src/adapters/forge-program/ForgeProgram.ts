/**
 * Runs the forge program for what no Hephaestus API can do: one verb in the forge's root, through process-run, answered as a verdict. The
 * program is the registry's `program` for the forge, else the one Gaia knows: its settings' choice, or the forge beside it (`docs/architecture.md`,
 * "A command, from button to forge"). A registered program that is gone, as after forge renamed its entry file, gives way to the known one.
 */
import type { ProcessRun } from '../../lib/process-run/ProcessRun.ts';
import type {
  ForgeInitAnswer,
  ForgeMachineLimitAnswer,
  ForgeProgramVerdict,
  ForgeStartAnswer,
  ForgeStopAnswer,
  ForgeUpdateAnswer,
  ForgeVersionAnswer,
} from './@types/ForgeProgramAnswer.ts';
import { ForgeAnswerMapUtil, type DoneAnswerMapper } from './utils/ForgeAnswerMapUtil.ts';

/** The forge a verb runs for: its root, and the program the registry names for it, `null` when it names none. */
export interface ForgeProgramTarget {
  readonly root:    string;
  readonly program: string | null;
}

export interface ForgeProgramOptions {
  readonly processRun:       ProcessRun;
  /** Read at each run, so a program chosen in the settings counts from the next verb on. */
  readonly knownProgramPath: () => string | null;
}

export interface ForgeProgram {
  readonly start:           (forge: ForgeProgramTarget) => Promise<ForgeProgramVerdict<ForgeStartAnswer>>;
  readonly stop:            (forge: ForgeProgramTarget) => Promise<ForgeProgramVerdict<ForgeStopAnswer>>;
  /** Registers the repository at `forge.root` as a forge named `project`. */
  readonly init:            (forge: ForgeProgramTarget, project: string) => Promise<ForgeProgramVerdict<ForgeInitAnswer>>;
  readonly update:          (forge: ForgeProgramTarget) => Promise<ForgeProgramVerdict<ForgeUpdateAnswer>>;
  readonly version:         (forge: ForgeProgramTarget) => Promise<ForgeProgramVerdict<ForgeVersionAnswer>>;
  readonly machineLimitSet: (forge: ForgeProgramTarget, agentLimit: number) => Promise<ForgeProgramVerdict<ForgeMachineLimitAnswer>>;
}

/** `forge start` returns only when the new Hephaestus's API answers. */
const FORGE_START_TIMEOUT_MILLISECONDS = 120_000;
/** `forge update` may restart Hephaestus on the new code before it answers. */
const FORGE_UPDATE_TIMEOUT_MILLISECONDS = 300_000;
const FORGE_VERB_TIMEOUT_MILLISECONDS = 60_000;
const JSON_FLAG = '--json';

export function createForgeProgram(options: ForgeProgramOptions): ForgeProgram {
  async function runProgram<Answer>(
    program: string,
    forge: ForgeProgramTarget,
    programArguments: readonly string[],
    timeoutMilliseconds: number,
    doneAnswerOf: DoneAnswerMapper<Answer>,
  ): Promise<ForgeProgramVerdict<Answer>> {
    const answer = await options.processRun.run({
      program,
      programArguments,
      workingDirectory: forge.root,
      timeoutMilliseconds,
    });
    return ForgeAnswerMapUtil.verdictOfRun(answer, { program, root: forge.root }, doneAnswerOf);
  }

  async function run<Answer>(
    forge: ForgeProgramTarget,
    programArguments: readonly string[],
    timeoutMilliseconds: number,
    doneAnswerOf: DoneAnswerMapper<Answer>,
  ): Promise<ForgeProgramVerdict<Answer>> {
    const knownProgram = options.knownProgramPath();
    const program = forge.program ?? knownProgram;
    if (program === null) return { verdict: 'program-not-found', program: null };
    const verdict = await runProgram(program, forge, programArguments, timeoutMilliseconds, doneAnswerOf);
    const knownProgramMayStandIn = verdict.verdict === 'program-not-found' && knownProgram !== null && knownProgram !== program;
    return knownProgramMayStandIn ? runProgram(knownProgram, forge, programArguments, timeoutMilliseconds, doneAnswerOf) : verdict;
  }

  return {
    start:           (forge) => run(forge, ['start', JSON_FLAG], FORGE_START_TIMEOUT_MILLISECONDS, ForgeAnswerMapUtil.startAnswerOf),
    stop:            (forge) => run(forge, ['stop', JSON_FLAG], FORGE_VERB_TIMEOUT_MILLISECONDS, ForgeAnswerMapUtil.stopAnswerOf),
    init:            (forge, project) => run(forge, ['init', '--project', project, JSON_FLAG], FORGE_VERB_TIMEOUT_MILLISECONDS, ForgeAnswerMapUtil.initAnswerOf),
    update:          (forge) => run(forge, ['update', JSON_FLAG], FORGE_UPDATE_TIMEOUT_MILLISECONDS, ForgeAnswerMapUtil.updateAnswerOf),
    version:         (forge) => run(forge, ['version', JSON_FLAG], FORGE_VERB_TIMEOUT_MILLISECONDS, ForgeAnswerMapUtil.versionAnswerOf),
    machineLimitSet: (forge, agentLimit) => {
      return run(forge, ['machine', 'limit', String(agentLimit), JSON_FLAG], FORGE_VERB_TIMEOUT_MILLISECONDS, ForgeAnswerMapUtil.machineLimitAnswerOf);
    },
  };
}
