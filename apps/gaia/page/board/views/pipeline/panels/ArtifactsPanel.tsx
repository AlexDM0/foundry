/**
 * The Artifacts panel: which files a ticket travels with and who gets them, read beside the pipeline in view and edit mode. It edits
 * nothing. Each name in an open row shows that row: its dialog in edit mode, its Details folded open in view mode. The foot says where
 * the files are stored, and in edit mode "Change" opens the storage dialog.
 */
import { useState } from 'react';

import type { BoardPipelineRecordDefinitionDocument } from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import {
  Button,
  FactList,
  TextButton,
  type DisclosureGroup
} from '../../../../lib/design-system/DesignSystemInterface.ts';
import { usePaintedPipelineScreen }                     from '../PipelineRecordReading.ts';
import { PipelineSidePanel }                            from '../parts/PipelineSidePanel.tsx';
import { storageNameOf, useArtifactStorages }           from '../storage/StorageReading.ts';
import { ArtifactsPanelModel, type ArtifactsPanelName } from './ArtifactsPanelModel.ts';

export type ArtifactsPanelState = 'closed' | 'open' | 'closing';

export interface ArtifactsPanelToggle {
  readonly state:    ArtifactsPanelState;
  readonly toggle:   () => void;
  readonly close:    () => void;
  readonly onClosed: () => void;
}

export function useArtifactsPanel(): ArtifactsPanelToggle {
  const painted = usePaintedPipelineScreen().artifactsPanel;
  const [state, setState] = useState<ArtifactsPanelState>(painted === undefined ? 'closed' : 'open');
  return {
    state,
    toggle:   () => setState((before) => (before === 'open' ? 'closing' : 'open')),
    close:    () => setState((before) => (before === 'open' ? 'closing' : before)),
    onClosed: () => setState('closed'),
  };
}

/** "Artifacts" beside the page title, pressed while the panel is open. */
export function ArtifactsPanelButton({ panel }: { readonly panel: ArtifactsPanelToggle }) {
  return <Button label="Artifacts" compact pressed={panel.state === 'open'} onPress={panel.toggle} />;
}

function NameLinks({ names, onShowRow }: { readonly names: readonly ArtifactsPanelName[]; readonly onShowRow: (rowKey: string) => void }) {
  return (
    <span className="board-pipeline-artifacts-names">
      {names.map((name) => (
        <TextButton key={name.rowKey} label={name.name} onPress={() => onShowRow(name.rowKey)} />
      ))}
    </span>
  );
}

export interface ArtifactsPanelProps {
  readonly definition:       BoardPipelineRecordDefinitionDocument;
  readonly panel:            ArtifactsPanelToggle;
  /** Shows the named row: opens its dialog in edit mode, folds its Details open in view mode. */
  readonly onShowRow:        (rowKey: string) => void;
  /** Opens the storage dialog; absent in view mode, which changes nothing. */
  readonly onChangeStorage?: () => void;
}

export function ArtifactsPanel({
  definition, panel, onShowRow, onChangeStorage
}: ArtifactsPanelProps) {
  const painted = usePaintedPipelineScreen().artifactsPanel;
  const [openRowId, setOpenRowId] = useState<string | null>(painted?.openRowId ?? null);
  const storages = useArtifactStorages();
  const groups: DisclosureGroup[] = ArtifactsPanelModel.groupsOf(definition).map((group) => ({
    heading: group.heading,
    rows:    group.rows.map((row) => ({
      id:      row.id,
      label:   row.fileName,
      end:     <span className="board-pipeline-artifacts-line" title={row.line}>{row.line}</span>,
      details: (
        <FactList
          layout="grid"
          facts={[
            { label: 'Expects', value: row.expectsText },
            { label: 'Used by', value: row.usedBy.length === 0 ? 'Nobody yet' : <NameLinks names={row.usedBy} onShowRow={onShowRow} /> },
            ...(row.signedOffAt.length === 0 ? [] : [{ label: 'Signed off at', value: <NameLinks names={row.signedOffAt} onShowRow={onShowRow} /> }]),
            ...(row.alsoAvailableAt.length === 0 ? [] : [{ label: 'Also available at', value: <NameLinks names={row.alsoAvailableAt} onShowRow={onShowRow} /> }]),
          ]}
        />
      ),
    })),
  }));
  const storageName = storageNameOf(definition.ticketArtifactStorage.adapterId, storages);
  return (
    <PipelineSidePanel
      title="Artifacts"
      groups={groups}
      openRowId={openRowId}
      onOpenRow={setOpenRowId}
      isClosing={panel.state === 'closing'}
      onClosed={panel.onClosed}
      onClose={panel.close}
      closeLabel="Close the artifacts"
      foot={(
        <span className="board-pipeline-artifacts-foot">
          <span>{`Stored in: ${storageName}`}</span>
          {onChangeStorage === undefined ? null : <Button label="Change" compact emphasis="ghost" onPress={onChangeStorage} />}
        </span>
      )}
    />
  );
}
