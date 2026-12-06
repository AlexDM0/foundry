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
4. **`apps/gaia/docs/design/screens.md`, B1 "In setup" and the rail's row "A forge in setup"** (proposed owner: 8.I, which paints the
   setup and owns the design's deviations). Both now say what 8.E replaced: the bar's "compact stepper, its current step marked by a dot",
   "the agent step that starts a setup marks Agent current", the menu "Forge actions of <project>", and a forge in setup "known by its open
   'no pipeline' question (`checks-not-set`)" with "Setting up · step 3 of 6". They should point to `pipeline.md`, "The setup's frame": the
   `nav` "Setting up the pipeline", "More for this forge" with the setup's items, and the rail worded from the monitor's `pipeline` reading,
   "step 3 of 5".
5. **`board/utils/TimeUtil.ts`, a stamp's day and month** (proposed owner: 9.A, which retires the old flow view and its readers). The
   month names and the "28 November" of a calendar date stand twice: `views/pipeline/view/ViewModeModel.ts`'s `dayTextOf` (8.F's) and
   `views/pipeline/setup/SetupFrameModel.ts`'s `dayAndMonthOf` (8.E's), both slicing the stamp by the board's `TimestampSlices`. With
   two readers they belong in `TimeUtil`, the one formatter every stamp on the page goes through, as `dayAndMonthTextOf(calendarDate)`,
   and both callers then read it.
