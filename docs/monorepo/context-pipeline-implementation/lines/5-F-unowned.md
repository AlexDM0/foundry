# Lines from 5.F for files it does not own

Paths are from `apps/gaia/`.

1. **A menu inside a dialog is cut at the dialog's body.** The list control's menu (`lib/design-system/molecules/Menu.tsx`)
   opens inside the dialog's scrolling body, so PD11's "Delivered after this step" group is painted under the foot and is
   reached by scrolling the body. Proposed owner: the design system's next owner, with the by-eye pass of 9.D.
