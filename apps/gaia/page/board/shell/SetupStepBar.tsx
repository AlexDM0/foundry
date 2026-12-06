/**
 * The setup's step indicator, which the forge bar shows in place of the tabs while the board has no readable pipeline: the step names with
 * no numbers, the step shown marked as the current step, a finished step with its check, and every reached step a link that records it as
 * the step shown as it opens.
 */
import { Icon } from '../../lib/design-system/DesignSystemInterface.ts';

import { useControlCommand }                    from '../shared/commands/ControlCommandSender.ts';
import { useBoardHrefOf }                       from '../shared/routing/BoardRouteLinks.ts';
import type { SetupStepOpening, SetupStepView } from './HeaderModel.ts';

export const SETUP_STEP_INDICATOR_LABEL = 'Setting up the pipeline';

const SETUP_STEP_LIST_LABEL = 'Setup steps';

export interface SetupStepBarProps {
  readonly steps: readonly SetupStepView[];
}

/** The check of a finished step and its word for assistive technology, which reads "Done: Billing". */
function DoneMark() {
  return (
    <>
      <span data-setup-step-part="check"><Icon name="check" label={null} /></span>
      <span className="board-visually-hidden">Done: </span>
    </>
  );
}

interface StepLinkProps {
  readonly step:    SetupStepView;
  readonly opening: SetupStepOpening;
}

/** The link follows the step's route, and its move tells forge the step shown, so any client comes back to it. */
function StepLink({ step, opening }: StepLinkProps) {
  const hrefOf = useBoardHrefOf();
  const sender = useControlCommand(opening.command);
  return (
    <a href={hrefOf(opening.route)} data-setup-step-part="link" onClick={() => void sender.send()}>
      {step.reach === 'done' ? <DoneMark /> : null}
      {step.label}
    </a>
  );
}

function StepName({ step }: { readonly step: SetupStepView }) {
  return (
    <span data-setup-step-part="name">
      {step.reach === 'done' ? <DoneMark /> : null}
      {step.label}
    </span>
  );
}

export function SetupStepBar({ steps }: SetupStepBarProps) {
  return (
    <nav className="board-setup-step-bar" aria-label={SETUP_STEP_INDICATOR_LABEL}>
      <ol aria-label={SETUP_STEP_LIST_LABEL} data-setup-step-part="steps">
        {steps.map((step) => (
          <li
            key={step.key}
            data-setup-step-part="step"
            data-setup-step-reach={step.reach}
            data-setup-step-shown={step.isShown ? '' : undefined}
            aria-current={step.isShown ? 'step' : undefined}
          >
            {step.opening === null ? <StepName step={step} /> : <StepLink step={step} opening={step.opening} />}
          </li>
        ))}
      </ol>
    </nav>
  );
}
