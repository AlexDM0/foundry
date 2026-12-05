/**
 * "Help" in the brand bar and the help panel of the view that has one: the bar cannot reach the view, so it asks through this channel,
 * and the view says here whether its panel is open, which the bar's `aria-expanded` reads. A view that follows the asks offers the panel.
 */
import { createContext } from 'react';

export interface HelpPanelChannel {
  /** A press of the bar's "Help": the view opens its panel, or closes it while open. */
  readonly ask:             () => void;
  readonly followAsks:      (listener: () => void) => () => void;
  /** Whether a view shown follows the asks, so a press of "Help" reaches a panel. */
  readonly panelIsOffered:  () => boolean;
  readonly panelIsOpen:     () => boolean;
  readonly showPanelIsOpen: (isOpen: boolean) => void;
  readonly followPanel:     (listener: () => void) => () => void;
}

interface Listeners {
  readonly follow: (listener: () => void) => () => void;
  readonly tell:   () => void;
  readonly count:  () => number;
}

function listenersOf(onChange: () => void = () => undefined): Listeners {
  const listeners = new Set<() => void>();
  return {
    follow: (listener) => {
      listeners.add(listener);
      onChange();
      return () => {
        listeners.delete(listener);
        onChange();
      };
    },
    tell: () => {
      for (const listener of [...listeners]) listener();
    },
    count: () => listeners.size,
  };
}

export function helpPanelChannelOf(): HelpPanelChannel {
  const panel = listenersOf();
  let isOffered = false;
  let isOpen = false;
  const asks = listenersOf(() => {
    const nextIsOffered = asks.count() > 0;
    if (nextIsOffered === isOffered) return;
    isOffered = nextIsOffered;
    panel.tell();
  });
  return {
    ask:             asks.tell,
    followAsks:      asks.follow,
    panelIsOffered:  () => isOffered,
    panelIsOpen:     () => isOpen,
    showPanelIsOpen: (nextIsOpen) => {
      if (nextIsOpen === isOpen) return;
      isOpen = nextIsOpen;
      panel.tell();
    },
    followPanel: panel.follow,
  };
}

/** `null` where no bar asks, as in a painted screen. */
export const HelpPanelChannelContext = createContext<HelpPanelChannel | null>(null);
