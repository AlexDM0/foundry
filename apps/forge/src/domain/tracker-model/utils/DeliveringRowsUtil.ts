/**
 * The rows of a definition that deliver files, in the pipeline's order on each route, and the problems their Delivers lists hold: within one
 * list, across the rows of one route, and the ticket's own document. Forge's own files count as a row that comes first.
 */
import type {
  AgentStep,
  DeliversEntry,
  PipelineDefinition,
  StepKey,
  TicketRoute
} from '../@types/Pipeline.ts';
import type { PipelineProblem }     from '../@types/PipelineProblem.ts';
import { KEPT_BY_FORGE_FILE_NAMES } from '../constants/PipelineDefaults.ts';
import { DeliversMatchingUtil }     from './DeliversMatchingUtil.ts';

/** The row id of the files forge keeps, which no Delivers entry names. */
export const KEPT_BY_FORGE_ROW_ID = 'kept-by-forge';

export interface DeliveringRow {
  rowId:    StepKey | typeof KEPT_BY_FORGE_ROW_ID;
  /** The step's name; `null` for forge's own files, which a sentence names by the program's name. */
  rowName:  string | null;
  /** The path of the row's list in a stored definition, `definition.ticketPhase.spec.delivers`. */
  field:    string;
  delivers: readonly DeliversEntry[];
}

type AgentStepRowKey = Extract<StepKey, 'spec' | 'plan' | 'ticket' | 'builder' | 'reviewer' | 're-review'>;

const AGENT_STEP_PATHS: Readonly<Record<AgentStepRowKey, string>> = Object.freeze({
  'spec':      'ticketPhase.spec',
  'plan':      'ticketPhase.plan',
  'ticket':    'ticketPhase.ticket',
  'builder':   'buildPhase.builder',
  'reviewer':  'reviewPhase.reviewer',
  're-review': 'reviewPhase.reReview',
});

const TICKET_PHASE_STEPS_OF_ROUTE: Readonly<Record<TicketRoute, readonly AgentStepRowKey[]>> = Object.freeze({
  'single-ticket':  ['ticket'],
  'spec-then-plan': ['spec', 'plan'],
});

const LATER_STEPS: readonly AgentStepRowKey[] = ['builder', 'reviewer', 're-review'];

function agentStepOf(definition: Readonly<PipelineDefinition>, stepKey: AgentStepRowKey): Readonly<AgentStep> {
  switch (stepKey) {
    case 'spec':      return definition.ticketPhase.spec;
    case 'plan':      return definition.ticketPhase.plan;
    case 'ticket':    return definition.ticketPhase.ticket;
    case 'builder':   return definition.buildPhase.builder;
    case 'reviewer':  return definition.reviewPhase.reviewer;
    case 're-review': return definition.reviewPhase.reReview;
  }
}

function keptByForgeRow(): DeliveringRow {
  return {
    rowId:    KEPT_BY_FORGE_ROW_ID,
    rowName:  null,
    field:    KEPT_BY_FORGE_ROW_ID,
    delivers: KEPT_BY_FORGE_FILE_NAMES.map((fileName): DeliversEntry => ({ fileName, expects: { kind: 'exactly-one' } })),
  };
}

/** The rows a ticket on the route runs, in order, with forge's own files first; a step switched off still delivers once switched on. */
function deliveringRowsOf(definition: Readonly<PipelineDefinition>, route: TicketRoute, pathPrefix = 'definition'): DeliveringRow[] {
  const stepRows = [...TICKET_PHASE_STEPS_OF_ROUTE[route], ...LATER_STEPS].map((stepKey): DeliveringRow => {
    const step = agentStepOf(definition, stepKey);
    return {
      rowId: stepKey, rowName: step.name, field: `${pathPrefix}.${AGENT_STEP_PATHS[stepKey]}.delivers`, delivers: step.delivers
    };
  });
  return [keptByForgeRow(), ...stepRows];
}

/** The ticket's own document's name: the first entry of its route's first step, or `null` when that step delivers nothing. */
function ownDocumentNameOf(definition: Readonly<PipelineDefinition>, route: TicketRoute = definition.ticketPhase.route): string | null {
  const firstStep = TICKET_PHASE_STEPS_OF_ROUTE[route][0];
  return firstStep === undefined ? null : agentStepOf(definition, firstStep).delivers[0]?.fileName ?? null;
}

