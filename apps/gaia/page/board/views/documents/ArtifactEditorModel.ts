/**
 * A ticket's markdown artifact in the editor, pure: which file a route opens, the file as the editor holds it, and its bar: the version,
 * its state, the toggle of the changes since the version signed off with the notice it shows, and the one sign-off. A file changes only
 * at its step; before it or past it the file opens read only.
 */
import type { BoardCommandDocument } from '../../../@types/board/BoardCommandDocument.ts';
import type {
  BoardApprovalStepDocument,
  BoardPipelineRecordDefinitionDocument,
  BoardShowMeDocument,
  BoardStepKeyDocument
} from '../../../@types/board/BoardPipelineRecordDocuments.ts';
import type {
  BoardArtifactDelivererDocument,
  BoardArtifactSessionDocument,
  BoardArtifactVersionDocument,
  BoardTicketArtifactDocument
} from '../../../@types/board/TicketArtifactsDocuments.ts';
import type { EditedFileRoute }                       from '../../../shared/BoardRouter.ts';
import { CountTextUtil }                              from '../../../shared/utils/CountTextUtil.ts';
import { HookPointNameUtil }                          from '../../utils/HookPointNameUtil.ts';
import { LineChangesUtil, type LineChange }           from '../../utils/LineChangesUtil.ts';
import { TimeUtil }                                   from '../../utils/TimeUtil.ts';
import { DocumentQuestionsModel }                     from './DocumentQuestionsModel.ts';
import { TicketDocumentCommands, type DocumentPlace } from './TicketDocumentCommands.ts';

/** How many hex digits of a version's SHA-256 the editor shows. */
const SHOWN_VERSION_DIGITS = 4;

export const OPEN_QUESTIONS_LOCK_REASON = 'Answer the open questions first.';

export const OPEN_PROPOSAL_LOCK_REASON = 'Apply or discard the agent\'s edit first';

const UNSAVED_EDIT_LOCK_REASON = 'Your edit is not saved yet.';

const EDITING_AGENT_NAME = 'Editing agent';

/** The steps whose agents work with User on the file they deliver, and may have their context compacted or cleared. */
const AGENT_NAMES_OF_STEPS: Partial<Readonly<Record<BoardStepKeyDocument, string>>> = {
  spec:   'Spec agent',
  ticket: 'Ticket agent',
  plan:   'Plan agent',
};

/** The names forge proposes for the steps whose agent delivers files, for a ticket read before its pipeline's definition is. */
const PROPOSED_AGENT_STEP_NAMES: Readonly<Record<string, string>> = {
  'spec':      'Spec',
  'plan':      'Plan',
  'ticket':    'Ticket',
  'builder':   'Builder',
  'reviewer':  'Reviewer',
  're-review': 'Re-review',
};

/** A version of the file, numbered by its place among the file's versions, oldest first from 1. */
export interface EditedVersion {
  readonly number:   number;
  readonly version:  string;
  readonly at:       string;
  readonly byPerson: boolean;
}

/** The approval that must sign the file off, and what it shows of a file asked again. */
export interface SigningApproval {
  readonly name:   string;
  readonly showMe: BoardShowMeDocument;
}

export interface EditedArtifact {
  readonly place:           DocumentPlace;
  readonly head:            EditedVersion | null;
  /** Oldest first, the head last. */
  readonly versions:        readonly EditedVersion[];
  /** The head's source text, agent-written: drawn as text, never as HTML. */
  readonly markdown:        string;
  /** The file is not at its step: no comments, no agent panel, no sign-off. */
  readonly readOnly:        boolean;
  readonly session:         BoardArtifactSessionDocument;
  /** The version last signed off, `null` before any sign-off. */
  readonly signedOff:       { readonly version: string; readonly at: string } | null;
  /** Who made the head: a step's or a hook's name, or `null` for User or the editing agent. */
  readonly headMadeByRow:   string | null;
  readonly signingApproval: SigningApproval | null;
  /** The file's agent is the spec's, the ticket's or the plan's, whose context User compacts or clears. */
  readonly resetsContext:   boolean;
}

