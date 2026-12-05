# Lines from 8.E to files no package of stage 8 owns

Paths are from `apps/gaia/page/`.

1. **`board/shell/BoardApp.tsx`, the setup's menu items** (proposed owner: 8.I, which wires the setup). `setupHeadOf` hands the forge bar
   `stepBar` and `progress`; it should also hand `menuItems: <SetupForgeMenuItems setup={setup} />` while the board's setup record is open
   in mode `setup`, so "More for this forge" holds "Stop the setup" and "Start over". `BoardSetupHead.menuItems` and `ForgeView.tsx` take
   it already (8.E); `setupHeadOf` reads only the header model today and needs the board's `pipeline.setup` beside it.
2. **`shell/Rail.spec.tsx`, taken for one test** (no owner needed further). Its test "a forge with no pipeline says so under its name"
   made the forge's line from a `checks-not-set` question; 8.E words the rail from the monitor's `pipeline` reading alone (the cut, 8.E),
   so the test now gives the forge `pipeline: { readingVerdict: 'absent', setup: null }` and no question. Nothing else in the file changed.
3. **`shared/utils/FleetDocumentUtil.ts`, `reportsNoPipeline`** (proposed owner: 9.A). No page code reads it once the rail words the
   setup from the monitor; the "no pipeline" question still counts nowhere through `attentionWaitingOnUserOf`, which stays.
