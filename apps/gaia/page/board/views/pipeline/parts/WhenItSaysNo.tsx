/**
 * What a no does, as a radio group: a hook's "When it says no" (never blocks, returns the work at most so many times, or halts for User),
 * or a gate step's "When a gate fails" (returns the work or halts). Choices that cannot apply are disabled and the group is described by
 * the line that says why.
 */
import { useId, type ReactNode } from 'react';

import {
  ChoiceInput,
  ChoiceOption,
  NumberStepper,
  Toggletip
} from '../../../../lib/design-system/DesignSystemInterface.ts';

export type SaysNoChoice = 'never-blocks' | 'returns-the-work' | 'halts-for-you';

export interface UnavailableSaysNoChoices {
  readonly choices: readonly SaysNoChoice[];
  /** Why they cannot apply, such as the ticket being on main already. */
  readonly line:    string;
}

export interface WhenItSaysNoProps {
  readonly variant:             'hook' | 'gate-step';
  readonly choice:              SaysNoChoice;
  readonly returnCount:         number;
  readonly onChoose:            (choice: SaysNoChoice) => void;
  readonly onReturnCount:       (count: number) => void;
  readonly unavailableChoices?: UnavailableSaysNoChoices;
  readonly returnCountRefusal?: string;
  /** The explanation behind "?" beside a hook's group name. */
  readonly aboutSayingNo?:      ReactNode;
}

const CHOICE_WORDS: Readonly<Record<SaysNoChoice, string>> = {
  'never-blocks':     'Never blocks',
  'returns-the-work': 'Returns the work',
  'halts-for-you':    'Halts for you',
};
const SMALLEST_RETURN_COUNT = 1;

function descriptionOf(choice: SaysNoChoice): string | undefined {
  if (choice === 'never-blocks') return 'The ticket goes on';
  if (choice === 'halts-for-you') return 'The ticket waits for you';
  return undefined;
}

export function WhenItSaysNo({
  variant, choice, returnCount, onChoose, onReturnCount, unavailableChoices, returnCountRefusal, aboutSayingNo
}: WhenItSaysNoProps) {
  const groupName = useId();
  const lineElementId = useId();
  const refusalElementId = useId();
  const choices: readonly SaysNoChoice[] = variant === 'hook' ? ['never-blocks', 'returns-the-work', 'halts-for-you'] : ['returns-the-work', 'halts-for-you'];
  const title = variant === 'hook' ? 'When it says no' : 'When a gate fails';
  const isUnavailable = (candidate: SaysNoChoice): boolean => unavailableChoices?.choices.includes(candidate) === true;
  const describingElementIds = [unavailableChoices === undefined ? null : lineElementId, returnCountRefusal === undefined ? null : refusalElementId]
    .filter((elementId) => elementId !== null);
  return (
    <fieldset className="board-pipeline-when-it-says-no" aria-describedby={describingElementIds.length === 0 ? undefined : describingElementIds.join(' ')}>
      <legend className="board-pipeline-when-it-says-no-title">
        {title}
        {variant === 'hook' && aboutSayingNo !== undefined ? <Toggletip label="About when it says no">{aboutSayingNo}</Toggletip> : null}
      </legend>
      <ul className="board-pipeline-when-it-says-no-choices">
        {choices.map((candidate) => {
          const description = descriptionOf(candidate);
          return (
            <li key={candidate} className="board-pipeline-when-it-says-no-choice">
              <ChoiceOption
                label={CHOICE_WORDS[candidate]}
                chosen={candidate === choice}
                variant="row"
                {...(description === undefined ? {} : { description })}
                input={(
                  <ChoiceInput
                    type="radio"
                    name={groupName}
                    checked={candidate === choice}
                    accessibleName={CHOICE_WORDS[candidate]}
                    disabled={isUnavailable(candidate)}
                    onChange={() => onChoose(candidate)}
                  />
                )}
              />
              {candidate === 'returns-the-work'
                ? (
                  <span className="board-pipeline-when-it-says-no-count">
                    <NumberStepper
                      accessibleName="Times it returns the work"
                      value={returnCount}
                      step={1}
                      minimum={SMALLEST_RETURN_COUNT}
                      leadingText="At most"
                      unitText={variant === 'hook' ? 'times' : 'times, to the last agent that worked on the code'}
                      lowerLabel="Fewer times"
                      raiseLabel="More times"
                      disabled={choice !== 'returns-the-work' || isUnavailable('returns-the-work')}
                      compact
                      onChange={onReturnCount}
                    />
                  </span>
                )
                : null}
            </li>
          );
        })}
      </ul>
      {unavailableChoices === undefined ? null : <p id={lineElementId} className="board-pipeline-when-it-says-no-line">{unavailableChoices.line}</p>}
      {returnCountRefusal === undefined ? null : <p id={refusalElementId} className="board-pipeline-when-it-says-no-refusal" role="alert">{returnCountRefusal}</p>}
    </fieldset>
  );
}
