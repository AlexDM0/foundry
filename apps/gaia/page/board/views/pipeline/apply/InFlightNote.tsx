/**
 * The note that tickets are in flight while the pipeline changes: a live dot, how many, what version each runs on, and each ticket as a
 * chip linking to its detail. The caller words the lead and the text from the applied revision.
 */
import {
  Card,
  Row,
  Tag,
  Text,
  View
} from '../../../../lib/design-system/DesignSystemInterface.ts';

import { useBoardHrefOf }                                from '../../../shared/routing/BoardRouteLinks.ts';
import { StateToneUtil }                                 from '../../../utils/StateToneUtil.ts';
import { FlowActivityPanelModel, type OccupantChipView } from '../live/FlowActivityPanelModel.ts';

export interface InFlightNoteProps {
  readonly ticketIds: readonly string[];
  readonly lead:      string;
  readonly text:      string;
}

function TicketChip({ chip }: { readonly chip: OccupantChipView }) {
  const hrefOf = useBoardHrefOf();
  return <Tag text={chip.text} {...StateToneUtil.tagLookOf(chip.state)} dot href={hrefOf(chip.route)} />;
}

export function InFlightNote({ ticketIds, lead, text }: InFlightNoteProps) {
  if (ticketIds.length === 0) return null;
  return (
    <Card quiet paddingVertical="ten" paddingHorizontal="twelve">
      <Row gap="ten">
        <span className="board-pipeline-in-flight-dot" aria-hidden="true" />
        <View gap="six">
          <Text element="p">
            <Text bold>{lead}</Text>
            {' '}
            <Text muted>{text}</Text>
          </Text>
          <ul className="board-pipeline-in-flight-tickets" aria-label="Tickets in flight">
            {FlowActivityPanelModel.inFlightChipsOf(ticketIds).map((chip) => (
              <li key={chip.key} className="board-pipeline-in-flight-ticket">
                <TicketChip chip={chip} />
              </li>
            ))}
          </ul>
        </View>
      </Row>
    </Card>
  );
}
