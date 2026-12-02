/**
 * The Artifacts panel's model, pure: the two files forge keeps, then a group per step that delivers, one row per Delivers entry. Until the
 * record names Context and sign-offs, a file is used by every later agent step and signed off at the approval after its step; the ticket's
 * own document is also available at Approve the code.
 */
import type {
  BoardAgentStepDocument,
  BoardAgentStepKeyDocument,
  BoardDeliversEntryDocument,
  BoardPipelineRecordDefinitionDocument,
  BoardStepKeyDocument
} from '../../../../@types/board/BoardPipelineRecordDocuments.ts';

/** A step the panel names, by its row in the pipeline, which a name's link folds open. */
export interface ArtifactsPanelName {
  readonly name:   string;
  readonly rowKey: BoardStepKeyDocument;
}

export interface ArtifactsPanelRow {
  readonly id:              string;
  readonly fileName:        string;
  /** "At least one, at most 5", "Any number", or "Exactly one". */
  readonly expectsText:     string;
  /** The closed row's one line: "Used by Plan, Builder · signed off at Approve the spec". */
  readonly line:            string;
  readonly usedBy:          readonly ArtifactsPanelName[];
  readonly signedOffAt:     readonly ArtifactsPanelName[];
  readonly alsoAvailableAt: readonly ArtifactsPanelName[];
}

export interface ArtifactsPanelGroup {
  readonly heading: string;
  readonly rows:    readonly ArtifactsPanelRow[];
}

/** One step of the run order the panel reads: an agent step that may deliver, or an approval that is on. */
type OrderedStep =
  | { readonly kind: 'agent'; readonly stepKey: BoardAgentStepKeyDocument; readonly step: BoardAgentStepDocument }
  | { readonly kind: 'approval'; readonly stepKey: BoardStepKeyDocument; readonly name: string };

const USED_BY_NOBODY_YET = 'Used by nobody yet';

const OWN_DOCUMENT_STEP_KEYS: ReadonlySet<BoardStepKeyDocument> = new Set(['spec', 'ticket']);

function agent(stepKey: BoardAgentStepKeyDocument, step: BoardAgentStepDocument): OrderedStep {
  return { kind: 'agent', stepKey, step };
}

function approval(stepKey: BoardStepKeyDocument, step: { readonly name: string; readonly enabled?: boolean }): readonly OrderedStep[] {
  return step.enabled === false ? [] : [{ kind: 'approval', stepKey, name: step.name }];
}

/** The steps a ticket passes, in order, that deliver a file or sign one off. */
function runOrderOf(definition: BoardPipelineRecordDefinitionDocument): readonly OrderedStep[] {
  const {
    ticketPhase, buildPhase, reviewPhase, mergePhase
  } = definition;
  const ticketSteps = ticketPhase.route === 'single-ticket'
    ? [agent('ticket', ticketPhase.ticket), ...approval('approve-the-ticket', ticketPhase.ticketApproval)]
    : [
      agent('spec', ticketPhase.spec),
      ...approval('approve-the-spec', ticketPhase.specApproval),
      agent('plan', ticketPhase.plan),
      ...approval('approve-the-plan-and-test-criteria', ticketPhase.planApproval),
    ];
  const reviewSteps = reviewPhase.enabled ? [agent('reviewer', reviewPhase.reviewer), agent('re-review', reviewPhase.reReview)] : [];
  const mergeSteps = mergePhase.codeApprover === 'you-approve-the-code' ? approval('approve-the-code', mergePhase.codeApproval) : [];
  return [...ticketSteps, agent('builder', buildPhase.builder), ...reviewSteps, ...mergeSteps];
}

function expectsTextOf(entry: BoardDeliversEntryDocument): string {
  const { expects } = entry;
  if (expects.kind === 'exactly-one') return 'Exactly one';
  const lead = expects.kind === 'at-least-one' ? 'At least one' : 'Any number';
  return expects.atMost === null ? lead : `${lead}, at most ${String(expects.atMost)}`;
}