export interface EditedArtifactReading {
  readonly ticketId:   string;
  readonly artifact:   BoardTicketArtifactDocument;
  readonly markdown:   string;
  /** The applied pipeline's definition; `null` before one was read. */
  readonly definition: BoardPipelineRecordDefinitionDocument | null;
}

export type SignOffActionModel = {
  readonly label:             string;
  /** `null` while the button is locked. */
  readonly command:           BoardCommandDocument | null;
  /** Why the button is locked, said beside it; `null` while it is not. */
  readonly lockReason:        string | null;
  /** "2 questions open" beside the button while the agent's questions lock it; `null` otherwise. */
  readonly openQuestionsText: string | null;
};

/** What the bar says after the version: saved, editing, proposed edits, signed off at a version, or read only. */
export type ArtifactStateModel =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'signed-off'; readonly versionDigits: string }
  | { readonly kind: 'read-only' };

export interface ArtifactBarModel {
  readonly fileName:           string;
  readonly versionDigits:      string | null;
  readonly state:              ArtifactStateModel;
  /** The version signed off the toggle compares with; `null` where nothing was signed off or the head is the version signed off. */
  readonly changesSinceDigits: string | null;
  readonly commentCount:       number;
  /** Absent once signed off, on a read-only file, and on a file no approval asks User to sign off. */
  readonly signOff:            SignOffActionModel | null;
}

export interface ArtifactBarReading {
  readonly artifact:           EditedArtifact;
  /** User's text differs from the head and is not saved yet. */
  readonly editing:            boolean;
  /** The agent's questions on the file that wait on User. */
  readonly openQuestionCount?: number;
}

function versionDigitsOf(version: string): string {
  return version.slice(0, SHOWN_VERSION_DIGITS);
}

/** The file of the spec or the plan as forge finds it: the first file its step delivers, none for a pattern. */
function fileNameOfRoute(artifacts: readonly BoardTicketArtifactDocument[], file: EditedFileRoute): string | null {
  if (file.form === 'file') return file.fileName;
  const first = artifacts.find((artifact) => artifact.deliveringRowId === file.document);
  const fileName = first?.deliversEntry?.fileName ?? first?.fileName ?? null;
  return fileName === null || fileName.includes('*') ? null : fileName;
}

function isMarkdownFile(fileName: string): boolean {
  return fileName.toLowerCase().endsWith('.md');
}

/** A file the editor can open: a markdown file with a version, which forge keeps no record of its own in. */
function artifactCanBeEditedOf(artifact: BoardTicketArtifactDocument): boolean {
  return isMarkdownFile(artifact.fileName) && artifact.currentVersion !== null && !artifact.keptByForge && artifact.standing !== 'damaged';
}

/** A Delivers entry's name matches a file's: the same name, or a pattern whose `*` stands for any run of characters. */
function entryNamesFile(entryFileName: string, fileName: string): boolean {
  if (!entryFileName.includes('*')) return entryFileName === fileName;
  const pattern = entryFileName.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/gu, '\\$&')).join('.*');
  return new RegExp(`^${pattern}$`, 'u').test(fileName);
}

function approvalsOf(definition: BoardPipelineRecordDefinitionDocument): BoardApprovalStepDocument[] {
  const { ticketPhase, mergePhase } = definition;
  const switchable = [ticketPhase.specApproval, ticketPhase.planApproval, ticketPhase.ticketApproval].filter((approval) => approval.enabled);
  return [...switchable, mergePhase.codeApproval];
}

