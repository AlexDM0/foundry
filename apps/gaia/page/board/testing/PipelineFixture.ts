/**
 * Synthetic pipeline facts in the page's board contract, one whole board per artboard state by name (`docs/design/board.md`, "The pipeline
 * artboards and their fixtures"), so a spec reads `pipelineBoardStateOf('A2-question-open')` and no view keeps fixtures of its own.
 * Test-only.
 */
import { act }                                from '@testing-library/react';
import { createElement, useEffect, useState } from 'react';

import type { BoardAgentDocument, BoardPipelineAgentDocument } from '../../@types/board/BoardAgentDocuments.ts';
import type { BoardDocument, BoardUsageWindowDocument }        from '../../@types/board/BoardDocument.ts';
import type {
  BoardAgentPairDocument,
  BoardAppliedPipelineDocument,
  BoardApplyStateDocument,
  BoardBillingDocument,
  BoardConstitutionDraftDocument,
  BoardFlowEdgeDocument,
  BoardFlowNodeDocument,
  BoardFlowOccupantDocument,
  BoardGateProfileRunDocument,
  BoardGateRowDocument,
  BoardInsertSlotDocument,
  BoardPipelineChangeDocument,
  BoardPipelineChoicesDocument,
  BoardPipelineDefinitionDocument,
  BoardPipelineFactsDocument,
  BoardPipelineFlowDocument,
  BoardPipelineGateDocument,
  BoardPipelineSetupDocument,
  BoardResolvedInstructionDocument,
  BoardSetupEditDocument,
  BoardSetupQuestionDocument,
  BoardSetupRecordDocument
} from '../../@types/board/BoardPipelineDocuments.ts';
import type {
  BoardDeliversEntryDocument,
  BoardGateDefinitionDocument,
  BoardGatesStatisticsDocument,
  BoardPipelineDraftChangeDocument,
  BoardPipelineDraftReadingDocument,
  BoardPipelineRecordDefinitionDocument,
  BoardPipelineRecordDocument,
  BoardPipelineVersionDocument,
  BoardPipelineVersionReadingDocument,
  BoardPipelineVersionsDocument,
  BoardStepContextEntryDocument,
  BoardSwitchableApprovalStepDocument
} from '../../@types/board/BoardPipelineRecordDocuments.ts';
import type { BoardTicketDocument } from '../../@types/board/BoardTicketDocuments.ts';
import type {
  BoardDerivedSettingsSource,
  BoardFlowStage,
  BoardGatePhase,
  BoardMergePlacement,
  BoardNodeDialogTarget,
  BoardPipelineAgentRole,
  BoardPipelineNodeMark,
  BoardProfileRunState,
  BoardTicketWritingRoute
} from '../../@types/board/BoardVocabulary.ts';
import type { ProfileLogFollower, TranscriptFollower } from '../@types/BoardServices.ts';
import type { PipelineRecordClient }                   from '../api/PipelineRecordClient.ts';
import { BoardClockContext, type BoardClock }          from '../shared/BoardClock.ts';
import { PipelineRecordReaderContext }                 from '../views/pipeline/PipelineRecordReading.ts';
import { PipelineView }                                from '../views/pipeline/PipelineView.tsx';
import { BoardArtifactsReaderContext }                 from '../views/pipeline/panels/board-artifacts/BoardArtifactsReading.ts';
import { ArtifactStoragesReaderContext }               from '../views/pipeline/storage/StorageReading.ts';
import {
  EXAMPLE_AGENT_TOOLS,
  EXAMPLE_NOT_LAUNCHED,
  EXAMPLE_PIPELINE_AGENT,
  exampleBoardAgent,
  nothingFoundBoardAgent
} from './AgentFixture.ts';
import { fakeBoardArtifactsClient } from './BoardArtifactsFixture.ts';
import {
  boardStateFixture,
  exampleAgentJob,
  examplePageTicketFacts,
  exampleTicket
} from './BoardStateFixture.ts';
import { EXAMPLE_HOOK_POINTS, VERSION_TWO_HOOK_POINTS }                                from './ExampleHooksFixture.ts';
import { fakeControls, type FakeControls }                                             from './FakeControls.ts';
import { EXAMPLE_PREPARE_STEPS_RUN, gateStatisticsBeforeAnyRunOf, NO_GATE_STATISTICS } from './GateStatisticsFixture.ts';
import { EXAMPLE_HOOK_RULES }                                                          from './HookRulesFixture.ts';
import { onBoard }                                                                     from './OnBoard.ts';
import { ARTIFACT_STORAGES_FIXTURE }                                                   from './TicketArtifactsFixture.ts';

export type PipelineFixtureName =
  | 'A0'
  | 'A0-unreadable'
  | 'A0b-running'
  | 'A0b-at-billing'
  | 'A0b-at-billing-api'
  | 'A0b-stopped'
  | 'A0b-main-moved'
  | 'A0b-recheck'
  | 'A0b-apply-pending'
  | 'A1'
  | 'A1-not-launched'
  | 'landing-found'
  | 'landing-nothing-found'
  | 'agent-step-chosen'
  | 'agent-step-refused'
  | 'A5-no-agent'
  | 'forge-settings'
  | 'forge-settings-billing-not-offered'
  | 'A3b'
  | 'A3b-anchored-line-edited'
  | 'A2'
  | 'A2-question-open'
  | 'A2-designing'
  | 'A2-spec-then-plan'
  | 'A2-spec-then-plan-reviews-off'
  | 'A3-constitution-removed'
  | 'A3-fable-xhigh'
  | 'A4'
  | 'A4-committing'
  | 'A4-held'
  | 'A4-refused-unsigned'
  | 'A5'
  | 'A6'
  | 'A6-drawn-changes'
  | 'A6-re-review-removed'
  | 'A6b'
  | 'A7'
  | 'A7-insert-menu-open'
  | 'A7-human-code-review-without-review'
  | 'flow-merge-before-review'
  | 'flow-human-code-review-proposal'
  | 'flow-human-code-review-live'
  | 'flow-re-review-off'
  | 'profile-running'
  | 'profile-timed-out'
  | 'profile-stopped'
  | 'profile-passed'
  | 'header-both-usage-windows'
  | 'header-no-usage-windows'
  | 'view-mode'
  | 'view-mode-with-draft'
  | 'view-mode-review-off'
  | 'view-mode-unreadable'
  | 'view-mode-after-setup'
  | 'edit-mode-new-board'
  | 'edit-mode-review-off';

export const PIPELINE_FIXTURE_SETUP_ID = 'S1';

export const PIPELINE_FIXTURE_AGENT_JOB_ID = 'J4';

/** The moment a pipeline spec's clock stands at: 2 minutes 40 seconds after the pipeline agent's launch in `A1`. */
export const PIPELINE_FIXTURE_NOW = new Date('2026-11-12T09:30:00Z');

const PIPELINE_AGENT_LAUNCHED_AT = '2026-11-12T09:27:20Z';

/** What the Pipeline view takes beside its facts and route: followers that stream nothing, and a clock that stands still. */
export function pipelineViewServicesOf(followTranscript: TranscriptFollower = () => ({ close: () => undefined })): {
  readonly followTranscript: TranscriptFollower;
  readonly followProfileLog: ProfileLogFollower;
  readonly clock:            BoardClock;
  readonly boardStore:       null;
} {
  return {
    followTranscript,
    followProfileLog: () => () => undefined,
    clock:            { now: () => PIPELINE_FIXTURE_NOW, everySecond: () => () => undefined, after: () => () => undefined },
    boardStore:       null,
  };
}

/** A clock a spec moves on: it stands at the pipeline specs' moment until `moveBy`, which also runs every callback whose wait has passed. */
export interface MovingClock {
  readonly clock:  BoardClock;
  readonly moveBy: (milliseconds: number) => Promise<void>;
}

export function movingClockOf(): MovingClock {
  let nowMilliseconds = PIPELINE_FIXTURE_NOW.getTime();
  let waits: { readonly dueAt: number; readonly callback: () => void }[] = [];
  const clock: BoardClock = {
    now:         () => new Date(nowMilliseconds),
    everySecond: () => () => undefined,
    after:       (milliseconds, callback) => {
      const wait = { dueAt: nowMilliseconds + milliseconds, callback };
      waits.push(wait);
      return () => {
        waits = waits.filter((candidate) => candidate !== wait);
      };
    },
  };
  return {
    clock,
    moveBy: async (milliseconds) => {
      nowMilliseconds += milliseconds;
      const due = waits.filter((wait) => wait.dueAt <= nowMilliseconds);
      waits = waits.filter((wait) => wait.dueAt > nowMilliseconds);
      await act(async () => {
        due.forEach((wait) => wait.callback());
        await Promise.resolve();
        await Promise.resolve();
      });
    },
  };
}

export const PIPELINE_CHOICES_FIXTURE: BoardPipelineChoicesDocument = {
  models:  ['haiku', 'sonnet', 'opus', 'fable'],
  efforts: ['low', 'medium', 'high', 'xhigh', 'max'],
};

/** The pipeline agent's default pair as the forge serves it. */
export const PIPELINE_AGENT_DEFAULTS_FIXTURE: BoardAgentPairDocument = { model: 'opus', effort: 'high' };

const WORKER_PAIR = { model: 'opus', effort: 'medium', instructions: null } as const;

const RE_REVIEWER_PAIR = { model: 'sonnet', effort: 'high', instructions: null } as const;

const WORKER_SETTINGS: BoardAgentPairDocument = { model: 'opus', effort: 'medium' };

const RE_REVIEWER_SETTINGS: BoardAgentPairDocument = { model: 'sonnet', effort: 'high' };

const FIXTURE_THRESHOLD_LINES = 750;

const FIXTURE_RE_REVIEW_THRESHOLD_STEP_LINES = 50;

const COMMITTED_TICKETS: readonly BoardTicketDocument[] = ['11', '12', '13'].map((ticketId) => exampleTicket({
  id: ticketId, title: `Example committed ticket ${ticketId}`, status: 'committed', updated: '2026-11-12T09:00:00',
}));

const CONSTITUTION_MARKDOWN = [
  '# Example Agency constitution',
  '',
  '## Code',
  '- Use TypeScript in strict mode.',
  '- Name every identifier in full words.',
  '',
  '## Tests',
  '- Put each spec beside its module.',
  '- Never call a real network service in a spec.',
  '',
  '## Commits',
  '- Write one plain subject line per commit.',
  '',
  '## Reviews',
  '- Explain every finding with the file and the line.',
  '',
].join('\n');

const NO_PHASES = { build: [], review: [], merge: [] } as const;

export function exampleGate(name: string, run: string, changes: Partial<BoardPipelineGateDocument> = {}): BoardPipelineGateDocument {
  return {
    name, run, fix: null, runsIn: null, network: [], writes: [], ...changes,
  };
}

