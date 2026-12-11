/**
 * What User said on a ticket, as its form shows it, pure: each answer to a question an agent asked on the ticket, oldest first, and each
 * Acceptance item waived, by User's grant with its reason or by the ticket's own text.
 */
import type { BoardTicketDocument }                             from '../../../@types/board/BoardTicketDocuments.ts';
import { WaiverLabelUtil }                                      from '../../utils/WaiverLabelUtil.ts';
import { DetailFactsModel, type DetailFormat, type StampModel } from './DetailFactsModel.ts';

export interface AnsweredQuestionModel {
  readonly key:        string;
  readonly question:   string;
  readonly answer:     string;
  /** Where the question was asked, and by which kind of job. */
  readonly askedLine:  string;
  readonly answeredAt: StampModel;
}

export interface WaiverModel {
  readonly label:    string;
  /** The item's own text; `null` for an item the ticket no longer lists. */
  readonly itemText: string | null;
  /** `null` for an item the ticket's text marks waived, which carries no reason of User's. */
  readonly reason:   string | null;
}

export interface TicketAnswersModel {
  readonly answeredQuestions: readonly AnsweredQuestionModel[];
  readonly waivers:           readonly WaiverModel[];
}

function waiversOf(ticket: BoardTicketDocument): WaiverModel[] {
  const granted = ticket.waivers.map((waiver): WaiverModel => {
    const label = WaiverLabelUtil.labelOf(waiver);
    return { label, itemText: ticket.acceptanceItems.find((item) => item.label === label)?.text ?? null, reason: waiver.reason };
  });
  const grantedLabels = new Set(granted.map((waiver) => waiver.label));
  const writtenWaived = ticket.acceptanceItems
    .filter((item) => item.waived && !grantedLabels.has(item.label))
    .map((item): WaiverModel => ({ label: item.label, itemText: item.text, reason: null }));
  return [...writtenWaived, ...granted];
}

function answersOf(ticket: BoardTicketDocument, format: DetailFormat): TicketAnswersModel {
  return {
    answeredQuestions: ticket.answeredQuestions.map((answered, index) => ({
      key:        `${answered.askedIn}:${String(index)}`,
      question:   answered.question,
      answer:     answered.answer,
      askedLine:  `Asked in ${answered.askedIn}${answered.askedByJobKind === null ? '' : ` by its ${answered.askedByJobKind} job`}`,
      answeredAt: DetailFactsModel.stampOf(answered.answeredAt, format),
    })),
    waivers: waiversOf(ticket),
  };
}

export const TicketAnswersModelUtil = Object.freeze({ answersOf });