function signingApprovalOf(fileName: string, definition: BoardPipelineRecordDefinitionDocument | null): SigningApproval | null {
  if (definition === null) return null;
  const approval = approvalsOf(definition).find((candidate) => candidate.mustSignOff.some((entry) => (
    entry.kind === 'delivered-file' && entryNamesFile(entry.fileName, fileName)
  )));
  return approval === undefined ? null : { name: approval.name, showMe: approval.showMe };
}

/** The names of the steps whose agent delivers files, as the definition names them, else as forge proposes them. */
function agentStepNamesOf(definition: BoardPipelineRecordDefinitionDocument | null): Readonly<Record<string, string>> {
  if (definition === null) return PROPOSED_AGENT_STEP_NAMES;
  const { ticketPhase, buildPhase, reviewPhase } = definition;
  return {
    'spec':      ticketPhase.spec.name,
    'plan':      ticketPhase.plan.name,
    'ticket':    ticketPhase.ticket.name,
    'builder':   buildPhase.builder.name,
    'reviewer':  reviewPhase.reviewer.name,
    're-review': reviewPhase.reReview.name,
  };
}

/** The step or hook that made a version, by its name; `null` for User, the editing agent, or a row the definition does not name. */
function rowNameOf(deliverer: BoardArtifactDelivererDocument, definition: BoardPipelineRecordDefinitionDocument | null): string | null {
  if (deliverer.kind !== 'agent' && deliverer.kind !== 'script') return null;
  const stepNames = agentStepNamesOf(definition);
  if (Object.hasOwn(stepNames, deliverer.rowId)) return stepNames[deliverer.rowId] ?? null;
  return definition === null ? null : HookPointNameUtil.hookOf(deliverer.rowId, definition)?.name ?? null;
}

function editedVersionOf(version: BoardArtifactVersionDocument): EditedVersion {
  return {
    number: version.number, version: version.version, at: version.at, byPerson: version.deliveredBy.kind === 'person'
  };
}

/** The file's edit session is the editing agent's, which no step runs: a hook's file, or any file a step delivers beside its own document. */
function sessionIsTheEditingAgents(place: DocumentPlace): boolean {
  return place.agentName === EDITING_AGENT_NAME;
}

const NO_SESSION: BoardArtifactSessionDocument = {
  proposalMode: 'ask-first', readyAtNumber: null, freshStart: null, agentJobId: null, messages: [], proposals: []
};

function editedArtifactOf({
  ticketId, artifact, markdown, definition
}: EditedArtifactReading): EditedArtifact {
  const stepKey = artifact.deliveringRowId;
  const agentName = stepKey === null || stepKey === 'done-on-main' ? undefined : AGENT_NAMES_OF_STEPS[stepKey];
  const document = stepKey === 'spec' || stepKey === 'plan' ? stepKey : null;
  const head = artifact.currentVersion === null ? null : editedVersionOf(artifact.currentVersion);
  const lastSignOff = artifact.signOffs.at(-1);
  return {
    place: {
      ticketId, fileName: artifact.fileName, document, agentName: agentName ?? EDITING_AGENT_NAME
    },
    head,
    versions:        [...artifact.earlierVersions.map(editedVersionOf), ...head === null ? [] : [head]],
    markdown,
    readOnly:        artifact.stepStanding !== 'at-its-step' || artifact.standing !== 'delivered',
    session:         artifact.session ?? NO_SESSION,
    signedOff:       lastSignOff === undefined ? null : { version: lastSignOff.version, at: lastSignOff.at },
    headMadeByRow:   artifact.currentVersion === null ? null : rowNameOf(artifact.currentVersion.deliveredBy, definition),
    signingApproval: signingApprovalOf(artifact.fileName, definition),
    resetsContext:   agentName !== undefined,
  };
}

function signedOffAtHead(artifact: EditedArtifact): boolean {
  return artifact.signedOff !== null && artifact.head !== null && artifact.signedOff.version === artifact.head.version;
}

function openProposalCountOf(artifact: EditedArtifact): number {
  return artifact.session.proposals.filter((proposal) => proposal.state === 'proposed').length;
}

