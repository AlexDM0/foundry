/**
 * The Gates panel: its head's line, the prepare steps in run order, and the matrix "Where each gate runs" with each column's total. One
 * row is open at a time; in edit mode and setup an open row ends with its edit and the panel offers both adds. In setup the head has no ×
 * and leads back to the pipeline agent.
 */
import { useState } from 'react';

import type { BoardGateIdDocument, BoardPrepareStepIdDocument } from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import {
  Button,
  DisclosureList,
  FactList,
  SidePanel,
  SidePanelBody,
  SidePanelHead,
  Text,
  TextButton,
  type DisclosureRow,
  type Fact
} from '../../../../lib/design-system/DesignSystemInterface.ts';
import type { PipelineSidePanelBackAction } from '../parts/PipelineSidePanel.tsx';
import {
  GATES_PANEL_COLUMNS,
  type GatesPanelCell,
  type GatesPanelFact,
  type GatesPanelGateRow,
  GatesPanelModel,
  type GatesPanelPrepareRow,
  type GatesPanelSources
} from './GatesPanelModel.ts';

export type GatesPanelState = 'closed' | 'open' | 'closing';

export interface GatesPanelToggle {
  readonly state:    GatesPanelState;
  readonly toggle:   () => void;
  readonly close:    () => void;
  readonly onClosed: () => void;
}

/** The panel's open state; a painted screen opens it at mount. */
export function useGatesPanel(isOpenAtMount = false): GatesPanelToggle {
  const [state, setState] = useState<GatesPanelState>(isOpenAtMount ? 'open' : 'closed');
  return {
    state,
    toggle:   () => setState((before) => (before === 'open' ? 'closing' : 'open')),
    close:    () => setState((before) => (before === 'open' ? 'closing' : before)),
    onClosed: () => setState('closed'),
  };
}

/** "Gates" beside the page title, pressed while the panel is open. */
export function GatesPanelButton({ panel }: { readonly panel: GatesPanelToggle }) {
  return <Button label="Gates" compact pressed={panel.state === 'open'} onPress={panel.toggle} />;
}

/** What edit mode and setup give the panel: each open row's edit and the two rows that add. */
export interface GatesPanelEditing {
  readonly onEditGate:        (gateId: BoardGateIdDocument) => void;
  readonly onDefineGate:      () => void;
  readonly onEditPrepareStep: (prepareStepId: BoardPrepareStepIdDocument) => void;
  readonly onAddPrepareStep:  () => void;
}

/** In setup: the way back to the pipeline agent, and its question about a benchmark the limit stopped. */
export interface GatesPanelSetup {
  readonly backAction:     PipelineSidePanelBackAction;
  readonly onSeeQuestion?: (gateId: BoardGateIdDocument) => void;
}

export interface GatesPanelProps {
  readonly sources:           GatesPanelSources;
  readonly panel:             GatesPanelToggle;
  /** Absent in view mode, which changes nothing. */
  readonly editing?:          GatesPanelEditing;
  readonly setup?:            GatesPanelSetup;
  readonly openRowIdAtMount?: string | null;
}

function FactValue({ fact }: { readonly fact: GatesPanelFact }) {
  if (fact.chips !== undefined) {
    return (
      <span className="board-pipeline-view-detail-lines">
        <span>{fact.text}</span>
        <span className="board-pipeline-view-chips">{fact.chips.map((chip) => <code key={chip} className="board-pipeline-view-chip">{chip}</code>)}</span>
      </span>
    );
  }
  return fact.isMono === true ? <code className="board-pipeline-view-chip">{fact.text}</code> : fact.text;
}

function factsOf(facts: readonly GatesPanelFact[]): Fact[] {
  return facts.map((fact) => ({ label: fact.label, value: <FactValue fact={fact} /> }));
}

/** A cell's words for assistive technology, and the time over the note drawn for the eye. */
function Cell({ cell }: { readonly cell: GatesPanelCell }) {
  return (
    <span className="board-pipeline-gates-cell" data-gates-panel-cell={cell.column} data-placed={cell.isPlaced ? '' : undefined}>
      <span className="board-pipeline-visually-hidden">{cell.accessibleText}</span>
      <span className="board-pipeline-gates-cell-face" aria-hidden="true">
        {cell.isPlaced
          ? (
            <>
              <span className="board-pipeline-gates-cell-time">{cell.timeText}</span>
              <span className="board-pipeline-gates-cell-note">{cell.noteText}</span>
            </>
          )
          : '–'}
      </span>
    </span>
  );
}

