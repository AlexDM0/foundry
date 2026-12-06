/**
 * The setup's Pipeline step, pure: the rows its open questions are about, which carry the ring, a question's subject by the name the
 * pipeline shows, and the question about a gate that the Gates panel's "see the question" brings into view.
 */
import type { BoardSetupQuestionDocument, BoardSetupQuestionSubjectDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import type { BoardGateIdDocument, BoardPipelineRecordDefinitionDocument }    from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import { HookPointNameUtil }                                                  from '../../../utils/HookPointNameUtil.ts';
import { ViewModeModel }                                                      from '../view/ViewModeModel.ts';

function openPipelineQuestionsOf(questions: readonly BoardSetupQuestionDocument[]): BoardSetupQuestionDocument[] {
  return questions.filter((question) => question.step === 'pipeline' && question.answer === null);
}

/** The rows, by a step's key or a hook's id, that an open question of the Pipeline step is about. */
function questionRowKeysOf(questions: readonly BoardSetupQuestionDocument[]): ReadonlySet<string> {
  return new Set(openPipelineQuestionsOf(questions).flatMap((question) => (question.subject?.kind === 'node' ? [question.subject.reference] : [])));
}

/** The open question of the Pipeline step about the gate, which "see the question" in the Gates panel brings into view. */
function gateQuestionIdOf(questions: readonly BoardSetupQuestionDocument[], gateId: string): string | null {
  return openPipelineQuestionsOf(questions).find((question) => question.subject?.kind === 'gate' && question.subject.reference === gateId)?.questionId ?? null;
}

const GATE_ID_PATTERN = /^gate-\d+$/u;

/** A question's gate subject as the gate's id; `null` for a reference that names no gate. */
function gateIdOf(reference: string): BoardGateIdDocument | null {
  return GATE_ID_PATTERN.test(reference) ? reference as BoardGateIdDocument : null;
}

/** A hook's or a step's name for a row subject, a gate's for a gate subject, as the page shows them; `null` for one the draft lacks. */
function subjectNameOf(subject: BoardSetupQuestionSubjectDocument, definition: BoardPipelineRecordDefinitionDocument): string | null {
  if (subject.kind === 'gate') return definition.gates.find((gate) => gate.gateId === subject.reference)?.name ?? null;
  if (subject.kind !== 'node') return null;
  const hook = HookPointNameUtil.hookOf(subject.reference, definition);
  if (hook !== null) return hook.name;
  return ViewModeModel.phasesOf(definition).flatMap((phase) => phase.rows).find((row) => row.rowKey === subject.reference)?.name ?? null;
}

export const PipelineStepModel = Object.freeze({
  questionRowKeysOf,
  subjectNameOf,
  gateQuestionIdOf,
  gateIdOf,
});
