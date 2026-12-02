/**
 * "More for this pipeline": a menu whose group "Earlier versions" lists every version but the applied one, newest first, each with when it
 * was applied; an item opens that version. With no earlier version it says so; while the versions are read, or cannot be, it says that.
 */
import { useState }                           from 'react';
import type { BoardPipelineVersionsDocument } from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import {
  Menu,
  MenuGroup,
  MenuItem,
  Text
} from '../../../../lib/design-system/DesignSystemInterface.ts';

import { useBoardNavigation }                     from '../../../shared/routing/BoardRouteLinks.ts';
import { usePaintedViewMode, type RecordReading } from './PipelineRecordReading.ts';
import { ViewModeModel, type StampSurroundings }  from './ViewModeModel.ts';

const MENU_NAME = 'More for this pipeline';

export interface MoreForThisPipelineMenuProps {
  readonly versions:     RecordReading<BoardPipelineVersionsDocument>;
  readonly surroundings: StampSurroundings;
}

function MenuContent({ versions, surroundings }: MoreForThisPipelineMenuProps) {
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
  const painted = usePaintedViewMode();
  const [isOpen, setIsOpen] = useState(painted.menuIsOpen ?? false);
  return (
    <Menu label={MENU_NAME} trigger="button" triggerContent={MENU_NAME} align="start" wide isOpen={isOpen} onOpenChange={setIsOpen}>
      <MenuContent versions={versions} surroundings={surroundings} />
    </Menu>
  );
}
