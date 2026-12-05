/**
 * The head and Flint strip of a file's agent, pure. While a turn works the agent reads or writes for the comment it answers; it waits on
 * User for its open question, then its edit under review; it is done once the file is signed off at its head with nothing open; otherwise
 * it idles and the strip says how to start.
 */
import type { SpriteHabitat }                       from '../../../lib/flint/FlintInterface.ts';
import { CountTextUtil }                            from '../../../shared/utils/CountTextUtil.ts';
import type { ToolCall }                            from '../../conversation/ChatThreadModel.ts';
import { FLINT_SLOT_CUES, type FlintSlotCue }       from '../../flint/FlintSlotCues.ts';
import { FLINT_SLOT_HABITATS }                      from '../../flint/FlintSlotHabitats.ts';
import { ArtifactEditorModel, type EditedArtifact } from './ArtifactEditorModel.ts';
import type { DocumentChat }                        from './DocumentChatModel.ts';
import type { DocumentPlace }                       from './TicketDocumentCommands.ts';

export type DocumentViewMode = 'preview' | 'code' | 'split';

export interface DocumentAgentStripModel {
  readonly agentName: string;
  /** Under the name: `Replying to C2 · reads v4`, `Waiting on you · 1 edit to review`. */
  readonly headLine:  string;
  /** Beside Flint: `Reading package.json for C2`, `Idle. Select text to comment, or ask.` */
  readonly status:    string;
  readonly cue:       FlintSlotCue;
}

export interface DocumentAgentReading {
  readonly artifact:           EditedArtifact;
  readonly chat:               DocumentChat;
  readonly view:               DocumentViewMode;
  /** The agent's questions on the document that wait on User's answer. */
  readonly openQuestionCount?: number;
}

const NAMED_PATH = /"(?:file_path|path|notebook_path|pattern)"\s*:\s*"([^"]+)"/u;

function versionText(artifact: EditedArtifact): string {
  return artifact.head === null ? 'no version yet' : `v${artifact.head.number}`;
}

/** The path a call names whole: `apps/storefront/server/render.ts`; `null` when it names none. */
function namedPathOf(call: ToolCall): string | null {
  return NAMED_PATH.exec(call.inputText)?.[1] ?? null;
}

/** The file a call names, its last segment: `package.json`; `null` when it names none. */
function namedFileOf(call: ToolCall): string | null {
  const path = namedPathOf(call);
  return path === null ? null : path.split('/').filter((segment) => segment !== '').at(-1) ?? path;
}

/**
 * A document agent's snapshot is read-only, so a call it runs reads the repository, named by the file it names; between calls it writes
 * its answer. Gaia names no tool of the agent's: the call's input alone says what it reads.
 */
function workingStatusOf(call: ToolCall | null, answeringComment: number | null): { readonly text: string; readonly cue: FlintSlotCue } {
  const forComment = answeringComment === null ? '' : ` for C${answeringComment}`;
  if (call === null) return { text: `Writing${forComment}`, cue: FLINT_SLOT_CUES.AGENT_WRITES };
  const file = namedFileOf(call);
  return { text: file === null ? `Reading the repository${forComment}` : `Reading ${file}${forComment}`, cue: FLINT_SLOT_CUES.AGENT_READS };
}

function readsTextOf({ artifact }: DocumentAgentReading): string {
  return `reads ${versionText(artifact)}`;
}

function stripOf(reading: DocumentAgentReading): DocumentAgentStripModel {
  const { artifact, chat, view } = reading;
  const { agentName } = artifact.place;
  if (chat.working) {
    const working = workingStatusOf(chat.runningCall, chat.answeringComment);
    const startedOn = chat.answeringOnVersion !== null && artifact.head !== null && chat.answeringOnVersion !== artifact.head.number
      ? `started on v${chat.answeringOnVersion}`
      : readsTextOf(reading);
    const headLine = chat.answeringComment === null ? `Working · ${startedOn}` : `Replying to C${chat.answeringComment} · ${startedOn}`;
    return {
      agentName, headLine, status: working.text, cue: working.cue
    };
  }
  const { openQuestionCount = 0 } = reading;
  if (openQuestionCount > 0) {
    return {
      agentName,
      headLine: `Waiting on your ${CountTextUtil.countedPhrase(openQuestionCount, 'answer', 'answers')} · ${readsTextOf(reading)}`,
      status:   `Waiting on you · ${CountTextUtil.countedPhrase(openQuestionCount, 'question', 'questions')} to answer`,
      cue:      FLINT_SLOT_CUES.AGENT_WAITS_ON_USER,
    };
  }
  const openEdits = artifact.session.proposals.filter((proposal) => proposal.state === 'proposed');
  if (openEdits.length > 0) {
    const forSpec = openEdits.find((proposal) => proposal.forSpecNumber !== null)?.forSpecNumber ?? null;
    const headLine = forSpec === null ? `Waiting on you · ${CountTextUtil.countedPhrase(openEdits.length, 'edit', 'edits')} to review` : `Waiting on you · reads spec v${forSpec}`;
    const status = forSpec === null
      ? `Waiting on you · ${CountTextUtil.countedPhrase(openEdits.length, 'edit', 'edits')} to review`
      : `Waiting on you · ${CountTextUtil.countedPhrase(openEdits.length, 'edit', 'edits')} for spec v${forSpec}`;
    return {
      agentName, headLine, status, cue: FLINT_SLOT_CUES.AGENT_WAITS_ON_USER
    };
  }
  const signedOffAtHead = artifact.signedOff !== null && artifact.signedOff.version === artifact.head?.version;
  if (signedOffAtHead && chat.queued.length === 0) {
    return {
      agentName, headLine: `Done · ${readsTextOf(reading)}`, status: `Done. ${artifact.place.fileName} is signed off.`, cue: FLINT_SLOT_CUES.AGENT_IS_DONE,
    };
  }
  const selectWhat = view === 'code' ? 'Select lines to comment, or ask.' : 'Select text to comment, or ask.';
  return {
    agentName, headLine: `Idle · ${readsTextOf(reading)}`, status: `Idle. ${selectWhat}`, cue: FLINT_SLOT_CUES.AGENT_IS_IDLE
  };
}

/** The plan agent and the editing agent of a hook's or any other file each have their own habitat; the spec and the ticket agents share one. */
function habitatOf(place: DocumentPlace): SpriteHabitat {
  if (place.document === 'plan') return FLINT_SLOT_HABITATS.planAgent;
  return ArtifactEditorModel.sessionIsTheEditingAgents(place) ? FLINT_SLOT_HABITATS.editingAgent : FLINT_SLOT_HABITATS.specAgent;
}

export const DocumentAgentStripModelUtil = Object.freeze({
  stripOf, namedFileOf, namedPathOf, habitatOf,
});
