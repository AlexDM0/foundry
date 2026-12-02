/**
 * The frame of every dialog of the pipeline: its title over the subtitle that says where the thing runs, "Close", and its foot of a
 * graphite remove action at the left, then "Cancel" and the one primary. A disabled primary gives its reason before "Cancel", in muted
 * ink, and is described by it. Close, Cancel and Esc each dismiss it.
 */
import { useId, type ReactNode } from 'react';

import { Button, Dialog, type DialogWidth } from '../../../../lib/design-system/DesignSystemInterface.ts';

export interface PipelineDialogAction {
  readonly label:   string;
  readonly onPress: () => void;
}

export interface PipelineDialogPrimary extends PipelineDialogAction {
  /** Why the primary cannot act now, such as "Give it a name"; absent, it is enabled. */
  readonly disabledReason?: string;
}

export interface PipelineDialogFrameProps {
  readonly title:         string;
  readonly subtitle:      string;
  readonly isOpen:        boolean;
  readonly onDismiss:     () => void;
  /** "Remove hook" and the like, where the thing can be removed: plain graphite text, never crimson. */
  readonly removeAction?: PipelineDialogAction;
  readonly primary:       PipelineDialogPrimary;
  readonly width?:        DialogWidth;
  readonly children:      ReactNode;
}

export function PipelineDialogFrame({
  title, subtitle, isOpen, onDismiss, removeAction, primary, width = 'standard', children
}: PipelineDialogFrameProps) {
  const reasonElementId = useId();
  const reasonDescribes = primary.disabledReason === undefined ? {} : { 'aria-describedby': reasonElementId };
  const foot = (
    <div className="board-pipeline-dialog-frame-foot">
      <span className="board-pipeline-dialog-frame-remove">
        {removeAction === undefined ? null : <Button label={removeAction.label} emphasis="ghost" onPress={removeAction.onPress} />}
      </span>
      {primary.disabledReason === undefined ? null : <span id={reasonElementId} className="board-pipeline-dialog-frame-reason">{primary.disabledReason}</span>}
      <Button label="Cancel" onPress={onDismiss} />
      <Button label={primary.label} emphasis="primary" disabled={primary.disabledReason !== undefined} onPress={primary.onPress} {...reasonDescribes} />
    </div>
  );
  return (
    <Dialog title={title} description={subtitle} isOpen={isOpen} onDismiss={onDismiss} closeLabel="Close" width={width} foot={foot}>
      {children}
    </Dialog>
  );
}