/** A pipeline as the forge holds it, everything it leaves out absent, unless the changes say otherwise. */
export function examplePipeline(changes: Partial<BoardPipelineDefinitionDocument> = {}): BoardPipelineDefinitionDocument {
  return {
    version:          5,
    prepare:          [],
    gates:            [],
    phases:           NO_PHASES,
    review:           null,
    airlock:          null,
    constitutionPath: null,
    agents:           {},
    approvals:        {},
    billing:          null,
    agent:            EXAMPLE_PIPELINE_AGENT,
    tools:            null,
    reach:            [],
    ...changes,
  };
}

const PROPOSED_PIPELINE = examplePipeline({
  prepare: [{ name: 'install', run: 'bun install --frozen-lockfile', runsIn: null }],
  gates:   [
    exampleGate('typecheck', 'bun run typecheck'),
    exampleGate('lint', 'bun run lint', { fix: 'bun run lint:fix' }),
    exampleGate('unit-tests', 'bun test'),
    exampleGate('browser-tests', 'bun run test:browser', { network: ['registry.example.com'] }),
  ],
  phases: {
    build:  ['typecheck', 'lint', 'unit-tests'],
    review: ['typecheck', 'lint', 'unit-tests'],
    merge:  ['typecheck', 'unit-tests', 'browser-tests'],
  },
  review:  { name: 'review', reReview: { thresholdLines: FIXTURE_THRESHOLD_LINES } },
  airlock: { reReview: { thresholdLines: FIXTURE_THRESHOLD_LINES } },
  agents:  {
    builder:            WORKER_PAIR,
    reviewer:           WORKER_PAIR,
    reReviewer:         RE_REVIEWER_PAIR,
    conflictReReviewer: RE_REVIEWER_PAIR,
  },
  approvals: { tickets: true, merge: false },
  billing:   { mode: 'subscription' },
});

const MINIMAL_PIPELINE = examplePipeline();

function constitutionEntry(readByRoles: BoardPipelineAgentRole[], applied: boolean): BoardResolvedInstructionDocument {
  return {
    entry: { kind: 'constitution' }, fileName: applied ? 'forge/constitution.md' : 'constitution.md', readByRoles, text: CONSTITUTION_MARKDOWN, textIsCut: false,
  };
}

function defaultBriefEntry(role: BoardPipelineAgentRole, readByRoles: BoardPipelineAgentRole[]): BoardResolvedInstructionDocument {
  return {
    entry: { kind: 'default-brief', role }, fileName: `${role}.md`, readByRoles, text: `Example default brief of the ${role} role.`, textIsCut: false,
  };
}

/** The node-to-dialog table as the forge's flow graph applies it. */
function exampleDialogTargetOf(node: Partial<BoardFlowNodeDocument> & Pick<BoardFlowNodeDocument, 'nodeKind'>): BoardNodeDialogTarget | null {
  switch (node.nodeKind) {
    case 'ticket-creation':
    case 'spec-writing':
    case 'plan-writing':
    case 'builder':
      return 'agent-step';
    case 'review':
      return 'review-step';
    case 're-review':
      return node.role === 'reReviewer' ? 'review-step-re-review' : 'merge-step-re-review';
    case 'merge-main-into-tree':
      return node.mergePlacement === 'before-review' ? null : 'merge-step';
    case 'gates':
      return 'gates-tab';
    default:
      return null;
  }
}

function exampleNode(changes: Partial<BoardFlowNodeDocument> & Pick<BoardFlowNodeDocument, 'nodeId' | 'nodeKind'>): BoardFlowNodeDocument {
  return {
    dialogTarget:       exampleDialogTargetOf(changes),
    role:               null,
    settings:           null,
    instructionEntries: [],
    derivedFrom:        null,
    mergePlacement:     null,
    phase:              null,
    conditional:        false,
    thresholdLines:     null,
    switchState:        null,
    gateChips:          [],
    mark:               'unchanged',
    questionIds:        [],
    ...changes,
  };
}

const CONSTITUTION_READERS: BoardPipelineAgentRole[] = ['builder', 'reviewer', 'reReviewer', 'conflictReReviewer'];

const REVIEWER_BRIEF_READERS: BoardPipelineAgentRole[] = ['reviewer', 'reReviewer', 'conflictReReviewer'];

const PRODUCT_OWNER_BRIEF = defaultBriefEntry('productOwner', ['productOwner']);

function mergeNode(nodeId: string, mergePlacement: BoardMergePlacement, derivedFrom: BoardDerivedSettingsSource, mark: BoardPipelineNodeMark): BoardFlowNodeDocument {
  return exampleNode({
    nodeId, nodeKind: 'merge-main-into-tree', mergePlacement, derivedFrom, settings: WORKER_SETTINGS, mark,
  });
}

/** A re-reviewer's resolved list, as the forge's flow graph gives every role node: the constitution, the reviewer's brief, its own. */
function reReviewerEntriesOf(role: 'reReviewer' | 'conflictReReviewer', applied: boolean): BoardResolvedInstructionDocument[] {
  return [constitutionEntry(CONSTITUTION_READERS, applied), defaultBriefEntry('reviewer', REVIEWER_BRIEF_READERS), defaultBriefEntry(role, [role])];
}

function reReviewNode(nodeId: string, role: 'reReviewer' | 'conflictReReviewer', thresholdLines: number, mark: BoardPipelineNodeMark, applied: boolean): BoardFlowNodeDocument {
  return exampleNode({
    nodeId, nodeKind: 're-review', role, settings: RE_REVIEWER_SETTINGS, conditional: true, thresholdLines, mark, instructionEntries: reReviewerEntriesOf(role, applied),
  });
}

function withNodeChanged(flow: BoardPipelineFlowDocument, nodeId: string, changes: Partial<BoardFlowNodeDocument>): BoardPipelineFlowDocument {
  return { ...flow, nodes: flow.nodes.map((node) => (node.nodeId === nodeId ? { ...node, ...changes } : node)) };
}

function forwardEdge(from: string, to: string, changes: Partial<BoardFlowEdgeDocument> = {}): BoardFlowEdgeDocument {
  return {
    from, to, tone: 'forward', labelKind: null, active: false, ...changes,
  };
}

function rollbackEdge(from: string, to: string, labelKind: BoardFlowEdgeDocument['labelKind']): BoardFlowEdgeDocument {
  return forwardEdge(from, to, { tone: 'rollback', labelKind });
}

const GATE_PHASES: readonly BoardGatePhase[] = ['build', 'review', 'merge'];

function gateRowsOf(pipeline: Pick<BoardPipelineDefinitionDocument, 'prepare' | 'gates' | 'phases'>, mark: BoardPipelineNodeMark): BoardPipelineFlowDocument['gateRows'] {
  const rowsOfPhase = (phase: BoardGatePhase): BoardGateRowDocument[] => {
    const gateNames = pipeline.phases[phase];
    if (gateNames.length === 0) return [];
    const prepareRows: BoardGateRowDocument[] = pipeline.prepare.map((step) => ({
      rowKind: 'prepare', name: step.name, run: step.run, fix: null, runsIn: null, network: [], alsoInPhases: [], mark,
    }));
    const gateRows = gateNames.map((gateName): BoardGateRowDocument => {
      const gate = pipeline.gates.find((candidate) => candidate.name === gateName);
      return {
        rowKind:      'gate',
        name:         gateName,
        run:          gate?.run ?? '',
        fix:          gate?.fix ?? null,
        runsIn:       gate?.runsIn ?? null,
        network:      gate?.network ?? [],
        alsoInPhases: GATE_PHASES.filter((other) => other !== phase && pipeline.phases[other].includes(gateName)),
        mark,
      };
    });
    return [...prepareRows, ...gateRows];
  };
  return { build: rowsOfPhase('build'), review: rowsOfPhase('review'), merge: rowsOfPhase('merge') };
}

interface FlowShape {
  readonly pipeline:        Pick<BoardPipelineDefinitionDocument, 'prepare' | 'gates' | 'phases' | 'review' | 'airlock'>;
  readonly stage:           BoardFlowStage;
  readonly mark:            BoardPipelineNodeMark;
  readonly humanCodeReview: boolean;
  readonly applied:         boolean;
  /** Absent draws one ticket's two steps. */
  readonly ticketWriting?:  BoardTicketWritingRoute;
  /** The spec's and the plan's review switches in the spec-then-plan route; absent is on. */
  readonly documentReview?: 'on' | 'off';
}

const SPEC_AGENT_SETTINGS: BoardAgentPairDocument = { model: 'sonnet', effort: 'medium' };

const PLAN_AGENT_SETTINGS: BoardAgentPairDocument = { model: 'opus', effort: 'high' };

/** The Ticket phase's steps as the forge draws them for the route: one ticket's, or the spec's and the plan's, which the draft added. */
function ticketNodesOf(shape: FlowShape): BoardFlowNodeDocument[] {
  const { mark } = shape;
  if (shape.ticketWriting !== 'spec-then-plan') {
    return [
      exampleNode({
        nodeId: 'ticket-creation', nodeKind: 'ticket-creation', role: 'productOwner', settings: WORKER_SETTINGS, mark, instructionEntries: [PRODUCT_OWNER_BRIEF],
      }),
      exampleNode({
        nodeId: 'human-ticket-review', nodeKind: 'human-ticket-review', switchState: 'on', mark
      }),
    ];
  }
  const writingMark: BoardPipelineNodeMark = shape.stage === 'live' ? mark : 'new';
  const switchState = shape.documentReview ?? 'on';
  return [
    exampleNode({
      nodeId:             'spec-writing',
      nodeKind:           'spec-writing',
      role:               'specAgent',
      settings:           SPEC_AGENT_SETTINGS,
      mark:               writingMark,
      instructionEntries: [constitutionEntry(['specAgent', 'planAgent', ...CONSTITUTION_READERS], shape.applied), defaultBriefEntry('specAgent', ['specAgent'])],
    }),
    exampleNode({
      nodeId: 'human-spec-review', nodeKind: 'human-spec-review', switchState, mark: writingMark
    }),
    exampleNode({
      nodeId:             'plan-writing',
      nodeKind:           'plan-writing',
      role:               'planAgent',
      settings:           PLAN_AGENT_SETTINGS,
      mark:               writingMark,
      instructionEntries: [constitutionEntry(['specAgent', 'planAgent', ...CONSTITUTION_READERS], shape.applied), defaultBriefEntry('planAgent', ['planAgent'])],
    }),
    exampleNode({
      nodeId: 'human-plan-review', nodeKind: 'human-plan-review', switchState, mark: writingMark
    }),
  ];
}

