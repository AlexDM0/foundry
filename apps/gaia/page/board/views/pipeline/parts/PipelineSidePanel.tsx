/**
 * A side panel of the pipeline, such as the Artifacts or the Gates panel: the library's side panel with its title and ×, over a list of
 * rows in groups that open one at a time, and a foot where the panel has one. In setup the head has no × and a quiet button above it leads
 * back to the pipeline agent.
 */
import type { ReactNode } from 'react';

import {
  Button,
  DisclosureList,
  SidePanel,
  SidePanelBody,
  SidePanelFoot,
  SidePanelHead,
  Text,
  type DisclosureGroup
} from '../../../../lib/design-system/DesignSystemInterface.ts';

export interface PipelineSidePanelBackAction {
  readonly label:   string;
  /** What the agent is doing now, shown after its name. */
  readonly state:   string;
  readonly onPress: () => void;
}

export interface PipelineSidePanelProps {
  readonly title:       string;
  readonly groups:      readonly DisclosureGroup[];
  readonly openRowId:   string | null;
  readonly onOpenRow:   (rowId: string | null) => void;
  readonly isClosing:   boolean;
  readonly onClosed:    () => void;
  /** Closes the panel; absent in setup, where the head has no ×. */
  readonly onClose?:    () => void;
  readonly closeLabel:  string;
  readonly backAction?: PipelineSidePanelBackAction;
  /** What stays under the rows, such as where the files are stored. */
  readonly foot?:       ReactNode;
}

export function PipelineSidePanel({
  title, groups, openRowId, onOpenRow, isClosing, onClosed, onClose, closeLabel, backAction, foot
}: PipelineSidePanelProps) {
  return (
    <SidePanel label={title} isClosing={isClosing} onClosed={onClosed}>
      {backAction === undefined
        ? null
        : (
          <div className="board-pipeline-side-panel-back">
            <Button label={backAction.label} emphasis="ghost" compact trailing={<Text typeRole="small" muted>{backAction.state}</Text>} onPress={backAction.onPress} />
          </div>
        )}
      {onClose === undefined
        ? <div className="board-pipeline-side-panel-head"><Text typeRole="title" element="h2">{title}</Text></div>
        : <SidePanelHead title={title} titleElement="h2" closeLabel={closeLabel} onClose={onClose} />}
      <SidePanelBody>
        <div className="board-pipeline-side-panel">
          <DisclosureList groups={groups} openRowId={openRowId} onOpenRow={onOpenRow} />
        </div>
      </SidePanelBody>
      {foot === undefined ? null : <SidePanelFoot>{foot}</SidePanelFoot>}
    </SidePanel>
  );
}