function prepareRowOf(row: GatesPanelPrepareRow, editing: GatesPanelEditing | undefined): DisclosureRow {
  return {
    id:    row.prepareStepId,
    label: row.name,
    end:   (
      <span className="board-pipeline-prepare-end">
        <span className="board-pipeline-artifacts-line">
          <code className="board-pipeline-gate-command">{row.command}</code>
          {row.reachesNetwork ? ' · network' : null}
        </span>
        {row.typicalTimeText === null ? null : <Text typeRole="small" muted>{`Typical time: ${row.typicalTimeText}`}</Text>}
        {row.couldNotRunLast ? <Text typeRole="small" muted>Could not run last time</Text> : null}
      </span>
    ),
    details: <FactList layout="grid" facts={factsOf(row.facts)} />,
    ...(editing === undefined
      ? {}
      : { action: <Button label="Edit" accessibleName={`Edit ${row.name}`} compact onPress={() => editing.onEditPrepareStep(row.prepareStepId)} /> }),
  };
}

function gateRowOf(row: GatesPanelGateRow, editing: GatesPanelEditing | undefined, setup: GatesPanelSetup | undefined): DisclosureRow {
  const benchmark: Fact[] = row.stoppedBenchmark === null
    ? []
    : [{
      label: 'Benchmark',
      value: (
        <span>
          {`${row.stoppedBenchmark} `}
          {setup?.onSeeQuestion === undefined ? null : <TextButton label="see the question" onPress={() => setup.onSeeQuestion?.(row.gateId)} />}
        </span>
      ),
    }];
  return {
    id:    row.gateId,
    label: row.name,
    end:   (
      <span className="board-pipeline-gates-row-end">
        {row.lineParts.length === 0 ? null : <Text typeRole="small" muted>{row.lineParts.join(' · ')}</Text>}
        {row.noRunsYet ? <Text typeRole="small" muted>No runs yet</Text> : null}
        {row.cells.map((cell) => <Cell key={cell.column} cell={cell} />)}
      </span>
    ),
    details: <FactList layout="grid" facts={[...factsOf(row.facts), ...benchmark]} />,
    ...(editing === undefined ? {} : { action: <Button label="Edit gate" compact onPress={() => editing.onEditGate(row.gateId)} /> }),
  };
}

export function GatesPanel({
  sources, panel, editing, setup, openRowIdAtMount = null
}: GatesPanelProps) {
  const [openRowId, setOpenRowId] = useState<string | null>(openRowIdAtMount);
  const view = GatesPanelModel.viewOf(sources);
  return (
    <SidePanel label="Gates" isClosing={panel.state === 'closing'} onClosed={panel.onClosed}>
      {setup === undefined
        ? null
        : (
          <div className="board-pipeline-side-panel-back">
            <Button
              label={setup.backAction.label}
              emphasis="ghost"
              compact
              trailing={<Text typeRole="small" muted>{setup.backAction.state}</Text>}
              onPress={setup.backAction.onPress}
            />
          </div>
        )}
      {setup === undefined
        ? <SidePanelHead title="Gates" titleElement="h2" closeLabel="Close the gates" onClose={panel.close} />
        : <div className="board-pipeline-side-panel-head"><Text typeRole="title" element="h2">Gates</Text></div>}
      <SidePanelBody>
        <div className="board-pipeline-side-panel">
          <Text muted element="p">{view.runsLine}</Text>
          <Text typeRole="small" muted element="p">{view.prepareLine}</Text>
          <DisclosureList
            groups={[{ heading: 'Prepare', rows: view.prepareRows.map((row) => prepareRowOf(row, editing)) }]}
            openRowId={openRowId}
            onOpenRow={setOpenRowId}
          />
          {editing === undefined ? null : <Button label="Add a prepare step" emphasis="ghost" compact onPress={editing.onAddPrepareStep} />}
          <section aria-label="Where each gate runs">
            <span className="board-pipeline-gates-heads" aria-hidden="true" data-gates-panel-heads="">
              {GATES_PANEL_COLUMNS.map((column) => <span key={column.column}>{column.heading}</span>)}
            </span>
            <DisclosureList
              groups={[{ heading: 'Gates', rows: view.gateRows.map((row) => gateRowOf(row, editing, setup)) }]}
              openRowId={openRowId}
              onOpenRow={setOpenRowId}
            />
            <p className="board-pipeline-gates-totals" data-gates-panel-totals="">
              <span>All gates</span>
              {view.totals.map((total) => (
                <span key={total.column} className="board-pipeline-gates-cell" data-gates-panel-cell={total.column} data-placed="">
                  <span className="board-pipeline-visually-hidden">{total.accessibleText}</span>
                  <span aria-hidden="true">{total.text}</span>
                </span>
              ))}
            </p>
          </section>
          {editing === undefined ? null : <Button label="Define a new gate" emphasis="ghost" compact onPress={editing.onDefineGate} />}
        </div>
      </SidePanelBody>
    </SidePanel>
  );
}
