/**
 * "More for this pipeline": a menu over the footer whose group "Earlier versions" lists every earlier version, newest first, each over when
 * it was applied, and opens one; with none, or while they are read or cannot be, it says so. Its last item opens the forge's settings. It
 * opens upward from the page's bottom bar; Esc or a press outside closes it.
 */
import { useState }                           from 'react';
import type { BoardPipelineVersionsDocument } from '../../../@types/board/BoardPipelineRecordDocuments.ts';
import {
  Menu,
  MenuGroup,
  MenuItem,
  MenuSeparator,
  Text
} from '../../../lib/design-system/DesignSystemInterface.ts';

import { useBoardNavigation }                           from '../../shared/routing/BoardRouteLinks.ts';
import { usePaintedPipelineScreen, type RecordReading } from './PipelineRecordReading.ts';
import { PipelineViewModel }                            from './PipelineViewModel.ts';
import { ViewModeModel, type StampSurroundings }        from './view/ViewModeModel.ts';

const MENU_NAME = 'More for this pipeline';

export interface MoreForThisPipelineMenuProps {
  readonly versions:     RecordReading<BoardPipelineVersionsDocument>;
  readonly surroundings: StampSurroundings;
}

function EarlierVersions({ versions, surroundings }: MoreForThisPipelineMenuProps) {
  const navigateTo = useBoardNavigation();
  if (versions.state === 'reading') return <span className="board-pipeline-view-menu-line"><Text muted>Reading the versions…</Text></span>;
  if (versions.state === 'failed') return <span className="board-pipeline-view-menu-line"><Text muted>{versions.sentence}</Text></span>;
  const items = ViewModeModel.earlierVersionItemsOf(versions.reading, surroundings);
  if (items.length === 0) return <span className="board-pipeline-view-menu-line"><Text muted>No earlier version</Text></span>;
  return (
    <MenuGroup heading="Earlier versions">
      {items.map((item) => (
        <MenuItem
          key={item.versionNumber}
          label={item.label}
          description={item.description}
          closing="keep-focus"
          onChoose={() => navigateTo(ViewModeModel.earlierVersionRouteOf(item.versionNumber))}
        />
      ))}
    </MenuGroup>
  );
}

export function MoreForThisPipelineMenu({ versions, surroundings }: MoreForThisPipelineMenuProps) {
  const navigateTo = useBoardNavigation();
  const painted = usePaintedPipelineScreen();
  const [isOpen, setIsOpen] = useState(painted.menuIsOpen ?? false);
  return (
    <Menu label={MENU_NAME} trigger="button" triggerContent={MENU_NAME} align="end" placement="above" wide isOpen={isOpen} onOpenChange={setIsOpen}>
      <EarlierVersions versions={versions} surroundings={surroundings} />
      <MenuSeparator />
      <MenuItem
        label="Forge settings"
        description="The agent, its program and its tools"
        closing="keep-focus"
        onChoose={() => navigateTo(PipelineViewModel.forgeSettingsRoute)}
      />
    </Menu>
  );
}
