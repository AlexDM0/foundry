/**
 * The four phases of a definition: each phase's area with its head, its rows and hook points, the hook point after it, or its one line while
 * off. Which Details and dormant hook points are open is this part's own state; a row its caller shows folds open and comes into view, and
 * a dormant hook point opens at a refused row. Edit mode hands each row its controls and each hook point what it draws around its hooks.
 */
import {
  Fragment,
  type ReactNode,
  useEffect,
  useState
} from 'react';

import { Button, Icon }             from '../../../lib/design-system/DesignSystemInterface.ts';
import { usePaintedPipelineScreen } from './PipelineRecordReading.ts';
import { PhaseArea }                from './parts/PhaseArea.tsx';
import {
  PipelineRow,
  type PipelineRowDragHandle,
  type PipelineRowRing,
  type PipelineRowSwitch
} from './parts/PipelineRow.tsx';
import { RowDetails }  from './parts/RowDetails.tsx';
import type {
  ViewHookPoint,
  ViewHookRow,
  ViewPhase,
  ViewRow,
  ViewRowDetail,
  ViewRowDetailValue
} from './view/ViewModeModel.ts';

/** What edit mode gives a row beyond its view: its handle, pencil and ring, and a box drawn under it. */
export interface PipelineRowParts {
  readonly dragHandle?:   PipelineRowDragHandle;
  readonly onEdit?:       () => void;
  readonly ring?:         PipelineRowRing;
  readonly lifted?:       boolean;
  /** Moves the row with the pointer, as a CSS transform of its place. */
  readonly offsetPixels?: { readonly x: number; readonly y: number };
  readonly below?:        ReactNode;
}

/** What edit mode draws at a hook point around its hooks: a refused move's box above them, a drop line and "Add a hook" under them. */
export interface PipelineHookPointParts {
  readonly above?: ReactNode;
  readonly below?: ReactNode;
}

export interface PipelinePhasesProps {
  readonly phases:            readonly ViewPhase[];
  /** What a phase's head holds after its name, such as its setting. */
  readonly headEndOf:         (phase: ViewPhase) => ReactNode;
  /** A row's switch, which says the row's state, so a row with one carries no tag. */
  readonly switchOf?:         (row: ViewRow) => PipelineRowSwitch | undefined;
  readonly rowPartsOf?:       (row: ViewRow) => PipelineRowParts | undefined;
  /** Absent, a live hook point with no hook is not drawn, as in view mode. */
  readonly hookPointPartsOf?: (hookPoint: ViewHookPoint) => PipelineHookPointParts;
  /** The row to fold open and bring into view; a new `serial` shows it again. */
  readonly shownRow?:         ShownPipelineRow | null;
}

export interface ShownPipelineRow {
  readonly rowKey: string;
  readonly serial: number;
}

/** The attribute that names a row's list item by its row key, a step's key or a hook's id. */
export const ROW_KEY_ATTRIBUTE = 'data-row-key';

function DetailValue({ value }: { readonly value: ViewRowDetailValue }) {
  if (value.kind === 'text') return value.text;
  const chips = value.chips.length === 0
    ? null
    : (
      <span className="board-pipeline-view-chips">
        {value.chips.map((chip, i) => <code key={`${chip}-${String(i)}`} className="board-pipeline-view-chip">{chip}</code>)}
      </span>
    );
  if (value.lead === undefined && value.afterWords === undefined) return chips ?? value.emptyText;
  return (
    <span className="board-pipeline-view-detail-lines">
      {value.lead === undefined ? null : <span>{value.lead}</span>}
      {chips ?? (value.afterWords === undefined ? value.emptyText : null)}
      {value.afterWords === undefined ? null : <span>{value.afterWords}</span>}
    </span>
  );
}

function detailEntriesOf(details: readonly ViewRowDetail[]) {
  return details.map((detail) => ({ label: detail.label, value: <DetailValue value={detail.value} /> }));
}

interface PhaseRowProps {
  readonly row:             ViewRow;
  readonly rowSwitch:       PipelineRowSwitch | undefined;
  readonly parts:           PipelineRowParts | undefined;
  readonly detailsAreOpen:  boolean;
  readonly onToggleDetails: () => void;
}

