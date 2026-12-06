/**
 * The board's documents as a client shows them: the constitution, each step's instructions with forge's default, the copy and its origin,
 * each agent hook's own, who applied each, and the Board artifacts of the applied version and of the draft; a document's versions on the
 * main line and its text at one of them. Git and the install are read through `BoardDocumentReads`, so the reading itself asks nothing.
 */
import type {
  AgentInstructions,
  BoardArtifacts,
  BoardDocumentApplier,
  BoardDocumentsServed,
  BoardDocumentState,
  BoardDocumentVersion,
  BoardDocumentVersionsServed,
  BoardDocumentVersionServed,
  DocumentText,
  InstructionsAgentRow,
  ServedCopyOrigin,
  StepInstructionsState,
  HookInstructionsState
} from '../../domain/tracker-model/@types/BoardDocumentsView.ts';
import {
  COPYABLE_AGENT_STEPS,
  type AgentStep,
  type BoardDocument,
  type CopyableAgentStep,
  type HookAtAHookPoint,
  type HookId,
  type PipelineDefinition,
  type PipelineDraftRecord,
  type PipelineVersionRecord,
  type DefinitionRowReference
} from '../../domain/tracker-model/@types/Pipeline.ts';
import type { MainConstitutionReading }                                          from '../../domain/tracker-model/@types/PipelineSetup.ts';
import { HOOK_POINT_NAMES }                                                      from '../../domain/tracker-model/constants/HookPointVocabulary.ts';
import { BoardDocumentChangesUtil }                                              from '../../domain/tracker-model/utils/BoardDocumentChangesUtil.ts';
import { InstructionNamesUtil }                                                  from '../../domain/tracker-model/utils/InstructionNamesUtil.ts';
import { PipelineRunOrderUtil }                                                  from '../../domain/tracker-model/utils/PipelineRunOrderUtil.ts';
import type { CommitAuthorshipReading }                                          from '../../lib/git/CommitAuthorship.ts';
import { boardDocumentPathOf, copiedFromPathOfStep }                             from '../../shared/constants/BoardDocuments.ts';
import { BoardDocumentVersions, type BoardDocumentVersionsReading }              from './BoardDocumentVersions.ts';
import { defaultInstructionsPathOf, InstructionFiles, type InstructionsReading } from './InstructionFiles.ts';

/** What the reading asks of git and of the install, each by the project's path of a document. */
export interface BoardDocumentReads {
  mainLineDocumentOf: (path: string) => MainConstitutionReading;
  commitsOf:          (path: string) => BoardDocumentVersionsReading;
  documentAt:         (commit: string, path: string) => MainConstitutionReading;
  defaultOf:          (agentStep: CopyableAgentStep) => InstructionsReading;
  /** Who made a commit no version of the pipeline made, and when. */
  authorshipOf:       (commit: string) => CommitAuthorshipReading;
}

export interface BoardDocumentsSource {
  appliedVersion: Readonly<PipelineVersionRecord> | null;
  versions:       readonly PipelineVersionRecord[];
  draft:          Readonly<PipelineDraftRecord> | null;
  reads:          BoardDocumentReads;
}

/** Thrown inside a reading and caught at its edge, so each read of git is one line. */
class MainLineUnreadable extends Error {
  public constructor(public readonly path: string) {
    super(path);
  }
}

function textOf(markdown: string): DocumentText {
  return { markdown, contentHash: InstructionFiles.contentHashOf(markdown) };
}

function mainLineTextOf(reads: BoardDocumentReads, path: string): DocumentText | null {
  const reading = reads.mainLineDocumentOf(path);
  if (reading.verdict === 'unreadable') throw new MainLineUnreadable(path);
  return reading.verdict === 'read' ? textOf(reading.constitution.markdown) : null;
}

function commitsOf(reads: BoardDocumentReads, path: string): readonly string[] {
  const reading = reads.commitsOf(path);
  if (reading.verdict === 'unreadable') throw new MainLineUnreadable(path);
  return reading.commits;
}