/** The nodes, edges and slots of a pipeline, as the forge's flow graph would draw them for the shape given. */
function flowOf(shape: FlowShape, changes: Partial<BoardPipelineFlowDocument> = {}): BoardPipelineFlowDocument {
  const {
    pipeline, mark, humanCodeReview, applied
  } = shape;
  const { review } = pipeline;
  const reviewReReview = review?.reReview ?? null;
  const airlockReReview = pipeline.airlock?.reReview ?? null;
  const chipsOf = (phase: BoardGatePhase): BoardFlowNodeDocument['gateChips'] => pipeline.phases[phase].map((gateName) => ({ gateName, mark }));
  const lastWorker = review === null ? 'builder' : 'last-worker';
  const nodes: BoardFlowNodeDocument[] = [
    ...ticketNodesOf(shape),
    exampleNode({
      nodeId:             'builder',
      nodeKind:           'builder',
      role:               'builder',
      settings:           WORKER_SETTINGS,
      mark,
      instructionEntries: [constitutionEntry(CONSTITUTION_READERS, applied), defaultBriefEntry('builder', ['builder'])],
    }),
    ...(pipeline.phases.build.length === 0 ? [] : [exampleNode({
      nodeId: 'gates-build', nodeKind: 'gates', phase: 'build', gateChips: chipsOf('build'), mark,
    })]),
    ...(review === null ? [] : [
      exampleNode({ ...mergeNode('merge-before-review', 'before-review', 'builder', mark), gateChips: chipsOf('build') }),
      exampleNode({
        nodeId:             'review',
        nodeKind:           'review',
        role:               'reviewer',
        settings:           WORKER_SETTINGS,
        mark,
        instructionEntries: [constitutionEntry(CONSTITUTION_READERS, applied), defaultBriefEntry('reviewer', REVIEWER_BRIEF_READERS)],
      }),
      exampleNode({
        nodeId: 'gates-review', nodeKind: 'gates', phase: 'review', gateChips: chipsOf('review'), mark,
      }),
      ...(reviewReReview === null ? [] : [reReviewNode('re-review', 'reReviewer', reviewReReview.thresholdLines, mark, applied)]),
    ]),
    ...(humanCodeReview ? [
      mergeNode('merge-before-human-code-review', 'before-human-code-review', lastWorker, mark),
      ...(airlockReReview === null ? [] : [exampleNode({
        nodeId:             're-review-before-human-code-review',
        nodeKind:           're-review',
        role:               'conflictReReviewer',
        settings:           RE_REVIEWER_SETTINGS,
        conditional:        true,
        thresholdLines:     airlockReReview.thresholdLines,
        instructionEntries: reReviewerEntriesOf('conflictReReviewer', applied),
        mark,
      })]),
      exampleNode({
        nodeId: 'gates-review-again', nodeKind: 'gates', phase: review === null ? 'build' : 'review', gateChips: chipsOf(review === null ? 'build' : 'review'), mark,
      }),
    ] : []),
    exampleNode({
      nodeId: 'human-code-review', nodeKind: 'human-code-review', switchState: humanCodeReview ? 'on' : 'off', mark
    }),
    ...(humanCodeReview ? [] : [exampleNode({ nodeId: 'ready-for-airlock', nodeKind: 'ready-for-airlock', mark })]),
    exampleNode({ nodeId: 'airlock', nodeKind: 'airlock', mark }),
    exampleNode({
      nodeId: 'merge-in-airlock', nodeKind: 'merge-main-into-tree', mergePlacement: 'airlock', derivedFrom: lastWorker, settings: WORKER_SETTINGS, mark,
    }),
    ...(airlockReReview === null ? [] : [reReviewNode('re-review-in-airlock', 'conflictReReviewer', airlockReReview.thresholdLines, mark, applied)]),
    ...(pipeline.phases.merge.length === 0 ? [] : [exampleNode({
      nodeId: 'gates-merge', nodeKind: 'gates', phase: 'merge', gateChips: chipsOf('merge'), mark,
    })]),
    exampleNode({ nodeId: 'fast-forward-main', nodeKind: 'fast-forward-main', mark }),
  ];
  const nodeIds = nodes.map((node) => node.nodeId).filter((nodeId) => nodeId !== 'airlock');
  const live = shape.stage === 'live';
  const edges: BoardFlowEdgeDocument[] = [
    ...nodeIds.slice(1).map((nodeId, i) => forwardEdge(nodeIds[i] ?? '', nodeId, {
      active:    live,
      labelKind: nodeIds[i] === 'merge-before-review' ? 'all-green' : null,
    })),
    ...(pipeline.phases.build.length === 0 ? [] : [rollbackEdge('gates-build', 'builder', 'red-builder-fixes')]),
    ...(review === null ? [] : [
      rollbackEdge('merge-before-review', 'builder', 'conflict-or-red-builder-fixes'),
      rollbackEdge('gates-review', 'review', 'red-reviewer-fixes'),
    ]),
    ...(reviewReReview === null ? [] : [forwardEdge('re-review', 'gates-review', { tone: 'loop', labelKind: 'gates-again-after-re-review' })]),
    ...(pipeline.phases.merge.length === 0 ? [] : [rollbackEdge('gates-merge', 'merge-in-airlock', 'red-last-worker-fixes')]),
  ];
  return {
    nodes,
    edges,
    insertSlots:       [],
    occupants:         [],
    gateRows:          gateRowsOf(pipeline, mark),
    changeList:        [],
    ticketIdsInFlight: [],
    toolbarStage:      shape.stage,
    ...changes,
  };
}

function proposalFlow(changes: Partial<BoardPipelineFlowDocument> = {}): BoardPipelineFlowDocument {
  return flowOf({
    pipeline: PROPOSED_PIPELINE, stage: 'proposal', mark: 'proposed', humanCodeReview: false, applied: false,
  }, changes);
}

function liveFlow(changes: Partial<BoardPipelineFlowDocument> = {}): BoardPipelineFlowDocument {
  return flowOf({
    pipeline: PROPOSED_PIPELINE, stage: 'live', mark: 'unchanged', humanCodeReview: false, applied: true,
  }, changes);
}

/** The minimal pipeline: no review, so no merge before review, and the + slots after the Builder and in the train. */
function minimalFlow(changes: Partial<BoardPipelineFlowDocument> = {}): BoardPipelineFlowDocument {
  const nodes: BoardFlowNodeDocument[] = [
    exampleNode({
      nodeId: 'ticket-creation', nodeKind: 'ticket-creation', role: 'productOwner', settings: WORKER_SETTINGS
    }),
    exampleNode({ nodeId: 'human-ticket-review', nodeKind: 'human-ticket-review', switchState: 'on' }),
    exampleNode({
      nodeId: 'builder', nodeKind: 'builder', role: 'builder', settings: WORKER_SETTINGS, instructionEntries: [defaultBriefEntry('builder', ['builder'])],
    }),
    exampleNode({ nodeId: 'airlock', nodeKind: 'airlock' }),
    exampleNode({
      nodeId: 'merge-in-airlock', nodeKind: 'merge-main-into-tree', mergePlacement: 'airlock', derivedFrom: 'builder', settings: WORKER_SETTINGS,
    }),
    exampleNode({ nodeId: 'fast-forward-main', nodeKind: 'fast-forward-main' }),
  ];
  const insertSlots: BoardInsertSlotDocument[] = [
    { slotId: 'after-builder', after: 'builder', offeredSteps: ['build-gates', 'review', 'human-code-review'] },
    { slotId: 'airlock', after: 'merge-in-airlock', offeredSteps: ['merge-gates', 'airlock-re-review'] },
  ];
  return {
    nodes,
    edges: [
      forwardEdge('ticket-creation', 'human-ticket-review'),
      forwardEdge('human-ticket-review', 'builder'),
      forwardEdge('builder', 'merge-in-airlock'),
      forwardEdge('merge-in-airlock', 'fast-forward-main'),
    ],
    insertSlots,
    occupants:         [],
    gateRows:          { build: [], review: [], merge: [] },
    changeList:        [],
    ticketIdsInFlight: [],
    toolbarStage:      'editing',
    ...changes,
  };
}

const ANCHORED_LINE = '- Use TypeScript in strict mode.';

function constitutionDraft(changes: Partial<BoardConstitutionDraftDocument> = {}): BoardConstitutionDraftDocument {
  return {
    markdown:    CONSTITUTION_MARKDOWN,
    annotations: [
      {
        lineText: ANCHORED_LINE, occurrence: 1, kind: 'research', path: 'tsconfig.json',
      },
      {
        lineText: '- Put each spec beside its module.', occurrence: 1, kind: 'contributing', path: 'CONTRIBUTING.md',
      },
      {
        lineText: '- Write one plain subject line per commit.', occurrence: 1, kind: 'installed-default', path: null,
      },
    ],
    draftedFrom: { contributing: true, research: true, installedDefault: false },
    revision:    3,
    ...changes,
  };
}

function setupQuestion(changes: Partial<BoardSetupQuestionDocument> & Pick<BoardSetupQuestionDocument, 'questionId' | 'step'>): BoardSetupQuestionDocument {
  return {
    subject:     null,
    question:    'Should the example browser tests run before every merge?',
    context:     'They need the example registry and take four minutes.',
    options:     [{ letter: 'a', text: 'Yes, in the merge phase' }, { letter: 'b', text: 'No, leave them out' }],
    recommended: ['a'],
    multiple:    false,
    answer:      null,
    ...changes,
  };
}

const PIPELINE_AGENT_JOB = exampleAgentJob({
  id: PIPELINE_FIXTURE_AGENT_JOB_ID, kind: 'pipeline-agent', role: 'pipeline-agent', ticketIds: [], launchedAt: PIPELINE_AGENT_LAUNCHED_AT
});

const ANSWERED_RESEARCH_QUESTION = setupQuestion({
  questionId: 'Q1',
  step:       'research',
  subject:    { kind: 'finding', reference: 'F6' },
  question:   'Is the example dev server a gate?',
  answer:     { form: 'letters', letters: ['b'], answeredAt: '2026-11-12T09:20:00' },
});

const OPEN_DESIGN_QUESTION = setupQuestion({ questionId: 'Q3', step: 'pipeline', subject: { kind: 'gate', reference: 'browser-tests' } });

function exampleEdit(changes: Partial<BoardSetupEditDocument> & Pick<BoardSetupEditDocument, 'editId' | 'field'>): BoardSetupEditDocument {
  return {
    by: 'user', summary: '', undone: false, ...changes,
  };
}

/** The proposed pipeline with a spec, then a plan, each read by the builder always and by the reviewer as the forge defaults it. */
const SPEC_THEN_PLAN_PIPELINE = examplePipeline({
  ...PROPOSED_PIPELINE,
  ticketWriting: 'spec-then-plan',
  approvals:     {
    tickets: true, merge: false, spec: true, plan: true
  },
});

/** The pipeline agent's newest edit: the route the owner asked for. */
const TICKET_WRITING_EDIT_ID = 'E4';

const USER_EDITS: readonly BoardSetupEditDocument[] = [
  exampleEdit({
    editId: 'E1', by: 'agent', field: 'gate:typecheck', summary: 'Example: typecheck runs in every phase.'
  }),
  exampleEdit({ editId: 'E2', field: 'role:reviewer', summary: 'Example: the reviewer runs on opus.' }),
  exampleEdit({ editId: 'E3', field: 'approval:tickets', summary: 'Example: User readies each draft.' }),
];

