/**
 * The Board artifacts panel: the documents the pipeline works by outside a ticket's flow, the constitution and each agent's instructions
 * in use, each with who uses it, where it is stored, its version and who applied it. "Open" opens the document in the editor, read only in
 * view mode and for forge's default; the names in an open row show that row, by its dialog in edit mode or its Details in view mode.
 */
import { useState } from 'react';

import type { BoardPipelineRecordDefinitionDocument } from '../../../../../@types/board/BoardPipelineRecordDocuments.ts';
import {
  Button,
  FactList,
  Tag,
  Text,
  TextButton,
  type DisclosureGroup,
  type Fact
} from '../../../../../lib/design-system/DesignSystemInterface.ts';
import type { BoardDocumentTarget }                            from '../../../../shared/routing/BoardDocumentRoute.ts';
import { usePaintedPipelineScreen }                            from '../../PipelineRecordReading.ts';
import { PipelineSidePanel, type PipelineSidePanelBackAction } from '../../parts/PipelineSidePanel.tsx';
import type { SidePanelToggle }                                from '../PipelineSidePanels.tsx';
import {
  type BoardArtifactsMode,
  type BoardArtifactsPanelName,
  type BoardArtifactsPanelRow,
  BoardArtifactsPanelModel
} from './BoardArtifactsPanelModel.ts';
import type { BoardArtifactsReading } from './BoardArtifactsReading.ts';

export interface BoardArtifactsPanelProps {
  readonly reading:     BoardArtifactsReading;
  readonly definition:  BoardPipelineRecordDefinitionDocument;
  readonly mode:        BoardArtifactsMode;
  readonly panel:       SidePanelToggle;
  readonly onOpen:      (target: BoardDocumentTarget) => void;
  /** Shows the named row: its dialog in edit mode, its Details folded open in view mode or where no dialog opens. */
  readonly onShowRow:   (rowKey: string) => void;
  /** In setup: the way back to the pipeline agent, in place of the ×. */
  readonly backAction?: PipelineSidePanelBackAction;
}

function Names({ names, onShowRow }: { readonly names: readonly BoardArtifactsPanelName[]; readonly onShowRow: (rowKey: string) => void }) {
  if (names.length === 0) return 'Nobody yet';
  return (
    <span className="board-pipeline-artifacts-names">
      {names.map((name) => <TextButton key={name.rowKey} label={name.name} onPress={() => onShowRow(name.rowKey)} />)}
    </span>
  );
}

function VersionValue({ row }: { readonly row: BoardArtifactsPanelRow }) {
  if (row.versionText === null) return 'No instructions yet';
  return (
    <span>
      <code className="board-pipeline-view-chip">{row.versionText}</code>
      {row.appliedText === null ? null : <Text muted>{` · ${row.appliedText}`}</Text>}
    </span>
  );
}

function OpenButton({ row, onOpen }: { readonly row: BoardArtifactsPanelRow; readonly onOpen: (target: BoardDocumentTarget) => void }) {
  const { opens } = row;
  if (opens === null) return null;
  return <Button label={row.openLabel} accessibleName={row.openName} compact emphasis="ghost" onPress={() => onOpen(opens)} />;
}

export function BoardArtifactsPanel({
  reading, definition, mode, panel, onOpen, onShowRow, backAction
}: BoardArtifactsPanelProps) {
  const painted = usePaintedPipelineScreen().boardArtifactsPanel;
  const [openRowId, setOpenRowId] = useState<string | null>(painted?.openRowId ?? null);
  const groups: DisclosureGroup[] = reading.state === 'read' && reading.reading.readingVerdict === 'readable'
    ? BoardArtifactsPanelModel.groupsOf(reading.reading.artifacts, definition, mode).map((group) => ({
      heading: group.heading,
      rows:    group.rows.map((row) => {
        const usedByLine = BoardArtifactsPanelModel.usedByLineOf(row.usedBy);
        const facts: Fact[] = [
          { label: 'Used by', value: <Names names={row.usedBy} onShowRow={onShowRow} /> },
          { label: 'Stored at', value: <code className="board-pipeline-view-chip">{row.storedAt}</code> },
          { label: 'Version', value: <VersionValue row={row} /> },
        ];
        return {
          id:    row.id,
          label: row.label,
          end:   (
            <span className="board-pipeline-board-artifacts-end">
              {row.sourceText === null
                ? <span className="board-pipeline-artifacts-line" title={usedByLine}>{usedByLine}</span>
                : <Tag tone="neutral" text={row.sourceText} />}
              <OpenButton row={row} onOpen={onOpen} />
            </span>
          ),
          details: <FactList layout="grid" facts={facts} />,
          action:  <OpenButton row={row} onOpen={onOpen} />,
        };
      }),
    }))
    : [];
  const readingLine = (() => {
    if (reading.state === 'reading') return 'Reading the board artifacts…';
    if (reading.state === 'failed') return reading.sentence;
    if (reading.reading.readingVerdict === 'main-line-unreadable') return `Git could not read ${reading.reading.path} on the main line.`;
    return null;
  })();
  return (
    <PipelineSidePanel
      title="Board artifacts"
      groups={groups}
      openRowId={openRowId}
      onOpenRow={setOpenRowId}
      isClosing={panel.state === 'closing'}
      onClosed={panel.onClosed}
      {...(backAction === undefined ? { onClose: panel.close } : { backAction })}
      closeLabel="Close the board artifacts"
      {...(readingLine === null ? {} : { foot: <Text muted>{readingLine}</Text> })}
    />
  );
}
