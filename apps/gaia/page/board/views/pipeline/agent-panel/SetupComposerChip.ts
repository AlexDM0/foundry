/**
 * What the agent panel's next message is about, as a step sets it ("Not right" on a finding puts "About e2e" in the composer) and the panel
 * shows it as the composer's chip. The setup frame holds it, so a step and the panel beside it share it.
 */
import { createContext, useContext } from 'react';

/** The subject a message is about, by the name the chip shows: "About e2e". */
export interface SetupComposerChip {
  readonly subjectName: string;
}

export interface SetupComposerChipHolder {
  readonly chip:    SetupComposerChip | null;
  readonly setChip: (chip: SetupComposerChip | null) => void;
}

const NO_CHIP_HOLDER: SetupComposerChipHolder = Object.freeze({ chip: null, setChip: () => undefined });

export const SetupComposerChipContext = createContext<SetupComposerChipHolder>(NO_CHIP_HOLDER);

export function useSetupComposerChip(): SetupComposerChipHolder {
  return useContext(SetupComposerChipContext);
}
