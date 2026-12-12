/**
 * Who refused, the code and the sentence a refusal shows for a command that did not succeed: the forge's as Gaia's server answered them when
 * it refused, and Gaia's own for the outcome when the answer carries no sentence or nothing answered.
 */
import type { CommandKind, CommandOutcome } from '../../@types/CommandDocument.ts';
import type { CommandFailure }              from '../../api/CommandSender.ts';
import type { RefusedBy }                   from '../../components/Refusal.tsx';

export interface RefusalText {
  readonly refusedBy: RefusedBy;
  readonly code:      string;
  readonly sentence:  string;
}

/** Commands Gaia carries out itself, asking no forge; every other command's refusal is a forge's. */
const COMMANDS_GAIA_CARRIES_ITSELF: ReadonlySet<CommandKind> = new Set<CommandKind>(['settings-set', 'path-choose', 'fleet-look-again']);

const OUTCOME_SENTENCES: Readonly<Record<CommandOutcome, string>> = {
  'done':            'The command was carried out.',
  'nothing-to-do':   'There was nothing to do.',
  'restart-pending': 'The forge was updated, and its Hephaestus runs the old code until it restarts.',
  'refused':         'The command was refused.',
  'unreachable':     'The forge\'s Hephaestus did not answer.',
  'not-supported':   'This forge does not take this command from Gaia.',
};

/** Gaia's own refusals of a command it hands to a forge, which carry a code and no sentence. */
const NO_REPOSITORY_SENTENCE = 'No git repository holds this folder, and forge needs one. Make it a git repository with a first commit, then add it again.';

const GAIA_REFUSAL_SENTENCES: Readonly<Record<string, string>> = { 'no-repository': NO_REPOSITORY_SENTENCE };

function refusalTextOf(failure: CommandFailure): RefusalText {
  const { result } = failure;
  switch (result.verdict) {
    case 'answered': {
      const { outcome, refusal, text } = result.answer;
      const gaiaSentence = refusal === null ? undefined : GAIA_REFUSAL_SENTENCES[refusal];
      if (outcome === 'refused' && refusal !== null && gaiaSentence !== undefined) {
        return { refusedBy: 'gaia', code: refusal, sentence: gaiaSentence };
      }
      return {
        refusedBy: outcome === 'refused' && !COMMANDS_GAIA_CARRIES_ITSELF.has(failure.kind) ? 'forge' : 'gaia',
        code:      refusal ?? outcome,
        sentence:  text ?? OUTCOME_SENTENCES[outcome],
      };
    }
    case 'server-unreachable':
      return { refusedBy: 'gaia', code: 'server-unreachable', sentence: 'Gaia\'s server could not be reached.' };
    case 'answer-not-understood':
      return { refusedBy: 'gaia', code: 'answer-not-understood', sentence: 'Gaia\'s server gave an answer this page does not understand.' };
    case 'session-lost':
      return { refusedBy: 'gaia', code: 'session-lost', sentence: 'Gaia\'s server no longer knows this window.' };
  }
}

export const CommandFailureTextUtil = { refusalTextOf } as const;
