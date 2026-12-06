/**
 * The pipeline a setup starts from, walked on each route as the draft's route switch sets it: a file a row names is live where a row
 * before it on that route delivers it, and dormant where only the route not taken does. The builder and both reviewers deliver nothing,
 * read the ticket's own document of the route and nothing a builder or an earlier reviewer delivers; Approve the code shows that document.
 */
import { describe, expect, test } from 'bun:test';

import type {
  ApprovalEntry,
  PipelineDefinition,
  StepContextEntry,
  StepKey,
  TicketRoute
} from '../@types/Pipeline.ts';
import { TICKET_ROUTES }                      from '../@types/Pipeline.ts';
import { DeliversMatchingUtil }               from '../utils/DeliversMatchingUtil.ts';
import { PipelineDefinitionEditUtil }         from '../utils/PipelineDefinitionEditUtil.ts';
import { PipelineDefinitionUtil }             from '../utils/PipelineDefinitionUtil.ts';
import { ReaderRulesUtil }                    from '../utils/ReaderRulesUtil.ts';
import { type RunPosition, RunPositionsUtil } from '../utils/RunPositionsUtil.ts';
import {
  DEFAULT_OWN_DOCUMENT_NAME_OF_ROUTE,
  DEFAULT_PLAN_FILE_NAME,
  DEFAULT_TEST_CRITERIA_FILE_NAME,
  NO_IDENTIFIERS_ISSUED
} from './PipelineDefaults.ts';

/** Each gate step returns the work at most this often in the pipeline forge proposes. */
const GATE_RETURN_COUNT_FORGE_PROPOSES = 2;

const CODE_READING_STEP_KEYS = ['builder', 'reviewer', 're-review'] as const;

type CodeReadingStepKey = typeof CODE_READING_STEP_KEYS[number];

function definitionAfterRouteSwitch(definition: Readonly<PipelineDefinition>, route: TicketRoute): PipelineDefinition {
  const edited = PipelineDefinitionEditUtil.definitionAfterEdit(definition, NO_IDENTIFIERS_ISSUED, { kind: 'set-ticket-route', route });
  expect(edited.problem).toBeNull();
  return edited.definition;
}

/** Each route is reached by a switch from the other one, so its Context is the one a switch leaves. */
function definitionOnRoute(route: TicketRoute, otherRoute: TicketRoute): PipelineDefinition {
  return definitionAfterRouteSwitch(definitionAfterRouteSwitch(PipelineDefinitionUtil.defaultDefinitionOf(), otherRoute), route);
}

function positionsBeforeStepOnRoute(definition: Readonly<PipelineDefinition>, route: TicketRoute, stepKey: StepKey): RunPosition[] {
  const positions = RunPositionsUtil.positionsOfRoute(definition, route);
  const stepIndex = positions.findIndex((position) => position.stepKey === stepKey);
  expect(stepIndex).toBeGreaterThanOrEqual(0);
  return positions.slice(0, stepIndex);
}

function fileIsDeliveredBy(positions: readonly RunPosition[], fileName: string): boolean {
  return positions.some((position) => position.delivers.some((entry) => DeliversMatchingUtil.patternMatches(entry.fileName, fileName)));
}

function deliveredFileNamesOf(entries: readonly (StepContextEntry | ApprovalEntry)[]): string[] {
  return entries.flatMap((entry) => (entry.kind === 'delivered-file' ? [entry.fileName] : []));
}

function codeReadingStepOf(definition: Readonly<PipelineDefinition>, stepKey: CodeReadingStepKey): PipelineDefinition['buildPhase']['builder'] {
  if (stepKey === 'builder') return definition.buildPhase.builder;
  return stepKey === 'reviewer' ? definition.reviewPhase.reviewer : definition.reviewPhase.reReview;
}

/** The files a row names that a row before it on the route delivers, and those only the route not taken delivers. */
function liveAndDormantFilesOf(
  definition: Readonly<PipelineDefinition>,
  route: TicketRoute,
  stepKey: StepKey,
  fileNames: readonly string[],
): { live: string[]; dormant: string[] } {
  const earlier = positionsBeforeStepOnRoute(definition, route, stepKey);
  return {
    live:    fileNames.filter((fileName) => fileIsDeliveredBy(earlier, fileName)),
    dormant: fileNames.filter((fileName) => !fileIsDeliveredBy(earlier, fileName)),
  };
}

describe('the drawn names forge proposes', () => {
  test('are ticket.md and spec.md for the ticket\'s own document, plan.md for the plan and test-criteria.md for the test criteria', () => {
    expect(DEFAULT_OWN_DOCUMENT_NAME_OF_ROUTE).toEqual({ 'single-ticket': 'ticket.md', 'spec-then-plan': 'spec.md' });
    expect([DEFAULT_PLAN_FILE_NAME, DEFAULT_TEST_CRITERIA_FILE_NAME]).toEqual(['plan.md', 'test-criteria.md']);
  });
});

