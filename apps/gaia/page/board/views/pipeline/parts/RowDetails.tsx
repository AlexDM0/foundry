/**
 * The Details of a row of the pipeline: a fold button "Details of <row>" and, while open, a region of that name holding every setting of
 * the row's dialog, read only, label over value, in the order the caller builds. It is drawn inside the row, after the row's controls.
 */
import { useId, type ReactNode } from 'react';

import { Button, FactList, Icon } from '../../../../lib/design-system/DesignSystemInterface.ts';

export interface RowDetailsEntry {
  readonly label: string;
  readonly value: ReactNode;
}

export interface RowDetailsProps {
  /** The row's name, with its phase where the name repeats in another phase. */
  readonly rowName:  string;
  readonly isOpen:   boolean;
  readonly onToggle: () => void;
  readonly entries:  readonly RowDetailsEntry[];
}

export function RowDetails({
  rowName, isOpen, onToggle, entries
}: RowDetailsProps) {
  const regionElementId = useId();
  const name = `Details of ${rowName}`;
  return (
    <>
      <span className="board-pipeline-row-details-fold">
        <Button
          label="Details"
          accessibleName={name}
          emphasis="ghost"
          compact
          expanded={isOpen}
          controls={regionElementId}
          trailing={<span className="board-pipeline-row-details-chevron"><Icon name={isOpen ? 'chevron-up' : 'chevron-down'} label={null} /></span>}
          onPress={onToggle}
        />
      </span>
      {isOpen
        ? (
          <div id={regionElementId} className="board-pipeline-row-details" role="region" aria-label={name}>
            <FactList layout="grid" facts={entries} />
          </div>
        )
        : null}
    </>
  );
}
