# 1.H The shared parts and the tokens: the design note

The design of package 1.H of the context pipeline run (`docs/monorepo/context-pipeline-handoff.md`, section 7, stage 1;
`cut-stage-0-1.md`, section 4). It settles which token of the repository each name of
`apps/gaia/docs/design/dark-mapping.md` becomes, which part draws each of its class rules, the library's new dark theme
for every screen of Gaia, the phase tokens, the two argued contrast exceptions, and where each part of spec: "Shared
parts" lives with its props, its spec and its story. It writes no code.

Decisions: [59], [60], [61], [98], [141], [163], [167], [171]; spec: "Shared parts", "Deviations from the guidelines". Where
this note and `docs/monorepo/context-pipeline.md` section 2 or `apps/gaia/docs/design/pipeline.md` differ, they are
right and this note is corrected. The readings this note builds where no decision settles a point are in
`run-readings.md`, under 1.H.

## 1. The choices, in short

- **One dark theme for all of Gaia** [141]. The mapping's dark values replace the dark block of the design-system
  library's `styles/tokens.css`, so every screen paints with them, not the pipeline's alone. Gaia's `tokens.css` redefines no library
  token (`.claude/rules/gaia.md`, rule 10); the board's phase tokens are new names, and the board's one redefinition,
  `--flint-eye`, stays as it is. The change follows the library's
  `CONSTITUTION.md`: every token keeps a light and a dark value, a component reads only tokens.
- **The light theme stays as it is.** [141] names the dark values. Where the mapping's light value differs from the
  library's (`--info` #007d8d, `--err` #bd004f, the light failure tint and edge), the library's light value stays; the
  one light value taken as drawn is the review bar, which [98] enters as drawn (section 4).
- **The held points are settled** [163], [171]: every selection ring is `--signal` in both themes (E2), so the
  mapping's `--soft-signal` survives only as the dark count pill's number; the dark failure tint and edge are solid
  `#483238` and `#8f3c53` (E6); the crimson is `#ec4274` (E9); the dark primary button keeps `#e15306` (E8).
- **The mapping's `--overlay` is the popover's ground** and is named `--popover-surface`; the library's `--overlay`
  stays the scrim behind a dialog, with the mapping's `.scrim` value in dark [163].
- **The phase bars and washes are board tokens,** in `apps/gaia/page/styles/board/tokens.css`: a phase is the board's
  word, and the library names no host word (`CONSTITUTION.md`, section 4). The board's `--phase-ticket` goes: the Ticket
  phase is graphite.
- **A part that knows the pipeline is the board's;** a part that only lays out, styles or interacts is the library's.
  The board's nine parts live in a new `parts/` folder under `apps/gaia/page/board/views/pipeline/`, so 1.I's `view`
  and 1.J's `edit` folders share no file with them. Four generic pieces they need go into the library: `Toggletip`,
  `ChipListField`, `DisclosureList` and `MenuGroup`, with five new icons.
- **Two text pairs are admitted below 4.5:1 by name:** the primary button (white on `--button`, 3.31:1 light, 3.86:1
  dark [171]) and the count pill's orange number (2.65:1 light on the page [98]; 4.99:1 or more in dark, so dark holds
  4.5:1). `StyleContract.spec.ts` holds each at a floor per theme, so a further drop fails.

## 2. The mapping's names and the repository's tokens

Every name of the mapping's token table, the token that carries it, and its values after 1.H. "Library" is
`apps/gaia/page/lib/design-system/styles/tokens.css`, "board" is `apps/gaia/page/styles/board/tokens.css`. A dark
value in bold is new; the light column is unchanged unless it says so.