/** The row on the route whose Delivers first matches the name, forge's own files included; `null` when no row delivers it. */
function deliveringRowOfFile(definition: Readonly<PipelineDefinition>, route: TicketRoute, fileName: string): DeliveringRow | null {
  return deliveringRowsOf(definition, route).find((row) => DeliversMatchingUtil.entryIndexOfFile(row.delivers, fileName) !== null) ?? null;
}

/** Within one list: an entry an earlier entry fully covers can never match a file [155]. */
function entryNeverMatchesProblemOf(row: Readonly<DeliveringRow>): PipelineProblem | null {
  for (const [index, entry] of row.delivers.entries()) {
    const covering = DeliversMatchingUtil.coveringEntryOf(row.delivers, index);
    if (covering !== null) return {
      code: 'entry-never-matches', field: `${row.field}[${index}]`, fileName: entry.fileName, coveringFileName: covering.fileName
    };
  }
  return null;
}

/** The first entry of the route's first step is one file: exactly one, with no `*`. */
function ownDocumentProblemOf(definition: Readonly<PipelineDefinition>, pathPrefix: string): PipelineProblem | null {
  for (const stepKey of ['spec', 'ticket'] as const) {
    const first = agentStepOf(definition, stepKey).delivers[0];
    const ownDocumentIsOneFile = first !== undefined && first.expects.kind === 'exactly-one' && !DeliversMatchingUtil.nameHoldsAWildcard(first.fileName);
    if (!ownDocumentIsOneFile) return { code: 'own-document-not-exactly-one', field: `${pathPrefix}.${AGENT_STEP_PATHS[stepKey]}.delivers[0]` };
  }
  return null;
}

/**
 * Two rows of one route that could deliver one name, judged at the later row: a name without `*` that an earlier row matches is already
 * delivered by it [66]; two entries with `*` that a name could match both clash, with that name as the example [156].
 */
function crossRowProblemOf(definition: Readonly<PipelineDefinition>, options: { wildcardClashes: boolean }, pathPrefix = 'definition'): PipelineProblem | null {
  for (const route of ['single-ticket', 'spec-then-plan'] as const) {
    const rows = deliveringRowsOf(definition, route, pathPrefix);
    for (const [laterIndex, laterRow] of rows.entries()) {
      for (const [entryIndex, laterEntry] of laterRow.delivers.entries()) {
        const field = `${laterRow.field}[${entryIndex}]`;
        for (const earlierRow of rows.slice(0, laterIndex)) {
          for (const earlierEntry of earlierRow.delivers) {
            const laterIsOneName = !DeliversMatchingUtil.nameHoldsAWildcard(laterEntry.fileName);
            if (laterIsOneName && DeliversMatchingUtil.patternMatches(earlierEntry.fileName, laterEntry.fileName)) {
              return {
                code: 'delivered-by-another-row', field, fileName: laterEntry.fileName, deliveringRowName: earlierRow.rowName
              };
            }
            if (!options.wildcardClashes) continue;
            const exampleFileName = DeliversMatchingUtil.exampleOfTwoPatterns(earlierEntry.fileName, laterEntry.fileName);
            if (exampleFileName !== null) {
              return {
                code: 'delivered-by-two-rows', field, fileName: laterEntry.fileName, otherFileName: earlierEntry.fileName, otherRowName: earlierRow.rowName, exampleFileName,
              };
            }
          }
        }
      }
    }
  }
  return null;
}

/** What a dialog refuses of a definition's Delivers: a list's covered entry, the own document, a name another row already delivers. */
function deliversProblemOf(definition: Readonly<PipelineDefinition>, pathPrefix = 'definition'): PipelineProblem | null {
  const ownDocument = ownDocumentProblemOf(definition, pathPrefix);
  if (ownDocument !== null) return ownDocument;
  for (const route of ['single-ticket', 'spec-then-plan'] as const) {
    for (const row of deliveringRowsOf(definition, route, pathPrefix)) {
      const neverMatches = entryNeverMatchesProblemOf(row);
      if (neverMatches !== null) return neverMatches;
    }
  }
  return crossRowProblemOf(definition, { wildcardClashes: false }, pathPrefix);
}

export const DeliveringRowsUtil = Object.freeze({
  crossRowProblemOf,
  deliveringRowOfFile,
  deliveringRowsOf,
  deliversProblemOf,
  ownDocumentNameOf,
});
