/**
 * What the agent panel's next message is about, as a step sets it ("Not right" on a finding puts "About e2e" in the composer, a selection
 * in the constitution makes a comment on its line) and the panel shows it as the composer's chip. The setup's step holds it, so the step
 * and the panel beside it share it.
 */
import {
  createContext,
  useContext,
  useMemo,
  useState
} from 'react';

/** A subject the message is about, by the name the chip shows ("About e2e"), with the finding it corrects; or a comment on a line. */
export type SetupComposerChip =
  | { readonly kind: 'subject'; readonly subjectName: string; readonly findingId: string | null }
  | { readonly kind: 'comment'; readonly line: number; readonly quote: string };

export interface SetupComposerChipHolder {
  readonly chip:    SetupComposerChip | null;
  readonly setChip: (chip: SetupComposerChip | null) => void;
}

const NO_CHIP_HOLDER: SetupComposerChipHolder = Object.freeze({ chip: null, setChip: () => undefined });

export const SetupComposerChipContext = createContext<SetupComposerChipHolder>(NO_CHIP_HOLDER);

export function useSetupComposerChip(): SetupComposerChipHolder {
  return useContext(SetupComposerChipContext);
}

/** The chip a painted screen starts with, as "Not right" on a finding leaves it; `null` for none. */
export const PaintedSetupComposerChipContext = createContext<SetupComposerChip | null>(null);

/** The chip's own state, for the one that provides it to a step and its panel; a painted screen may start with one. */
export function useSetupComposerChipHolder(): SetupComposerChipHolder {
  const paintedChip = useContext(PaintedSetupComposerChipContext);
  const [chip, setChip] = useState<SetupComposerChip | null>(paintedChip);
  return useMemo(() => ({ chip, setChip }), [chip]);
}