/** The proposal's changes against the smallest pipeline: the edits `E1` to `E3` made three of them, so those rows have an Undo. */
const PROPOSAL_CHANGES: readonly BoardPipelineChangeDocument[] = [
  { field: 'prepare:install', changeKind: 'new', editId: null },
  { field: 'gate:typecheck', changeKind: 'new', editId: 'E1' },
  { field: 'gate:lint', changeKind: 'new', editId: null },
  { field: 'gate:unit-tests', changeKind: 'new', editId: null },
  { field: 'gate:browser-tests', changeKind: 'new', editId: null },
  { field: 'review', changeKind: 'new', editId: null },
  { field: 'airlock', changeKind: 'new', editId: null },
  { field: 'role:reviewer', changeKind: 'changed', editId: 'E2' },
  { field: 'approval:tickets', changeKind: 'changed', editId: 'E3' },
];

function setupRecord(changes: Partial<BoardSetupRecordDocument> = {}): BoardSetupRecordDocument {
  return {
    setupId:    PIPELINE_FIXTURE_SETUP_ID,
    mode:       'setup',
    stepStates: {
      billing: 'done', research: 'done', constitution: 'done', pipeline: 'in-progress', apply: 'not-started',
    },
    currentStep:     'pipeline',
    billing:         { mode: 'subscription' },
    agent:           EXAMPLE_PIPELINE_AGENT,
    tools:           EXAMPLE_AGENT_TOOLS,
    agentJobId:      PIPELINE_FIXTURE_AGENT_JOB_ID,
    snapshotCommit:  '1111111111111111111111111111111111111111',
    readyToContinue: [],
    findings:        [
      {
        findingId: 'F1', topic: 'stack', label: 'Language', value: 'TypeScript', sourcePaths: ['tsconfig.json'], script: null, needsRecheck: false,
      },
      {
        findingId: 'F2', topic: 'conventions', label: 'Specs', value: 'beside their module', sourcePaths: ['CONTRIBUTING.md'], script: null, needsRecheck: false,
      },
      {
        findingId:   'F3',
        topic:       'scripts',
        label:       'typecheck',
        value:       null,
        sourcePaths: ['package.json'],
        script:      {
          name: 'typecheck', run: 'bun run typecheck', meaning: 'Checks the example types.', gateCandidate: 'gate', needs: [],
        },
        needsRecheck: false,
      },
      {
        findingId:   'F4',
        topic:       'scripts',
        label:       'browser-tests',
        value:       null,
        sourcePaths: ['package.json'],
        script:      {
          name: 'browser-tests', run: 'bun run test:browser', meaning: 'Runs the example browser tests.', gateCandidate: 'unsure', needs: ['network'],
        },
        needsRecheck: false,
      },
    ],
    questions:                  [ANSWERED_RESEARCH_QUESTION],
    constitution:               constitutionDraft(),
    draft:                      PROPOSED_PIPELINE,
    draftRevision:              7,
    edits:                      [...USER_EDITS],
    replacesUnreadablePipeline: false,
    check:                      null,
    shownStep:                  changes.currentStep ?? 'pipeline',
    leftAt:                     '2026-11-12T10:00:00',
    agentNotFound:              null,
    ...changes,
  };
}

function setupFacts(record: BoardSetupRecordDocument, changes: Partial<BoardPipelineSetupDocument> = {}): BoardPipelineSetupDocument {
  const { constitution } = record;
  return {
    record,
    summary: {
      stackItemCount:                record.findings.filter((finding) => finding.topic === 'stack').length,
      scriptCount:                   record.findings.filter((finding) => finding.script !== null).length,
      answeredResearchQuestionCount: record.questions.filter((question) => question.step === 'research' && question.answer !== null).length,
      prepareStepCount:              record.draft?.prepare.length ?? 0,
      gateCountByPhase:              {
        build:  record.draft?.phases.build.length ?? 0,
        review: record.draft?.phases.review.length ?? 0,
        merge:  record.draft?.phases.merge.length ?? 0,
      },
      userEditsKeptCount: record.edits.filter((edit) => edit.by === 'user' && !edit.undone).length,
    },
    openQuestionCount:   record.questions.filter((question) => question.answer === null).length,
    agentJobState:       'running',
    mainMovedByCommits:  0,
    constitutionHtml:    constitution === null ? null : '<h1>Example Agency constitution</h1>',
    constitutionOutline: constitution === null ? null : { sectionCount: 4, ruleCount: 6 },
    annotations:         constitution === null ? [] : constitution.annotations,
    readByRoles:         ['builder', 'reviewer', 'reReviewer', 'conflictReReviewer'],
    applyState:          null,
    applyRefusal:        null,
    continueHold:        null,
    billingKey:          null,
    apply:               { committedPaths: ['forge/constitution.md'], storageAdapterId: 'files' },
    ...changes,
  };
}

const APPLIED_PIPELINE: BoardAppliedPipelineDocument = {
  readingVerdict: 'readable',
  pipeline:       PROPOSED_PIPELINE,
  contentHash:    'example-content-hash-0001',
  fileText:       `${JSON.stringify(PROPOSED_PIPELINE, null, 2)}\n`,
  application:    { appliedRevision: 2, appliedAt: '2026-11-12T10:30:00', constitutionCommit: '2222222222222222222222222222222222222222' },
};

const MINIMAL_APPLIED_PIPELINE: BoardAppliedPipelineDocument = {
  readingVerdict: 'readable',
  pipeline:       MINIMAL_PIPELINE,
  contentHash:    'example-content-hash-0002',
  fileText:       `${JSON.stringify(MINIMAL_PIPELINE)}\n`,
  application:    null,
};

/** The record's rules of a new hook beside no gate's statistics, as a board with no version applied has them. */
const RULES_BEFORE_ANY_RUN = { hookRules: EXAMPLE_HOOK_RULES, gateStatistics: NO_GATE_STATISTICS, prepareStepsRun: EXAMPLE_PREPARE_STEPS_RUN } as const;

/** The pipeline facts of a board with no pipeline, no setup and no flow, unless the changes say otherwise. */
function pipelineFactsOf(changes: Partial<BoardPipelineFactsDocument>): BoardPipelineFactsDocument {
  return {
    record:         { appliedVersion: { readingVerdict: 'absent' }, draft: { readingVerdict: 'absent' }, ...RULES_BEFORE_ANY_RUN },
    applied:        { readingVerdict: 'absent' },
    setup:          null,
    flow:           null,
    profileRuns:    [],
    gateCacheMarks: [],
    stepRunTimes:   [],
    history:        [],
    choices:        PIPELINE_CHOICES_FIXTURE,
    agentDefaults:  PIPELINE_AGENT_DEFAULTS_FIXTURE,
    ...changes,
  };
}

/**
 * The base board with three more committed tickets, a limit of two, the pipeline facts given, and the worker effort, rework threshold,
 * re-review step and re-reviewers' default briefs the forge serves for its pipeline dialogs.
 */
function pipelineBoardState(pipelineChanges: Partial<BoardPipelineFactsDocument>, changes: Partial<BoardDocument> = {}): BoardDocument {
  const base = boardStateFixture();
  const tickets = [...base.page.tickets, ...COMMITTED_TICKETS];
  return boardStateFixture({
    pipeline: pipelineFactsOf(pipelineChanges),
    limits:   {
      ...base.limits,
      workerEffort:               WORKER_SETTINGS.effort,
      reworkRoundThresholdLines:  FIXTURE_THRESHOLD_LINES,
      reReviewThresholdStepLines: FIXTURE_RE_REVIEW_THRESHOLD_STEP_LINES,
      defaultAgentPairOfRole:     {
        ...base.limits.defaultAgentPairOfRole,
        productOwner:       WORKER_SETTINGS,
        builder:            WORKER_SETTINGS,
        reviewer:           WORKER_SETTINGS,
        reReviewer:         WORKER_SETTINGS,
        conflictReReviewer: WORKER_SETTINGS,
      },
      defaultInstructionsOfRole: {
        ...base.limits.defaultInstructionsOfRole,
        reReviewer:         [{ kind: 'constitution' }, { kind: 'default-brief', role: 'reviewer' }, { kind: 'default-brief', role: 'reReviewer' }],
        conflictReReviewer: [{ kind: 'constitution' }, { kind: 'default-brief', role: 'reviewer' }, { kind: 'default-brief', role: 'conflictReReviewer' }],
      },
    },
    concurrency: { limit: 2, agentsInFlight: 0 },
    page:        { ...base.page, tickets, facts: { ...base.page.facts, tickets: tickets.map(examplePageTicketFacts) } },
    ...changes,
  });
}

/** The pipeline record's gates of Example Storefront, defined once and placed per gate step. */
const RECORD_GATES: readonly BoardGateDefinitionDocument[] = [
  ['gate-1', 'lint', 'biome check .'],
  ['gate-2', 'typecheck', 'tsc -b'],
  ['gate-3', 'test', 'bun test --bail'],
  ['gate-4', 'e2e', 'playwright test'],
].map(([gateId, name, command]) => ({
  gateId:                gateId as BoardGateDefinitionDocument['gateId'],
  name:                  name ?? '',
  folder:                null,
  command:               command ?? '',
  fixCommand:            null,
  network:               gateId === 'gate-4' ? { kind: 'reaches', domains: ['staging.example.com'] } : { kind: 'does-not-reach' },
  writesOutsideWorktree: [],
  definedBy:             [],
  forgeOnly:             false,
}));

const RECORD_THRESHOLD_LINES = 750;

const CONSTITUTION = { kind: 'constitution' } as const;

/** What the builder and the reviewers read by default: the ticket's own document of both routes, the plan and the constitution. */
const CODE_READER_CONTEXT: readonly BoardStepContextEntryDocument[] = [
  { kind: 'delivered-file', fileName: 'ticket.md' },
  { kind: 'delivered-file', fileName: 'spec.md' },
  { kind: 'delivered-file', fileName: 'plan.md' },
  CONSTITUTION,
];

const SPEC_DELIVERS: readonly BoardDeliversEntryDocument[] = [{ fileName: 'spec.md', expects: { kind: 'exactly-one' } }];

const TICKET_DELIVERS: readonly BoardDeliversEntryDocument[] = [{ fileName: 'ticket.md', expects: { kind: 'exactly-one' } }];

/** The plan with its illustrations and notes; the test criteria are the hook Test criteria's. */
const PLAN_DELIVERS: readonly BoardDeliversEntryDocument[] = [
  { fileName: 'plan.md', expects: { kind: 'exactly-one' } },
  { fileName: 'illustration-*.html', expects: { kind: 'any-number', atMost: null } },
  { fileName: 'notes-*.md', expects: { kind: 'at-least-one', atMost: 5 } },
];

