/**
 * The modal a restart of Hephaestus holds over a forge in place: a running bar and the restart's three steps. Hide puts it away while the
 * restart goes on; it takes no hooks, so a spec unfolds it whole.
 */
import { BusyIndicator, Dialog, Stepper } from '../../lib/design-system/DesignSystemInterface.ts';
import type { HephaestusRestartContent }  from './HephaestusRestartModel.ts';

export interface HephaestusRestartDialogProps {
  readonly content: HephaestusRestartContent;
  readonly isOpen:  boolean;
  readonly onHide:  () => void;
}

const HIDE_LABEL = 'Hide; the restart goes on';

const STEPS_LABEL = 'The restart\'s steps';

export function HephaestusRestartDialog({ content, isOpen, onHide }: HephaestusRestartDialogProps) {
  return (
    <Dialog
      title={content.title}
      kicker={content.kicker}
      description={content.description}
      isOpen={isOpen}
      onDismiss={onHide}
      closeLabel={HIDE_LABEL}
      width="narrow"
    >
      <div className="gaia-hephaestus-restart">
        {content.busyName === null ? null : <BusyIndicator shape="bar" accessibleName={content.busyName} />}
        <Stepper label={STEPS_LABEL} orientation="vertical" steps={content.steps} />
      </div>
    </Dialog>
  );
}
