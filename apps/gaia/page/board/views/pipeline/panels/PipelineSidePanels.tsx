/**
 * The pipeline's side panels in one column, one at a time: "Artifacts", "Board artifacts" and "Gates" beside the page title, each pressed
 * while its panel is open. Opening one closes the one that was open; pressing the open one's button again lets it slide out.
 */
import { useState } from 'react';

import { Button }                                               from '../../../../lib/design-system/DesignSystemInterface.ts';
import { type PaintedPipelineScreen, usePaintedPipelineScreen } from '../PipelineRecordReading.ts';

export type PipelineSidePanelName = 'artifacts' | 'board-artifacts' | 'gates';

export type SidePanelState = 'closed' | 'open' | 'closing';

export interface SidePanelToggle {
  readonly state:    SidePanelState;
  readonly toggle:   () => void;
  readonly close:    () => void;
  readonly onClosed: () => void;
}

export type PipelineSidePanels = Readonly<Record<PipelineSidePanelName, SidePanelToggle>>;

const BUTTON_LABELS: Readonly<Record<PipelineSidePanelName, string>> = {
  'artifacts':       'Artifacts',
  'board-artifacts': 'Board artifacts',
  'gates':           'Gates',
};

const PANEL_NAMES: readonly PipelineSidePanelName[] = ['artifacts', 'board-artifacts', 'gates'];

interface ShownPanels {
  readonly open:    PipelineSidePanelName | null;
  readonly closing: PipelineSidePanelName | null;
}

/** The panel a painted screen opens at mount, `null` for none. */
function paintedPanelOf(painted: PaintedPipelineScreen): PipelineSidePanelName | null {
  if (painted.artifactsPanel !== undefined) return 'artifacts';
  if (painted.boardArtifactsPanel !== undefined) return 'board-artifacts';
  return painted.gatesPanel === undefined ? null : 'gates';
}

/** The three panels' toggles; `openAtMount` opens one where no painted screen names one, as a route back to a panel does. */
export function usePipelineSidePanels(openAtMount: PipelineSidePanelName | null = null): PipelineSidePanels {
  const painted = usePaintedPipelineScreen();
  const [shown, setShown] = useState<ShownPanels>({ open: paintedPanelOf(painted) ?? openAtMount, closing: null });
  const toggleOf = (name: PipelineSidePanelName): SidePanelToggle => ({
    state:    shown.open === name ? 'open' : (shown.closing === name ? 'closing' : 'closed'),
    toggle:   () => setShown((before) => (before.open === name ? { open: null, closing: name } : { open: name, closing: null })),
    close:    () => setShown((before) => (before.open === name ? { open: null, closing: name } : before)),
    onClosed: () => setShown((before) => (before.closing === name ? { ...before, closing: null } : before)),
  });
  return {
    'artifacts':       toggleOf('artifacts'),
    'board-artifacts': toggleOf('board-artifacts'),
    'gates':           toggleOf('gates'),
  };
}

/** The three buttons beside the page title, in their order; `disabled` while no pipeline stands for a panel to read. */
export function PipelineSidePanelButtons({ panels, disabled = false }: { readonly panels: PipelineSidePanels; readonly disabled?: boolean }) {
  return (
    <span className="board-pipeline-panel-buttons">
      {PANEL_NAMES.map((name) => (
        <Button key={name} label={BUTTON_LABELS[name]} compact disabled={disabled} pressed={panels[name].state === 'open'} onPress={panels[name].toggle} />
      ))}
    </span>
  );
}
