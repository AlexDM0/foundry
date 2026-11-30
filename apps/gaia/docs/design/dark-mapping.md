# Dark mapping

The one mapping for builders of the dark theme. Every dark artboard (`project/colour-P?E-*.dc.html`, 37 files)
computes exactly these values; the last block of each style, "dark shared", is identical in all 37. Ratios are WCAG,
on the grounds named: page #202020, phase area #272727, step #2f2f2f, dialog #363636, popover #424242.

## Tokens

| token | light value | dark value | use |
| --- | --- | --- | --- |
| `--bg` | #f6f6f6 | #202020 | page |
| `--lane` | #efefef | #272727 | phase area; the version strip's ground |
| `--surface` | #fefefe | #2f2f2f | step, card, panel; a field inside a dialog; a dialog's foot |
| `--raised` | (none) | #363636 | dialog, lifted hook, key cap |
| `--overlay` | (none; popovers use --surface) | #424242 | tooltip, toggletip, menus (ink 8.6:1, muted ink 5.4:1) |
| `--ink` | #181818 | #ededed | text (11.4:1 step, 10.3:1 dialog) |
| `--ink-muted` | rgba(24,24,24,.72) | rgba(237,237,237,.72) | quiet text |
| `--ink-4` | rgba(24,24,24,.68) | rgba(237,237,237,.68) | the Gates "not placed" dash (6.2:1 step), the answering underline and edge, Ticket phase |
| `--ink-disabled` | rgba(24,24,24,.45) | rgba(237,237,237,.45) | disabled label, off switch track |
| `--line` / `--line-strong` | rgba(24,24,24,.11) / .2 | rgba(237,237,237,.12) / .22 | rules; field, box and popover borders |
| `--wash` | rgba(24,24,24,.05) | rgba(237,237,237,.06) | hover, changed row, the answering quote |
| `--signal` | #fa5f01 | #fa5f01 | marks: radio dot, current tab, rail and setup-step underline, ping, drop line, Build bar, warning triangle |
| `--soft-signal` | (none) | #fa8c58 | dialog choice ring, runner, setup option and answer, count pill (see E2 below for the other rings) |
| `--button` | #f55a00 | #e15306 | primary fill, white label 3.86:1 (held, E8) |
| `--link` | #c43300 | #ff7a2e | link text (5.2:1 step, 4.7:1 dialog, 5.7:1 lane); the focus ring |
| `--link-tint` / `--accent-edge` | #ffece2 / #ff814c | rgba(250,95,1,.10) / rgba(250,95,1,.6) | `.tag-new`, phase tab, approval edge |
| `--info` / `--info-tint` / `--info-ink` / `--info-edge` | #007d8d / #e0f2f5 / #0e6672 / #7cc3cd | #29b9c7 / #123a40 / #8fe0e8 / #1f7f89 | Review bar and marks |
| `--ok` | #19a24e | #72d699 | Merge bar, finished check (7.5:1 step) |
| `--ok-ink` | #156b37 | #bce7ca | green text, "+" sign (7.3:1 on the ok tint) |
| `--ok-tint` | #e3f5e9 | #38463e | added diff line and word, `.tag-ok` (ink 8.5:1 on it) |
| `--ok-edge` | #86cf9f | #5ea479 | inserted-word underline, `.tag-ok` border (4.5:1 step, 3.3:1 tint) |
| `--err` | #bd004f | #de4670 (held, E9) | failure marks only: diamond, refused ring (3.3:1 step, 3.0:1 dialog); never on the err tint or a popover |
| `--err-ink` | (none; light text uses --err) | #fdb8c4 | every failure and refusal text, `.tag-err`, "−" sign (8.2:1 step, 7.4:1 dialog, 7.2:1 tint; 1.6:1 from --link) |
| `--err-tint` | #fedfe4 | rgba(222,70,112,.14) (held, E6) | failure box, refusal, danger strip, removed diff line, `.tag-err` |
| `--err-edge` | #ef98a8 | rgba(222,70,112,.55) (held, E6) | failure box and tag border |
| `--ticket` | #fb9d59 | var(--ink-4) | unused; Ticket is graphite |
| phase wash Build / Review / Merge | #FA5F030D / #2296A70D / #1AA24E0D | rgba(250,95,1,.06) / rgba(41,185,199,.08) / rgba(114,214,153,.08) | phase areas, from the stylesheet only: no inline style, no `!important` |

