/**
 * One question of the pipeline agent in the setup's panel: open, a card "Question from the pipeline agent" with "About" and its subject, the
 * lettered answers with "Recommended" on the one the agent advises and "Answer", disabled until a letter is picked; answered, the quiet
 * group "Answered question" with the question in muted ink and User's answer as User's message.
 */
import { useEffect, useRef, useState } from 'react';

import type { BoardResearchFindingDocument, BoardSetupQuestionDocument, BoardSetupQuestionSubjectDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import {
  MultipleChoiceQuestion,
  QuestionOption,
  Row,
  Text,
  TextButton,
  View
} from '../../../../lib/design-system/DesignSystemInterface.ts';
import { useControlCommand }       from '../../../shared/commands/ControlCommandSender.ts';
import { PipelineAgentPanelModel } from './PipelineAgentPanelModel.ts';
import { SetupAgentPanelModel }    from './SetupAgentPanelModel.ts';

export const QUESTION_CARD_LABEL = 'Question from the pipeline agent';

export const ANSWERED_GROUP_LABEL = 'Answered question';

export interface SetupAgentQuestionProps {
  readonly setupId:        string;
  readonly question:       BoardSetupQuestionDocument;
  readonly findings:       readonly BoardResearchFindingDocument[];
  /** Opens what a question is about: its row, its gate or its rule, as the step shows it; without it the subject is plain text. */
  readonly onOpenSubject?: (subject: BoardSetupQuestionSubjectDocument) => void;
  /** The question a step asked to see, as the Gates panel's "see the question" does: it is brought into view. */
  readonly isFocused?:     boolean;
  /** A subject's name as the step shows it, as a hook's or a gate's; `null` falls back to the panel's own naming. */
  readonly subjectNameOf?: (subject: BoardSetupQuestionSubjectDocument) => string | null;
}

type SubjectLineProps = Pick<SetupAgentQuestionProps, 'findings' | 'onOpenSubject' | 'subjectNameOf'> & { readonly subject: BoardSetupQuestionSubjectDocument };

function SubjectLine({
  subject, findings, onOpenSubject, subjectNameOf
}: SubjectLineProps) {
  const subjectName = subjectNameOf?.(subject) ?? SetupAgentPanelModel.subjectNameOf(subject, findings);
  return (
    <Row centerY gap="four">
      <Text muted>About</Text>
      {onOpenSubject === undefined ? <Text mono>{subjectName}</Text> : <TextButton label={subjectName} onPress={() => onOpenSubject(subject)} />}
    </Row>
  );
}

function AnsweredQuestion({ question, answerText }: { readonly question: string; readonly answerText: string }) {
  return (
    <section aria-label={ANSWERED_GROUP_LABEL} data-setup-question="answered">
      <View gap="four">
        <Text muted>{question}</Text>
        <Text>{answerText}</Text>
      </View>
    </section>
  );
}

export function SetupAgentQuestion({
  setupId, question, findings, onOpenSubject, isFocused = false, subjectNameOf
}: SetupAgentQuestionProps) {
  const cardRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (isFocused) cardRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [isFocused]);
  const [chosen, setChosen] = useState<readonly string[]>([]);
  const [answerIsSent, setAnswerIsSent] = useState(false);
  const card = PipelineAgentPanelModel.questionCardsOf([question], question.step, findings)[0];
  const command = card === undefined ? null : PipelineAgentPanelModel.answerCommandOf(setupId, card, chosen, '');
  const sender = useControlCommand(command, { onApplied: () => setAnswerIsSent(true) });
  // Until the facts carry the stored answer, the answer just applied stands in for it.
  const givenAnswer = question.answer ?? (answerIsSent ? { form: 'letters', letters: chosen, answeredAt: '' } as const : null);
  const answerText = SetupAgentPanelModel.answerTextOf({ ...question, answer: givenAnswer });
  if (answerText !== null) return <AnsweredQuestion question={question.question} answerText={answerText} />;
  if (card === undefined) return null;
  return (
    <section aria-label={QUESTION_CARD_LABEL} ref={cardRef} data-setup-question="open" data-focused={isFocused ? '' : undefined}>
      <View gap="four">
        {question.subject === null
          ? null
          : (
            <SubjectLine
              subject={question.subject}
              findings={findings}
              {...(onOpenSubject === undefined ? {} : { onOpenSubject })}
              {...(subjectNameOf === undefined ? {} : { subjectNameOf })}
            />
          )}
        <MultipleChoiceQuestion
          eyebrow={QUESTION_CARD_LABEL}
          question={card.question}
          context={card.context}
          multiple={card.isMultiple}
          chosen={chosen}
          onChoose={(letter) => setChosen(PipelineAgentPanelModel.choiceAfterChoosing(card, chosen, letter))}
          answerLabel="Answer"
          onAnswer={() => void sender.send()}
          disabled={command !== null && !sender.enabled}
        >
          {card.options.map((option) => (
            <QuestionOption
              key={option.letter}
              letter={option.letter}
              label={option.text}
              {...(card.recommendedLetters.includes(option.letter) ? { recommendedLabel: 'Recommended' } : {})}
            />
          ))}
        </MultipleChoiceQuestion>
        {sender.refusal === null ? null : <span className="board-refusal" role="status">{sender.refusal}</span>}
      </View>
    </section>
  );
}