function PhaseRow({
  row, rowSwitch, parts, detailsAreOpen, onToggleDetails
}: PhaseRowProps) {
  const details = row.details.length === 0
    ? null
    : <RowDetails rowName={row.detailName} isOpen={detailsAreOpen} onToggle={onToggleDetails} entries={detailEntriesOf(row.details)} />;
  const tag = row.tag === null || rowSwitch !== undefined ? {} : { tag: row.tag };
  const ring = parts?.ring === undefined ? {} : { ring: parts.ring };
  if (row.kind === null) return <PipelineRow name={row.name} {...tag} {...ring} details={details} />;
  const switchState = rowSwitch === undefined ? {} : { switchState: rowSwitch };
  const handle = parts?.dragHandle === undefined ? {} : { dragHandle: parts.dragHandle };
  const edit = parts?.onEdit === undefined ? {} : { onEdit: parts.onEdit };
  return (
    <PipelineRow
      name={row.name}
      kind={row.kind}
      isOff={row.isOff}
      lifted={parts?.lifted === true}
      {...tag}
      {...ring}
      {...switchState}
      {...handle}
      {...edit}
      details={details}
    />
  );
}

/** A row's list item, which a row lifted by the pointer moves with. */
function rowItemProps(row: ViewRow, parts: PipelineRowParts | undefined) {
  const offset = parts?.offsetPixels;
  const moved = offset === undefined ? {} : { style: { transform: `translate(${String(offset.x)}px, ${String(offset.y)}px)` }, 'data-following': '' };
  return { [ROW_KEY_ATTRIBUTE]: row.rowKey, ...moved };
}

interface RowListContext {
  readonly switchOf:        ((row: ViewRow) => PipelineRowSwitch | undefined) | undefined;
  readonly rowPartsOf:      ((row: ViewRow) => PipelineRowParts | undefined) | undefined;
  readonly openRowKeys:     ReadonlySet<string>;
  readonly toggleDetailsOf: (rowKey: string) => void;
}

function rowItemOf(row: ViewRow, context: RowListContext) {
  const parts = context.rowPartsOf?.(row);
  return (
    <li key={row.rowKey} {...rowItemProps(row, parts)}>
      <PhaseRow
        row={row}
        rowSwitch={context.switchOf?.(row)}
        parts={parts}
        detailsAreOpen={context.openRowKeys.has(row.rowKey)}
        onToggleDetails={() => context.toggleDetailsOf(row.rowKey)}
      />
      {parts?.below}
    </li>
  );
}

function keptHooksText(count: number): string {
  return count === 1 ? '1 hook kept' : `${String(count)} hooks kept`;
}

interface HookPointViewProps {
  readonly hookPoint: ViewHookPoint;
  readonly parts:     PipelineHookPointParts | undefined;
  readonly isOpen:    boolean;
  readonly onFold:    () => void;
  readonly context:   RowListContext;
}

/** A hook point's hooks as rows, or a dormant one as its dashed line that folds its kept hooks open. */
function HookPointView({
  hookPoint, parts, isOpen, onFold, context
}: HookPointViewProps) {
  const hookList = (hooks: readonly ViewHookRow[]) => (hooks.length === 0
    ? null
    : <ol className="board-pipeline-hook-point-hooks">{hooks.map((hook) => rowItemOf(hook, context))}</ol>);
  if (hookPoint.isDormant) {
    const foldName = hookPoint.hooks.length === 1 ? 'Show the kept hook' : 'Show the kept hooks';
    return (
      <div className="board-pipeline-hook-point" data-hook-point={hookPoint.hookPoint} data-dormant="" role="group" aria-label={`Hooks ${hookPoint.name}`}>
        {parts?.above}
        <div className="board-pipeline-hook-point-dormant">
          <span>{`Dormant · ${hookPoint.name} · ${keptHooksText(hookPoint.hooks.length)}`}</span>
          <Button
            label={foldName}
            emphasis="ghost"
            compact
            expanded={isOpen}
            trailing={<span className="board-pipeline-row-details-chevron"><Icon name={isOpen ? 'chevron-up' : 'chevron-down'} label={null} /></span>}
            onPress={onFold}
          />
        </div>
        {isOpen ? hookList(hookPoint.hooks) : null}
        {parts?.below}
      </div>
    );
  }
  return (
    <div className="board-pipeline-hook-point" data-hook-point={hookPoint.hookPoint} role="group" aria-label={`Hooks ${hookPoint.name}`}>
      {parts?.above}
      {hookList(hookPoint.hooks)}
      {parts?.below}
    </div>
  );
}

