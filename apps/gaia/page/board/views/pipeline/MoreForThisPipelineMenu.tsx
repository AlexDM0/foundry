/**
 * "More for this pipeline": a menu over the footer whose group "Earlier versions" lists every earlier version, newest first, each over when
 * it was applied, and opens one; with none, or while they are read or cannot be, it says so. Its last item opens the forge's settings. It
 * opens upward from the page's bottom bar; Esc or a press outside closes it.
 */
import { useId, useRef, useState }            from 'react';
import type { BoardPipelineVersionsDocument } from '../../../@types/board/BoardPipelineRecordDocuments.ts';
import { Button, Text, useDismissal }         from '../../../lib/design-system/DesignSystemInterface.ts';

import { useBoardNavigation }                           from '../../shared/routing/BoardRouteLinks.ts';
import { usePaintedPipelineScreen, type RecordReading } from './PipelineRecordReading.ts';
import { PipelineViewModel }                            from './PipelineViewModel.ts';
import { ViewModeModel, type StampSurroundings }        from './view/ViewModeModel.ts';

const MENU_NAME = 'More for this pipeline';

export interface MoreForThisPipelineMenuProps {
  readonly versions:     RecordReading<BoardPipelineVersionsDocument>;
  readonly surroundings: StampSurroundings;
}

interface MenuContentProps extends MoreForThisPipelineMenuProps {
  readonly onChosen: () => void;
}

function MenuContent({ versions, surroundings, onChosen }: MenuContentProps) {
  const navigateTo = useBoardNavigation();
  const headingElementId = useId();
  if (versions.state === 'reading') return <span className="board-pipeline-view-menu-line"><Text muted>Reading the versions…</Text></span>;
  if (versions.state === 'failed') return <span className="board-pipeline-view-menu-line"><Text muted>{versions.sentence}</Text></span>;
  const items = ViewModeModel.earlierVersionItemsOf(versions.reading, surroundings);
  if (items.length === 0) return <span className="board-pipeline-view-menu-line"><Text muted>No earlier version</Text></span>;
  return (
    <div className="board-pipeline-view-menu-group" role="group" aria-labelledby={headingElementId}>
      <span id={headingElementId} className="board-pipeline-view-menu-heading">Earlier versions</span>
      {items.map((item) => (
        <button
          key={item.versionNumber}
          type="button"
          className="board-pipeline-view-menu-item"
          aria-describedby={`${headingElementId}-${String(item.versionNumber)}`}
          onClick={() => {
            onChosen();
            navigateTo(ViewModeModel.earlierVersionRouteOf(item.versionNumber));
          }}
        >
          <span>{item.label}</span>
          <span id={`${headingElementId}-${String(item.versionNumber)}`} className="board-pipeline-view-menu-item-description">{item.description}</span>
        </button>
      ))}
    </div>
  );
}

/** The forge's settings: the agent every job runs, the program forge starts for it and the tools its agents may run. */
function ForgeSettingsItem({ onChosen }: Pick<MenuContentProps, 'onChosen'>) {
  const navigateTo = useBoardNavigation();
  return (
    <button
      type="button"
      className="board-pipeline-view-menu-item"
      onClick={() => {
        onChosen();
        navigateTo(PipelineViewModel.forgeSettingsRoute);
      }}
    >
      <span>Forge settings</span>
      <span className="board-pipeline-view-menu-item-description">The agent, its program and its tools</span>
    </button>
  );
}

export function MoreForThisPipelineMenu({ versions, surroundings }: MoreForThisPipelineMenuProps) {
  const painted = usePaintedPipelineScreen();
  const [isOpen, setIsOpen] = useState(painted.menuIsOpen ?? false);
  const anchorRef = useRef<HTMLSpanElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverElementId = useId();
  useDismissal({
    isOpen,
    insideRefs:  [popoverRef, anchorRef],
    escapePhase: 'capture',
    onDismiss:   (reason) => {
      setIsOpen(false);
      if (reason === 'escape') triggerRef.current?.focus();
    },
  });
  return (
    <span ref={anchorRef} className="board-pipeline-view-menu">
      <Button label={MENU_NAME} expanded={isOpen} controls={popoverElementId} buttonRef={triggerRef} onPress={() => setIsOpen((wasOpen) => !wasOpen)} />
      {isOpen
        ? (
          <div ref={popoverRef} id={popoverElementId} className="board-pipeline-view-menu-popover" role="dialog" aria-label={MENU_NAME}>
            <MenuContent versions={versions} surroundings={surroundings} onChosen={() => setIsOpen(false)} />
            <ForgeSettingsItem onChosen={() => setIsOpen(false)} />
          </div>
        )
        : null}
    </span>
  );
}
