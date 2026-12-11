/** The board drawn with its Waiting on User inbox open, as after a click on its pill, for a painted screen. Test-only. */
import type { ReactNode } from 'react';

import { PaintedInboxIsOpenContext } from '../shell/WaitingOnUserPill.tsx';

export function InboxShownOpen({ children }: { readonly children: ReactNode }) {
  return <PaintedInboxIsOpenContext value>{children}</PaintedInboxIsOpenContext>;
}
