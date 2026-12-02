/**
 * The four phases of a definition: each phase's area with what its head holds after the name and its rows, each row with its Details
 * folded and the switch its caller gives it, or a phase that is off as its one line. Which Details are open is this part's own state; a
 * row its caller shows, as a name in the Artifacts panel does, folds open and comes into view.
 */
import { type ReactNode, useEffect, useState } from 'react';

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

export interface PipelinePhasesProps {
  readonly phases:    readonly ViewPhase[];
  /** What a phase's head holds after its name, such as its setting. */
  readonly headEndOf: (phase: ViewPhase) => ReactNode;
  /** A row's switch, which says the row's state, so a row with one carries no tag. */
  readonly switchOf?: (row: ViewRow) => PipelineRowSwitch | undefined;
  /** The row to fold open and bring into view; a new `serial` shows it again. */
  readonly shownRow?: ShownPipelineRow | null;
}

export interface ShownPipelineRow {
  readonly rowKey: string;
  readonly serial: number;
}

const ROW_KEY_ATTRIBUTE = 'data-row-key';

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
  const tag = row.tag === null || rowSwitch !== undefined ? {} : { tag: row.tag };
  if (row.kind === null) return <PipelineRow name={row.name} {...tag} details={details} />;
  const switchState = rowSwitch === undefined ? {} : { switchState: rowSwitch };
  return <PipelineRow name={row.name} kind={row.kind} isOff={row.isOff} {...tag} {...switchState} details={details} />;
}

export function PipelinePhases({
  phases, headEndOf, switchOf, shownRow = null
}: PipelinePhasesProps) {
  const painted = usePaintedPipelineScreen();
  const [openRowKeys, setOpenRowKeys] = useState<ReadonlySet<string>>(() => new Set(painted.openDetailRowKeys ?? []));
  const [shownSerial, setShownSerial] = useState<number | null>(null);
  if (shownRow !== null && shownRow.serial !== shownSerial) {
    setShownSerial(shownRow.serial);
    if (!openRowKeys.has(shownRow.rowKey)) setOpenRowKeys(new Set([...openRowKeys, shownRow.rowKey]));
  }
  useEffect(() => {
    if (shownRow === null) return;
    document.querySelector(`[${ROW_KEY_ATTRIBUTE}="${shownRow.rowKey}"]`)?.scrollIntoView?.({ block: 'nearest' });
  }, [shownRow]);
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
                  <li key={row.rowKey} {...{ [ROW_KEY_ATTRIBUTE]: row.rowKey }}>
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
