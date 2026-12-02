/**
 * The area of one phase of the pipeline: its name beside a 4px bar in the phase's colour, the phase's wash over the lane (the Ticket phase,
 * graphite, has none), and its rows under the name.
 */
import type { ReactNode } from 'react';

import { Text, type TextElement } from '../../../../lib/design-system/DesignSystemInterface.ts';

export type PipelinePhase = 'ticket' | 'build' | 'review' | 'merge';

export interface PhaseAreaProps {
  readonly phase:       PipelinePhase;
  readonly name:        string;
  readonly nameElement: TextElement;
  /** What the head holds after the name, such as the phase's switch. */
  readonly headEnd?:    ReactNode;
  readonly children:    ReactNode;
}

export function PhaseArea({
  phase, name, nameElement, headEnd, children
}: PhaseAreaProps) {
  return (
    <section className="board-pipeline-phase-area" data-phase={phase} aria-label={name}>
      <div className="board-pipeline-phase-area-head">
        <span className="board-pipeline-phase-area-bar" aria-hidden="true" />
        <Text typeRole="title" element={nameElement}>{name}</Text>
        {headEnd === undefined ? null : <span className="board-pipeline-phase-area-head-end">{headEnd}</span>}
      </div>
      {children}
    </section>
  );
}
