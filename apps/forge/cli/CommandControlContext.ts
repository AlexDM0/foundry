/**
 * The control contexts commands apply with: setup messages in this agent adapter's names, the board's documents on the main line, forge's
 * installed defaults a copy is made from, the adapter's billing ways with their keys' presence and a track-merge ticket's words. The
 * command line reads the live Hephaestus from the newest lock; inside Hephaestus no other Hephaestus owns the board.
 */
import type { AgentAdapter }                   from '../src/lib/agent-launch/AgentAdapter.ts';
import { AgentBillingUtil }                    from '../src/lib/agent-launch/utils/AgentBillingUtil.ts';
import type { PlatformPorts }                  from '../src/lib/platform-ports/PlatformPortsFor.ts';
import { hephaestusFilesIn }                   from '../src/services/hephaestus/HephaestusFiles.ts';
import { HephaestusLock }                      from '../src/services/hephaestus/HephaestusLock.ts';
import { InstructionFiles }                    from '../src/services/hephaestus/InstructionFiles.ts';
import { mainLineOf }                          from '../src/services/lifecycle/MergeTargets.ts';
import type { ControlContext, LiveHephaestus } from '../src/shared/@types/ControlContext.ts';
import { agentVariableIsSet }                  from '../src/shared/Environment.ts';
import { agentAdapterOfThisProcess }           from './CommandContext.ts';
import { PipelineAgentWording }                from './PipelineAgentWording.ts';
import { TRACK_MERGE_TICKET_WORDS }            from './TrackMergeTicketWords.ts';

function controlContextWith(liveHephaestusOf: ControlContext['liveHephaestusOf'], agentAdapter: AgentAdapter): ControlContext {
  return Object.freeze<ControlContext>({
    setupMessageWordingOf: (message) => PipelineAgentWording.setupMessageWordingOf(message, agentAdapterOfThisProcess().promptFills),
    mainConstitutionOf:    (rootDirectory: string) => InstructionFiles.mainConstitutionOf(rootDirectory, mainLineOf(rootDirectory)),
    mainBoardDocumentOf:   (rootDirectory: string, documentPath: string) => InstructionFiles.mainConstitutionOf(rootDirectory, mainLineOf(rootDirectory), documentPath),
    defaultInstructionsOf: (rootDirectory, agentStep) => {
      const reading = InstructionFiles.defaultInstructionsReadingOf(rootDirectory, agentStep);
      return reading.verdict === 'read' ? { agentStep, markdown: reading.markdown, contentHash: reading.contentHash } : null;
    },
    liveHephaestusOf,
    offeredBillingModesOf: (vendor: string) => AgentBillingUtil.offeredModesOf(agentAdapter, vendor),
    billingKeyReadingOf:   (agent, billing) => {
      const keyVariableName = agent.vendor === agentAdapter.vendor ? AgentBillingUtil.keyVariableNameOf(agentAdapter.billingOptions, billing.mode) : null;
      return keyVariableName === null ? null : { keyVariableName, isSet: agentVariableIsSet(keyVariableName) };
    },
    trackMergeTicketWording: TRACK_MERGE_TICKET_WORDS,
  });
}

function liveHephaestusFromTheNewestHephaestusLock(platformPorts: PlatformPorts, dataFolder: string): LiveHephaestus | null {
  const { hephaestusDirectory } = hephaestusFilesIn(dataFolder);
  const newestLock           = HephaestusLock.newestOf(platformPorts, hephaestusDirectory);
  if (newestLock.verdict !== 'live') return null;
  return { url: newestLock.record.url, hephaestusLockFilePath: HephaestusLock.filePathFor(hephaestusDirectory, newestLock.generation) };
}

/** The command line's context, outside any Hephaestus. */
export function commandControlContextOf(platformPorts: PlatformPorts, agentAdapter: AgentAdapter): ControlContext {
  return controlContextWith((dataFolder) => liveHephaestusFromTheNewestHephaestusLock(platformPorts, dataFolder), agentAdapter);
}

/** The context of the command endpoint and Hephaestus's own writes, which apply in the live Hephaestus's hold. */
export function insideHephaestusControlContextOf(agentAdapter: AgentAdapter): ControlContext {
  return controlContextWith(() => null, agentAdapter);
}