function namesText(names: readonly ArtifactsPanelName[]): string {
  return names.map((name) => name.name).join(', ');
}

function lineOf(usedBy: readonly ArtifactsPanelName[], signedOffAt: readonly ArtifactsPanelName[], alsoAvailableAt: readonly ArtifactsPanelName[]): string {
  const parts = [
    usedBy.length === 0 ? null : `Used by ${namesText(usedBy)}`,
    signedOffAt.length === 0 ? null : `signed off at ${namesText(signedOffAt)}`,
    alsoAvailableAt.length === 0 ? null : `also available at ${namesText(alsoAvailableAt)}`,
  ].filter((part) => part !== null);
  if (parts.length === 0) return USED_BY_NOBODY_YET;
  const [first = '', ...rest] = parts;
  return [`${first.charAt(0).toUpperCase()}${first.slice(1)}`, ...rest].join(' · ');
}

function nameOf(step: OrderedStep): ArtifactsPanelName {
  return { name: step.kind === 'agent' ? step.step.name : step.name, rowKey: step.stepKey };
}

function rowsOfStep(order: readonly OrderedStep[], position: number): ArtifactsPanelRow[] {
  const deliverer = order[position];
  if (deliverer?.kind !== 'agent') return [];
  const later = order.slice(position + 1);
  const usedBy = later.filter((step) => step.kind === 'agent').map(nameOf);
  const nextStep = later[0];
  const inTicketPhase = deliverer.stepKey === 'spec' || deliverer.stepKey === 'plan' || deliverer.stepKey === 'ticket';
  const signedOffAt = inTicketPhase && nextStep?.kind === 'approval' ? [nameOf(nextStep)] : [];
  const codeApproval = later.find((step) => step.stepKey === 'approve-the-code');
  return deliverer.step.delivers.map((entry, entryIndex) => {
    const isOwnDocument = OWN_DOCUMENT_STEP_KEYS.has(deliverer.stepKey) && entryIndex === 0;
    const alsoAvailableAt = isOwnDocument && codeApproval !== undefined ? [nameOf(codeApproval)] : [];
    return {
      id:          `${deliverer.stepKey}:${entry.fileName}`,
      fileName:    entry.fileName,
      expectsText: expectsTextOf(entry),
      line:        lineOf(usedBy, signedOffAt, alsoAvailableAt),
      usedBy,
      signedOffAt,
      alsoAvailableAt,
    };
  });
}

function keptByForgeRow(fileName: string): ArtifactsPanelRow {
  return {
    id: `kept:${fileName}`, fileName, expectsText: 'Kept by forge', line: USED_BY_NOBODY_YET, usedBy: [], signedOffAt: [], alsoAvailableAt: [],
  };
}

function groupsOf(definition: BoardPipelineRecordDefinitionDocument): ArtifactsPanelGroup[] {
  const order = runOrderOf(definition);
  const codeIsApproved = definition.mergePhase.codeApprover === 'you-approve-the-code';
  const withTheTicket: ArtifactsPanelGroup = {
    heading: 'With the ticket',
    rows:    [keptByForgeRow('meta.json'), ...(codeIsApproved ? [keptByForgeRow('code-approval-notes-*.md')] : [])],
  };
  const delivered = order.flatMap((step, position) => {
    if (step.kind !== 'agent') return [];
    const rows = rowsOfStep(order, position);
    return rows.length === 0 ? [] : [{ heading: `Delivered by ${step.step.name}`, rows }];
  });
  return [withTheTicket, ...delivered];
}

/** The open row's name a link folds open: the row the pipeline shows the step at. */
function rowOfId(groups: readonly ArtifactsPanelGroup[], rowId: string | null): ArtifactsPanelRow | null {
  return groups.flatMap((group) => group.rows).find((row) => row.id === rowId) ?? null;
}

export const ArtifactsPanelModel = Object.freeze({
  groupsOf,
  rowOfId,
  expectsTextOf,
});
