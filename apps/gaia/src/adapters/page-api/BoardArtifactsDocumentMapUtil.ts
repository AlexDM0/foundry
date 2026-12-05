/**
 * Gaia's reading of a forge's board artifacts mapped out to the page's answers of `GET /api/v1/forges/<trackerId>/pipeline/board-documents`,
 * a board artifact's versions and one version's text, key by key.
 */
import type {
  BoardAgentInstructionsDocument,
  BoardArtifactApplierDocument,
  BoardArtifactsAnswerDocument,
  BoardArtifactsOfADefinitionDocument,
  BoardArtifactsReadingDocument,
  BoardArtifactStateDocument,
  BoardArtifactTextDocument,
  BoardArtifactVersionAnswerDocument,
  BoardArtifactVersionsAnswerDocument,
  BoardStepInstructionsDocument
} from '../../../page/@types/board/BoardArtifactsDocuments.ts';
import type {
  BoardAgentInstructions,
  BoardArtifactApplier,
  BoardArtifactsOfADefinition,
  BoardArtifactsReading,
  BoardArtifactState,
  BoardArtifactText,
  BoardArtifactVersionReading,
  BoardArtifactVersionsReading,
  BoardStepInstructions
} from '../../shared/@types/board/BoardArtifacts.ts';
import { PAGE_CONTRACT_VERSIONS }        from '../../shared/constants/PageContractVersions.ts';
import { PipelineRecordDocumentMapUtil } from './PipelineRecordDocumentMapUtil.ts';

function textOut(text: BoardArtifactText): BoardArtifactTextDocument {
  return { markdown: text.markdown, contentHash: text.contentHash };
}

function versionApplierOut(applier: Exclude<BoardArtifactApplier, { by: 'none' }>): Exclude<BoardArtifactApplierDocument, { by: 'none' }> {
  return applier.by === 'commit'
    ? {
      by: 'commit', commit: applier.commit, authorName: applier.authorName, authorEmail: applier.authorEmail, committedAt: applier.committedAt
    }
    : {
      by: 'version', versionNumber: applier.versionNumber, appliedAt: applier.appliedAt, commit: applier.commit
    };
}

function stateOut(state: BoardArtifactState): BoardArtifactStateDocument {
  const { onMainLine, inDraft } = state;
  return {
    path:       state.path,
    onMainLine: onMainLine === null ? null : { text: textOut(onMainLine.text), applier: onMainLine.applier.by === 'none' ? { by: 'none' } : versionApplierOut(onMainLine.applier) },
    inDraft:    inDraft === null ? null : { change: inDraft.change, text: inDraft.text === null ? null : textOut(inDraft.text) },
  };
}

function stepInstructionsOut(step: BoardStepInstructions): BoardStepInstructionsDocument {
  return {
    agentStep:                 step.agentStep,
    forgeDefault:              step.forgeDefault === null ? null : { path: step.forgeDefault.path, text: textOut(step.forgeDefault.text) },
    copy:                      stateOut(step.copy),
    origin:                    step.origin.from === 'none' ? { from: 'none' } : { from: step.origin.from, text: textOut(step.origin.text) },
    defaultChangedSinceCopied: step.defaultChangedSinceCopied,
  };
}

function agentInstructionsOut(instructions: BoardAgentInstructions): BoardAgentInstructionsDocument {
  const { agent } = instructions;
  return {
    agent:          agent.kind === 'step' ? { kind: 'step', stepKey: agent.stepKey } : { kind: 'hook', hookId: agent.hookId },
    name:           instructions.name,
    inUse:          instructions.inUse,
    source:         instructions.source,
    path:           instructions.path,
    contentHash:    instructions.contentHash,
    deliveredNames: instructions.deliveredNames,
  };
}

function artifactsOfADefinitionOut(artifacts: BoardArtifactsOfADefinition | null): BoardArtifactsOfADefinitionDocument | null {
  if (artifacts === null) return null;
  return { constitutionUsedBy: artifacts.constitutionUsedBy.map(PipelineRecordDocumentMapUtil.rowReferenceOut), instructions: artifacts.instructions.map(agentInstructionsOut) };
}

function artifactsReadingOut(reading: BoardArtifactsReading): BoardArtifactsReadingDocument {
  if (reading.readingVerdict === 'main-line-unreadable') return { readingVerdict: 'main-line-unreadable', path: reading.path };
  const { artifacts } = reading;
  return {
    readingVerdict: 'readable',
    artifacts:      {
      constitution:     stateOut(artifacts.constitution),
      stepInstructions: artifacts.stepInstructions.map(stepInstructionsOut),
      hookInstructions: artifacts.hookInstructions.map(({ hookId, artifact }) => ({ hookId, artifact: stateOut(artifact) })),
      applied:          artifactsOfADefinitionOut(artifacts.applied),
      draft:            artifactsOfADefinitionOut(artifacts.draft),
    },
  };
}

function artifactsAnswerOf(reading: BoardArtifactsReading): BoardArtifactsAnswerDocument {
  return { boardArtifactsVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardArtifacts, artifacts: artifactsReadingOut(reading) };
}

function versionsAnswerOf(reading: BoardArtifactVersionsReading): BoardArtifactVersionsAnswerDocument {
  const versions = reading.readingVerdict === 'main-line-unreadable'
    ? { readingVerdict: reading.readingVerdict, path: reading.path }
    : {
      readingVerdict: reading.readingVerdict,
      path:           reading.path,
      versions:       reading.versions.map((version) => ({ commit: version.commit, contentHash: version.contentHash, applier: versionApplierOut(version.applier) })),
    };
  return { boardArtifactsVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardArtifacts, versions };
}

function versionAnswerOf(reading: BoardArtifactVersionReading): BoardArtifactVersionAnswerDocument {
  const version = reading.readingVerdict === 'main-line-unreadable'
    ? { readingVerdict: reading.readingVerdict, path: reading.path }
    : {
      readingVerdict: reading.readingVerdict, path: reading.path, commit: reading.commit, text: textOut(reading.text)
    };
  return { boardArtifactsVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardArtifacts, version };
}

export const BoardArtifactsDocumentMapUtil = {
  artifactsAnswerOf,
  versionAnswerOf,
  versionsAnswerOf,
} as const;
