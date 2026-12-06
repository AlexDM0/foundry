/**
 * The pipeline page's help panel, in the column of the panels: what a step, a hook, a hook point, an approval, a gate, a prepare step and an
 * artifact are, the screen's marks each beside its words, and the keys for moving a hook. "Help" in the brand bar and the key "?" open and
 * close it, the key from anywhere on the page but a field; its × and Escape close it.
 */
import {
  useContext,
  useEffect,
  useLayoutEffect,
  useState,
  type ReactNode
} from 'react';

import { ForgeMark } from '../../../../lib/brand/BrandInterface.ts';
import {
  Icon,
  SidePanel,
  SidePanelBody,
  SidePanelHead,
  Tag,
  Text
} from '../../../../lib/design-system/DesignSystemInterface.ts';
import { HelpPanelChannelContext } from '../../../../shared/HelpPanelChannel.ts';

export const HELP_KEY = '?';

const FORGE_MARK_SIDE_PIXELS = 16;

const TERMS: readonly (readonly [term: string, text: string])[] = [
  ['Step', 'A part of the flow that forge runs for every ticket, in a fixed order. Its icon says who does the work: forge, an agent or you.'],
  ['Hook', 'Work your board adds at a hook point, done by an agent, a script or you. It may deliver artifacts, and its no may stop the flow.'],
  ['Hook point', 'A place after a step where hooks run, in the order shown. Forge waits for every hook before it goes on.'],
  ['Approval', 'A step where you sign off files. The ticket waits for you.'],
  ['Gate', 'One command that must pass, defined once and placed in the gate steps of Build, Review and Merge.'],
  ['Prepare step', 'A command that readies a worktree. It runs once per worktree, before the build gates, in the order shown.'],
  ['Artifact', 'One file a step or hook delivers, in any format. Later steps get it as context, or you sign it off.'],
];

const MARKS: readonly (readonly [markKey: string, mark: ReactNode, text: string])[] = [
  ['forge', <ForgeMark key="forge" sizePixels={FORGE_MARK_SIDE_PIXELS} />, 'forge\'s mark: a command that forge runs'],
  ['agent', <span key="agent" className="board-pipeline-help-mark-icon"><Icon name="spark" label={null} /></span>, 'Agent: done by an agent'],
  ['person', <span key="person" className="board-pipeline-help-mark-icon"><Icon name="person" label={null} /></span>, 'Person: an approval'],
  ['off', <Tag key="off" tone="neutral" text="Off" />, 'A ticket passes it by'],
  ['dormant', <Tag key="dormant" tone="neutral" text="Dormant" dashed />, 'A hook point whose step is off; its hooks are kept'],
  [
    'tags',
    (
      <span key="tags" className="board-pipeline-help-mark-tags">
        <Tag tone="neutral" text="Never blocks" />
        <Tag tone="neutral" text="Returns the work" />
        <Tag tone="neutral" text="Halts for you" />
      </span>
    ),
    'What a hook\'s no does',
  ],
];

const MOVING_KEYS: readonly (readonly [keys: readonly string[], text: string])[] = [
  [['Space', 'Enter'], 'Lift the hook'],
  [['Up', 'Down'], 'Move between hook points'],
  [['Space', 'Enter'], 'Place it'],
  [['Escape'], 'Put it back'],
];

/** "Space or Enter" as two key caps; "Up Down" as two key caps side by side. */
function KeyCaps({ keys, joinedByOr }: { readonly keys: readonly string[]; readonly joinedByOr: boolean }) {
  return (
    <span className="board-pipeline-help-keys">
      {keys.map((key, i) => (
        <span key={key} className="board-pipeline-help-key">
          {i > 0 && joinedByOr ? <span className="board-pipeline-help-key-or">or</span> : null}
          <kbd>{key}</kbd>
        </span>
      ))}
    </span>
  );
}

export interface PipelineHelpPanelProps {
  readonly isClosing: boolean;
  readonly onClosed:  () => void;
  readonly onClose:   () => void;
}

export function PipelineHelpPanel({ isClosing, onClosed, onClose }: PipelineHelpPanelProps) {
  return (
    <SidePanel label="Help" isClosing={isClosing} onClosed={onClosed}>
      <SidePanelHead title="Help" titleElement="h2" closeLabel="Close the help" onClose={onClose} />
      <SidePanelBody>
        <div className="board-pipeline-help">
          <section className="board-pipeline-help-section" aria-labelledby="board-pipeline-help-terms">
            <Text typeRole="title" element="h3"><span id="board-pipeline-help-terms">The pipeline</span></Text>
            <dl className="board-pipeline-help-terms">
              {TERMS.map(([term, text]) => (
                <div key={term} className="board-pipeline-help-term">
                  <dt>{term}</dt>
                  <dd>{text}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section className="board-pipeline-help-section" aria-labelledby="board-pipeline-help-marks">
            <Text typeRole="title" element="h3"><span id="board-pipeline-help-marks">Marks</span></Text>
            <ul className="board-pipeline-help-marks">
              {MARKS.map(([markKey, mark, text]) => (
                <li key={markKey} className="board-pipeline-help-mark">
                  <span className="board-pipeline-help-mark-drawing" aria-hidden="true">{mark}</span>
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          </section>
          <section className="board-pipeline-help-section" aria-labelledby="board-pipeline-help-moving">
            <Text typeRole="title" element="h3"><span id="board-pipeline-help-moving">Moving a hook</span></Text>
            <p className="board-pipeline-help-lead">Drag it by its handle, or use these keys on it.</p>
            <dl className="board-pipeline-help-terms" data-keys="">
              {MOVING_KEYS.map(([keys, text]) => (
                <div key={text} className="board-pipeline-help-term">
                  <dt><KeyCaps keys={keys} joinedByOr={keys.length > 1 && keys[0] !== 'Up'} /></dt>
                  <dd>{text}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </SidePanelBody>
    </SidePanel>
  );
}

/** Whether a key press belongs to a field, where "?" is typed rather than asked for. */
function keyIsTyped(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || target.closest('input, textarea, select, [contenteditable="true"]') !== null;
}

export type HelpPanelState = 'closed' | 'open' | 'closing';

export interface HelpPanelToggle {
  readonly state:    HelpPanelState;
  readonly close:    () => void;
  readonly onClosed: () => void;
}

function toggledStateOf(before: HelpPanelState): HelpPanelState {
  return before === 'open' ? 'closing' : 'open';
}

/** The help panel's state, opened and closed by the bar's "Help" and the key "?", and closed by Escape, as well as by its ×. */
export function useHelpPanel(isOpenAtMount: boolean): HelpPanelToggle {
  const [state, setState] = useState<HelpPanelState>(isOpenAtMount ? 'open' : 'closed');
  const channel = useContext(HelpPanelChannelContext);
  // Before the first paint, so "Help" stands in the brand bar as the page shows.
  useLayoutEffect(() => channel?.followAsks(() => setState(toggledStateOf)), [channel]);
  useEffect(() => channel?.showPanelIsOpen(state === 'open'), [channel, state]);
  useEffect(() => () => channel?.showPanelIsOpen(false), [channel]);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || keyIsTyped(event.target)) return;
      if (event.key === HELP_KEY) {
        event.preventDefault();
        setState(toggledStateOf);
      }
      if (event.key === 'Escape') setState((before) => (before === 'open' ? 'closing' : before));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
  return {
    state,
    close:    () => setState((before) => (before === 'open' ? 'closing' : before)),
    onClosed: () => setState('closed'),
  };
}
