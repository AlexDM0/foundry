/**
 * The research step's model, pure: what the agent found as layers of rows, each finding's verdict and needs, and the corrections User sent
 * that wait for the agent to record the finding again. The research runs nothing: no finding offers to run a script.
 */
import { PAGE_CONTRACT_VERSIONS }                                        from '../../../../../src/shared/constants/PageContractVersions.ts';
import type { BoardJobNotLaunchedDocument }                              from '../../../../@types/board/BoardAgentDocuments.ts';
import type { BoardCommandDocument }                                     from '../../../../@types/board/BoardCommandDocument.ts';
import type { BoardJobDocument }                                         from '../../../../@types/board/BoardJobDocuments.ts';
import type { BoardPipelineSetupDocument, BoardResearchFindingDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import type { BoardFindingTopic, BoardGateCandidacy, BoardSetupStep }    from '../../../../@types/board/BoardVocabulary.ts';
import type { PanelStatus }                                              from '../PipelinePanel.tsx';
import { NOT_LAUNCHED_PANEL_STATUS, type AgentSessionState }             from '../agent-panel/AgentSessionModel.ts';

/** The step's question, the page title of Research. */
export const RESEARCH_QUESTION = 'Did the agent read your repository right?';

/** The layers in the order the list folds them, the scripts first open; forge records no layout until its apps and packages have a step. */
const LAYER_TOPICS: readonly BoardFindingTopic[] = ['stack', 'scripts', 'conventions', 'continuous-integration', 'note'];

const LAYER_TITLES: Readonly<Record<BoardFindingTopic, string>> = {
  'stack':                  'Stack',
  'scripts':                'Scripts',
  'conventions':            'Conventions',
  'continuous-integration': 'Continuous integration',
  'note':                   'Notes',
};

const VERDICT_TEXTS: Readonly<Record<BoardGateCandidacy, string>> = {
  'gate':       'Can be a gate',
  'not-a-gate': 'Not a gate',
  'unsure':     'Unsure',
};

/** How many of a layer's names its one-line summary names before "and N more". */
const SUMMARY_NAME_COUNT = 3;

export type ResearchState = 'researching' | 'ready' | 'not-launched' | 'stopped';

/** One finding as its row: its name and meaning, where it came from, a script's verdict and needs, and whether a correction waits on it. */
export interface FindingRow {
  readonly findingId:  string;
  readonly name:       string;
  readonly meaning:    string | null;
  readonly command:    string | null;
  readonly file:       string | null;
  readonly verdict:    string | null;
  readonly needs:      readonly string[];
  readonly rechecking: boolean;
}

export interface ResearchLayer {
  readonly topic:   BoardFindingTopic;
  readonly title:   string;
  readonly count:   number;
  readonly summary: string;
  readonly rows:    readonly FindingRow[];
}

/** What a correction is about: the finding, and the chip the composer shows. */
export interface FindingSubject {
  readonly findingId: string;
  readonly name:      string;
  readonly chipText:  string;
}

/** A script is a row of the scripts layer whatever topic it was filed under. */
function layerTopicOf(finding: BoardResearchFindingDocument): BoardFindingTopic {
  return finding.script === null ? finding.topic : 'scripts';
}

function rowOf(finding: BoardResearchFindingDocument, recheckingFindingIds: ReadonlySet<string>): FindingRow {
  const { script } = finding;
  return {
    findingId:  finding.findingId,
    name:       script?.name ?? finding.label,
    meaning:    script?.meaning ?? finding.value,
    command:    script?.run ?? null,
    file:       finding.sourcePaths[0] ?? null,
    verdict:    script === null ? null : VERDICT_TEXTS[script.gateCandidate],
    needs:      (script?.needs ?? []).map((need) => `Needs ${need}`),
    rechecking: finding.needsRecheck || recheckingFindingIds.has(finding.findingId),
  };
}

/** "TypeScript, Bun and React", "a, b, c and 2 more", or "None found". */
function summaryOf(rows: readonly FindingRow[]): string {
  if (rows.length === 0) return 'None found';
  const names = rows.map((row) => row.name);
  if (names.length > SUMMARY_NAME_COUNT) return `${names.slice(0, SUMMARY_NAME_COUNT).join(', ')} and ${String(names.length - SUMMARY_NAME_COUNT)} more`;
  if (names.length === 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1) ?? ''}`;
}

/**
 * Every layer in order with its rows; while the agent still reads, only the layers it found something in, so the list grows as it reads.
 * A finding a correction was sent about is rechecked until forge records it again.
 */
function layersOf(findings: readonly BoardResearchFindingDocument[], recheckingFindingIds: ReadonlySet<string>, researching: boolean): ResearchLayer[] {
  return LAYER_TOPICS.flatMap((topic) => {
    const rows = findings.filter((finding) => layerTopicOf(finding) === topic).map((finding) => rowOf(finding, recheckingFindingIds));
    if (researching && rows.length === 0) return [];
    return [{
      topic, title: LAYER_TITLES[topic], count: rows.length, summary: summaryOf(rows), rows,
    }];
  });
}

/** "About e2e": the chip "Not right" puts in the composer. */
function subjectOf(row: Pick<FindingRow, 'findingId' | 'name'>): FindingSubject {
  return { findingId: row.findingId, name: row.name, chipText: `About ${row.name}` };
}

/** A finding's content as recorded, so a correction ends once forge records the finding again. */
function findingContentOf(finding: BoardResearchFindingDocument): string {
  return JSON.stringify([finding.label, finding.value, finding.sourcePaths, finding.script]);
}

/** The corrections still waiting: each sent about a finding whose content is what it was when the correction was sent. */
function correctionsStillOpenOf(sentContents: ReadonlyMap<string, string>, findings: readonly BoardResearchFindingDocument[]): ReadonlySet<string> {
  return new Set(findings
    .filter((finding) => sentContents.get(finding.findingId) === findingContentOf(finding))
    .map((finding) => finding.findingId));
}

function researchStateOf(setup: BoardPipelineSetupDocument, sessionState: AgentSessionState): ResearchState {
  if (sessionState === 'stopped' || sessionState === 'not-launched') return sessionState;
  return setup.record.readyToContinue.includes('research') ? 'ready' : 'researching';
}

/** The step Continue opens. */
const CONTINUE_STEP: BoardSetupStep = 'constitution';

const PANEL_STATUSES: Readonly<Record<ResearchState, PanelStatus>> = {
  'researching':  { tone: 'working', text: 'Researching' },
  'ready':        { tone: 'ready', text: 'Research done' },
  'not-launched': NOT_LAUNCHED_PANEL_STATUS,
  'stopped':      { tone: 'idle', text: 'Stopped' },
};

/** Why the pipeline agent's job stands not launched, as forge words it; `null` while it launched or no job stands. */
function notLaunchedOf(setup: BoardPipelineSetupDocument, jobs: readonly Pick<BoardJobDocument, 'id' | 'notLaunched'>[]): BoardJobNotLaunchedDocument | null {
  return jobs.find((job) => job.id === setup.record.agentJobId)?.notLaunched ?? null;
}

/** The panel head's dot and word: "Researching", or "Not launched" while forge refused its launch. */
function panelStatusOf(state: ResearchState): PanelStatus {
  return PANEL_STATUSES[state];
}

/** `null` while forge holds Continue: the agent still reads, a question is open, or the agent stopped. */
function continueCommandOf(setup: BoardPipelineSetupDocument): BoardCommandDocument | null {
  if (setup.continueHold !== null) return null;
  return {
    boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'pipeline-setup-step', setupId: setup.record.setupId, step: 'research', move: 'continue'
  };
}

function continueHasAttention(setup: BoardPipelineSetupDocument): boolean {
  return setup.record.readyToContinue.includes('research');
}

/** `null` once the agent stopped or never started: there is nothing to stop. */
function stopCommandOf(setup: BoardPipelineSetupDocument): BoardCommandDocument | null {
  const { agentJobId } = setup.record;
  if (agentJobId === null || setup.agentJobState === null) return null;
  return {
    boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'job-stop', jobId: agentJobId, mode: 'stop'
  };
}

export const ResearchStepModel = Object.freeze({
  layersOf,
  subjectOf,
  findingContentOf,
  correctionsStillOpenOf,
  researchStateOf,
  CONTINUE_STEP,
  panelStatusOf,
  notLaunchedOf,
  continueCommandOf,
  continueHasAttention,
  stopCommandOf,
});
