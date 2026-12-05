/**
 * A forge's board documents mapped into Gaia's board artifacts, key by key, and a board artifact named as the forge's path takes it. Every
 * value list is a map both ways, so a value the contract gains fails to compile until it is mapped.
 */
import type {
  AgentInstructionsDocument,
  BoardArtifactsDocument,
  BoardDocumentApplierDocument,
  BoardDocumentsReadingDocument,
  BoardDocumentStateDocument,
  BoardDocumentTextDocument,
  BoardDocumentVersionReadingDocument,
  BoardDocumentVersionsReadingDocument,
  InstructionsSourceDocument,
  StepInstructionsDocument
} from 'forge-contracts/BoardDocumentsDocuments';

import type {
  BoardAgentInstructions,
  BoardArtifactApplier,
  BoardArtifactsOfADefinition,
  BoardArtifactsReading,
  BoardArtifactState,
  BoardArtifactText,
  BoardArtifactVersionReading,
  BoardArtifactVersionsReading,
  BoardInstructionsSource,
  BoardStepInstructions
} from '../../../shared/@types/board/BoardArtifacts.ts';
import type { BoardCopyableAgentStep } from '../../../shared/@types/board/BoardPipelineRecord.ts';
import { PipelineRecordMapUtil }       from './PipelineRecordMapUtil.ts';

type BothWays<ForgeValue extends string, GaiaValue extends string> = Record<ForgeValue, GaiaValue> & Record<GaiaValue, ForgeValue>;

const INSTRUCTIONS_SOURCE = {
  'forge-default': 'forge-default',
  'board-copy':    'board-copy',
  'hook-own':      'hook-own',
} as const satisfies BothWays<InstructionsSourceDocument, BoardInstructionsSource>;

const COPYABLE_AGENT_STEP = {
  'spec':      'spec',
  'ticket':    'ticket',
  'plan':      'plan',
  'builder':   'builder',
  'reviewer':  'reviewer',
  're-review': 're-review',
} as const satisfies BothWays<StepInstructionsDocument['agentStep'], BoardCopyableAgentStep>;

function forgeSourcesOf(): readonly string[] {
  return Object.keys(INSTRUCTIONS_SOURCE);
}

function textOf(text: BoardDocumentTextDocument): BoardArtifactText {
  return { markdown: text.markdown, contentHash: text.contentHash };
}

function versionApplierOf(applier: Exclude<BoardDocumentApplierDocument, { by: 'none' }>): Exclude<BoardArtifactApplier, { by: 'none' }> {
  return applier.by === 'commit'
    ? {
      by: 'commit', commit: applier.commit, authorName: applier.author.name, authorEmail: applier.author.email, committedAt: applier.at
    }
    : {
      by: 'version', versionNumber: applier.versionNumber, appliedAt: applier.appliedAt, commit: applier.commit
    };
}

function stateOf(state: BoardDocumentStateDocument): BoardArtifactState {
  const { onMainLine, inDraft } = state;
  return {
    path:       state.path,
    onMainLine: onMainLine === null ? null : { text: textOf(onMainLine.text), applier: onMainLine.applier.by === 'none' ? { by: 'none' } : versionApplierOf(onMainLine.applier) },
    inDraft:    inDraft === null ? null : { change: inDraft.change, text: inDraft.text === null ? null : textOf(inDraft.text) },
  };
}

function stepInstructionsOf(step: StepInstructionsDocument): BoardStepInstructions {
  return {
    agentStep:                 COPYABLE_AGENT_STEP[step.agentStep],
    forgeDefault:              step.forgeDefault === null ? null : { path: step.forgeDefault.path, text: textOf(step.forgeDefault.text) },
    copy:                      stateOf(step.copy),
    origin:                    step.origin.from === 'none' ? { from: 'none' } : { from: step.origin.from, text: textOf(step.origin.text) },
    defaultChangedSinceCopied: step.defaultChangedSinceCopied,
  };
}

function agentInstructionsOf(instructions: AgentInstructionsDocument): BoardAgentInstructions {
  const { agent } = instructions;
  return {
    agent:          agent.kind === 'step' ? { kind: 'step', stepKey: COPYABLE_AGENT_STEP[agent.stepKey] } : { kind: 'hook', hookId: agent.hookId },
    name:           instructions.name,
    inUse:          instructions.inUse,
    source:         INSTRUCTIONS_SOURCE[instructions.source],
    path:           instructions.path,
    contentHash:    instructions.contentHash,
    deliveredNames: instructions.deliveredNames,
  };
}

function artifactsOfADefinitionOf(artifacts: BoardArtifactsDocument | null): BoardArtifactsOfADefinition | null {
  if (artifacts === null) return null;
  return { constitutionUsedBy: artifacts.constitutionUsedBy.map(PipelineRecordMapUtil.rowReferenceOf), instructions: artifacts.instructions.map(agentInstructionsOf) };
}

function artifactsReadingOf(document: BoardDocumentsReadingDocument): BoardArtifactsReading {
  if (document.readingVerdict === 'main-line-unreadable') return { readingVerdict: 'main-line-unreadable', path: document.path };
  const { documents } = document;
  return {
    readingVerdict: 'readable',
    artifacts:      {
      constitution:     stateOf(documents.constitution),
      stepInstructions: documents.stepInstructions.map(stepInstructionsOf),
      hookInstructions: documents.hookInstructions.map(({ hookId, document: state }) => ({ hookId, artifact: stateOf(state) })),
      applied:          artifactsOfADefinitionOf(documents.applied),
      draft:            artifactsOfADefinitionOf(documents.draft),
    },
  };
}

function versionsReadingOf(document: BoardDocumentVersionsReadingDocument): BoardArtifactVersionsReading {
  if (document.readingVerdict === 'main-line-unreadable') return { readingVerdict: 'main-line-unreadable', path: document.path };
  return {
    readingVerdict: 'readable',
    path:           document.path,
    versions:       document.versions.map((version) => ({ commit: version.commit, contentHash: version.contentHash, applier: versionApplierOf(version.applier) })),
  };
}

function versionReadingOf(document: BoardDocumentVersionReadingDocument): BoardArtifactVersionReading {
  if (document.readingVerdict === 'main-line-unreadable') return { readingVerdict: 'main-line-unreadable', path: document.path };
  return {
    readingVerdict: 'readable', path: document.path, commit: document.commit, text: textOf(document.text)
  };
}

export const BoardArtifactsMapUtil = {
  artifactsReadingOf,
  forgeSourcesOf,
  versionReadingOf,
  versionsReadingOf,
} as const;
