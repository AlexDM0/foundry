/**
 * "What the agent found": each layer a fold with its count and one-line summary, the scripts open first. A finding's row shows its name and
 * meaning, its command and file in mono, a script's verdict and needs, and "Not right", or "Rechecking" while a correction waits on it.
 */
import {
  BusyIndicator,
  Button,
  Row,
  Tag,
  Text
} from '../../../../lib/design-system/DesignSystemInterface.ts';
import { FlowGlyph }   from '../flow/FlowGlyph.tsx';
import {
  ResearchStepModel,
  type FindingRow,
  type FindingSubject,
  type ResearchLayer
} from './ResearchStepModel.ts';

const OPEN_FIRST_TOPIC = 'scripts';

function FindingRowView({ row, onNotRight }: { readonly row: FindingRow; readonly onNotRight: (subject: FindingSubject) => void }) {
  return (
    <li className="board-pipeline-research-finding" aria-label={row.name}>
      <Row centerY gap="eight" wrap>
        <Text bold>{row.name}</Text>
        {row.meaning === null ? null : <Text muted>{row.meaning}</Text>}
      </Row>
      <Row centerY gap="eight" wrap>
        {row.command === null ? null : <Text mono>{row.command}</Text>}
        {row.file === null ? null : <Text typeRole="small" mono subtle>{row.file}</Text>}
        {row.verdict === null ? null : <Tag text={row.verdict} tone="neutral" />}
        {row.needs.map((need) => <Tag key={need} text={need} tone="neutral" />)}
        <span className="board-pipeline-research-finding-end">
          {row.rechecking
            ? <Tag text="Rechecking" tone="state" stateTone="ink" dot dotShape="ring" />
            : (
              <Button
                label="Not right"
                accessibleName={`Tell the agent the ${row.name} finding is not right`}
                compact
                emphasis="ghost"
                onPress={() => onNotRight(ResearchStepModel.subjectOf(row))}
              />
            )}
        </span>
      </Row>
    </li>
  );
}

function LayerFold({ layer, onNotRight }: { readonly layer: ResearchLayer; readonly onNotRight: (subject: FindingSubject) => void }) {
  return (
    <details className="board-pipeline-research-layer" open={layer.topic === OPEN_FIRST_TOPIC} data-topic={layer.topic}>
      <summary className="board-pipeline-research-layer-head">
        <span className="board-pipeline-research-layer-chevron" aria-hidden="true"><FlowGlyph glyph="chevron" /></span>
        <Text bold element="h4">{layer.title}</Text>
        <Text typeRole="small" mono subtle>{String(layer.count)}</Text>
        <Text muted>{layer.summary}</Text>
      </summary>
      {layer.rows.length === 0
        ? null
        : (
          <ul className="board-pipeline-research-findings" aria-label={`${layer.title} findings`}>
            {layer.rows.map((row) => <FindingRowView key={row.findingId} row={row} onNotRight={onNotRight} />)}
          </ul>
        )}
    </details>
  );
}

export interface ResearchLayersProps {
  readonly layers:       readonly ResearchLayer[];
  /** The agent still reads: "Still reading" follows the layers found so far. */
  readonly stillReading: boolean;
  readonly onNotRight:   (subject: FindingSubject) => void;
}

export function ResearchLayers({ layers, stillReading, onNotRight }: ResearchLayersProps) {
  return (
    <section className="board-pipeline-research-layers" aria-label="What the agent found">
      <Text typeRole="title" element="h3">What the agent found</Text>
      {layers.map((layer) => <LayerFold key={layer.topic} layer={layer} onNotRight={onNotRight} />)}
      {stillReading
        ? (
          <Row centerY gap="eight">
            <BusyIndicator shape="spinner" accessibleName="The agent is reading" />
            <Text muted>Still reading</Text>
          </Row>
        )
        : null}
    </section>
  );
}