/** The dormant hook point that holds the row "Update pipeline" was refused at, so it folds open to show that row's box. */
function dormantHookPointOfRefusedRow(phases: readonly ViewPhase[], rowPartsOf: PipelinePhasesProps['rowPartsOf']): string | null {
  if (rowPartsOf === undefined) return null;
  const hookPoints = phases.flatMap((phase) => [
    ...phase.entries.flatMap((entry) => (entry.kind === 'hook-point' ? [entry.hookPoint] : [])),
    ...(phase.hookPointAfter === null ? [] : [phase.hookPointAfter]),
  ]);
  const refused = hookPoints.find((hookPoint) => hookPoint.isDormant && hookPoint.hooks.some((hook) => rowPartsOf(hook)?.ring === 'refused'));
  return refused?.hookPoint ?? null;
}

export function PipelinePhases({
  phases, headEndOf, switchOf, rowPartsOf, hookPointPartsOf, shownRow = null
}: PipelinePhasesProps) {
  const painted = usePaintedPipelineScreen();
  const [openRowKeys, setOpenRowKeys] = useState<ReadonlySet<string>>(() => new Set(painted.openDetailRowKeys ?? []));
  const [openDormantHookPoints, setOpenDormantHookPoints] = useState<ReadonlySet<string>>(() => new Set(painted.openDormantHookPoints ?? []));
  const [shownSerial, setShownSerial] = useState<number | null>(null);
  const [openedForRefusal, setOpenedForRefusal] = useState<string | null>(null);
  const refusedHookPoint = dormantHookPointOfRefusedRow(phases, rowPartsOf);
  if (refusedHookPoint !== openedForRefusal) {
    setOpenedForRefusal(refusedHookPoint);
    if (refusedHookPoint !== null && !openDormantHookPoints.has(refusedHookPoint)) setOpenDormantHookPoints(new Set([...openDormantHookPoints, refusedHookPoint]));
  }
  if (shownRow !== null && shownRow.serial !== shownSerial) {
    setShownSerial(shownRow.serial);
    if (!openRowKeys.has(shownRow.rowKey)) setOpenRowKeys(new Set([...openRowKeys, shownRow.rowKey]));
  }
  useEffect(() => {
    if (shownRow === null) return;
    document.querySelector(`[${ROW_KEY_ATTRIBUTE}="${shownRow.rowKey}"]`)?.scrollIntoView?.({ block: 'nearest' });
  }, [shownRow]);
  const toggleIn = (before: ReadonlySet<string>, key: string): ReadonlySet<string> => {
    const after = new Set(before);
    if (!after.delete(key)) after.add(key);
    return after;
  };
  const context: RowListContext = {
    switchOf, rowPartsOf, openRowKeys, toggleDetailsOf: (rowKey) => setOpenRowKeys((before) => toggleIn(before, rowKey)),
  };
  const hookPointOf = (hookPoint: ViewHookPoint | null) => {
    if (hookPoint === null) return null;
    if (hookPointPartsOf === undefined && hookPoint.hooks.length === 0) return null;
    return (
      <HookPointView
        key={hookPoint.hookPoint}
        hookPoint={hookPoint}
        parts={hookPointPartsOf?.(hookPoint)}
        isOpen={openDormantHookPoints.has(hookPoint.hookPoint)}
        onFold={() => setOpenDormantHookPoints((before) => toggleIn(before, hookPoint.hookPoint))}
        context={context}
      />
    );
  };
  return (
    <div className="board-pipeline-view-phases">
      {phases.map((phase) => (
        <Fragment key={phase.phase}>
          <PhaseArea
            phase={phase.phase}
            name={phase.name}
            nameElement="h3"
            headEnd={(
              <>
                {phase.keptHookCount === 0 ? null : <span className="board-pipeline-view-setting">{keptHooksText(phase.keptHookCount)}</span>}
                {headEndOf(phase)}
              </>
            )}
          >
            {phase.isOff
              ? null
              : (
                <ol className="board-pipeline-view-rows">
                  {phase.entries.map((entry) => {
                    if (entry.kind === 'row') return rowItemOf(entry.row, context);
                    const drawn = hookPointOf(entry.hookPoint);
                    return drawn === null ? null : <li key={entry.hookPoint.hookPoint} className="board-pipeline-hook-point-item">{drawn}</li>;
                  })}
                </ol>
              )}
          </PhaseArea>
          {hookPointOf(phase.hookPointAfter)}
        </Fragment>
      ))}
    </div>
  );
}
