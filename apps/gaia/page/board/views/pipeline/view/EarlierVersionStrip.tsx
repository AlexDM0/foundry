/**
 * The strip over an earlier version, read only: a neutral notice with the way back to the current version and "Roll back to this version",
 * which asks in place. The question turns the strip into an alert dialog, the danger strip while a draft's changes would be discarded,
 * whose "Roll back" applies the version again as the next one.
 */
import { useEffect, useRef }        from 'react';
import { Button, Icon, TextButton } from '../../../../lib/design-system/DesignSystemInterface.ts';

import { CommandButton }  from '../../../shared/commands/CommandButton.tsx';
import { useBoardHrefOf } from '../../../shared/routing/BoardRouteLinks.ts';
import { ViewModeModel }  from './ViewModeModel.ts';

export interface EarlierVersionStripProps {
  readonly versionNumber:        number;
  /** "Version 2, applied 21 November. Read only."; the reason while the version cannot be read. */
  readonly text:                 string;
  /** Whether the version was read, so it can be rolled back to. */
  readonly canRollBack:          boolean;
  readonly appliedVersionNumber: number;
  readonly draftChangeCount:     number;
  readonly rollbackIsAsked:      boolean;
  readonly onAskRollback:        () => void;
  readonly onCancelRollback:     () => void;
  readonly onRolledBack:         () => void;
}

export function EarlierVersionStrip({
  versionNumber, text, canRollBack, appliedVersionNumber, draftChangeCount, rollbackIsAsked, onAskRollback, onCancelRollback, onRolledBack
}: EarlierVersionStripProps) {
  const hrefOf = useBoardHrefOf();
  const cancelButton = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (rollbackIsAsked) cancelButton.current?.focus();
  }, [rollbackIsAsked]);
  if (!rollbackIsAsked) {
    return (
      <div className="board-pipeline-version-strip" role="status">
        <span className="board-pipeline-version-strip-icon" aria-hidden="true"><Icon name="cycle" label={null} /></span>
        <span className="board-pipeline-version-strip-text">{text}</span>
        <span className="board-pipeline-version-strip-actions">
          <TextButton label="Back to the current version" href={hrefOf(ViewModeModel.liveRoute)} />
          {canRollBack ? <Button label="Roll back to this version" compact onPress={onAskRollback} /> : null}
        </span>
      </div>
    );
  }
  const question = ViewModeModel.rollbackQuestionOf(versionNumber, appliedVersionNumber);
  const consequence = ViewModeModel.rollbackConsequenceOf(draftChangeCount);
  const discardsDraft = consequence !== null;
  return (
    <div className="board-pipeline-version-strip" role="alertdialog" aria-label={question} data-tone={discardsDraft ? 'danger' : 'neutral'}>
      <span className="board-pipeline-version-strip-text">
        <span className="board-pipeline-version-strip-question">{question}</span>
        {consequence === null ? null : <span>{consequence}</span>}
      </span>
      <span className="board-pipeline-version-strip-actions">
        <Button label="Cancel" compact buttonRef={cancelButton} onPress={onCancelRollback} />
        <CommandButton
          label="Roll back"
          command={ViewModeModel.rollbackCommandOf(versionNumber, draftChangeCount)}
          compact
          danger={discardsDraft}
          primary={!discardsDraft}
          onApplied={onRolledBack}
        />
      </span>
    </div>
  );
}