function applierOf(reads: BoardDocumentReads, path: string, commits: readonly string[], versions: readonly PipelineVersionRecord[]): BoardDocumentApplier {
  const reading = BoardDocumentVersions.applierOf(commits, versions, reads.authorshipOf);
  if (reading.verdict === 'unreadable') throw new MainLineUnreadable(path);
  return reading.applier;
}

function documentStateOf(source: BoardDocumentsSource, document: Readonly<BoardDocument>): BoardDocumentState {
  const path = boardDocumentPathOf(document);
  const mainLineText = mainLineTextOf(source.reads, path);
  const held = source.draft?.boardDocumentChanges.find((candidate) => BoardDocumentChangesUtil.documentsAreEqual(candidate.document, document));
  return {
    path,
    onMainLine: mainLineText === null ? null : { text: mainLineText, applier: applierOf(source.reads, path, commitsOf(source.reads, path), source.versions) },
    inDraft:    held === undefined ? null : { change: held.change.kind, text: held.change.kind === 'remove' ? null : textOf(held.change.markdown) },
  };
}

/** The text a definition's agents read: the draft's where the draft changes the document, else the main line's. */
function effectiveTextOf(state: Readonly<BoardDocumentState>, side: 'applied' | 'draft'): DocumentText | null {
  if (side === 'draft' && state.inDraft !== null) return state.inDraft.text;
  return state.onMainLine?.text ?? null;
}

function stepInstructionsOf(source: BoardDocumentsSource, agentStep: CopyableAgentStep): StepInstructionsState {
  const defaultReading = source.reads.defaultOf(agentStep);
  const forgeDefault = { path: defaultReading.path, text: defaultReading.verdict === 'read' ? textOf(defaultReading.markdown) : null };
  const copy = documentStateOf(source, { kind: 'instructions-copy', agentStep });
  const origin = BoardDocumentVersions.copyOriginOf(source.draft, agentStep, () => source.reads.mainLineDocumentOf(copiedFromPathOfStep(agentStep)));
  if (origin.from === 'unreadable') throw new MainLineUnreadable(copiedFromPathOfStep(agentStep));
  const servedOrigin: ServedCopyOrigin = origin.from === 'none' ? { from: 'none' } : { from: origin.from, text: { markdown: origin.markdown, contentHash: origin.contentHash } };
  return {
    agentStep,
    forgeDefault,
    copy,
    origin:                    servedOrigin,
    defaultChangedSinceCopied: forgeDefault.text !== null && BoardDocumentVersions.defaultChangedSinceCopied(origin, forgeDefault.text.contentHash),
  };
}

function agentHookIdsOf(definition: Readonly<PipelineDefinition>): HookId[] {
  return HOOK_POINT_NAMES.flatMap((hookPoint) => definition.hookPoints[hookPoint].filter((hook) => hook.workDoneBy === 'agent').map((hook) => hook.hookId));
}

function hookNumberOf(hookId: HookId): number {
  return Number(hookId.slice(hookId.indexOf('-') + 1));
}

function agentStepOf(definition: Readonly<PipelineDefinition>, stepKey: CopyableAgentStep): Readonly<AgentStep> {
  switch (stepKey) {
    case 'spec':      return definition.ticketPhase.spec;
    case 'plan':      return definition.ticketPhase.plan;
    case 'ticket':    return definition.ticketPhase.ticket;
    case 'builder':   return definition.buildPhase.builder;
    case 'reviewer':  return definition.reviewPhase.reviewer;
    case 're-review': return definition.reviewPhase.reReview;
  }
}

function isCopyableStep(stepKey: string): stepKey is CopyableAgentStep {
  return (COPYABLE_AGENT_STEPS as readonly string[]).includes(stepKey);
}

