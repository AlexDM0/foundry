/**
 * The SOURCES block of the constitution step: what User asks the agent to draft the next constitution from. A tick sends the choices
 * with that one flipped; the box shows the facts, so it turns once Hephaestus applied it. They steer the agent; they are not the tags.
 */
import type { BoardPipelineSetupDocument }                          from '../../../../@types/board/BoardPipelineDocuments.ts';
import { ChoiceInput, ChoiceOption, Text }                          from '../../../../lib/design-system/DesignSystemInterface.ts';
import { useControlCommand }                                        from '../../../shared/commands/ControlCommandSender.ts';
import { ConstitutionStepModel, SOURCE_CHOICES, type SourceChoice } from './ConstitutionStepModel.ts';

interface SourceChoiceOptionProps {
  readonly setup:  BoardPipelineSetupDocument;
  readonly choice: SourceChoice;
}

function SourceChoiceOption({ setup, choice }: SourceChoiceOptionProps) {
  const sender = useControlCommand(ConstitutionStepModel.sourcesCommandOf(setup, choice.key));
  const checked = ConstitutionStepModel.sourcesOf(setup.record.constitution)[choice.key];
  return (
    <li>
      <ChoiceOption
        label={choice.label}
        chosen={checked}
        variant="card"
        size="compact"
        mono={choice.mono}
        input={<ChoiceInput type="checkbox" name={`constitution-source-${choice.key}`} checked={checked} accessibleName={choice.label} onChange={() => void sender.send()} />}
        {...(choice.note === null ? {} : { marks: <span className="board-pipeline-constitution-source-note">{choice.note}</span> })}
      />
      {sender.refusal === null ? null : <span className="board-refusal" role="status">{sender.refusal}</span>}
    </li>
  );
}

export function SourceChoices({ setup }: { readonly setup: BoardPipelineSetupDocument }) {
  return (
    <section className="board-pipeline-constitution-sources" aria-label="Sources">
      <Text typeRole="small" subtle element="h4">Sources</Text>
      <ul className="board-pipeline-constitution-source-list">
        {SOURCE_CHOICES.map((choice) => <SourceChoiceOption key={choice.key} setup={setup} choice={choice} />)}
      </ul>
    </section>
  );
}
