# Lines from 1.H to 1.G

1. `.claude/rules/gaia.md`, rule 10, the sentence on contrast. Replace "and 3:1 on the primary button, the one exception, which the
   owner accepts" with:

   "and two argued exceptions, each held by name at a floor per theme: white on the primary button (3.31:1 light, 3.86:1 dark), and
   the count pill's orange number on its tint (light 2.65:1 on the page, 2.42:1 on the rail's hovered row; dark holds 4.5:1 but on
   a selected table row, 4.24:1)."

   `apps/gaia/architecture/StyleContract.spec.ts` holds them since 1.H: the button at 3.3 light and 3.8 dark, the pill on the page and
   on a surface at 2.6 light, on the rail's row at 2.4 light, each at 4.5 dark, and on a selected table row at 2.5 light and 4.2 dark;
   a second test proves these seven are the only pairs under 4.5:1 (`apps/gaia/docs/design/components.md`, section 4.2).
