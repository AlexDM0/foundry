# Lines from 1.H for files it does not own

1. `apps/gaia/docs/design/pipeline.md`, "Open, for the owner", point 6 ("Four dark colour points"): settled. E2, E6 and
   E9 by decision 163 (every selection ring is `--signal`; the dark failure tint and edge are solid `#483238` and
   `#8f3c53`; the crimson is `#ec4274`), E8 by decision 171 (the dark primary button keeps `#e15306`, white on it at
   3.86:1, an argued exception). 1.H changes only that file's "Deviations". Proposed owner: 9.B, which corrects the
   document.
2. `apps/gaia/page/styles/board/controls.css` (its veil reads `--overlay`), `shell.css`, `progress.css` and `documents.css` (their
   popovers read `--surface` and `--shadow-popover`): the board's own popovers do not yet stand on `--popover-surface` with
   `--shadow-menu`, as the library's popover, menu and tooltip do since 1.H. Each popover should read `--popover-surface`, 1px
   `--line-strong` and `--shadow-menu`, so one popover look holds on every screen. No package of stage 1 names these files.
   Proposed owner: 9.D, the by-eye pass, which builds each difference of a painted screen from its artboard.