function hookReadsTheConstitution(hook: Readonly<HookAtAHookPoint>): boolean {
  if (hook.workDoneBy === 'agent') return hook.context.some((entry) => entry.kind === 'constitution');
  if (hook.workDoneBy === 'script') return hook.reads.some((entry) => entry.kind === 'constitution');
  return false;
}

function namesOf(text: DocumentText | null): string[] | null {
  if (text === null || !InstructionNamesUtil.namesItsDeliveries(text.markdown)) return null;
  return InstructionNamesUtil.deliveredNamesOf(text.markdown);
}

interface DocumentsOfASide {
  steps: readonly StepInstructionsState[];
  hooks: readonly HookInstructionsState[];
  side:  'applied' | 'draft';
}

function stepAgentInstructionsOf(definition: Readonly<PipelineDefinition>, stepKey: CopyableAgentStep, documents: DocumentsOfASide): AgentInstructions {
  const step = documents.steps.find((candidate) => candidate.agentStep === stepKey);
  const copyText = step === undefined ? null : effectiveTextOf(step.copy, documents.side);
  const agent: InstructionsAgentRow = { kind: 'step', stepKey };
  const shared = { agent, name: agentStepOf(definition, stepKey).name, inUse: !PipelineRunOrderUtil.stepIsDormant(definition, stepKey) };
  if (step !== undefined && copyText !== null) {
    return {
      ...shared, source: 'board-copy', path: step.copy.path, contentHash: copyText.contentHash, deliveredNames: namesOf(copyText)
    };
  }
  const forgeDefaultText = step?.forgeDefault.text ?? null;
  return {
    ...shared,
    source:         'forge-default',
    path:           step?.forgeDefault.path ?? defaultInstructionsPathOf(stepKey),
    contentHash:    forgeDefaultText?.contentHash ?? null,
    deliveredNames: namesOf(forgeDefaultText),
  };
}

function hookAgentInstructionsOf(hook: Readonly<HookAtAHookPoint>, hookPointIsInUse: boolean, documents: DocumentsOfASide): AgentInstructions {
  const state = documents.hooks.find((candidate) => candidate.hookId === hook.hookId);
  const text = state === undefined ? null : effectiveTextOf(state.document, documents.side);
  return {
    agent:          { kind: 'hook', hookId: hook.hookId },
    name:           hook.name,
    inUse:          hookPointIsInUse,
    source:         'hook-own',
    path:           boardDocumentPathOf({ kind: 'hook-instructions', hookId: hook.hookId }),
    contentHash:    text?.contentHash ?? null,
    deliveredNames: namesOf(text),
  };
}

function boardArtifactsOf(definition: Readonly<PipelineDefinition>, documents: DocumentsOfASide): BoardArtifacts {
  const constitutionUsedBy: DefinitionRowReference[] = [];
  const instructions: AgentInstructions[] = [];
  const takenRoute = PipelineRunOrderUtil.runOrderOf(definition.ticketPhase.route);
  for (const row of takenRoute) {
    if (row.kind === 'step' && isCopyableStep(row.stepKey)) {
      const stepInstructions = stepAgentInstructionsOf(definition, row.stepKey, documents);
      instructions.push(stepInstructions);
      const readsTheConstitution = agentStepOf(definition, row.stepKey).context.some((entry) => entry.kind === 'constitution');
      if (stepInstructions.inUse && readsTheConstitution) constitutionUsedBy.push({ kind: 'step', stepKey: row.stepKey });
    }
    if (row.kind === 'hook-point') {
      const { hookPoint } = row;
      const inUse = !PipelineRunOrderUtil.hookPointIsDormant(definition, hookPoint);
      for (const hook of definition.hookPoints[hookPoint]) {
        if (hook.workDoneBy === 'agent') instructions.push(hookAgentInstructionsOf(hook, inUse, documents));
        if (inUse && hookReadsTheConstitution(hook)) constitutionUsedBy.push({ kind: 'hook', hookId: hook.hookId });
      }
    }
  }
  const stepsOfTheOtherRoute = COPYABLE_AGENT_STEPS.filter((stepKey) => !takenRoute.some((row) => row.kind === 'step' && row.stepKey === stepKey));
  instructions.push(...stepsOfTheOtherRoute.map((stepKey) => stepAgentInstructionsOf(definition, stepKey, documents)));
  return { constitutionUsedBy, instructions };
}

