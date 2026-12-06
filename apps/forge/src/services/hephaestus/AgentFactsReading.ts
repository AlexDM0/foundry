/**
 * The facts of the forge's agent a view reads, from the Board, this machine's config and the places installers put programs: the choice,
 * the program it names now, whether that program ran since Hephaestus started, and the tools of the pipeline and of the open setup record.
 */
import { MachineConfigFile }                from '../../adapters/machine-config/MachineConfigFile.ts';
import { BOARD_SETTINGS_FORMAT_VERSION }    from '../../domain/tracker-model/@types/Pipeline.ts';
import type { Board }                       from '../../domain/tracker-model/Board.ts';
import type { AgentAdapter }                from '../../lib/agent-launch/AgentAdapter.ts';
import type { PlatformPorts }               from '../../lib/platform-ports/PlatformPortsFor.ts';
import type { AgentFacts }                  from '../../shared/@types/AgentFacts.ts';
import type { AgentProgramCheck }           from '../../shared/@types/AgentProgramCheck.ts';
import { AgentPrograms }                    from '../control/AgentPrograms.ts';
import { AgentTools, type ToolNamingSteps } from '../control/AgentTools.ts';
import { agentToolForbiddenRootsOf }        from '../tracker/RegisteredRepositoryRoots.ts';
import { COMING_AGENT_VENDORS }             from './constants/ComingAgentVendors.ts';

export interface AgentFactsSource {
  board:         Pick<Board, 'agentOfForge' | 'appliedPipeline' | 'pipelineSetup' | 'pipelineSetupDraft' | 'boardSettings'>;
  adapter:       AgentAdapter;
  platformPorts: PlatformPorts;
  homeDirectory: string;
  monitorFolder: string;
  /** The forge's tracker folder, whose repository and worktrees no tool may lie in. */
  rootDirectory: string;
  /** The newest run of a program this Hephaestus made, `null` for one it has not run yet; absent outside Hephaestus, where none runs. */
  checkOf?:      (programPath: string) => AgentProgramCheck | null;
}

/** A choice that names no program never runs, so it needs no run to say so. */
function checkOfChoice(source: AgentFactsSource, programPath: string | null): AgentProgramCheck | null {
  const choice = source.board.agentOfForge();
  if (choice === null) return null;
  if (choice.vendor !== source.adapter.vendor) return { verdict: 'does-not-run', programPath, cause: 'other-vendor' };
  if (programPath === null) return { verdict: 'does-not-run', programPath: null, cause: 'no-machine-program' };
  return source.checkOf?.(programPath) ?? null;
}

function agentFactsOf(source: AgentFactsSource): AgentFacts {
  const {
    board, adapter, platformPorts, homeDirectory
  } = source;
  const choice = board.agentOfForge();
  const vendor = choice?.vendor ?? adapter.vendor;
  const machineProgramPath = MachineConfigFile.programPathOf(MachineConfigFile.read(source.monitorFolder), vendor);
  const programPath = choice === null ? null : AgentPrograms.chosenPathOf(choice.program, machineProgramPath);
  const { executableResolver, programFolders } = platformPorts;
  const toolPlaces = AgentTools.toolPlacesOf(platformPorts, homeDirectory, agentToolForbiddenRootsOf(source.rootDirectory, source.monitorFolder));
  const pipeline = board.appliedPipeline();
  const namingSteps = pipeline === null ? null : AgentTools.toolNamingStepsOf(pipeline);
  const setup = board.pipelineSetup();
  return {
    vendors: [
      {
        vendor: adapter.vendor, displayName: adapter.displayName, supported: true, billingOptions: adapter.billingOptions
      },
      ...COMING_AGENT_VENDORS.filter((coming) => coming.vendor !== adapter.vendor).map((coming) => ({ ...coming, supported: false, billingOptions: [] })),
    ],
    agentName:   adapter.displayName,
    choice,
    machineProgramPath,
    programPath,
    check:       checkOfChoice(source, programPath),
    places:      vendor === adapter.vendor ? AgentPrograms.placesOf(adapter, programFolders, homeDirectory, executableResolver) : [],
    toolsListed: pipeline?.boardSettings.tools !== undefined,
    tools:       AgentTools.toolFactsOf(namingSteps, toolPlaces),
    setupTools:  setup === null ? [] : AgentTools.toolFactsOf(setupNamingStepsOf(board) ?? namingSteps, toolPlaces),
  };
}

/** The setup's draft as its runs would execute it, with the board settings' tools; `null` while no setup's draft can be read. */
function setupNamingStepsOf(board: AgentFactsSource['board']): ToolNamingSteps | null {
  const draft = board.pipelineSetupDraft();
  if (draft === null) return null;
  return AgentTools.toolNamingStepsOf({ definition: draft.definition, boardSettings: board.boardSettings() ?? { formatVersion: BOARD_SETTINGS_FORMAT_VERSION } });
}

export const AgentFactsReading = Object.freeze({ agentFactsOf });
