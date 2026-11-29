/** The pipeline page's level switch beside proto-tracks: Board, then each proto-track with its PROTO tag, the shown one current. */
import { Tag } from '../../../../lib/design-system/DesignSystemInterface.ts';

import { useBoardHrefOf }        from '../../../shared/routing/BoardRouteLinks.ts';
import type { TrackLevelOption } from './TrackLevelSwitchModel.ts';

export function TrackLevelSwitch({ options }: { readonly options: readonly TrackLevelOption[] }) {
  const hrefOf = useBoardHrefOf();
  if (options.length === 0) return null;
  return (
    <nav className="board-pipeline-track-levels" aria-label="Pipeline level">
      {options.map((option) => (
        <a
          key={option.epicKey ?? 'board'}
          className="board-pipeline-track-level"
          href={hrefOf(option.route)}
          aria-current={option.isCurrent ? 'page' : undefined}
        >
          {option.label}
          {option.isProto ? <Tag text="Proto" tone="neutral" /> : null}
        </a>
      ))}
    </nav>
  );
}
