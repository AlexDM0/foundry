/**
 * The four phases of a version in view mode, read only: each phase's setting as quiet text in its head, and its rows with their Details
 * folded, drawn by the pipeline's phases.
 */
import { PipelinePhases, type ShownPipelineRow } from '../PipelinePhases.tsx';
import type { ViewPhase }                        from './ViewModeModel.ts';

export interface ViewModePhasesProps {
  readonly phases:    readonly ViewPhase[];
  readonly shownRow?: ShownPipelineRow | null;
}

function settingTextOf(phase: ViewPhase) {
  return phase.setting === null ? undefined : <span className="board-pipeline-view-setting">{phase.setting}</span>;
}

export function ViewModePhases({ phases, shownRow = null }: ViewModePhasesProps) {
  return <PipelinePhases phases={phases} headEndOf={settingTextOf} shownRow={shownRow} />;
}
