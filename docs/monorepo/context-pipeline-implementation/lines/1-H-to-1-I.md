# Lines from 1.H to 1.I (and 1.J, which builds on the same parts)

1. **The shared parts** are in `apps/gaia/page/board/views/pipeline/parts/`, each with its `.dom.tsx` spec. Each holds no state of the
   screen: what is open, picked or typed arrives as a prop with its callback. The words the specification fixes are the part's; every
   name, file name and sentence of a forge arrives as a prop.
   - `PhaseArea`: `phase` (`ticket` | `build` | `review` | `merge`, on `data-phase`), `name`, `nameElement`, `headEnd?`, `children`. A
     region named by the phase.
   - `PipelineRow`: `name`, `kind?` (`agent` | `hephaestus` | `person` | `script`; absent is "Done on main", which takes no
     `switchState`, `onEdit` or `dragHandle`: the props are a union that refuses them), `tag?`, `isOff?`,
     `switchState?` (`{ isOn, onToggle, accessibleName? }`, edit mode), `onEdit?` ("Edit <name>"; none while off), `details?` (a
     `RowDetails`, drawn inside the row), `dragHandle?` (`{ onPointerDown, onKeyDown }`, "Move <name>"), `ring?` (`selected` |
     `returned` | `editing` | `traced`, each the 2px `--selection-ring`), `lifted?` (`--raised` and `--shadow-lifted`).
   - `RowDetails`: `rowName` (with the phase where a name repeats), `isOpen`, `onToggle`, `entries` (`{ label, value }[]`, in the
     order of the specification's "Details", built by the caller; chips are the caller's `value` nodes).
   - `PipelineDialogFrame`: `title`, `subtitle`, `isOpen`, `onDismiss` (Close, Cancel and Esc), `removeAction?` (`{ label, onPress }`,
     graphite), `primary` (`{ label, onPress, disabledReason? }`; the reason stands before "Cancel" and describes the primary),
     `width?`, `children`. Drawing the page's own primary plain while a dialog is open is the screen's.
   - `ArtifactListControl`: `label`, `entries` (`{ fileName, deliveredBy, signOffNote? }[]`; `signOffNote` is the whole suffix, such
     as " · at least one"), `onRemove(fileName)`, `menuLabel`, `before` (`{ fileName, source, state: 'add' | 'added' | { movesFrom }
     }[]`), `after` (`{ fileName, source }[]`, held back by their group), `onPick(fileName)`, `emptyLine`.
   - `DeliversField`: `entries` (`{ fileName, expects: 'exactly-one' | 'at-least-one' | 'any-number', atMost?, refusal?,
     refusedAtMostText? }[]`),
     `onChange(index, entry)`, `onAdd()` (the caller appends an empty row; the part moves the focus to its name), `onAddNamed(fileName)`,
     `onRemove(index)`, `namedButMissing`, `listedButUnnamed`, `aboutFileNames` (the help text behind "About file names"). "at most"
     hands on a whole number of at least one, or no `atMost` when emptied; any other text comes back through `onChange` as the
     entry's `refusedAtMostText`, drawn as typed under the part's own refusal while `atMost` keeps the last accepted limit. The caller
     stores the entry as handed, and a dialog does not save while any entry carries `refusedAtMostText` (a `disabledReason` on its primary).
   - `NetworkControl`: `reachesNetwork`, `domains`, `onToggle`, `onAddDomain`, `onRemoveDomain`, `refusal?` (an alert that describes
     the domains).
   - `WhenItSaysNo`: `variant` (`hook` | `gate-step`), `choice` (`never-blocks` | `returns-the-work` | `halts-for-you`), `returnCount`,
     `onChoose`, `onReturnCount`, `unavailableChoices?` (`{ choices, line }`), `returnCountRefusal?`, `aboutSayingNo?` (the hook's
     help text behind "About when it says no"). After the merge pass both blocking choices with the specification's line; after the
     ticket only `returns-the-work`, with the line that it can only halt for User.
   - `PipelineSidePanel`: `title`, `groups`, `openRowId`, `onOpenRow` (as the library's `DisclosureList` takes them), `isClosing`,
     `onClosed`, `onClose?` (absent in setup: no ×), `closeLabel`, `backAction?` (`{ label, state, onPress }`).
2. **The library's new pieces** a screen may compose besides: `Toggletip`, `ChipListField`, `DisclosureList`, `MenuGroup` (with
   `holdsBack`), `TextField`'s `invalid`, `describedBy` and `inputRef`, `ChoiceOption`'s `chosenLook="filled"` for a runner card, and
   the icons `spark`, `person`, `terminal`, `grip` and `pencil`.
3. **The phase tokens** are in `apps/gaia/page/styles/board/tokens.css`: `--phase-<phase>-bar` for the four phases and
   `--phase-<phase>-wash` for Build, Review and Merge; `--phase-ticket` is gone, and today's phase dot and ring read
   `--phase-ticket-bar`. `--shadow-lifted` is a lifted row's shadow. Read them from `pipeline.css` only, never inline.
4. **`apps/gaia/page/styles/board/pipeline.css` passes to 1.I at S1-H** with the parts' classes at its end (`board-pipeline-phase-area`,
   `-row`, `-row-details`, `-dialog-frame-*`, `-list-control`, `-delivers`, `-network`, `-when-it-says-no`, `-side-panel*`). The old
   flow's classes above them are 1.I's to replace.
5. The Gaia screens 1.H changes only by tokens (every screen's dark theme, the graphite switch and checkbox, the `--signal` ring on a
   chosen card and a pressed segment, the warn `CountBadge` as the count pill) are not painted again by 1.H: `Screens.visual.spec.ts`
   is 1.I's, and its next paint shows them.
6. **Two class rules of the dark mapping are 1.I's** (`apps/gaia/docs/design/dark-mapping.md`, "Class rules"), the help panel's and
   the earlier version's, both on tokens the library already has:
   - The key cap, today `.board-key-hint kbd` in `apps/gaia/page/styles/board/conversation.css`: `background: var(--raised)` beside
     its 1px `--line-strong` edge and `--ink-muted` text, so a key cap stands off the panel. The help panel's own key caps take the
     same look.
   - The strip of an earlier version (the mapping's `.version-strip`): `--lane-bg` ground, 1px `--line-strong`, ink text and its
     action in `--link` (ink 12.8:1, link above 4.5:1 on it). A neutral notice, never orange.
