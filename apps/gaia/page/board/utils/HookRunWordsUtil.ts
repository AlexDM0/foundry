/**
 * A ticket's hook runs in words, pure: where a hook of its wait stands, how a run ended, User's move by hand, and why a run could not run,
 * from the cause forge stores on the run's end. A ticket's views word a hook's run alike.
 */
import type { BoardHookDocument }                                         from '../../@types/board/BoardPipelineRecordDocuments.ts';
import type { BoardHookMoveKind, BoardHookRunOutcome, BoardHookStanding } from '../../@types/board/BoardVocabulary.ts';

/** A part of a sentence: plain words, or a machine value such as a file name, shown in mono. */
export interface HookWordPart {
  readonly kind: 'words' | 'mono';
  readonly text: string;
}

const STANDING_TEXTS: Readonly<Record<BoardHookStanding, string>> = {
  'due':           'Due',
  'running':       'Running',
  'passed':        'Passed',
  'said-no':       'Said no',
  'could-not-run': 'Could not run',
};

const OUTCOME_TEXTS: Readonly<Record<BoardHookRunOutcome, string>> = {
  'said-yes':      'Said yes',
  'said-no':       'Said no',
  'could-not-run': 'Could not run',
};

const RUNNING_TEXT = 'Running';

const MOVE_TEXTS: Readonly<Record<BoardHookMoveKind, string>> = {
  'ticket-hook-run-again':  'Run again',
  'ticket-hook-move-past':  'Moved past',
  'ticket-hook-red-accept': 'Red accepted',
};

/** Why a run could not run, by the cause forge stores, where the sentence needs nothing of the hook. */
const CAUSE_SENTENCES: Readonly<Record<string, string>> = {
  'no-verdict':                       'It ended without a verdict.',
  'spawn-failed':                     'Its command could not start.',
  'stopped':                          'Its run was stopped before it answered.',
  'line-lost':                        'Its run was stopped before it answered.',
  'no-code-handed-over':              'No code was handed over for it to read.',
  'code-snapshot-unmade':             'Forge could not make a snapshot of the code for it.',
  'hook-unknown':                     'The pipeline\'s version no longer holds it.',
  'confinement-unavailable':          'Its sandbox could not be set up.',
  'secret-to-a-hook-that-reads-code': 'A secret it names could not be handed to it.',
  'secret-name-unusable':             'A secret it names could not be handed to it.',
  'reads-unwritable':                 'Forge could not prepare its run.',
  'deliveries-folder-unmade':         'Forge could not prepare its run.',
  'launch-refused':                   'Forge could not prepare its run.',
  'main-line-copies-unwritable':      'Forge could not prepare its run.',
  'program-not-on-the-main-line':     'Its command is not on the main line.',
  'program-refused':                  'Its command could not be run on this machine.',
  'worktree-not-at-handed-over-code': 'The ticket\'s worktree was not at the code handed over to it.',
  'worktree-unreadable':              'Forge could not read the worktree it committed in.',
  'gates-red':                        'Its commits stayed red at the gates of its hook point.',
  'gates-could-not-run':              'The gates of its hook point could not judge its commits.',
};

const UNKNOWN_CAUSE_SENTENCE = 'Its run ended without an answer.';

function standingTextOf(standing: BoardHookStanding): string {
  return STANDING_TEXTS[standing];
}

/** A run still going on has no outcome yet. */
function outcomeTextOf(outcome: BoardHookRunOutcome | null): string {
  return outcome === null ? RUNNING_TEXT : OUTCOME_TEXTS[outcome];
}

function moveTextOf(kind: BoardHookMoveKind): string {
  return MOVE_TEXTS[kind];
}

function words(text: string): HookWordPart {
  return { kind: 'words', text };
}

/** "It ended without delivering `test-criteria.md`.", each file the hook delivers in mono. */
function notDeliveredPartsOf(hook: BoardHookDocument): HookWordPart[] {
  const fileNames = hook.workDoneBy === 'you' ? [] : hook.delivers.map((entry) => entry.fileName);
  if (fileNames.length === 0) return [words(UNKNOWN_CAUSE_SENTENCE)];
  const fileParts = fileNames.flatMap((fileName, index): HookWordPart[] => {
    if (index === 0) return [{ kind: 'mono', text: fileName }];
    return [words(index === fileNames.length - 1 ? ' and ' : ', '), { kind: 'mono', text: fileName }];
  });
  return [words('It ended without delivering '), ...fileParts, words('.')];
}

function boundSentenceOf(hook: BoardHookDocument): string {
  if (hook.workDoneBy === 'script') return `It ran past its bound of ${String(hook.boundMinutes)} minutes.`;
  if (hook.workDoneBy === 'agent') return `It reached its bound of ${String(hook.boundTurns)} turns.`;
  return UNKNOWN_CAUSE_SENTENCE;
}

/** Why a run of the hook could not run; a cause this page does not know, or none, reads as a run that ended without an answer. */
function couldNotRunPartsOf(cause: string | null, hook: BoardHookDocument): HookWordPart[] {
  if (cause === 'delivery-short') return notDeliveredPartsOf(hook);
  if (cause === 'time-bound' || cause === 'turn-bound-reached') return [words(boundSentenceOf(hook))];
  if (cause !== null && Object.hasOwn(CAUSE_SENTENCES, cause)) return [words(CAUSE_SENTENCES[cause] ?? UNKNOWN_CAUSE_SENTENCE)];
  return [words(UNKNOWN_CAUSE_SENTENCE)];
}

/** The parts as one line of text, for a name or a test. */
function textOfParts(parts: readonly HookWordPart[]): string {
  return parts.map((part) => part.text).join('');
}

export const HookRunWordsUtil = Object.freeze({
  standingTextOf,
  outcomeTextOf,
  moveTextOf,
  couldNotRunPartsOf,
  textOfParts,
});