function boardDocumentsOf(source: BoardDocumentsSource): BoardDocumentsServed {
  try {
    const constitution = documentStateOf(source, { kind: 'constitution' });
    const stepInstructions = COPYABLE_AGENT_STEPS.map((agentStep) => stepInstructionsOf(source, agentStep));
    const definitions = [source.appliedVersion?.definition, source.draft?.definition].filter((definition) => definition !== undefined);
    const hookIds = [...new Set(definitions.flatMap(agentHookIdsOf))].sort((a, b) => hookNumberOf(a) - hookNumberOf(b));
    const hookInstructions = hookIds.map((hookId) => ({ hookId, document: documentStateOf(source, { kind: 'hook-instructions', hookId }) }));
    const sideOf = (side: 'applied' | 'draft'): DocumentsOfASide => ({ steps: stepInstructions, hooks: hookInstructions, side });
    return {
      verdict:   'read',
      documents: {
        constitution,
        stepInstructions,
        hookInstructions,
        applied: source.appliedVersion === null ? null : boardArtifactsOf(source.appliedVersion.definition, sideOf('applied')),
        draft:   source.draft === null ? null : boardArtifactsOf(source.draft.definition, sideOf('draft')),
      },
    };
  } catch (thrown) {
    if (thrown instanceof MainLineUnreadable) return { verdict: 'main-line-unreadable', path: thrown.path };
    throw thrown;
  }
}

/** Each commit of the main line that changed the document's file, newest first, with its text's version and who applied it. */
function versionsOfDocument(reads: BoardDocumentReads, document: Readonly<BoardDocument>, versions: readonly PipelineVersionRecord[]): BoardDocumentVersionsServed {
  const path = boardDocumentPathOf(document);
  try {
    const served = commitsOf(reads, path).map((commit): BoardDocumentVersion => {
      const reading = reads.documentAt(commit, path);
      if (reading.verdict === 'unreadable') throw new MainLineUnreadable(path);
      const applier = BoardDocumentVersions.applierOfCommit(commit, versions, reads.authorshipOf);
      if (applier.verdict === 'unreadable') throw new MainLineUnreadable(path);
      return {
        commit,
        contentHash: reading.verdict === 'read' ? InstructionFiles.contentHashOf(reading.constitution.markdown) : null,
        applier:     applier.applier,
      };
    });
    return { verdict: 'read', path, versions: served };
  } catch (thrown) {
    if (thrown instanceof MainLineUnreadable) return { verdict: 'main-line-unreadable', path };
    throw thrown;
  }
}

/** The document's text at one of its versions; a commit that is none of them, or that removed the file, is no version of it. */
function versionOfDocument(reads: BoardDocumentReads, document: Readonly<BoardDocument>, commit: string): BoardDocumentVersionServed {
  const path = boardDocumentPathOf(document);
  const commits = reads.commitsOf(path);
  if (commits.verdict === 'unreadable') return { verdict: 'main-line-unreadable', path };
  if (!commits.commits.includes(commit)) return { verdict: 'not-a-version' };
  const reading = reads.documentAt(commit, path);
  if (reading.verdict === 'unreadable') return { verdict: 'main-line-unreadable', path };
  if (reading.verdict === 'absent') return { verdict: 'not-a-version' };
  return {
    verdict: 'read', path, commit, text: textOf(reading.constitution.markdown)
  };
}

export const BoardDocumentsReading = Object.freeze({ boardDocumentsOf, versionOfDocument, versionsOfDocument });