| The mapping's name | The repository's token | Light | Dark |
| --- | --- | --- | --- |
| `--bg` | `--bg` (library) | #f6f6f6 | **#202020** (was #101318) |
| `--lane` | `--lane-bg` (library) | #efefef | **#272727** (was #15181e) |
| `--surface` | `--surface` (library) | #fefefe | **#2f2f2f** (was #1a1d24) |
| `--raised` | `--raised` (library, new) | #fefefe | **#363636** |
| `--overlay` | `--popover-surface` (library, new) [163] | #fefefe | **#424242** |
| `--ink` | `--ink` | #181818 | **#ededed** |
| `--ink-muted`, `--ink-4`, `--ink-disabled` | the same names | ink at 72%, 68%, 45% | **#ededed at 72%, 68%, 45%** |
| `--line`, `--line-strong` | the same names | ink at 11%, 20% | **#ededed at 12%, 22%** |
| `--wash` | `--wash` | ink at 5% | **#ededed at 6%** |
| `--signal` | `--signal`, and the new alias `--selection-ring` | #fa5f01 | #fa5f01 (set once) |
| `--soft-signal` | `--count-pill-ink` (library, new) | #fa5f01 | **#fa8c58** |
| `--button` | `--button` | #f55a00 | #e15306, kept [171] |
| `--link` | `--link` | #c43300 | **#ff914c**, not the mapping's #ff7a2e (section 6) |
| `--link-tint`, `--accent-edge` | the same names | #ffece2, #ff814c | **rgba(250, 95, 1, 0.10)**, **rgba(250, 95, 1, 0.6)** |
| `--info`, `--info-tint`, `--info-ink`, `--info-edge` | `--tone-info`, `--badge-info-tint`, `--badge-info-ink`, `--badge-info-edge` | #2196a7 kept, #e0f2f5, #0e6672, #7cc3cd | #29b9c7, #123a40, #8fe0e8, #1f7f89 (unchanged: they agree) |
| `--ok` | `--tone-success` | #19a24e | **#72d699** |
| `--ok-ink` | `--badge-success-ink`, `--pass-ink`, `--done-ink`, the success tone row's `--s-ink` | #156b37 (`--pass-ink` #266f20) | #bce7ca |
| `--ok-tint` | `--badge-success-tint`, `--pass-tint`, `--done-fill`, the success row's `--s-tint` | #e3f5e9 (`--pass-tint` its own) | **#38463e** |
| `--ok-edge` | `--badge-success-edge`, `--done-edge`, the success row's `--s-edge` | #86cf9f | **#5ea479** |
| `--err` | `--err-fill` | #c00910 kept | **#ec4274** [163] (E9) |
| `--err-ink` | `--err-ink` | #c00910 | **#fdb8c4** |
| `--err-tint`, `--err-edge` | the same names | kept | **#483238**, **#8f3c53** [163] (E6) |
| `--ticket` | none: the board's `--phase-ticket` is removed | | |
| The phase washes and bars | board tokens, section 4 | | |