## Component rules that differ in dark

| selector or part | rule | why |
| --- | --- | --- |
| `.scrim` | background rgba(0,0,0,.42) | a graphite veil is lighter than the dark page |
| `.dialog`, `.alert` | background var(--raised); box-shadow 0 24px 64px rgba(0,0,0,.45), 0 0 0 1px var(--line) | a raised surface is lighter than what it covers; the ring separates it from the veil |
| `.dialog-foot`, `.alert-foot` | background var(--surface) | the foot steps down from the dialog grey |
| `.dialog` fields (`.input`, `.textarea`, `.chips`) | background var(--surface), color var(--ink) | a field reads as a well in the dialog |
| `.choice[data-checked/aria-checked="true"]` | border and inset 1px ring var(--soft-signal) | the full orange is under 4:1 on the dialog grey |
| `.tt-tip`, `.field-toggletip`, `.storage-toggletip`, `.pipeline-menu`, `.choose-menu`, `.context-menu` | background var(--overlay); border 1px var(--line-strong); box-shadow 0 12px 32px rgba(0,0,0,.5) | one popover look, lighter than a dialog |
| `.tag-err`, `.state-fail b`, `.kcard-fail .kcard-state b`, `.refusal b`, `.update-refusal b`, `.footer-refusal`, `.field-refusal`, failure titles | color var(--err-ink) | --err as text is 3.3:1 on a step |
| `.hookbox.returned` (a refused move) | box-shadow 0 0 0 2px var(--err) | a refusal is drawn in the failure colour, as in light |
| `.code-snapshot input` | accent-color var(--ink) | graphite beside the graphite switch; Chrome draws a dark tick on the light box |
| `.document-editor-*[data-state="answering"]` | ink text, var(--ink-4) edge, var(--wash) quote ground, solid 2px var(--ink-4) underline | answering is a state, not a link: no orange (ink 9.7:1 on the wash) |
| `.gate-cell-absent` | color var(--ink-4) | the "not placed" dash at 6.2:1, above 3:1 |
| `.switch` on | track var(--ink), knob var(--bg) | decided 12.1: the graphite switch inverts |
| `.switch::after`, `.network-row .switch::after` | box-shadow 0 1px 2px rgba(0,0,0,.4) | .2 is invisible on dark grey |
| `.kbd` | background var(--raised), 1px var(--line-strong), var(--ink-muted) | a key cap stands off the panel |
| `.runner[checked]` | background rgba(250,140,88,.08) | soft orange fill under the soft ring |
| `.hookbox.lifted` | background var(--raised), 0 10px 24px rgba(0,0,0,.5) | the dragged hook lifts |
| `.g :focus-visible` | outline 2px var(--link), offset 2px | the dark focus ring (light draws none yet) |
| `.version-strip` | background var(--lane), border var(--line-strong), ink text, --link action | a neutral notice; ink 12.8:1, link 5.7:1 on #272727 |
| `.html-frame` | #fff | the artifact's own page, kept white on purpose |

## Held for the owner

- **E2, the selection ring's orange.** Candidates: `--signal` #fa5f01 (4.3:1 step, 3.9:1 dialog; decision 61 as
  written) or `--soft-signal` #fa8c58 (5.7:1 step, 5.2:1 dialog) for every pressed, selected, expanded, editing,
  traced and lifted ring. Today the view switches, panel buttons, artifact rows, editing, traced and lifted rings are
  --signal; choices, runners and setup options are --soft-signal.
- **E6, the failure tint and edge.** Candidates: the current alpha values rgba(222,70,112,.14) and .55 (kept; the
  box shifts with its ground: #3b252b on the page, #483238 on a step) or opaque #483238 and #8f3c53 (the FOUNDRY 0.3
  values #462028 / #88384b were for the older, darker greys).
- **E8, the primary button.** Candidates: keep `--button` #e15306 (white 3.86:1, the FC15 exception) or #c94a05
  (white 4.7:1, 3.1:1 against the page).
- **E9, `--err`.** Candidates: the tuned #de4670 (kept; 3.3:1 step, 3.0:1 dialog) or FOUNDRY 0.3's #ec4274 (3.6:1 step,
  3.2:1 dialog).
