/**
 * A row of the pipeline: a step or a hook as one box on the surface inside its phase's area. From the left: a hook's drag handle in edit
 * mode, the icon of who does the work with its words for assistive technology, the name, a tag, "Off" and the switch of an optional step,
 * the pencil, and the Details. A row with no kind is "Done on main": a check and no control.
 */
import type { KeyboardEvent, PointerEvent, ReactNode } from 'react';

import { ForgeMark } from '../../../../lib/brand/BrandInterface.ts';
import {
  Icon,
  IconButton,
  Switch,
  Tag
} from '../../../../lib/design-system/DesignSystemInterface.ts';

/** Who does the row's work: an agent, a command Hephaestus runs, User at an approval, or a script. */
export type PipelineRowKind = 'agent' | 'hephaestus' | 'person' | 'script';

/**
 * Why the row carries a 2px ring: the selection ring when picked, returned to by a refused move, edited in a dialog or traced from a file,
 * and the crimson ring where "Update pipeline" was refused.
 */
export type PipelineRowRing = 'selected' | 'returned' | 'editing' | 'traced' | 'refused';

const KIND_WORDS: Readonly<Record<PipelineRowKind, string>> = {
  agent:      'Run by Agent',
  hephaestus: 'Run by Hephaestus',
  person:     'Run by User',
  script:     'Run by Script',
};

const FORGE_MARK_SIDE_PIXELS = 16;

const PENCIL = <span className="board-pipeline-row-pencil"><Icon name="pencil" label={null} /></span>;

export interface PipelineRowSwitch {
  readonly isOn:            boolean;
  readonly onToggle:        () => void;
  /** The switch's name where it is not the row's, such as "Run Build gates". */
  readonly accessibleName?: string;
}

export interface PipelineRowDragHandle {
  readonly onPointerDown: (event: PointerEvent<HTMLButtonElement>) => void;
  readonly onKeyDown:     (event: KeyboardEvent<HTMLButtonElement>) => void;
  /** Lifted by the keyboard: the handle is pressed until the hook is placed or put back. */
  readonly isPressed?:    boolean;
}

interface PipelineRowCommonProps {
  readonly name:     string;
  readonly tag?:     string;
  readonly isOff?:   boolean;
  /** The row's `RowDetails`. */
  readonly details?: ReactNode;
  readonly ring?:    PipelineRowRing;
  readonly lifted?:  boolean;
}

interface PipelineRowOfAKindProps extends PipelineRowCommonProps {
  readonly kind:         PipelineRowKind;
  /** An optional step's switch, in edit mode only. */
  readonly switchState?: PipelineRowSwitch;
  /** Opens the row's dialog, in edit mode; a step that is off has none. */
  readonly onEdit?:      () => void;
  /** A hook's drag handle, in edit mode. */
  readonly dragHandle?:  PipelineRowDragHandle;
}

/** "Done on main": a check and no control. */
interface DoneOnMainRowProps extends PipelineRowCommonProps {
  readonly kind?:        undefined;
  readonly switchState?: never;
  readonly onEdit?:      never;
  readonly dragHandle?:  never;
}

export type PipelineRowProps = PipelineRowOfAKindProps | DoneOnMainRowProps;

function KindIcon({ kind }: { readonly kind: PipelineRowKind }) {
  if (kind === 'hephaestus') return <ForgeMark sizePixels={FORGE_MARK_SIDE_PIXELS} />;
  return <Icon name={kind === 'agent' ? 'spark' : kind === 'person' ? 'person' : 'terminal'} label={null} />;
}

export function PipelineRow(props: PipelineRowProps) {
  const {
    name, kind, tag, isOff = false, details, ring, lifted = false
  } = props;
  // A row with no kind draws no control, whatever reaches it untyped.
  const { switchState, onEdit, dragHandle } = props.kind === undefined ? {} : props;
  return (
    <div className="board-pipeline-row" data-ring={ring} data-lifted={lifted ? '' : undefined} data-off={isOff ? '' : undefined}>
      {dragHandle === undefined
        ? null
        : (
          <button
            type="button"
            className="board-pipeline-row-handle"
            aria-label={`Move ${name}`}
            aria-roledescription="drag handle"
            aria-pressed={dragHandle.isPressed === true ? 'true' : undefined}
            onPointerDown={dragHandle.onPointerDown}
            onKeyDown={dragHandle.onKeyDown}
          >
            <Icon name="grip" label={null} />
          </button>
        )}
      <span className="board-pipeline-row-kind" data-kind={kind ?? 'done'}>
        <span className="board-pipeline-row-kind-icon" aria-hidden="true">{kind === undefined ? <Icon name="check" label={null} /> : <KindIcon kind={kind} />}</span>
        {kind === undefined ? null : <span className="board-pipeline-row-kind-words">{KIND_WORDS[kind]}</span>}
      </span>
      <span className="board-pipeline-row-name">{name}</span>
      {tag === undefined ? null : <Tag tone="neutral" text={tag} />}
      <span className="board-pipeline-row-controls">
        {switchState === undefined
          ? null
          : (
            <>
              {isOff ? <span className="board-pipeline-row-off">Off</span> : null}
              <Switch accessibleName={switchState.accessibleName ?? name} checked={switchState.isOn} onToggle={switchState.onToggle} />
            </>
          )}
        {onEdit === undefined || isOff ? null : <IconButton drawing={PENCIL} accessibleName={`Edit ${name}`} onPress={onEdit} />}
      </span>
      {details}
    </div>
  );
}
