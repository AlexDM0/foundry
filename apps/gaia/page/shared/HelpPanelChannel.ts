/**
 * "Help" in the brand bar and the help panel of the view that has one: the bar cannot reach the view, so it asks through this channel,
 * and the view says here whether its panel is open, which the bar's `aria-expanded` reads.
 */
import { createContext } from 'react';

export interface HelpPanelChannel {
  /** A press of the bar's "Help": the view opens its panel, or closes it while open. */
  readonly ask:             () => void;
  readonly followAsks:      (listener: () => void) => () => void;
  readonly panelIsOpen:     () => boolean;
  readonly showPanelIsOpen: (isOpen: boolean) => void;
  readonly followPanel:     (listener: () => void) => () => void;
}

function listenersOf(): { readonly follow: (listener: () => void) => () => void; readonly tell: () => void } {
  const listeners = new Set<() => void>();
  return {
    follow: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    tell: () => {
      for (const listener of [...listeners]) listener();
    },
  };
}

export function helpPanelChannelOf(): HelpPanelChannel {
  const asks = listenersOf();
  const panel = listenersOf();
  let isOpen = false;
  return {
    ask:             asks.tell,
    followAsks:      asks.follow,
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
