/**
 * The constitution step's model, pure. The same step edits an applied pipeline's constitution at `pipeline/edit/constitution`, with the way back to
 * the flow in place of Back and Continue.
 */
import { PAGE_CONTRACT_VERSIONS }    from '../../../../../src/shared/constants/PageContractVersions.ts';
import type { BoardCommandDocument } from '../../../../@types/board/BoardCommandDocument.ts';
import type {
  BoardConstitutionDraftDocument,
  BoardConstitutionOutlineDocument,
  BoardConstitutionSourcesDocument,
  BoardPipelineSetupDocument
} from '../../../../@types/board/BoardPipelineDocuments.ts';
import type { BoardPipelineAgentRole, BoardSetupMode }       from '../../../../@types/board/BoardVocabulary.ts';
import { CountTextUtil }                                     from '../../../../shared/utils/CountTextUtil.ts';
import type { PanelStatus }                                  from '../PipelinePanel.tsx';
import { NOT_LAUNCHED_PANEL_STATUS, type AgentSessionState } from '../agent-panel/AgentSessionModel.ts';

export type ConstitutionStepMode = 'setup' | 'update';

export type ConstitutionAgentState = 'drafting' | 'ready' | 'not-launched' | 'not-running';

/** The roles' words as READ BY names them; both re-reviewers read as one Re-review. */
const READER_LABELS: Readonly<Record<BoardPipelineAgentRole, string>> = {
  productOwner:       'Ticket creation',
  specAgent:          'Spec',
  planAgent:          'Plan',
  builder:            'Builder',
  reviewer:           'Review',
  reReviewer:         'Re-review',
  conflictReReviewer: 'Re-review',
  pipelineAgent:      'Pipeline agent',
  assistant:          'Assistant',
};

export type SourceChoiceKey = keyof BoardConstitutionSourcesDocument;

export interface SourceChoice {
  readonly key:   SourceChoiceKey;
  readonly label: string;
  readonly note:  string | null;
  /** The source's name in mono, as a file name. */
  readonly mono:  boolean;
}

/** The SOURCES block in the order drawn. */
export const SOURCE_CHOICES: readonly SourceChoice[] = [
  {
    key: 'contributing', label: 'CONTRIBUTING.md', note: 'also listed as is', mono: true,
  },
  {
    key: 'research', label: 'The research findings', note: null, mono: false,
  },
  {
    key: 'installedDefault', label: 'The installed default', note: 'the generic rules', mono: false,
  },
];

const EMPTY_SOURCES: BoardConstitutionSourcesDocument = { contributing: false, research: false, installedDefault: false };

/** An `update` or `advise` record edits an applied pipeline's constitution; only a first setup walks the steps. */
function stepModeOf(recordMode: BoardSetupMode): ConstitutionStepMode {
  return recordMode === 'setup' ? 'setup' : 'update';
}

/**
 * Drafting while the agent runs and has not said the constitution is ready; not launched while forge refused its launch; with no agent job
 * on the board, not running.
 */
function agentStateOf(setup: BoardPipelineSetupDocument, sessionState: AgentSessionState): ConstitutionAgentState {
  if (sessionState === 'not-launched') return 'not-launched';
  if (sessionState === 'stopped') return 'not-running';
  return setup.record.readyToContinue.includes('constitution') ? 'ready' : 'drafting';
}

const STATUS_LINES: Readonly<Record<ConstitutionAgentState, string>> = {
  'drafting':     'Pipeline agent · drafting from the research',
  'ready':        'Pipeline agent · draft ready',
  'not-launched': 'Pipeline agent · not launched',
  'not-running':  'Pipeline agent · not running',
};

function statusLineOf(agentState: ConstitutionAgentState): string {
  return STATUS_LINES[agentState];
}

const PANEL_STATUSES: Readonly<Record<ConstitutionAgentState, PanelStatus>> = {
  'drafting':     { tone: 'working', text: 'Drafting' },
  'ready':        { tone: 'ready', text: 'Draft ready' },
  'not-launched': NOT_LAUNCHED_PANEL_STATUS,
  'not-running':  { tone: 'idle', text: 'Not running' },
};

/** The panel head's dot and word: "Drafting". */
function panelStatusOf(agentState: ConstitutionAgentState): PanelStatus {
  return PANEL_STATUSES[agentState];
}

/** Builder, Review, Re-review: each word once, in the order the facts list the roles. */
function readerLabelsOf(roles: readonly BoardPipelineAgentRole[]): string[] {
  return [...new Set(roles.map((role) => READER_LABELS[role]))];
}

/** "4 sections · 9 rules"; `null` with no constitution yet. */
function outlineTextOf(outline: BoardConstitutionOutlineDocument | null): string | null {
  if (outline === null) return null;
  const sections = CountTextUtil.countedPhrase(outline.sectionCount, 'section', 'sections');
  const rules = CountTextUtil.countedPhrase(outline.ruleCount, 'rule', 'rules');
  return `${sections} · ${rules}`;
}

function footerNoteOf(mode: ConstitutionStepMode): string {
  return mode === 'setup'
    ? 'Builder and reviewers get it from the first build on.'
    : 'Builder and reviewers read it from main once Apply commits it.';
}

/** The text and the revision the editor starts from: an empty document at revision 0 before the agent's first draft. */
function versionOf(constitution: BoardConstitutionDraftDocument | null): { markdown: string; revision: number } {
  return constitution === null ? { markdown: '', revision: 0 } : { markdown: constitution.markdown, revision: constitution.revision };
}

function sourcesOf(constitution: BoardConstitutionDraftDocument | null): BoardConstitutionSourcesDocument {
  return constitution?.draftedFrom ?? EMPTY_SOURCES;
}

/** A tick sends every SOURCES choice with the one flipped, at the facts' revision; it never carries the markdown. */
function sourcesCommandOf(setup: BoardPipelineSetupDocument, key: SourceChoiceKey): BoardCommandDocument {
  const { constitution } = setup.record;
  const sources = sourcesOf(constitution);
  return {
    boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand,
    kind:                'pipeline-constitution-edit',
    setupId:             setup.record.setupId,
    revision:            versionOf(constitution).revision,
    markdown:            null,
    draftedFrom:         { ...sources, [key]: !sources[key] },
  };
}

function continueCommandOf(setup: BoardPipelineSetupDocument): BoardCommandDocument {
  return {
    boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'pipeline-setup-step', setupId: setup.record.setupId, step: 'constitution', move: 'continue'
  };
}

function continueHasAttention(setup: BoardPipelineSetupDocument): boolean {
  return setup.record.readyToContinue.includes('constitution');
}

export const ConstitutionStepModel = Object.freeze({
  stepModeOf,
  agentStateOf,
  statusLineOf,
  panelStatusOf,
  readerLabelsOf,
  outlineTextOf,
  footerNoteOf,
  versionOf,
  sourcesOf,
  sourcesCommandOf,
  continueCommandOf,
  continueHasAttention,
});
