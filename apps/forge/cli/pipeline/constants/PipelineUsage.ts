/**
 * The usage line of each `pipeline` verb, which its refusals print and the set's own usage joins. The pipeline agent's verbs are relayed
 * under its job, where they name no setup record; help does not list them, its prompt does.
 */
import { PRODUCT_NAMES } from '../../../src/shared/constants/ProductNames.ts';

const { PROGRAM } = PRODUCT_NAMES;

export const PIPELINE_USAGE = {
  setup:          `${PROGRAM} pipeline setup [--agent machine|<path>] [--billing subscription|api] [--max-budget-usd <n>] [--replace-unreadable] [--json]`,
  billing:        `${PROGRAM} pipeline billing <S> subscription|api [--max-budget-usd <n>] [--json]`,
  agent:          `${PROGRAM} pipeline agent <S> machine|<path> [--json]`,
  continue:       `${PROGRAM} pipeline continue <S> billing|research|constitution|pipeline [--json]`,
  open:           `${PROGRAM} pipeline open <S> billing|research|constitution|pipeline|apply [--json]`,
  'start-over':   `${PROGRAM} pipeline start-over <S> [--json]`,
  resume:         `${PROGRAM} pipeline resume <S> [--json]`,
  answer:         `${PROGRAM} pipeline answer <S> <Q> <letters>... | -- <text> [--json]`,
  versions:       `${PROGRAM} pipeline versions [--json]`,
  edit:           `${PROGRAM} pipeline edit --revision <n> (-- <json> | --file <path>|-) [--json]`,
  update:         `${PROGRAM} pipeline update [--json]`,
  discard:        `${PROGRAM} pipeline discard [--json]`,
  rollback:       `${PROGRAM} pipeline rollback <version> [--json]`,
  write:          `${PROGRAM} pipeline write constitution|<step>|<hook id> (-- <text> | --file <path>|-) [--json]`,
  check:          `${PROGRAM} pipeline check <S> [--json]`,
  profile:        `${PROGRAM} pipeline profile <gate> build|review|merge [<S>|--draft] [--json]`,
  'profile-stop': `${PROGRAM} pipeline profile-stop <P> [--json]`,
  apply:          `${PROGRAM} pipeline apply <S> --revision <n> [--resume] [--json]`,
  'apply-cancel': `${PROGRAM} pipeline apply-cancel <S> [--json]`,

  'document-agent':          `${PROGRAM} pipeline document-agent constitution|<step>|<hook id> [--writes ask-first|auto-apply] [--json]`,
  'document-agent-message':  `${PROGRAM} pipeline document-agent-message -- <text> [--json]`,
  'document-agent-writes':   `${PROGRAM} pipeline document-agent-writes ask-first|auto-apply [--json]`,
  'document-agent-proposal': `${PROGRAM} pipeline document-agent-proposal apply|discard [--json]`,
} as const;

export const PIPELINE_AGENT_USAGE = {
  'finding':            `${PROGRAM} pipeline finding [<S>] (-- <json> | --file <path>|-) [--json]`,
  'ask':                `${PROGRAM} pipeline ask [<S>] (-- <json> | --file <path>|-) [--json]`,
  'draft-constitution': `${PROGRAM} pipeline draft-constitution [<S>] (-- <json> | --file <path>|-) [--json]`,
  'propose':            `${PROGRAM} pipeline propose [<S>] (-- <json> | --file <path>|-) [--json]`,
  'ready':              `${PROGRAM} pipeline ready [<S>] research|constitution|pipeline [--json]`,
} as const;
