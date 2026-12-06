/** What User said on a ticket: the answers to its agents' questions, and the Acceptance items waived with why. */
import { Stamp, Text, TitledBlock } from '../../../lib/design-system/DesignSystemInterface.ts';

import type { TicketAnswersModel } from './TicketAnswersModel.ts';

export function TicketAnswers({ answers: model }: { readonly answers: TicketAnswersModel }) {
  return (
    <>
      {model.answeredQuestions.length === 0 ? null : (
        <TitledBlock title="Answered questions" rule="above">
          <ul className="board-detail-answers" aria-label="Answered questions">
            {model.answeredQuestions.map((answered) => (
              <li key={answered.key} className="board-detail-answer">
                <Text bold>{answered.question}</Text>
                <Text>{answered.answer}</Text>
                <Text muted>
                  {`${answered.askedLine} · answered `}
                  <Stamp shortText={answered.answeredAt.shortText} fullText={answered.answeredAt.fullText} />
                </Text>
              </li>
            ))}
          </ul>
        </TitledBlock>
      )}
      {model.waivers.length === 0 ? null : (
        <TitledBlock title="Waived" rule="above">
          <ul className="board-detail-answers" aria-label="Waived Acceptance items">
            {model.waivers.map((waiver) => (
              <li key={waiver.label} className="board-detail-answer">
                <Text bold>{waiver.itemText === null ? waiver.label : `${waiver.label} · ${waiver.itemText}`}</Text>
                <Text muted>{waiver.reason === null ? 'Waived in the ticket' : `Waived by you: ${waiver.reason}`}</Text>
              </li>
            ))}
          </ul>
        </TitledBlock>
      )}
    </>
  );
}