/** Example Storefront's pipeline as version 3 holds it: spec, then plan, every approval on, Review on, User approving the code, five hooks. */
export function exampleRecordDefinition(changes: Partial<BoardPipelineRecordDefinitionDocument> = {}): BoardPipelineRecordDefinitionDocument {
  const agentStep = (name: string, delivers: readonly BoardDeliversEntryDocument[] = [], context: readonly BoardStepContextEntryDocument[] = CODE_READER_CONTEXT) => ({
    name, model: 'opus', effort: 'high', context, delivers
  } as const);
  const returnsTheWorkTwice = { kind: 'returns-the-work', atMostTimes: 2 } as const;
  const approvalStep = (name: string, fileNames: readonly string[]): BoardSwitchableApprovalStepDocument => ({
    name, enabled: true, mustSignOff: fileNames.map((fileName) => ({ kind: 'delivered-file', fileName })), alsoSee: [], showMe: 'what-changed-since-signed-off',
  });
  return {
    ticketPhase: {
      route:        'spec-then-plan',
      spec:         { ...agentStep('Spec', SPEC_DELIVERS, [CONSTITUTION]), turnsUntilFirstDelivery: 75 },
      specApproval: approvalStep('Approve the spec', ['spec.md']),
      plan:         {
        ...agentStep('Plan', PLAN_DELIVERS, [{ kind: 'delivered-file', fileName: 'spec.md' }, CONSTITUTION]),
        turnsUntilFirstDelivery: 75,
        howThePlanIsMade:        'in-a-conversation-with-you',
      },
      planApproval: {
        ...approvalStep('Approve the plan and test criteria', ['plan.md', 'test-criteria.md', 'illustration-*.html']),
        alsoSee: [{ kind: 'delivered-file', fileName: 'notes-*.md' }],
      },
      ticket:         { ...agentStep('Ticket', TICKET_DELIVERS, [CONSTITUTION]), turnsUntilFirstDelivery: 75 },
      ticketApproval: approvalStep('Approve the ticket', ['ticket.md']),
    },
    buildPhase: {
      builder:    { ...agentStep('Builder'), boundTurns: 150 },
      buildGates: {
        name: 'Build gates', placedGateIds: ['gate-1', 'gate-2', 'gate-3'], enabled: true, whenAGateFails: returnsTheWorkTwice
      },
    },
    reviewPhase: {
      enabled:     true,
      reviewGates: {
        name: 'Review gates', placedGateIds: ['gate-2', 'gate-3'], enabled: true, whenAGateFails: returnsTheWorkTwice
      },
      reviewer: { ...agentStep('Reviewer'), boundTurns: 75, readsTheCode: true },
      reReview: {
        ...agentStep('Re-review'), boundTurns: 75, readsTheCode: true, thresholdLines: RECORD_THRESHOLD_LINES
      },
    },
    mergePhase: {
      codeApprover: 'you-approve-the-code',
      codeApproval: {
        name:                               'Approve the code',
        mustSignOff:                        [],
        alsoSee:                            [{ kind: 'delivered-file', fileName: 'spec.md' }],
        showMe:                             'what-changed-since-signed-off',
        askedAgainAfterMergeThresholdLines: RECORD_THRESHOLD_LINES,
      },
      airlockMerge: {
        name:                                'Airlock merge',
        placedGateIds:                       ['gate-2', 'gate-3', 'gate-4'],
        whenAGateFails:                      returnsTheWorkTwice,
        runMergeGates:                       true,
        reReviewAfterConflictThresholdLines: RECORD_THRESHOLD_LINES,
      },
    },
    hookPoints:   EXAMPLE_HOOK_POINTS,
    gates:        RECORD_GATES,
    prepareSteps: [{
      prepareStepId: 'prepare-1', name: 'install', folder: null, command: 'bun install', network: { kind: 'does-not-reach' },
    }],
    ticketArtifactStorage: { adapterId: 'files' },
    ...changes,
  };
}

/** Version 1 ran a ticket on the one-ticket route; version 2 merged without e2e or Changelog note; version 3, applied today, is the definition above. */
const BASE_DEFINITION = exampleRecordDefinition();

const VERSION_DEFINITIONS: Readonly<Record<number, BoardPipelineRecordDefinitionDocument>> = {
  1: exampleRecordDefinition({ ticketPhase: { ...BASE_DEFINITION.ticketPhase, route: 'single-ticket' } }),
  2: exampleRecordDefinition({
    mergePhase: { ...BASE_DEFINITION.mergePhase, airlockMerge: { ...BASE_DEFINITION.mergePhase.airlockMerge, placedGateIds: ['gate-2', 'gate-3'] } },
    hookPoints: VERSION_TWO_HOOK_POINTS,
  }),
  3: BASE_DEFINITION,
};

function recordVersion(
  versionNumber: number,
  appliedAt: string,
  application: BoardPipelineVersionDocument['application'],
): BoardPipelineVersionDocument {
  return {
    versionNumber,
    appliedAt,
    application,
    appliedThrough:       'api',
    rolledBackTo:         null,
    boardDocumentsCommit: null,
    definition:           VERSION_DEFINITIONS[versionNumber] ?? exampleRecordDefinition(),
  };
}

const RECORD_VERSIONS: readonly BoardPipelineVersionDocument[] = [
  recordVersion(1, '2026-11-03T14:05:00+00:00', 'apply-pipeline'),
  recordVersion(2, '2026-11-10T11:40:00+00:00', 'update-pipeline'),
  recordVersion(3, '2026-11-12T08:30:00+00:00', 'update-pipeline'),
];

/** The newest of the record's three versions, which a board with a record applies. */
const APPLIED_RECORD_VERSION: BoardPipelineVersionDocument = RECORD_VERSIONS[RECORD_VERSIONS.length - 1] ?? RECORD_VERSIONS[0] as BoardPipelineVersionDocument;

/** What `PipelineRecordClient.readVersions` reads of the record: its three versions, the third applied. */
export const PIPELINE_VERSIONS_FIXTURE: BoardPipelineVersionsDocument = {
  readingVerdict:       'readable',
  versions:             RECORD_VERSIONS.map(({ definition, ...summary }) => summary),
  appliedVersionNumber: APPLIED_RECORD_VERSION.versionNumber,
};

/** What `PipelineRecordClient.readVersion` reads of the record for a number: that version, or a malformed reading for a number with none. */
export function pipelineVersionReadingOf(versionNumber: number): BoardPipelineVersionReadingDocument {
  const version = RECORD_VERSIONS.find((candidate) => candidate.versionNumber === versionNumber);
  return version === undefined ? { readingVerdict: 'malformed', reason: `version ${String(versionNumber)} has no file` } : { readingVerdict: 'readable', version };
}

/**
 * A stand-in for the relay's reads of the record: the fixture's versions, each version by its number, noting each number read, and the
 * draft as `draftReading` holds it, counting the reads of it.
 */
export function fakePipelineRecordClient(
  versions: BoardPipelineVersionsDocument = PIPELINE_VERSIONS_FIXTURE,
  draftReading: BoardPipelineDraftReadingDocument = { readingVerdict: 'absent' },
): PipelineRecordClient & { readonly readVersionNumbers: number[]; readonly draftReadCount: () => number } {
  const readVersionNumbers: number[] = [];
  let draftReadCount = 0;
  return {
    readVersionNumbers,
    draftReadCount: () => draftReadCount,
    readVersions:   () => Promise.resolve({ verdict: 'read', reading: versions }),
    readVersion:    (versionNumber) => {
      readVersionNumbers.push(versionNumber);
      if (RECORD_VERSIONS.some((version) => version.versionNumber === versionNumber)) {
        return Promise.resolve({ verdict: 'read', reading: pipelineVersionReadingOf(versionNumber) });
      }
      const knownNumbers = RECORD_VERSIONS.map((version) => String(version.versionNumber)).join(', ');
      return Promise.resolve({ verdict: 'refused', refusal: `There is no pipeline version ${String(versionNumber)}: the versions are ${knownNumbers}. Nothing was written.` });
    },
    readDraft: () => {
      draftReadCount += 1;
      return Promise.resolve({ verdict: 'read', reading: draftReading });
    },
  };
}

/** One change of a fixture's draft: a direct action of User's through Gaia, a minute apart. */
function draftChange(changeNumber: number): BoardPipelineDraftChangeDocument {
  return {
    changeNumber, by: 'user', through: 'api', editKinds: ['set-step-switch'], rows: [], at: `2026-11-12T09:${String(changeNumber).padStart(2, '0')}:00+00:00`,
  };
}

/** The draft a board's standing names, read whole with `definition`; a board with no draft reads none. */
export function pipelineDraftReadingOf(board: BoardDocument, definition: BoardPipelineRecordDefinitionDocument = exampleRecordDefinition()): BoardPipelineDraftReadingDocument {
  const standing = board.pipeline.record.draft;
  if (standing.readingVerdict !== 'readable') return standing;
  const changes = Array.from({ length: standing.draft.changeCount }, (_change, changeIndex) => draftChange(changeIndex + 1));
  return {
    readingVerdict: 'readable',
    draft:          {
      ...standing.draft, definition, changes, artifactChanges: [], leftDialogs: [], updateRequest: null, artifactAgent: null
    }
  };
}

/** The draft of `edit-mode-review-off`: Review off and the Airlock alone approving the merge, three changes from version 3. */
export const REVIEW_OFF_DRAFT_DEFINITION: BoardPipelineRecordDefinitionDocument = exampleRecordDefinition({
  reviewPhase: { ...exampleRecordDefinition().reviewPhase, enabled: false },
  mergePhase:  { ...exampleRecordDefinition().mergePhase, codeApprover: 'airlock-only' },
});

/** The version a new board's setup applied: one ticket and the Airlock alone approving the merge. */
const NEW_BOARD_DEFINITION: BoardPipelineRecordDefinitionDocument = exampleRecordDefinition({
  ticketPhase: { ...exampleRecordDefinition().ticketPhase, route: 'single-ticket' },
  mergePhase:  { ...exampleRecordDefinition().mergePhase, codeApprover: 'airlock-only' },
});

const REVIEW_OFF_DRAFT_CHANGE_COUNT = 3;

export interface RenderedViewMode {
  readonly controls:  FakeControls;
  readonly client:    ReturnType<typeof fakePipelineRecordClient>;
  /** Hands the view a newer board, as the board's stream does. */
  readonly showBoard: (facts: BoardDocument) => Promise<void>;
}

type BoardShower = (facts: BoardDocument) => void;

interface ViewModeHostProps {
  readonly initialFacts:  BoardDocument;
  readonly item:          string | null;
  readonly clock:         BoardClock;
  /** Receives the way to hand the mounted view a newer board. */
  readonly onBoardShower: (showBoard: BoardShower) => void;
}

function ViewModeHost({
  initialFacts, item, clock, onBoardShower
}: ViewModeHostProps) {
  const [facts, setFacts] = useState(initialFacts);
  useEffect(() => onBoardShower(setFacts), [onBoardShower]);
  return createElement(PipelineView, {
    facts, route: { tab: 'pipeline', item }, ...pipelineViewServicesOf(), clock,
  });
}

