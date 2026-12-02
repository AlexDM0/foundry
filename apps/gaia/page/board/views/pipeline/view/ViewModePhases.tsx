/**
 * The four phases of a version in view mode, read only: each phase's area with its setting as quiet text and its rows, each row with its
 * Details folded, or a phase that is off as its one line. Which Details are open is this part's own state.
 */
import { useState } from 'react';

import { PhaseArea }          from '../parts/PhaseArea.tsx';
import { PipelineRow }        from '../parts/PipelineRow.tsx';
import { RowDetails }         from '../parts/RowDetails.tsx';
import { usePaintedViewMode } from './PipelineRecordReading.ts';
import type {
  ViewPhase,
  ViewRow,
  ViewRowDetail,
  ViewRowDetailValue
} from './ViewModeModel.ts';

export interface ViewModePhasesProps {
  readonly phases: readonly ViewPhase[];
}

function DetailValue({ value }: { readonly value: ViewRowDetailValue }) {
  if (value.kind === 'text') return value.text;
  if (value.chips.length === 0) return value.emptyText;
  return (
    <span className="board-pipeline-view-chips">
      {value.chips.map((chip, i) => <code key={`${chip}-${String(i)}`} className="board-pipeline-view-chip">{chip}</code>)}
    </span>
  );
}

function detailEntriesOf(details: readonly ViewRowDetail[]) {
  return details.map((detail) => ({ label: detail.label, value: <DetailValue value={detail.value} /> }));
}

interface ViewModeRowProps {
  readonly row:             ViewRow;
  readonly detailsAreOpen:  boolean;
  readonly onToggleDetails: () => void;
}

function ViewModeRow({ row, detailsAreOpen, onToggleDetails }: ViewModeRowProps) {
  const details = row.details.length === 0
    ? null
    : <RowDetails rowName={row.detailName} isOpen={detailsAreOpen} onToggle={onToggleDetails} entries={detailEntriesOf(row.details)} />;
  const tag = row.tag === null ? {} : { tag: row.tag };
  if (row.kind === null) return <PipelineRow name={row.name} {...tag} details={details} />;
  return <PipelineRow name={row.name} kind={row.kind} isOff={row.isOff} {...tag} details={details} />;
}

export function ViewModePhases({ phases }: ViewModePhasesProps) {
  const painted = usePaintedViewMode();
  const [openRowKeys, setOpenRowKeys] = useState<ReadonlySet<string>>(() => new Set(painted.openDetailRowKeys ?? []));
  const toggleDetailsOf = (rowKey: string): void => {
    setOpenRowKeys((before) => {
      const after = new Set(before);
      if (!after.delete(rowKey)) after.add(rowKey);
      return after;
    });
  };
  return (
    <div className="board-pipeline-view-phases">
      {phases.map((phase) => (
        <PhaseArea
          key={phase.phase}
          phase={phase.phase}
          name={phase.name}
          nameElement="h3"
          {...(phase.setting === null ? {} : { headEnd: <span className="board-pipeline-view-setting">{phase.setting}</span> })}
        >
          {phase.isOff
            ? null
            : (
              <ol className="board-pipeline-view-rows">
                {phase.rows.map((row) => (
                  <li key={row.rowKey}>
                    <ViewModeRow row={row} detailsAreOpen={openRowKeys.has(row.rowKey)} onToggleDetails={() => toggleDetailsOf(row.rowKey)} />
                  </li>
                ))}
              </ol>
            )}
        </PhaseArea>
      ))}
    </div>
  );
}
