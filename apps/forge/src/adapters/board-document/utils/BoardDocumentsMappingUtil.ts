/**
 * The board's documents mapped into the contract's documents of `GET /api/v1/pipeline/board-documents`, a document's versions and one
 * version's text, field by field; and a path's `{boardDocument}` read into the board document it names.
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
  StepInstructionsDocument
} from 'forge-contracts/BoardDocumentsDocuments';

import type {
  AgentInstructions,
  BoardArtifacts,
  BoardDocumentApplier,
  BoardDocumentsServed,
  BoardDocumentState,
  BoardDocumentVersionsServed,
  BoardDocumentVersionServed,
  DocumentText,
  StepInstructionsState
} from '../../../domain/tracker-model/@types/BoardDocumentsView.ts';
import { COPYABLE_AGENT_STEPS, type BoardDocument } from '../../../domain/tracker-model/@types/Pipeline.ts';
import { PipelineRecordMappingUtil }                from './PipelineRecordMappingUtil.ts';

const HOOK_ID_PATTERN = /^hook-[1-9][0-9]*$/;

function textOf(text: Readonly<DocumentText>): BoardDocumentTextDocument {
  return { markdown: text.markdown, contentHash: text.contentHash };
}

type VersionApplierDocument = Exclude<BoardDocumentApplierDocument, { by: 'none' }>;

function versionApplierOf(applier: Readonly<Exclude<BoardDocumentApplier, { by: 'none' }>>): VersionApplierDocument {
  if (applier.by === 'commit') {
    return {
      by: 'commit', commit: applier.commit, author: { name: applier.author.name, email: applier.author.email }, at: applier.at
    };
  }
  return {
    by: 'version', versionNumber: applier.versionNumber, appliedBy: applier.appliedBy, appliedAt: applier.appliedAt, commit: applier.commit
  };
}

function applierOf(applier: Readonly<BoardDocumentApplier>): BoardDocumentApplierDocument {
  return applier.by === 'none' ? { by: 'none' } : versionApplierOf(applier);
}

function documentStateOf(state: Readonly<BoardDocumentState>): BoardDocumentStateDocument {
  return {
    path:       state.path,
    onMainLine: state.onMainLine === null ? null : { text: textOf(state.onMainLine.text), applier: applierOf(state.onMainLine.applier) },
    inDraft:    state.inDraft === null ? null : { change: state.inDraft.change, text: state.inDraft.text === null ? null : textOf(state.inDraft.text) },
  };
}

function stepInstructionsOf(step: Readonly<StepInstructionsState>): StepInstructionsDocument {
  return {
    agentStep:                 step.agentStep,
    forgeDefault:              step.forgeDefault.text === null ? null : { path: step.forgeDefault.path, text: textOf(step.forgeDefault.text) },
    copy:                      documentStateOf(step.copy),
    origin:                    step.origin.from === 'none' ? { from: 'none' } : { from: step.origin.from, text: textOf(step.origin.text) },
    defaultChangedSinceCopied: step.defaultChangedSinceCopied,
  };
}

function agentInstructionsOf(instructions: Readonly<AgentInstructions>): AgentInstructionsDocument {
  const { agent } = instructions;
  return {
    agent:          agent.kind === 'step' ? { kind: 'step', stepKey: agent.stepKey } : { kind: 'hook', hookId: agent.hookId },
    name:           instructions.name,
    inUse:          instructions.inUse,
    source:         instructions.source,
    path:           instructions.path,
    contentHash:    instructions.contentHash,
    deliveredNames: instructions.deliveredNames === null ? null : [...instructions.deliveredNames],
  };
}

function boardArtifactsOf(artifacts: Readonly<BoardArtifacts> | null): BoardArtifactsDocument | null {
  if (artifacts === null) return null;
  return { constitutionUsedBy: artifacts.constitutionUsedBy.map(PipelineRecordMappingUtil.rowOf), instructions: artifacts.instructions.map(agentInstructionsOf) };
}

function boardDocumentsReadingOf(reading: BoardDocumentsServed): BoardDocumentsReadingDocument {
  if (reading.verdict === 'main-line-unreadable') return { readingVerdict: 'main-line-unreadable', path: reading.path };
  const { documents } = reading;
  return {
    readingVerdict: 'readable',
    documents:      {
      constitution:     documentStateOf(documents.constitution),
      stepInstructions: documents.stepInstructions.map(stepInstructionsOf),
      hookInstructions: documents.hookInstructions.map(({ hookId, document }) => ({ hookId, document: documentStateOf(document) })),
      applied:          boardArtifactsOf(documents.applied),
      draft:            boardArtifactsOf(documents.draft),
    },
  };
}

function versionsReadingOf(served: BoardDocumentVersionsServed): BoardDocumentVersionsReadingDocument {
  if (served.verdict === 'main-line-unreadable') return { readingVerdict: 'main-line-unreadable', path: served.path };
  return {
    readingVerdict: 'readable',
    path:           served.path,
    versions:       served.versions.map((version) => ({
      commit:      version.commit,
      contentHash: version.contentHash,
      applier:     versionApplierOf(version.applier),
    })),
  };
}

/** A version's text, or `null` for a commit that is none of the document's versions. */
function versionReadingOf(served: BoardDocumentVersionServed): BoardDocumentVersionReadingDocument | null {
  switch (served.verdict) {
    case 'not-a-version':        return null;
    case 'main-line-unreadable': return { readingVerdict: 'main-line-unreadable', path: served.path };
    case 'read':                 return {
      readingVerdict: 'readable', path: served.path, commit: served.commit, text: textOf(served.text)
    };
  }
}

/** `constitution`, a copyable step's key or a hook's id, as a path's `{boardDocument}` names it; `null` for any other segment. */
function boardDocumentOfKey(key: string): BoardDocument | null {
  if (key === 'constitution') return { kind: 'constitution' };
  const agentStep = COPYABLE_AGENT_STEPS.find((step) => step === key);
  if (agentStep !== undefined) return { kind: 'instructions-copy', agentStep };
  return HOOK_ID_PATTERN.test(key) ? { kind: 'hook-instructions', hookId: key as `hook-${number}` } : null;
}

export const BoardDocumentsMappingUtil = Object.freeze({
  boardDocumentOfKey, boardDocumentsReadingOf, versionReadingOf, versionsReadingOf
});
