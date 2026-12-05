/** `~/.gaia/settings.json` at major 2, exactly as it is stored (`docs/contracts.md`, "Versioned contracts"); an absent `minor` reads as 0. */
import type { NotificationKind, ThemeChoice } from '../../../shared/@types/GaiaSettings.ts';

export interface StoredSettingsVersion2 {
  readonly version:          2;
  readonly minor:            number;
  readonly theme:            ThemeChoice;
  readonly hiddenTrackerIds: readonly string[];
  readonly forgeProgramPath: string | null;
  readonly notifications:    { readonly enabled: boolean; readonly kinds: Readonly<Record<NotificationKind, boolean>> };
}
