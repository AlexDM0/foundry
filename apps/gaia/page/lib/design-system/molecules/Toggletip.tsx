/**
 * A small filled "?" button that opens a popover of its explanation, a dialog named by the button's label. Esc or a press outside closes it,
 * and Esc hands the focus back to the button.
 */
import { useRef, useState, type ReactNode } from 'react';

import { Popover } from '../atoms/Popover.tsx';

export interface ToggletipProps {
  /** The button's and the popover's accessible name, such as what it explains. */
  readonly label:    string;
  readonly children: ReactNode;
}

export function Toggletip({ label, children }: ToggletipProps) {
  const [isOpen, setIsOpen] = useState(false);
  const anchorRef = useRef<HTMLSpanElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  return (
    <span ref={anchorRef} className="design-system-toggletip">
      <button
        ref={buttonRef}
        type="button"
        className="design-system-toggletip-button"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
      >
        <span aria-hidden="true">?</span>
      </button>
      <Popover
        label={label}
        role="dialog"
        isOpen={isOpen}
        anchorRef={anchorRef}
        placement="below-start"
        width="standard"
        onDismiss={(reason) => {
          setIsOpen(false);
          if (reason === 'escape') buttonRef.current?.focus();
        }}
      >
        {children}
      </Popover>
    </span>
  );
}
