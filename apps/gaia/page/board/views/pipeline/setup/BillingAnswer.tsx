/**
 * Billing's answer: the agent the setup runs with "Change", and how agents are paid for, each choice saved on the record as it is made so
 * forge's hold reads it. No agent program, a key Hephaestus lacks and an invalid cap each show in place.
 */
import { useId, useState }                 from 'react';
import type { BoardPipelineSetupDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import {
  Button,
  ChoiceInput,
  ChoiceOption,
  Row,
  Tag,
  Text,
  TextField,
  View
} from '../../../../lib/design-system/DesignSystemInterface.ts';
import { useControlCommandSequence, type ControlCommandSequenceSender } from '../../../shared/commands/ControlCommandSender.ts';
import type { PipelineViewFacts }                                       from '../PipelineViewModel.ts';
import { AgentChangeDialog }                                            from '../agent/AgentChangeDialog.tsx';
import {
  BillingStepModel,
  CAP_INVALID_TEXT,
  type BillingCard,
  type BillingChoice
} from './BillingStepModel.ts';

/** The choice shown, and how it changes: a way chosen is saved at once, a cap once its field is left. */
export interface BillingChoiceState {
  readonly cards:     readonly BillingCard[];
  readonly choice:    BillingChoice;
  readonly sender:    ControlCommandSequenceSender;
  readonly choose:    (choice: BillingChoice) => void;
  readonly typeCap:   (capText: string) => void;
  readonly commitCap: () => void;
}

export function useBillingChoice(facts: PipelineViewFacts, setup: BoardPipelineSetupDocument): BillingChoiceState {
  const { record } = setup;
  const cards = BillingStepModel.billingCardsOf(facts, record);
  const [choice, setChoice] = useState<BillingChoice>(() => BillingStepModel.billingChoiceOf(record.billing, cards));
  const sender = useControlCommandSequence();
  const save = (saved: BillingChoice): void => {
    const command = BillingStepModel.billingChangeCommandOf(record, saved, cards);
    if (command !== null) void sender.sendCommands([command]);
  };
  return {
    cards,
    choice,
    sender,
    choose: (chosen) => {
      setChoice(chosen);
      save(chosen);
    },
    typeCap:   (capText) => setChoice({ mode: 'api', capText }),
    commitCap: () => save(choice),
  };
}

interface KeyFactsProps {
  readonly card:      BillingCard;
  readonly setup:     BoardPipelineSetupDocument;
  readonly billing:   BillingChoiceState;
  readonly isEnabled: boolean;
}

/** "Read from" the key's variable, "Not set" while Hephaestus's environment lacks it, and the cap per launch where a launch takes one. */
function KeyFacts({
  card, setup, billing, isEnabled
}: KeyFactsProps) {
  const capRefusalId = useId();
  const missingKeyVariable = billing.choice.mode === 'api' ? BillingStepModel.missingKeyVariableOf(setup) : null;
  const capIsInvalid = BillingStepModel.capIsInvalid(billing.choice, setup, billing.cards);
  const capField = (
    <Row centerY gap="eight" wrap>
      <Text muted>US$</Text>
      <span onBlur={billing.commitCap}>
        <TextField
          label="Cap per launch"
          value={billing.choice.mode === 'api' ? billing.choice.capText : ''}
          placeholder="none"
          mono
          disabled={!isEnabled || billing.choice.mode !== 'api'}
          invalid={capIsInvalid}
          {...(capIsInvalid ? { describedBy: capRefusalId } : {})}
          onChange={billing.typeCap}
        />
      </span>
      <Text typeRole="small" subtle>Optional</Text>
    </Row>
  );
  return (
    <View gap="six">
      {card.keyVariableName === null
        ? null
        : (
          <Row centerY gap="six" wrap>
            <Text muted>Read from</Text>
            <Text mono>{card.keyVariableName}</Text>
            {missingKeyVariable === null ? null : <Tag text="Not set" tone="error" />}
          </Row>
        )}
      {missingKeyVariable === null
        ? null
        : <Text element="p" muted>{`Hephaestus's environment has no ${missingKeyVariable}. Set it and restart Hephaestus.`}</Text>}
      {card.capsEachLaunch ? capField : null}
      {capIsInvalid ? <Text element="p" muted><span id={capRefusalId} className="board-refusal">{CAP_INVALID_TEXT}</span></Text> : null}
    </View>
  );
}

export interface BillingAnswerProps {
  readonly facts:   PipelineViewFacts;
  readonly setup:   BoardPipelineSetupDocument;
  readonly billing: BillingChoiceState;
}

export function BillingAnswer({ facts, setup, billing }: BillingAnswerProps) {
  const groupName = useId();
  const legendId = useId();
  const [changeIsOpen, setChangeIsOpen] = useState(false);
  const { record } = setup;
  const agentFact = BillingStepModel.agentFactOf(facts, record);
  return (
    <View gap="sixteen">
      <Row centerY gap="eight" wrap>
        <Text muted>Agent</Text>
        {agentFact.found
          ? (
            <>
              <Text bold>{agentFact.displayName}</Text>
              <Tag text="Found" tone="neutral" />
            </>
          )
          : <Tag text="No agent program found" tone="error" glyph="warning" />}
        <Button label="Change" accessibleName="Change the agent" compact onPress={() => setChangeIsOpen(true)} />
      </Row>
      <div className="board-pipeline-billing" role="radiogroup" aria-labelledby={legendId} data-muted={agentFact.found ? undefined : ''}>
        <Text typeRole="title" element="h3"><span id={legendId}>How agents are paid for</span></Text>
        {billing.cards.map((card) => (
          <ChoiceOption
            key={card.mode}
            label={card.label}
            description={card.description}
            chosen={billing.choice.mode === card.mode}
            variant="card"
            tone="question"
            size="roomy"
            input={(
              <ChoiceInput
                type="radio"
                name={groupName}
                checked={billing.choice.mode === card.mode}
                accessibleName={card.label}
                disabled={!agentFact.found}
                onChange={() => billing.choose({ ...billing.choice, mode: card.mode })}
              />
            )}
            {...(card.isDefault ? { marks: <Tag text="Default" tone="neutral" /> } : {})}
            {...(card.mode === 'api' ? { facts: <KeyFacts card={card} setup={setup} billing={billing} isEnabled={agentFact.found} /> } : {})}
          />
        ))}
      </div>
      {billing.sender.refusal === null ? null : <p className="board-refusal" role="status">{billing.sender.refusal}</p>}
      <AgentChangeDialog agent={facts.agent} record={record} project={facts.project ?? ''} isOpen={changeIsOpen} onDismiss={() => setChangeIsOpen(false)} />
    </View>
  );
}