/** Lets the record's reads, which answer at once, reach the view. */
export async function recordReadsSettled(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

/**
 * The Pipeline view at `pipeline/<item>` under enabled controls on the fixture's board, reading the pipeline record from `client` and the
 * time from `clock`, once the reads it makes as it opens have answered.
 */
export async function renderViewMode(
  facts: BoardDocument,
  item: string | null = null,
  client = fakePipelineRecordClient(),
  clock: BoardClock = pipelineViewServicesOf().clock,
  boardArtifactsClient = fakeBoardArtifactsClient(),
): Promise<RenderedViewMode> {
  const controls = fakeControls();
  let showBoard: BoardShower = () => undefined;
  const view = createElement(ViewModeHost, {
    initialFacts:  facts,
    item,
    clock,
    onBoardShower: (shower) => {
      showBoard = shower;
    },
  });
  const storagesReader = () => ({ readStorages: () => Promise.resolve({ verdict: 'read' as const, reading: ARTIFACT_STORAGES_FIXTURE }) });
  const withBoardArtifacts = createElement(BoardArtifactsReaderContext, { value: () => boardArtifactsClient }, view);
  const withStorages = createElement(ArtifactStoragesReaderContext, { value: storagesReader }, withBoardArtifacts);
  controls.render(onBoard(createElement(BoardClockContext, { value: clock }, createElement(PipelineRecordReaderContext, { value: () => client }, withStorages))));
  await recordReadsSettled();
  return {
    controls,
    client,
    showBoard: async (newerFacts) => {
      await act(async () => {
        showBoard(newerFacts);
        await Promise.resolve();
      });
    },
  };
}

const DRAWN_DRAFT_CHANGE_COUNT = 4;

const UNREADABLE_VERSION_THREE = { readingVerdict: 'malformed', reason: 'versions/3.json: gates[1] has no command' } as const;

function pipelineRecordOf(version: BoardPipelineVersionDocument, draftChangeCount: number): BoardPipelineRecordDocument {
  return {
    appliedVersion: { readingVerdict: 'readable', version },
    draft:          draftChangeCount === 0
      ? { readingVerdict: 'absent' }
      : {
        readingVerdict: 'readable',
        draft:          {
          purpose: 'edit', baseVersionNumber: version.versionNumber, revision: draftChangeCount, changeCount: draftChangeCount, differs: true,
        },
      },
    hookRules:       EXAMPLE_HOOK_RULES,
    gateStatistics:  gateStatisticsBeforeAnyRunOf(version.definition),
    prepareStepsRun: EXAMPLE_PREPARE_STEPS_RUN,
  };
}

/** A board whose applied pipeline is the record's `version`, with a draft of `draftChangeCount` changes or none. */
function viewModeState(version: BoardPipelineVersionDocument, draftChangeCount: number): BoardDocument {
  return pipelineBoardState({ record: pipelineRecordOf(version, draftChangeCount), applied: APPLIED_PIPELINE });
}

/** The board just after its setup was applied at `appliedAt`: version 1, on the one-ticket route, with no draft. */
export function boardJustAppliedAt(appliedAt: string): BoardDocument {
  const [firstVersion = APPLIED_RECORD_VERSION] = RECORD_VERSIONS;
  return viewModeState({ ...firstVersion, appliedAt }, 0);
}

/** A moment twenty seconds before the pipeline specs' clock, at which `view-mode-after-setup` applied its version 1. */
const JUST_APPLIED_AT = '2026-11-12T09:29:40+00:00';

function setupState(
  record: BoardSetupRecordDocument,
  factChanges: Partial<BoardPipelineSetupDocument> = {},
  pipelineChanges: Partial<BoardPipelineFactsDocument> = {},
  changes: Partial<BoardDocument> = {},
): BoardDocument {
  return pipelineBoardState({ setup: setupFacts(record, factChanges), ...pipelineChanges }, changes);
}

function applyState(changes: Partial<BoardApplyStateDocument> & Pick<BoardApplyStateDocument, 'state'>): BoardApplyStateDocument {
  return {
    draftRevision: 7, resumesBoard: true, reason: null, blockingFiles: [], ticketIdHoldingMain: null, ...changes,
  };
}

function profileRun(state: BoardProfileRunState, elapsedMilliseconds: number | null): BoardGateProfileRunDocument {
  return {
    profileRunId: 'P1', gateId: 'gate-1', gateName: 'browser-tests', phase: 'merge', state, elapsedMilliseconds, cacheReport: null,
  };
}

function profileState(state: BoardProfileRunState, elapsedMilliseconds: number | null): BoardDocument {
  return setupState(setupRecord(), {}, { flow: proposalFlow(), profileRuns: [profileRun(state, elapsedMilliseconds)] });
}

const LIVE_OCCUPANTS: readonly BoardFlowOccupantDocument[] = [
  {
    occupantKind: 'draft', occupantId: 'D3', nodeId: 'ticket-creation', jobId: 'J7', since: '2026-11-12T11:40:00',
  },
  {
    occupantKind: 'ticket', occupantId: '14', nodeId: 'builder', jobId: 'J12', since: '2026-11-12T11:20:00',
  },
  {
    occupantKind: 'ticket', occupantId: '15', nodeId: 'merge-before-review', jobId: 'J13', since: '2026-11-12T11:50:00',
  },
  {
    occupantKind: 'ticket', occupantId: '12', nodeId: 'gates-build', jobId: null, since: '2026-11-12T11:58:00',
  },
];

const EDITING_CHANGES: readonly BoardPipelineChangeDocument[] = [
  { field: 'role:reviewer', changeKind: 'changed', editId: 'E2' },
  { field: 'gate:browser-tests', changeKind: 'new', editId: 'E4' },
  { field: 'gate:lint', changeKind: 'removed', editId: 'E5' },
];

function updateRecord(changes: Partial<BoardSetupRecordDocument> = {}): BoardSetupRecordDocument {
  return setupRecord({
    setupId:    'S2',
    mode:       'update',
    stepStates: {
      billing: 'done', research: 'done', constitution: 'done', pipeline: 'done', apply: 'not-started',
    },
    currentStep: 'apply',
    agentJobId:  null,
    questions:   [],
    ...changes,
  });
}

function editingState(changeList: readonly BoardPipelineChangeDocument[]): BoardDocument {
  return setupState(updateRecord(), { agentJobState: null }, {
    applied: APPLIED_PIPELINE,
    flow:    flowOf({
      pipeline: PROPOSED_PIPELINE, stage: 'editing', mark: 'unchanged', humanCodeReview: false, applied: true,
    }, { changeList: [...changeList], ticketIdsInFlight: ['14', '15'] }),
  });
}

/** The draft as its artboard draws it: typecheck's run line changed, lint removed, a new merge gate a11y, and Human code review switched on. */
const DRAWN_DRAFT = examplePipeline({
  ...PROPOSED_PIPELINE,
  gates: [
    exampleGate('typecheck', 'bun run typecheck --incremental'),
    exampleGate('unit-tests', 'bun test'),
    exampleGate('browser-tests', 'bun run test:browser', { network: ['registry.example.com'] }),
    exampleGate('a11y', 'bun run a11y'),
  ],
  phases: {
    build:  ['typecheck', 'unit-tests'],
    review: ['typecheck', 'unit-tests'],
    merge:  ['typecheck', 'unit-tests', 'browser-tests', 'a11y'],
  },
  approvals: { tickets: true, merge: true },
});

/** The draft with the removed lint gate still in its phases, since a removed gate stays drawn until Apply. */
const DRAWN_FLOW_PIPELINE = examplePipeline({
  ...DRAWN_DRAFT,
  gates:  [...DRAWN_DRAFT.gates, exampleGate('lint', 'bun run lint', { fix: 'bun run lint:fix' })],
  phases: { ...DRAWN_DRAFT.phases, build: ['typecheck', 'lint', 'unit-tests'], review: ['typecheck', 'lint', 'unit-tests'] },
});

const DRAWN_GATE_MARKS: Readonly<Record<string, BoardPipelineNodeMark>> = { typecheck: 'changed', lint: 'removed', a11y: 'new' };

const DRAWN_EDITS: readonly BoardSetupEditDocument[] = [
  exampleEdit({ editId: 'E10', field: 'gate:typecheck', summary: 'Example: typecheck runs incrementally.' }),
  exampleEdit({ editId: 'E11', field: 'gate:lint', summary: 'Example: lint no longer gates a ticket.' }),
  exampleEdit({ editId: 'E12', field: 'gate:a11y', summary: 'Example: a11y runs in the merge phase.' }),
  exampleEdit({ editId: 'E13', field: 'approval:merge', summary: 'Example: User reviews the code before it merges.' }),
];

const DRAWN_CHANGES: readonly BoardPipelineChangeDocument[] = [
  { field: 'gate:typecheck', changeKind: 'changed', editId: 'E10' },
  { field: 'gate:lint', changeKind: 'removed', editId: 'E11' },
  { field: 'gate:a11y', changeKind: 'new', editId: 'E12' },
  { field: 'approval:merge', changeKind: 'changed', editId: 'E13' },
];

function markOfGate(gateName: string): BoardPipelineNodeMark {
  return Object.hasOwn(DRAWN_GATE_MARKS, gateName) ? DRAWN_GATE_MARKS[gateName] ?? 'unchanged' : 'unchanged';
}

/** The flow with each gate chip and gate row marked by its change, and the Human code review switch marked changed. */
function withDrawnMarks(flow: BoardPipelineFlowDocument): BoardPipelineFlowDocument {
  const rowsOf = (rows: readonly BoardGateRowDocument[]): BoardGateRowDocument[] => rows.map((row) => (row.rowKind === 'gate' ? { ...row, mark: markOfGate(row.name) } : row));
  return {
    ...flow,
    nodes: flow.nodes.map((node) => ({
      ...node,
      gateChips: node.gateChips.map((chip) => ({ ...chip, mark: markOfGate(chip.gateName) })),
      ...(node.nodeKind === 'human-code-review' ? { mark: 'changed' as const } : {}),
    })),
    gateRows: { build: rowsOf(flow.gateRows.build), review: rowsOf(flow.gateRows.review), merge: rowsOf(flow.gateRows.merge) },
  };
}

function drawnChangesState(): BoardDocument {
  return setupState(updateRecord({ draft: DRAWN_DRAFT, edits: [...DRAWN_EDITS] }), { agentJobState: null }, {
    applied: APPLIED_PIPELINE,
    flow:    withDrawnMarks(flowOf({
      pipeline: DRAWN_FLOW_PIPELINE, stage: 'editing', mark: 'unchanged', humanCodeReview: true, applied: true,
    }, { changeList: [...DRAWN_CHANGES], ticketIdsInFlight: ['14', '17', '12', '9', '7'] })),
  });
}

/** The merge train's re-review removed: its node is not drawn, its + comes back, and the Changes tab lists it. */
function reReviewRemovedState(): BoardDocument {
  const draft = examplePipeline({ ...PROPOSED_PIPELINE, airlock: { reReview: null } });
  const edits: BoardSetupEditDocument[] = [{
    editId: 'E14', by: 'user', field: 'airlock', summary: 'Example: the merge train runs no re-review.', undone: false,
  }];
  return setupState(updateRecord({ draft, edits }), { agentJobState: null }, {
    applied: APPLIED_PIPELINE,
    flow:    flowOf({
      pipeline: draft, stage: 'editing', mark: 'unchanged', humanCodeReview: false, applied: true,
    }, {
      changeList:  [{ field: 'airlock', changeKind: 'removed', editId: 'E14' }],
      insertSlots: [{ slotId: 'airlock', after: 'merge-in-airlock', offeredSteps: ['merge-gates', 'airlock-re-review'] }],
    }),
  });
}

function minimalState(): BoardDocument {
  return setupState(updateRecord({ draft: MINIMAL_PIPELINE }), { agentJobState: null }, {
    applied: APPLIED_PIPELINE,
    flow:    minimalFlow({ changeList: [{ field: 'review', changeKind: 'removed', editId: 'E6' }, { field: 'airlock', changeKind: 'removed', editId: 'E7' }] }),
  });
}

function usageState(windows: readonly BoardUsageWindowDocument[]): BoardDocument {
  return pipelineBoardState({ applied: APPLIED_PIPELINE, flow: liveFlow() }, { usage: { resetsAt: null, window: null, windows } });
}

/**
 * Artboard 9: the design step with the spec-then-plan route the pipeline agent proposed, its documents reviewed by User or not; the proposal
 * is ready, and its change list holds the route's three changes.
 */
function specThenPlanState(documentReview: 'on' | 'off'): BoardDocument {
  const draft = examplePipeline({
    ...SPEC_THEN_PLAN_PIPELINE,
    approvals: {
      tickets: true, merge: false, spec: documentReview === 'on', plan: documentReview === 'on'
    }
  });
  const edits = [
    ...USER_EDITS,
    exampleEdit({
      editId: TICKET_WRITING_EDIT_ID, by: 'agent', field: 'ticket-writing', summary: 'Example: a spec, then a plan, each reviewed by User.'
    }),
  ];
  const changeList: BoardPipelineChangeDocument[] = [
    { field: 'ticket-writing', changeKind: 'changed', editId: TICKET_WRITING_EDIT_ID },
    { field: 'role:specAgent', changeKind: 'new', editId: null },
    { field: 'role:planAgent', changeKind: 'new', editId: null },
  ];
  return setupState(setupRecord({ draft, edits, readyToContinue: ['pipeline'] }), {}, {
    flow: flowOf({
      pipeline: draft, stage: 'proposal', mark: 'proposed', humanCodeReview: false, applied: false, ticketWriting: 'spec-then-plan', documentReview,
    }, { changeList }),
  });
}

/** A record whose agent step was reopened after billing was chosen, so billing waits for a recheck. */
const AGENT_STEP_RECORD = {
  stepStates: {
    billing: 'needs-recheck', research: 'not-started', constitution: 'not-started', pipeline: 'not-started', apply: 'not-started',
  },
  currentStep:     'billing',
  agentJobId:      null,
  findings:        [],
  constitution:    null,
  draft:           null,
  draftRevision:   0,
  edits:           [],
  readyToContinue: [],
  questions:       [],
  tools:           [],
} as const satisfies Partial<BoardSetupRecordDocument>;

/** The setup at its agent step, with the record's agent and the forge's agent facts as given. */
function agentStepState(recordAgent: BoardPipelineAgentDocument | null, agent: BoardAgentDocument): BoardDocument {
  return setupState(setupRecord({ ...AGENT_STEP_RECORD, agent: recordAgent }), { agentJobState: null }, {}, { agent });
}

/** A record the agent step started, at its billing step with the billing as given and no pipeline agent launched yet. */
function billingStepState(billing: BoardBillingDocument | null): BoardDocument {
  return setupState(setupRecord({
    stepStates: {
      billing: 'in-progress', research: 'not-started', constitution: 'not-started', pipeline: 'not-started', apply: 'not-started',
    },
    currentStep:     'billing',
    billing,
    agentJobId:      null,
    findings:        [],
    constitution:    null,
    draft:           null,
    draftRevision:   0,
    edits:           [],
    readyToContinue: [],
    questions:       [],
    tools:           [],
  }), { agentJobState: null });
}

const NOT_RUNNING_CHECK = { verdict: 'does-not-run', cause: EXAMPLE_NOT_LAUNCHED.cause, text: EXAMPLE_NOT_LAUNCHED.text } as const;

/** The example agent as a vendor that bills only by its login. */
const LOGIN_ONLY_VENDORS = exampleBoardAgent().vendors.map((vendor) => ({ ...vendor, billingOptions: vendor.billingOptions.filter((option) => option.mode === 'subscription'), }));

const LOGIN_ONLY_AGENT = exampleBoardAgent({ vendors: LOGIN_ONLY_VENDORS });

const UNCHOSEN_AGENT = exampleBoardAgent({
  choice: null, machineProgramPath: null, programPath: null, check: null, otherForgesFollowingMachine: 0
});

const FIXTURE_BUILDERS: Readonly<Record<PipelineFixtureName, () => BoardDocument>> = {
  'landing-found':         () => pipelineBoardState({}, { agent: UNCHOSEN_AGENT }),
  'landing-nothing-found': () => pipelineBoardState({}, { agent: nothingFoundBoardAgent() }),
  'agent-step-chosen':     () => agentStepState(EXAMPLE_PIPELINE_AGENT, exampleBoardAgent()),
  'agent-step-refused':    () => agentStepState(EXAMPLE_PIPELINE_AGENT, exampleBoardAgent({ check: NOT_RUNNING_CHECK })),
  'A1-not-launched':       () => setupState(setupRecord({
    stepStates: {
      billing: 'done', research: 'in-progress', constitution: 'not-started', pipeline: 'not-started', apply: 'not-started',
    },
    currentStep:     'research',
    findings:        [],
    constitution:    null,
    draft:           null,
    draftRevision:   0,
    edits:           [],
    readyToContinue: [],
    questions:       [],
  }), {}, {}, {
    jobs:  [...boardStateFixture().jobs, { ...PIPELINE_AGENT_JOB, state: 'launching', notLaunched: EXAMPLE_NOT_LAUNCHED }],
    agent: exampleBoardAgent({ check: NOT_RUNNING_CHECK }),
  }),
  'A5-no-agent': () => pipelineBoardState({
    applied: { ...APPLIED_PIPELINE, pipeline: examplePipeline({ ...APPLIED_PIPELINE.pipeline, agent: null }) },
    flow:    liveFlow({ occupants: [], ticketIdsInFlight: [] }),
  }, { agent: UNCHOSEN_AGENT }),
  'forge-settings':                     () => pipelineBoardState({ applied: APPLIED_PIPELINE, flow: liveFlow({ occupants: [], ticketIdsInFlight: [] }) }),
  // A pipeline billed by an API key, which this forge's agent does not offer: it bills only by its login, so no job launches.
  'forge-settings-billing-not-offered': () => pipelineBoardState(
    {
      applied: { ...APPLIED_PIPELINE, pipeline: { ...PROPOSED_PIPELINE, billing: { mode: 'api', maximumBudgetDollars: null } } },
      flow:    liveFlow({ occupants: [], ticketIdsInFlight: [] }),
    },
    { agent: LOGIN_ONLY_AGENT },
  ),
  'A0':                 () => pipelineBoardState({}),
  'A0-unreadable':      () => pipelineBoardState({ applied: { readingVerdict: 'malformed', reason: 'gates[1] has no run line', fileText: '{ "version": 5 }\n' } }),
  'A0b-running':        () => setupState(setupRecord()),
  'A0b-at-billing':     () => billingStepState(null),
  'A0b-at-billing-api': () => billingStepState({ mode: 'api', maximumBudgetDollars: 20 }),
  'A0b-stopped':        () => setupState(setupRecord(), { agentJobState: null }),
  'A0b-main-moved':     () => setupState(setupRecord(), { mainMovedByCommits: 3 }),
  'A0b-apply-pending':  () => setupState(setupRecord(), { applyState: applyState({ state: 'committing' }) }),
  'A0b-recheck':        () => setupState(setupRecord({
    stepStates: {
      billing: 'done', research: 'in-progress', constitution: 'needs-recheck', pipeline: 'needs-recheck', apply: 'not-started',
    },
    currentStep: 'research',
  })),
  'A1': () => setupState(setupRecord({
    stepStates: {
      billing: 'done', research: 'in-progress', constitution: 'not-started', pipeline: 'not-started', apply: 'not-started',
    },
    currentStep:     'research',
    constitution:    null,
    draft:           null,
    draftRevision:   0,
    edits:           [],
    readyToContinue: ['research'],
    questions:       [setupQuestion({ questionId: 'Q1', step: 'research', subject: { kind: 'finding', reference: 'F4' } })],
  }), {}, {}, { jobs: [...boardStateFixture().jobs, PIPELINE_AGENT_JOB] }),
  'A3b': () => setupState(setupRecord({
    stepStates: {
      billing: 'done', research: 'done', constitution: 'in-progress', pipeline: 'not-started', apply: 'not-started',
    },
    currentStep: 'constitution',
    draft:       null,
  })),
  'A3b-anchored-line-edited': () => {
    const editedMarkdown = CONSTITUTION_MARKDOWN.replace(ANCHORED_LINE, '- Use TypeScript in its strictest mode.');
    const keptAnnotations = constitutionDraft().annotations.filter((annotation) => annotation.lineText !== ANCHORED_LINE);
    return setupState(setupRecord({
      stepStates: {
        billing: 'done', research: 'done', constitution: 'in-progress', pipeline: 'not-started', apply: 'not-started',
      },
      currentStep:  'constitution',
      draft:        null,
      constitution: constitutionDraft({ markdown: editedMarkdown, annotations: keptAnnotations, revision: 4 }),
    }));
  },
  'A2':               () => setupState(setupRecord(), {}, { flow: proposalFlow({ changeList: [...PROPOSAL_CHANGES] }) }),
  'A2-question-open': () => {
    const record = setupRecord({ questions: [ANSWERED_RESEARCH_QUESTION, OPEN_DESIGN_QUESTION] });
    return setupState(record, {}, { flow: withNodeChanged(proposalFlow({ changeList: [...PROPOSAL_CHANGES] }), 'gates-merge', { questionIds: ['Q3'] }) });
  },
  'A2-designing':                  () => setupState(setupRecord({ draft: null, edits: [] }), {}, { flow: minimalFlow({ toolbarStage: 'proposal' }) }),
  'A2-spec-then-plan':             () => specThenPlanState('on'),
  'A2-spec-then-plan-reviews-off': () => specThenPlanState('off'),
  'A3-constitution-removed':       () => {
    const builder = { ...WORKER_PAIR, instructions: [{ kind: 'default-brief', role: 'builder' } as const] };
    const draft = examplePipeline({ ...PROPOSED_PIPELINE, agents: { ...PROPOSED_PIPELINE.agents, builder } });
    const flow = withNodeChanged(proposalFlow(), 'builder', { instructionEntries: [defaultBriefEntry('builder', ['builder'])] });
    return setupState(setupRecord({ draft }), { readByRoles: ['reviewer', 'reReviewer', 'conflictReReviewer'] }, { flow });
  },
  'A3-fable-xhigh': () => {
    const fablePair: BoardAgentPairDocument = { model: 'fable', effort: 'xhigh' };
    const draft = examplePipeline({ ...PROPOSED_PIPELINE, agents: { ...PROPOSED_PIPELINE.agents, builder: { ...fablePair, instructions: null } } });
    return setupState(setupRecord({ draft }), {}, { flow: withNodeChanged(proposalFlow(), 'builder', { settings: fablePair }) });
  },
  'A4':            () => setupState(setupRecord(), {}, { flow: proposalFlow() }),
  'A4-committing': () => setupState(setupRecord(), { applyState: applyState({ state: 'committing', ticketIdHoldingMain: '14' }) }, { flow: proposalFlow() }),
  'A4-held':       () => setupState(
    setupRecord(),
    { applyState: applyState({ state: 'held', reason: 'dirty-checkout', blockingFiles: ['forge/constitution.md'] }) },
    { flow: proposalFlow() },
  ),
  'A4-refused-unsigned': () => setupState(
    setupRecord(),
    { applyState: applyState({ state: 'refused', reason: 'constitution-commit-unsigned' }) },
    { flow: proposalFlow() },
  ),
  'A5': () => pipelineBoardState({
    applied: APPLIED_PIPELINE,
    flow:    liveFlow({ occupants: [...LIVE_OCCUPANTS], ticketIdsInFlight: ['14', '15', '12'] }),
    history: [
      { kind: 'hephaestus-set', state: 'running', at: '2026-11-12T10:31:00' },
      {
        kind: 'pipeline-gate-added', name: 'browser-tests', run: 'bun run test:browser', at: '2026-11-12T10:29:00'
      },
      {
        kind: 'pipeline-approval-set', approval: 'tickets', state: 'on', at: '2026-11-12T10:28:00'
      },
    ],
  }),
  'A6':                                  () => editingState(EDITING_CHANGES),
  'A6-drawn-changes':                    () => drawnChangesState(),
  'A6-re-review-removed':                () => reReviewRemovedState(),
  'A6b':                                 () => editingState([...EDITING_CHANGES, { field: 'constitution', changeKind: 'changed', editId: 'E8' }]),
  'A7':                                  () => minimalState(),
  'A7-insert-menu-open':                 () => minimalState(),
  'A7-human-code-review-without-review': () => {
    const draft = examplePipeline({ approvals: { merge: true } });
    return setupState(updateRecord({ draft }), { agentJobState: null }, {
      applied: MINIMAL_APPLIED_PIPELINE,
      flow:    flowOf({
        pipeline: draft, stage: 'editing', mark: 'unchanged', humanCodeReview: true, applied: true,
      }, {
        changeList:  [{ field: 'approval:merge', changeKind: 'changed', editId: 'E9' }],
        insertSlots: [{ slotId: 'after-builder', after: 'builder', offeredSteps: ['build-gates', 'review'] }],
      }),
    });
  },
  'flow-merge-before-review':        () => setupState(setupRecord(), {}, { flow: proposalFlow() }),
  'flow-human-code-review-proposal': () => {
    const draft = examplePipeline({ ...PROPOSED_PIPELINE, approvals: { tickets: true, merge: true } });
    return setupState(setupRecord({ draft }), {}, {
      flow: flowOf({
        pipeline: draft, stage: 'proposal', mark: 'proposed', humanCodeReview: true, applied: false,
      }),
    });
  },
  'flow-human-code-review-live': () => {
    const pipeline = examplePipeline({ ...PROPOSED_PIPELINE, approvals: { tickets: true, merge: true } });
    return pipelineBoardState({
      applied: { ...APPLIED_PIPELINE, pipeline },
      flow:    flowOf({
        pipeline, stage: 'live', mark: 'unchanged', humanCodeReview: true, applied: true,
      }, { occupants: [...LIVE_OCCUPANTS] }),
    });
  },
  'flow-re-review-off': () => {
    const draft = examplePipeline({ ...PROPOSED_PIPELINE, review: { name: 'review', reReview: null }, airlock: { reReview: null } });
    return setupState(setupRecord({ draft }), {}, {
      flow: flowOf({
        pipeline: draft, stage: 'proposal', mark: 'proposed', humanCodeReview: false, applied: false,
      }),
    });
  },
  'profile-running':           () => profileState('running', 41_000),
  'profile-timed-out':         () => profileState('timed-out', 600_000),
  'profile-stopped':           () => profileState('stopped', 12_000),
  'profile-passed':            () => profileState('passed', 94_000),
  'header-both-usage-windows': () => usageState([
    {
      window: 'five_hour', lengthHours: 5, utilization: 14, resetsAt: '2026-11-12T15:00:00'
    },
    {
      window: 'seven_day', lengthHours: 168, utilization: 18, resetsAt: '2026-11-16T09:00:00'
    },
  ]),
  'header-no-usage-windows': () => usageState([]),
  'view-mode':               () => viewModeState(APPLIED_RECORD_VERSION, 0),
  'view-mode-with-draft':    () => viewModeState(APPLIED_RECORD_VERSION, DRAWN_DRAFT_CHANGE_COUNT),
  'view-mode-review-off':    () => viewModeState({
    ...APPLIED_RECORD_VERSION,
    definition: exampleRecordDefinition({
      ticketPhase: { ...exampleRecordDefinition().ticketPhase, specApproval: { ...exampleRecordDefinition().ticketPhase.specApproval, enabled: false } },
      reviewPhase: { ...exampleRecordDefinition().reviewPhase, enabled: false },
      mergePhase:  { ...exampleRecordDefinition().mergePhase, codeApprover: 'airlock-only' },
    }),
  }, 0),
  'view-mode-unreadable': () => pipelineBoardState({
    record:  { appliedVersion: UNREADABLE_VERSION_THREE, draft: { readingVerdict: 'absent' }, ...RULES_BEFORE_ANY_RUN },
    applied: APPLIED_PIPELINE,
  }),
  'view-mode-after-setup': () => boardJustAppliedAt(JUST_APPLIED_AT),
  'edit-mode-new-board':   () => viewModeState({ ...recordVersion(1, '2026-11-12T08:30:00+00:00', 'apply-pipeline'), definition: NEW_BOARD_DEFINITION, }, 0),
  'edit-mode-review-off':  () => viewModeState(APPLIED_RECORD_VERSION, REVIEW_OFF_DRAFT_CHANGE_COUNT),
};

/** A live board running the applied pipeline, its flow drawn with no change. */
export function exampleLivePipelineBoard(): BoardDocument {
  return pipelineBoardState({ applied: APPLIED_PIPELINE, flow: liveFlow() });
}

/** The board of one named pipeline state; each call builds a fresh copy, so a spec may change what it gets. */
/** The board with its pipeline facts changed, for a state the named fixtures lack. */
export function withPipelineFacts(board: BoardDocument, changes: Partial<BoardPipelineFactsDocument>): BoardDocument {
  return { ...board, pipeline: { ...board.pipeline, ...changes } };
}

export function pipelineBoardStateOf(name: PipelineFixtureName): BoardDocument {
  return FIXTURE_BUILDERS[name]();
}

/** The gate steps as the gates' screens draw them: each returns the work at most 3 times. */
const RETURNS_THE_WORK_THREE_TIMES = { kind: 'returns-the-work', atMostTimes: 3 } as const;

/** The gate `audit`, defined after the benchmark and placed in Build gates, which the screen of the gates before any run draws. */
const AUDIT_GATE: BoardGateDefinitionDocument = {
  gateId:                'gate-5',
  name:                  'audit',
  folder:                null,
  command:               'bun audit',
  fixCommand:            null,
  network:               { kind: 'reaches', domains: ['registry.npmjs.org'] },
  writesOutsideWorktree: [],
  definedBy:             [],
  forgeOnly:             false,
};

/** Version 3's pipeline as the gates' screens draw it: e2e in `apps/web`, the prepare step reaching the registry, and `audit` where asked. */
export function drawnGatesDefinitionOf(withAudit = false): BoardPipelineRecordDefinitionDocument {
  const base = exampleRecordDefinition();
  const gates = base.gates.map((gate) => (gate.name === 'e2e' ? { ...gate, folder: 'apps/web', definedBy: ['apps/web/playwright.config.ts', 'apps/web/package.json'] } : gate));
  return exampleRecordDefinition({
    buildPhase: {
      ...base.buildPhase,
      buildGates: {
        ...base.buildPhase.buildGates,
        placedGateIds:  [...base.buildPhase.buildGates.placedGateIds, ...(withAudit ? [AUDIT_GATE.gateId] : [])],
        whenAGateFails: RETURNS_THE_WORK_THREE_TIMES,
      },
    },
    reviewPhase:  { ...base.reviewPhase, reviewGates: { ...base.reviewPhase.reviewGates, whenAGateFails: RETURNS_THE_WORK_THREE_TIMES } },
    mergePhase:   { ...base.mergePhase, airlockMerge: { ...base.mergePhase.airlockMerge, whenAGateFails: RETURNS_THE_WORK_THREE_TIMES } },
    gates:        withAudit ? [...gates, AUDIT_GATE] : gates,
    prepareSteps: [{
      prepareStepId: 'prepare-1', name: 'install', folder: null, command: 'bun install --frozen-lockfile', network: { kind: 'reaches', domains: ['registry.npmjs.org'] },
    }],
  });
}

/** The drawn figures over the last 30 runs: lint 9 s with 6 reds, typecheck 41 s, test 1m 02s, e2e 3m 40s. */
export const DRAWN_GATE_FIGURES = [
  { milliseconds: 9_000, redCount: 6 },
  { milliseconds: 41_000, redCount: 0 },
  { milliseconds: 62_000, redCount: 0 },
  { milliseconds: 220_000, redCount: 0 },
] as const;

/** Example Storefront with version 3 as the gates' screens draw it, the gates' statistics as given, and its draft of four changes. */
export function gatesBoardStateOf(definition: BoardPipelineRecordDefinitionDocument, statistics: BoardGatesStatisticsDocument): BoardDocument {
  const version: BoardPipelineVersionDocument = { ...APPLIED_RECORD_VERSION, definition };
  const board = viewModeState(version, DRAWN_DRAFT_CHANGE_COUNT);
  return { ...board, pipeline: { ...board.pipeline, record: { ...board.pipeline.record, gateStatistics: statistics } } };
}