describe('the pipeline a setup starts from', () => {
  test('keeps the board\'s default: a single ticket, no review phase, and the Airlock alone approves the merge', () => {
    const { ticketPhase, reviewPhase, mergePhase } = PipelineDefinitionUtil.defaultDefinitionOf();
    expect([ticketPhase.route, reviewPhase.enabled, mergePhase.codeApprover]).toEqual(['single-ticket', false, 'airlock-only']);
  });
});

describe.each([...TICKET_ROUTES])('the pipeline a setup starts from on the route %s', (route) => {
  const otherRoute = TICKET_ROUTES.find((candidate) => candidate !== route) ?? route;
  const ownDocument = DEFAULT_OWN_DOCUMENT_NAME_OF_ROUTE[route];
  const otherOwnDocument = DEFAULT_OWN_DOCUMENT_NAME_OF_ROUTE[otherRoute];

  test('is a definition "Update pipeline" accepts', () => {
    const definition = definitionOnRoute(route, otherRoute);
    expect(definition.ticketPhase.route).toBe(route);
    expect(ReaderRulesUtil.updateProblemOf(definition)).toBeNull();
  });

  test('gives the builder, the reviewer and the second reviewer an empty Delivers', () => {
    const definition = definitionOnRoute(route, otherRoute);
    expect(CODE_READING_STEP_KEYS.map((stepKey) => codeReadingStepOf(definition, stepKey).delivers)).toEqual([[], [], []]);
  });

  test('puts no file the builder or an earlier reviewer delivers in a reviewer\'s Context', () => {
    const definition = definitionOnRoute(route, otherRoute);
    for (const stepKey of ['reviewer', 're-review'] as const) {
      const earlierCodeSteps = positionsBeforeStepOnRoute(definition, route, stepKey).filter((position) => position.phase === 'build' || position.phase === 'review');
      const readFileNames = deliveredFileNamesOf(codeReadingStepOf(definition, stepKey).context);
      expect(readFileNames.filter((fileName) => fileIsDeliveredBy(earlierCodeSteps, fileName))).toEqual([]);
    }
  });

  test('gives the builder and both reviewers the route\'s own document and the constitution, the other route\'s document dormant', () => {
    const definition = definitionOnRoute(route, otherRoute);
    const planOnTheRoute = route === 'spec-then-plan' ? [DEFAULT_PLAN_FILE_NAME] : [];
    const planOffTheRoute = route === 'spec-then-plan' ? [] : [DEFAULT_PLAN_FILE_NAME];
    for (const stepKey of CODE_READING_STEP_KEYS) {
      const { context } = codeReadingStepOf(definition, stepKey);
      expect(context).toContainEqual({ kind: 'constitution' });
      const { live, dormant } = liveAndDormantFilesOf(definition, route, stepKey, deliveredFileNamesOf(context));
      expect(live.toSorted()).toEqual([ownDocument, ...planOnTheRoute].toSorted());
      expect(dormant.toSorted()).toEqual([otherOwnDocument, ...planOffTheRoute].toSorted());
    }
  });

  test('has both reviewers read the code', () => {
    const definition = definitionOnRoute(route, otherRoute);
    expect([definition.reviewPhase.reviewer.readsTheCode, definition.reviewPhase.reReview.readsTheCode]).toEqual([true, true]);
  });

  test('has each gate step return the work at most twice', () => {
    const { buildPhase, reviewPhase, mergePhase } = definitionOnRoute(route, otherRoute);
    const returnsTheWork = { kind: 'returns-the-work', atMostTimes: GATE_RETURN_COUNT_FORGE_PROPOSES };
    const failureActions: unknown[] = [buildPhase.buildGates, reviewPhase.reviewGates, mergePhase.airlockMerge].map((step) => step.whenAGateFails);
    expect(failureActions).toEqual([returnsTheWork, returnsTheWork, returnsTheWork]);
  });

  test('asks Approve the code again after the merge at Airlock merge\'s re-review threshold', () => {
    const { codeApproval, airlockMerge } = definitionOnRoute(route, otherRoute).mergePhase;
    expect(codeApproval.askedAgainAfterMergeThresholdLines).toBe(airlockMerge.reReviewAfterConflictThresholdLines);
  });

  test('shows the route\'s own document under "You also see" of Approve the code, the other route\'s dormant', () => {
    const definition = definitionOnRoute(route, otherRoute);
    const { codeApproval } = definition.mergePhase;
    expect(codeApproval.mustSignOff).toEqual([]);
    const { live, dormant } = liveAndDormantFilesOf(definition, route, 'approve-the-code', deliveredFileNamesOf(codeApproval.alsoSee));
    expect([live, dormant]).toEqual([[ownDocument], [otherOwnDocument]]);
  });
});
