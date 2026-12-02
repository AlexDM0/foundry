/**
 * The four phases of a definition: each phase's area with what its head holds after the name and its rows, each row with its Details
 * folded and the switch its caller gives it, or a phase that is off as its one line. Which Details are open is this part's own state.
 */
import { type ReactNode, useState } from 'react';

import { usePaintedPipelineScreen }            from './PipelineRecordReading.ts';
import { PhaseArea }                           from './parts/PhaseArea.tsx';
import { PipelineRow, type PipelineRowSwitch } from './parts/PipelineRow.tsx';
import { RowDetails }                          from './parts/RowDetails.tsx';
import type {
  ViewPhase,
  ViewRow,
  ViewRowDetail,
  ViewRowDetailValue
} from './view/ViewModeModel.ts';

const OFF_WORD = 'Off';

export interface PipelinePhasesProps {
  readonly phases:    readonly ViewPhase[];
  /** What a phase's head holds after its name, such as its setting. */
  readonly headEndOf: (phase: ViewPhase) => ReactNode;
  /** A row's switch; a row that is off and has none says "Off" in its tag. */
  readonly switchOf?: (row: ViewRow) => PipelineRowSwitch | undefined;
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

interface PhaseRowProps {
  readonly row:             ViewRow;
  readonly rowSwitch:       PipelineRowSwitch | undefined;
  readonly detailsAreOpen:  boolean;
  readonly onToggleDetails: () => void;
}

function PhaseRow({
  row, rowSwitch, detailsAreOpen, onToggleDetails
}: PhaseRowProps) {
  const details = row.details.length === 0
    ? null
    : <RowDetails rowName={row.detailName} isOpen={detailsAreOpen} onToggle={onToggleDetails} entries={detailEntriesOf(row.details)} />;
  const tagText = row.tag ?? (row.isOff && rowSwitch === undefined ? OFF_WORD : null);
  const tag = tagText === null ? {} : { tag: tagText };
  if (row.kind === null) return <PipelineRow name={row.name} {...tag} details={details} />;
  const switchState = rowSwitch === undefined ? {} : { switchState: rowSwitch };
  return <PipelineRow name={row.name} kind={row.kind} isOff={row.isOff} {...tag} {...switchState} details={details} />;
}

export function PipelinePhases({ phases, headEndOf, switchOf }: PipelinePhasesProps) {
  const painted = usePaintedPipelineScreen();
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
        <PhaseArea key={phase.phase} phase={phase.phase} name={phase.name} nameElement="h3" headEnd={headEndOf(phase)}>
          {phase.isOff
            ? null
            : (
              <ol className="board-pipeline-view-rows">
                {phase.rows.map((row) => (
                  <li key={row.rowKey}>
                    <PhaseRow
                      row={row}
                      rowSwitch={switchOf?.(row)}
                      detailsAreOpen={openRowKeys.has(row.rowKey)}
                      onToggleDetails={() => toggleDetailsOf(row.rowKey)}
                    />
                  </li>
                ))}
              </ol>
            )}
        </PhaseArea>
      ))}
    </div>
  );
}