function stateOf(reading: ArtifactBarReading): ArtifactStateModel {
  const { artifact, editing } = reading;
  if (artifact.readOnly) return { kind: 'read-only' };
  if (signedOffAtHead(artifact) && artifact.signedOff !== null) return { kind: 'signed-off', versionDigits: versionDigitsOf(artifact.signedOff.version) };
  if (editing) return { kind: 'text', text: 'Editing' };
  const openEdits = openProposalCountOf(artifact);
  if (openEdits > 0) return { kind: 'text', text: `${CountTextUtil.countedPhrase(openEdits, 'edit', 'edits')} proposed` };
  const savedAt = artifact.head === null ? null : TimeUtil.epochMillisecondsOf(artifact.head.at);
  return { kind: 'text', text: savedAt === null ? 'Saved' : `Saved ${TimeUtil.clockOf(new Date(savedAt))}` };
}

/** The command that signs the file off at its head: the spec's and the plan's approval, and any other file's sign-off at its approval. */
function signOffCommandOf(artifact: EditedArtifact, head: EditedVersion): BoardCommandDocument {
  return TicketDocumentCommands.signOffOf(artifact.place, head.version);
}

function lockReasonOf(reading: ArtifactBarReading): string | null {
  if (reading.editing) return UNSAVED_EDIT_LOCK_REASON;
  if (openProposalCountOf(reading.artifact) > 0) return OPEN_PROPOSAL_LOCK_REASON;
  if ((reading.openQuestionCount ?? 0) > 0) return OPEN_QUESTIONS_LOCK_REASON;
  return null;
}

function signOffOf(reading: ArtifactBarReading): SignOffActionModel | null {
  const { artifact } = reading;
  const { head } = artifact;
  if (artifact.readOnly || head === null || artifact.signingApproval === null || signedOffAtHead(artifact)) return null;
  const command = signOffCommandOf(artifact, head);
  const lockReason = lockReasonOf(reading);
  return {
    label:             `Sign off ${artifact.place.fileName}`,
    command:           lockReason === null ? command : null,
    lockReason,
    openQuestionsText: DocumentQuestionsModel.openCountTextOf(reading.openQuestionCount ?? 0),
  };
}

function barOf(reading: ArtifactBarReading): ArtifactBarModel {
  const { artifact } = reading;
  const { signedOff, head } = artifact;
  return {
    fileName:           artifact.place.fileName,
    versionDigits:      head === null ? null : versionDigitsOf(head.version),
    state:              stateOf(reading),
    changesSinceDigits: signedOff === null || signedOffAtHead(artifact) ? null : versionDigitsOf(signedOff.version),
    commentCount:       artifact.readOnly ? 0 : artifact.session.messages.filter((message) => message.commentNumber !== null).length,
    signOff:            signOffOf(reading),
  };
}

/** The toggle starts pressed where the file's approval shows what changed since the version signed off. */
function changesShownAtFirstOf(artifact: EditedArtifact): boolean {
  return artifact.signingApproval?.showMe !== 'the-whole-artifact';
}

/** "Test criteria ran again · +2, ~1", or "Changed since you signed off · +1" where User or the editing agent made the head. */
function changesNoticeOf(artifact: EditedArtifact, changes: readonly LineChange[]): string {
  const counts = LineChangesUtil.countsTextOf(LineChangesUtil.countsOf(changes));
  const lead = artifact.headMadeByRow === null ? 'Changed since you signed off' : `${artifact.headMadeByRow} ran again`;
  return counts === '' ? lead : `${lead} · ${counts}`;
}

export const ArtifactEditorModel = Object.freeze({
  fileNameOfRoute,
  sessionIsTheEditingAgents,
  artifactCanBeEditedOf,
  editedArtifactOf,
  barOf,
  changesShownAtFirstOf,
  changesNoticeOf,
  versionDigitsOf,
});