Tokens the mapping does not name, regreyed so no blue-grey of the old dark theme is left on a screen:
`--neutral-fill` #858585; `--shadow-card-lift` and `--skeleton-sheen` #ededed at 14% and 9%; the muted tone row's dark
`--s-fill` #ededed at 30%; `--segment-pressed-fill` becomes the alias `var(--raised)` (both its values equal
`--raised`'s); the board's `--hatch-live` rgba(47, 47, 47, 0.35). `--overlay` dark becomes rgba(0, 0, 0, 0.42), and
`--shadow-modal` dark `0 24px 64px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(237, 237, 237, 0.12)`, the ring that parts a
dialog from the veil. Two new shadow tokens: `--shadow-knob` (a switch's knob: rgba(0, 0, 0, 0.2) light, 0.4 dark,
`0 1px 2px`) and the board's `--shadow-lifted` (a lifted row: `0 10px 24px`, oklch(0 0 0 / 0.14) light, rgba(0, 0, 0,
0.5) dark). `--count-pill-tint` is the pill's own colour at 8% (rgba(250, 95, 1, 0.08) light, rgba(250, 140, 88, 0.08)
dark) and `--count-pill-edge` the alias `var(--count-pill-ink)`. `--tooltip-surface` becomes `var(--popover-surface)`. `--switch-knob` becomes the
alias `var(--bg)` in both blocks (the graphite switch's knob, section 3) and leaves `SAME_IN_BOTH_THEMES_TOKENS` of
`ThemeTokens.spec.ts` in the same commit. A new `--choice-checked-tint` is the checked runner card's fill (section 3):
`transparent` in light, where the light card draws no fill today, and the mapping's rgba(250, 140, 88, 0.08) in dark.

The board's dark tokens, regreyed or checked: each `--epic-N-tint` becomes its slot's fill at 16% over the new
`--surface` (#393f4e, #413c4e, #4c3b46, #4a4433, #3e4347, #46403b; luminance 0.050 to 0.058, above the step's 0.028,
where the old #1c2742 to #33291f, at 0.019 to 0.026, sat below it and read as holes); each `--epic-N-ink` on its tint
stays above 6.4:1 (the existing `BOARD_TEXT_PAIRS` entries, re-measured). `--comment-selection-tint` #5a2911 (0.038,
above the step) and `--bar-building` #ed9e2f (a bar, no blue-grey) are checked and kept.

`--surface-raised` stays an alias of the wash; `--raised` is the dialog's ground. Both names exist because the larger
views' `--surface-raised` is read by its own name; the library's README says which is which.

## 3. The class rules and the parts that draw them

Each rule of the mapping's second table, the part that carries it, and who builds it. A rule on a library part is
1.H's, in the part's own stylesheet; a rule on a board part names the package whose screen draws it, which reads the
tokens 1.H adds.

| The mapping's rule | The part, and its rule | Built by |
| --- | --- | --- |
| `.scrim` rgba(0,0,0,.42) | `Dialog`'s backdrop reads `--overlay`; its dark value changes | 1.H (library tokens) |
| `.dialog`, `.alert`: `--raised`, the shadow with its ring | `Dialog` reads `--raised` and `--shadow-modal`, in every use, the confirming alert too | 1.H (library) |
| `.dialog-foot`, `.alert-foot`: `--surface` | `Dialog`'s foot reads `--surface`: one step down from the dialog in dark, the same white in light | 1.H (library) |
| Dialog fields: `--surface`, `--ink` | `TextField` and `ChipListField` already read `--surface`; on `--raised` they read as wells | nothing to change |
| `.choice[checked]`: border and inset 1px ring | `ChoiceOption`, card variant, checked: border and inset 1px ring `--selection-ring` (E2: `--signal`, not the soft orange), no fill. A card of `tone="question"` keeps its own chosen tint and edge (`--decision-fill`, `--decision-edge`): it answers what waits on User, not a setting, and its more specific rule wins | 1.H (library) |
| Popovers: `--overlay`, 1px `--line-strong`, the menu shadow | `Popover`, `Menu`, `Tooltip` and the new `Toggletip` read `--popover-surface`, `--line-strong` and `--shadow-menu` | 1.H (library) |
| Failure texts: `--err-ink` | Every refusal and failure text already reads `--err-ink` (tone rows, `FailedAction`, the board's refusals); only the value changes | 1.H (library tokens) |
| `.hookbox.returned`: a 2px crimson ring | The row (`PipelineRow`, `ring="returned"`): a 2px `--selection-ring`, the orange of [61], as [163] (C3) settles; the mapping's crimson ring is superseded | 1.H draws it; 4.G drives it |
| `.code-snapshot input`: graphite | `Checkbox` reads `--ink` for its checked box, not `--button`. The mapping names this rule for dark and for the code snapshot only; the light change and the change on every screen are a reading (`run-readings.md`, 1.H), not the mapping and not [98], which names the switch | 1.H (library) |
| `.document-editor-*[data-state="answering"]` | The markdown editor's comment chip: ink, `--ink-4` edge, `--wash` quote, solid `--ink-4` underline; no new token | 6.F, 2.H (the editors) |
| `.gate-cell-absent`: `--ink-4` | The Gates panel's "not placed" dash | 6.F |
| `.switch` on: track `--ink`, knob `--bg` | `Switch`, in both themes [98]; off: track `--ink-disabled` (spec: "A row of the pipeline") | 1.H (library) |
| `.switch::after` shadow | `Switch`'s knob reads `--shadow-knob` | 1.H (library) |
| `.kbd`: `--raised`, 1px `--line-strong`, `--ink-muted` | The help panel's key cap, a board class | 1.I |
| `.runner[checked]`: soft orange fill | `ChoiceOption`, card variant, checked, with the new `chosenLook="filled"` that only runner cards set: `--choice-checked-tint` under the `--selection-ring`, the mapping's value in dark | 1.H (library) |
| The pressed segment (spec: "The editor bar", [163] E2) | `SegmentedControl` (tray and separated) and `Menu`'s segment trigger: the pressed segment takes an inset 2px `--selection-ring`, weight 600 and ink text; the separated one drops its `--link` text and `--link-tint` fill (selection takes `--signal`, not the link token, [61]) | 1.H (library) |
| `.hookbox.lifted`: `--raised`, a lifting shadow | `PipelineRow` with `lifted`: `--raised` ground and `--shadow-lifted` | 1.H draws it; 4.G drives it |
| `.g :focus-visible`: 2px `--link`, offset 2px | The library's `base.css` already draws it in both themes | nothing to change |
| `.version-strip`: `--lane-bg`, `--line-strong`, ink, `--link` | The neutral strip of an earlier version | 1.I |
| `.html-frame`: #fff | The HTML artifact's frame: a board token `--artifact-frame-ground`, #ffffff set once, added by the package that builds the frame | 2.H |

## 4. The phase tokens

In the board's `tokens.css`, read by `PhaseArea` (section 5) from `pipeline.css`, never by an inline style. The bar is
4px beside the phase's name; the wash lies over the area's `--lane-bg`. The Ticket phase is graphite and has no wash
[60].

| Token | Light | Dark |
| --- | --- | --- |
| `--phase-ticket-bar` | `var(--ink-4)` | the same alias |
| `--phase-build-bar` | `var(--signal)` | the same alias |
| `--phase-review-bar` | #007d8d, as drawn [98] | #29b9c7 |
| `--phase-merge-bar` | `var(--tone-success)` | the same alias (#72d699) |
| `--phase-build-wash` | rgba(250, 95, 3, 0.05) (#FA5F030D) | rgba(250, 95, 1, 0.06) |
| `--phase-review-wash` | rgba(34, 150, 167, 0.05) (#2296A70D) | rgba(41, 185, 199, 0.08) |
| `--phase-merge-wash` | rgba(26, 162, 78, 0.05) (#1AA24E0D) | rgba(114, 214, 153, 0.08) |

The board's `--phase-ticket` (#fb9d59, dark #feb073) is removed. Today's phase dot and ring in `pipeline.css` read
`--phase-ticket-bar` until 1.I replaces the old flow; so the Ticket dot turns graphite at once, which is the decided
look.

## 5. The shared parts

The nine parts of the handoff's 1.H Goal: seven from spec: "Shared parts" (the row, Details, the dialog, the list
control, Delivers, the network control, When it says no), the side panel from spec: "The side panels", and the phase
area from [60]. The two other shared parts of the spec, the editor bar and the agent's panel, are 6.F's and 8.E's;
1.H builds no part of them.

| Part | Where | File | Composes | Spec | Story |
| --- | --- | --- | --- | --- | --- |
| A row of the pipeline | board | `parts/PipelineRow.tsx` | `Card`, `Row`, `Text`, `Icon`, Forge's mark (brand), `Tag`, `Switch`, `IconButton` | `PipelineRow.dom.tsx` | none (a board part) |
| Details | board | `parts/RowDetails.tsx` | `IconButton` (the fold), `FactList` (`grid`), `Text mono` chips | `RowDetails.dom.tsx` | none |
| The dialog frame | board | `parts/PipelineDialogFrame.tsx` | `Dialog`, `ActionBar`, `Button`, `TextButton`, `Text` | `PipelineDialogFrame.dom.tsx` | none |
| The list control | board | `parts/ArtifactListControl.tsx` | `Menu`, `MenuItem`, new `MenuGroup`, `IconButton`, `Text` | `ArtifactListControl.dom.tsx` | `MenuGroup` in `Menu.stories.tsx` |
| Delivers | board | `parts/DeliversField.tsx` | `TextField`, `Menu` (Expects), `NumberStepper`, `IconButton`, `TextButton`, `Toggletip` | `DeliversField.dom.tsx` | none |
| The network control | board | `parts/NetworkControl.tsx` | `Switch`, new `ChipListField`, `Text` | `NetworkControl.dom.tsx` | `ChipListField.stories.tsx` |
| When it says no | board | `parts/WhenItSaysNo.tsx` | `ChoiceOption`, `NumberStepper`, `Toggletip`, `Text` | `WhenItSaysNo.dom.tsx` | none |
| The side panel | board, on a library list | `parts/PipelineSidePanel.tsx` | `SidePanel`, `SidePanelHead`, `SidePanelBody`, new `DisclosureList`, `Button`, `Text` | `PipelineSidePanel.dom.tsx` | `DisclosureList.stories.tsx` |
| The phase bar and wash | board | `parts/PhaseArea.tsx` | `View`, `Text` | `PhaseArea.dom.tsx` | none |

Each board part is styled in `pipeline.css` under a class of its own (`board-pipeline-row`, `-row-details`,
`-dialog-frame`, `-list-control`, `-delivers`, `-network`, `-when-it-says-no`, `-side-panel`, `-phase-area`; none
exists today), with its variants as `data-*` attributes. Each holds no state of the screen: what is open, picked or
typed arrives as a prop with its callback, so 1.I's view and 1.J's edit mode drive the same part. Each `.dom.tsx` spec
reads the part's roles, names and states through the DOM (`aria-expanded`, `aria-checked`, `aria-invalid`,
`aria-disabled`, `aria-describedby`, `role="alert"`), never its markup.

### The library's new pieces

Each passes the constitution's scope test (no domain; it only lays out, styles or interacts) and has behaviour of its
own, so each earns its place with one consumer (section 5, "Presets or one-offs"). Each gets its `.css`, its `.dom.tsx`
spec, its story in both themes, and its name in `DesignSystemInterface.ts`.

- **`Toggletip`** (molecule): the filled grey "?" button named by `label` ("About file names"), which opens a `Popover`
  of role `dialog` holding its children; Escape and a press outside close it and return the focus (`Dismissal`).
- **`ChipListField`** (molecule): chips, each with a remove button named by `removeLabel(value)`; an add button
  (`addLabel`, "Add a domain") that turns into a text field in the chip row; Enter adds the value and keeps the field,
  Escape drops it. Props: `label`, `values`, `onAdd`, `onRemove`, `addLabel`, `removeLabel`, `fieldLabel`.
- **`DisclosureList`** (organism): groups under sentence-case headings, each row a button with `aria-expanded`; one row
  open at a time; the open row takes the `--selection-ring` across its whole width and shows its details as a region
  named by the row, its action under the details; a closed row may show an end action. Props: `groups`
  (`{ heading, rows: { id, label, end?, details, action? }[] }[]`), `openRowId`, `onOpenRow`. Data, not config.
- **`MenuGroup`**, a part of `Menu.tsx`: a `role="group"` labelled by its heading; an item it disables is
  `aria-disabled` and described by that heading. `CONSTITUTION.md` section 5 adds it to `Menu.tsx`'s list of parts.
- **Five icons** for `Icon`: `spark` (an agent), `person` (User), `terminal` (a script), `grip` (a drag handle),
  `pencil`. A command Hephaestus runs shows Forge's mark from the brand library's interface.

### The parts' props

The words the specification fixes ("Off", "Details of <name>", "Cancel") are the part's; every name, file name and
sentence of a forge arrives as a prop.

- **`PipelineRow`**: `name`, `kind` (`agent` | `hephaestus` | `person` | `script`, which picks the icon and its hidden
  text "Run by Agent" and so on), `tag?`, `isOff?`, `switchState?` (`{ isOn, onToggle }`, edit mode only),
  `onEdit?` ("Edit <name>"), `details?` (a `RowDetails`), `dragHandle?` (`{ onPointerDown, onKeyDown }`: a 24px
  button "Move <name>", `aria-roledescription="drag handle"`), `ring?` (`selected` | `returned` | `editing` |
  `traced`, each a 2px `--selection-ring`), `lifted?`. The row "Done on main" is a row with `kind` absent: the check,
  no control.
- **`RowDetails`**: `rowName` (with the phase where a name repeats [103]), `isOpen`, `onToggle`, `entries`
  (`{ label, value }[]`, in spec: "Details"'s order, built by the caller). The fold button is "Details of <rowName>"
  with `aria-expanded` and `aria-controls`; the region is named by the row.
- **`PipelineDialogFrame`**: `title`, `subtitle`, `onDismiss` (Close, Cancel and Escape), `removeAction?`
  (`{ label, onPress }`, graphite text, never crimson [61]), `primary` (`{ label, onPress, disabledReason? }`): a
  disabled primary shows its reason before "Cancel" in muted ink, without a full stop, linked by `aria-describedby`.
  The page draws its own primary plain while a dialog is open; that is the screen's, not the frame's.
- **`ArtifactListControl`**: `label`, `entries` (`{ fileName, deliveredBy, signOffNote? }[]`), `onRemove`,
  `menuLabel` ("Add context" | "Choose an artifact"), `before` (`{ fileName, source, state: 'add' | 'added' |
  { movesFrom } }[]`), `after` (`{ fileName, source }[]`), `onPick`, `emptyLine` ("Nothing earlier left to add").
- **`DeliversField`**: `entries` (`{ fileName, expects: 'exactly-one' | 'at-least-one' | 'any-number', atMost?,
  refusal? }[]`), `onChange`, `onAdd` (an empty row; focus moves to its name), `onAddNamed(fileName)` ("Add it": adds
  that row with "Exactly one" and the line goes), `onRemove`, `namedButMissing` (files the instructions name that
  Delivers lacks, each with "Add it"), `listedButUnnamed`. An entry's `refusal` is drawn in place (PD6): the message
  under its row as `role="alert"` in the failure style, the file name outlined in crimson with `aria-invalid` and
  described by the message.
- **`NetworkControl`**: `reachesNetwork`, `domains`, `onToggle`, `onAddDomain`, `onRemoveDomain`, `refusal?`, drawn
  under the chip row as `role="alert"` in the failure style.
- **`WhenItSaysNo`**: `variant` (`hook` | `gate-step`), `choice`, `returnCount`, `onChoose`, `onReturnCount`,
  `unavailableChoices?` (`{ choices: ('returns-the-work' | 'halts-for-you')[], line }`: those choices are disabled and
  the group is described by the line), `returnCountRefusal?`. After the merge the caller passes both choices with the
  spec's line [23]; after the ticket only `returns-the-work`, with the line that it can only halt for User [167].
- **`PipelineSidePanel`**: `title`, `groups`, `openRowId`, `onOpenRow`, as `DisclosureList` takes them, in the
  library's `SidePanel` with its head; `onClose?` and `closeLabel` ("Close the artifacts", the head's ×; absent in
  setup, where the head has no close), and `backAction?` (`{ label, state, onPress }`: setup's quiet button back to the
  agent above the head, "Pipeline agent" with its state).
- **`PhaseArea`**: `phase` (`ticket` | `build` | `review` | `merge`, as `data-phase`), `name`, `nameElement`, `headEnd?`,
  `children`.

## 6. The contrast pairs and the two exceptions

`apps/gaia/architecture/StyleContract.spec.ts` holds every pair below in both themes, from the token values; ratios
here are measured on the values of section 2.

- **Changed:** `--link`, `--ink` and `--ink-muted` on `--link-tint` become "on `--link-tint` over `--surface`" and
  "over `--raised`": the dark tint is see-through, and a pair's last ground must be opaque (`components.md` 4.1).
  `--warn-ink` and `--warn-tint` are aliases of `--link` and `--link-tint`, so these pairs hold them too.
- **New in `TEXT_PAIRS` (`components.md` 4.2), at 4.5:1:** `--ink`, `--ink-muted`, `--ink-4`, `--link`, `--err-ink` on
  `--raised` (dark 10.3, 6.2, 5.7, 5.41, 7.4); `--ink`, `--ink-muted`, `--ink-4`, `--link` on `--wash` over `--raised`
  (dark 8.7, 5.4, 5.0, 4.57); `--ink`, `--ink-muted`, `--ink-4` on `--popover-surface` (dark 8.6, 5.4, 5.0); `--ink`
  and `--ink-muted` on `--wash` over `--popover-surface` (a hovered menu item: dark 7.3, 4.7); `--link`, `--ink`,
  `--ink-muted` on `--link-tint` over `--raised` (dark 4.85, 9.3, 5.7); `--ink` and `--ink-muted` on
  `--choice-checked-tint` over `--raised` (dark 9.1, 5.6); `--err-ink` on `--err-tint` (dark solid, 7.2);
  `--badge-success-ink` on the new success tint (dark 7.3). In light `--raised` and `--popover-surface` equal
  `--surface`, so each light ratio is the one on `--surface`.
- **New in `BOARD_TEXT_PAIRS` (`components.md` 4.3), at 4.5:1:** `--ink-4` and `--link` on each phase wash over
  `--lane-bg` (light from 4.53; dark link from 5.65 on the merge wash at #ff914c, where #ff8136 gave 5.08; `--ink-4`
  from 5.9): the washes are board tokens, which `TEXT_PAIRS` cannot read.
- **The primary button,** white on `--button`, by name: floor 3.3 in light (3.31) and 3.8 in dark (3.86) [171].
- **The count pill,** `--count-pill-ink` on `--count-pill-tint` over `--bg`, over `--surface` and over `--wash` over
  `--bg` (the rail's hovered and current row), by name: in light floors 2.6, 2.6 and 2.4 (2.65 on the page, 2.84 on a
  surface, 2.42 on the rail's row) [98]; 4.5 in dark (6.09, 4.99, 5.18). Over `--wash` over `--surface` (a selected
  table row, the forges table's waiting count) floors 2.5 light and 4.2 dark (2.58, 4.24). The library's `CountBadge` in its
  `warn` tone becomes this pill everywhere it shows what waits on User: the number and edge `--count-pill-ink` on its
  tint, weight 600.
- **The second test** that proves which pairs are under 4.5:1 lists exactly these: the button in both themes, the
  count pill's four grounds in light and its selected table row in dark.
- **The dark link is #ff914c,** not the mapping's #ff7a2e: the link must hold 4.5:1 on every ground it meets. At
  #ff7a2e `--link` on `--wash` over `--surface` (a link on a hovered row) reads 4.35:1; #ff8136 holds that (4.55) but
  not `--wash` over `--raised` (4.11) or `--link-tint` over `--raised` (4.36), the grounds of a hovered row and of a
  warn `Tag` or "Recommended" mark in a dialog. #ff914c, measured along the same hue, is
  the first value that holds all of them (4.57 and 4.85); every ratio the mapping states for the link rises by 0.5 to 1
  (5.7 to 6.7 on `--lane-bg`). It is listed as an argued deviation (section 7). A
  popover holds no link text (its words are under spec: "Help texts"; `Menu`'s items, hints and descriptions are ink
  and muted ink), so `--link` on `--popover-surface` (4.5) and on its wash (3.8) are no pairs; nor is `--ink-4` on a
  popover's wash (4.4), as a menu heading is never hovered.

Not text pairs: the selection ring (`--signal` on `--raised`, 3.86:1, a mark beside its word), the failure diamond and
ring (`--err-fill`), the phase bars, the switch, the disabled ink.

## 7. The documents 1.H changes

- **`apps/gaia/docs/design/components.md`:** section 2.4 takes the table of section 2, and with it the new tokens; a new
  section on the phase tokens (section 4) as the guidelines' "section 0.1" asks [98], [163]; principle 1 gains the
  change of FC2: selection takes `--signal`, link text keeps `--link` [61]; the switch is graphite [98] and the
  checkbox graphite by a reading (`run-readings.md`, 1.H); section 4.2 takes the library pairs and the two named
  exceptions of section 6, section 4.3 its board pairs.
- **`apps/gaia/docs/design/pipeline.md`, "Deviations":** the line on selection says the hook a refused move returned
  to takes the orange ring, not the crimson one [163] (C3); the count pill's line names its tokens and the 8% tint; new
  lines for the dark link at #ff914c, the dark primary button at 3.86:1 [171], and the dark runner fill kept at the
  mapping's value under the `--signal` ring, with no fill on a plain checked choice. That its "Open, for the owner"
  point 6 is settled by [163] and [171] is not 1.H's section: it goes as a line in `lines/1-H-unowned.md`.
- **The library's `README.md`** ("Theming") names `--raised`, `--popover-surface`, `--selection-ring` and the count
  pill tokens; `CONSTITUTION.md` section 5 names `MenuGroup` among `Menu.tsx`'s parts.
- **`apps/gaia/docs/design/dark-mapping.md`** is the artboards' record and stays as written; `components.md` is the
  statement Gaia keeps.

## 8. What every other screen sees

Every screen of Gaia changes in dark: neutral greys in place of the blue-greys, a brighter link, the new success and
failure tones, lighter dialogs and popovers. In both themes the switch and the checkbox turn graphite, a selected card
choice and a pressed segment take the `--signal` ring (section 3), and the warn `CountBadge` reads the count pill. Gaia's own
`apps/gaia/page/styles/tokens.css` (its mark) and the brand library's tokens are not 1.H's: their marks are no text
pairs, and if the by-eye pass finds a mark that no longer stands off the new greys, 1.H writes the line to
`lines/1-H-unowned.md`. The painted screens of `Screens.visual.spec.ts` are 1.I's file; 1.H paints nothing new and
records nothing.

## 9. The lines 1.H hands

- **To 1.G, for rule 10 of `.claude/rules/gaia.md`** (`lines/1-H-to-1-G.md`), replacing "and 3:1 on the primary
  button, the one exception, which the owner accepts":
  "and two argued exceptions, each held by name at a floor per theme: white on the primary button (3.31:1 light,
  3.86:1 dark), and the count pill's orange number on its tint (light 2.65:1 on the page, 2.42:1 on the rail's
  hovered row; dark holds 4.5:1)."
- **To the owner of the rest of `apps/gaia/docs/design/pipeline.md`** (`lines/1-H-unowned.md`, proposed owner 9.B,
  which corrects that document, as 0.E's lines propose): "Open, for the owner" point 6 is settled by [163] and [171].
- **To 1.I and 1.J** (`lines/1-H-to-1-I.md`): the parts and their props of section 5, the phase tokens, and that
  `pipeline.css` passes at S1-H with the parts' classes in it.

## 10. The build, in green commits

1. The library's tokens: the dark block, the new tokens and aliases (with `--switch-knob` and its list entry), the
   regreyed literals; `ThemeTokens.spec.ts` green. `StyleContract.spec.ts`: the changed and new pairs and the two named exceptions, in the same commit, so the
   contract never runs on a theme it does not check.
2. The library's parts: `Switch`, `Checkbox`, `ChoiceOption`, `SegmentedControl`, `Dialog`, `Popover`, `Menu` (its
   segment trigger too), `Tooltip`, `CountBadge` read the new tokens; the four new pieces and the five icons, each with its spec and story; the interface file.
3. The board's tokens: the phase tokens, `--shadow-lifted`, `--hatch-live`, the epic tints; `--phase-ticket` out, its
   readers moved; `BOARD_TEXT_PAIRS` takes the phase-wash pairs.
4. The nine board parts in `parts/`, with their `.dom.tsx` specs and their classes in `pipeline.css`.
5. The documents of section 7 and the lines of section 9.

`bun run verify:gaia` at the root is green at the end, and `bun run typecheck` and `bun run lint` at every commit.

## Review

The first review round (findings 1.H-N0-1 to 1.H-N0-11 and 1.H-N1-1 to 1.H-N1-9), each verified against the decisions,
the specification and the code, and answered.

- **N0-1, `WhenItSaysNo` cannot draw [167]. Right.** After the ticket a blocking hook can only halt for User; one flag
  for after the merge cannot disable "Returns the work" alone. Fixed: `isAfterMerge` gives way to
  `unavailableChoices` with its describing line (section 5); [167] is in the decision list.
- **N0-2, `DeliversField` has no refusal and no "Add it". Right.** PD6 draws a refused file name in place, and "Add it"
  adds the named row with "Exactly one". Fixed: `entries[].refusal` (`role="alert"`, `aria-invalid`, described by the
  message) and `onAddNamed(fileName)`.
- **N0-3, `PipelineSidePanel` has no head. Right.** The library's `SidePanel` with `SidePanelHead` (the ×) exists, and
  composition comes first. Fixed: the part composes `SidePanel`, `SidePanelHead` and `SidePanelBody` around
  `DisclosureList`, with `onClose?`, `closeLabel` and setup's `backAction?`.
- **N0-4 and N1-7 (its runner half), the checked fill. Right.** E2 moved the rings only; the mapping fills the runner
  alone, with rgba(250, 140, 88, 0.08). Fixed: a plain checked card takes the ring and no fill; runner cards set
  `chosenLook="filled"`, which reads the new `--choice-checked-tint` (the mapping's value in dark, none in light, a
  reading); the Deviations line names it.
- **N0-5 and N1-4, link text on the translucent grounds of a dialog. Right.** Re-measured: #ff8136 reads 4.11 on
  `--wash` over `--raised` and 4.36 on `--link-tint` over `--raised`, and the warn `Tag` (`ToolListDialog`'s "missing")
  and "Recommended" put it there. Fixed: the dark link becomes #ff914c (4.57, 4.85), and the pairs on `--wash` over
  `--raised`, on `--link-tint` over `--raised` and on `--wash` over `--popover-surface` are added. The warn tokens are
  aliases of the link's, so no separate board pair is needed. On a popover no link text sits (checked in `Menu.css`), so
  those link pairs stay out, said in section 6; `--ink-4` on a popover's wash (4.4) is no pair either, as the menu
  heading is never hovered.
- **N0-6 and N1-3, "Open, for the owner" is not 1.H's. Right.** Fixed: section 7 leaves it, and the change goes as a line
  in `lines/1-H-unowned.md` (section 9), proposed owner 9.B.
- **N0-7, the graphite checkbox credited to [98]. Right.** [98] names the switch; the mapping's rule is dark and the code
  snapshot only. Fixed: sections 3 and 7 cite the reading in `run-readings.md`, which says the light change and the
  change on every screen are the run's.
- **N0-8 and N1-7 (its segment half), the pressed segment. Right.** Fixed: a section 3 row and section 10 step 2 for
  `SegmentedControl` and `Menu`'s segment trigger, with the inset 2px `--selection-ring`; the separated segment drops
  its link colours, as selection takes `--signal`, not the link token [61]. N1-7's question on question-tone cards:
  they keep their own chosen tint and edge, stated in section 3 (a reading).
- **N0-9 and N1-9, the dark floor on the phase washes. Right.** #ff8136 on the merge wash is 5.08, not 5.26. The link
  is now #ff914c, which reads 5.65 there; section 6 gives both figures.
- **N0-10, the board's dark epic tints. Right.** They sat below the new step's luminance. Fixed: section 2 regreys them
  to each fill at 16% over `--surface`, with their ink pairs re-measured (6.5 to 6.9), and records
  `--comment-selection-tint` and `--bar-building` as checked and kept.
- **N0-11, where the nine parts come from. Right.** Fixed: section 5 names the handoff's 1.H Goal, the seven from
  spec: "Shared parts", the side panel and the phase area, and the editor bar and the agent's panel as 6.F's and 8.E's.
- **N1-1, the note and its readings were not in the run folder. Right.** They were drafts in a scratch folder. Fixed:
  the note is here and run-readings.md has its 1.H section, committed before any code.
- **N1-2, the phase-wash pairs in `TEXT_PAIRS`. Right.** They read board tokens, which `LINKED_TOKENS_TEXT` lacks.
  Fixed: they go into `BOARD_TEXT_PAIRS` and `components.md` 4.3.
- **N1-5, the warn `CountBadge` on the rail's row. Right.** On the rail's hovered and current row (`--wash` over `--bg`)
  the light pill reads 2.42. Fixed: that ground joins the named exception at a light floor of 2.4 (dark 5.18), in
  section 6 and in the line to 1.G. The rail keeps its row: [98] accepted the pill's orange number on the page, and
  the wash under it is 5%.
- **N1-6, rule 10 and the board's stylesheets. Right.** Rule 10 names Gaia's `tokens.css` only, and the board's
  `--flint-eye` redefines a library token. Fixed: section 1 says so and leaves `--flint-eye` as it is.
- **N1-8, `--switch-knob`. Right.** Fixed: it becomes the alias `var(--bg)` and leaves `SAME_IN_BOTH_THEMES_TOKENS` in
  the same commit (sections 2 and 10).

