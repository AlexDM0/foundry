# Lines from 5.E to 5.F

Gaia's paths are from `apps/gaia/`. The page types are in `page/@types/board/BoardPipelineRecordDocuments.ts`; Gaia 4.12 relays
forge 6.4.

1. **The page types of an approval.** Every approval of a definition (`ticketPhase.specApproval`, `planApproval`,
   `ticketApproval`, `mergePhase.codeApproval`) carries `mustSignOff` and `alsoSee`, each a list of
   `BoardApprovalEntryDocument` (`{ kind: 'delivered-file', fileName }` with the exact text of an earlier Delivers entry, or
   `{ kind: 'constitution' }`), and `showMe` (`BoardShowMeDocument`, `what-changed-since-signed-off` or
   `the-whole-artifact`). `codeApproval` is a `BoardCodeApprovalStepDocument` with `askedAgainAfterMergeThresholdLines`, a
   whole number of at least 1 that starts at 750. Approve the code's fixed rows, "The code of the ticket" in "You must sign
   off" and "Notes of earlier reviews" in "You also see", are in no list: the page draws them itself, and its "You must
   sign off" may hold no file. No switch of a second review exists.
2. **A hook done by User** is `BoardSignOffHookFieldsDocument`: `{ name, workDoneBy: 'you', mustSignOff, alsoSee, showMe }`,
   whose entries (`BoardSignOffHookEntryDocument`) may also be `{ kind: 'the-code' }`. It has no bound, network or "When it
   says no". `hookRules.newSignOffHook` holds a new one's fields but its name: both lists empty, `showMe` on its first choice.
3. **The menus' entries.** A hook's Context or Reads entry may be `{ kind: 'kept-by-forge', file }`
   (`BoardKeptByForgeFileDocument`, `meta.json` or `code-approval-notes`, the files `code-approval-notes-<N>.md`), with the
   source "Kept by forge" and never in a list by default. `hookRules.offersAtHookPoint[<hook point>]` says what a menu there
   ends with, in order: `keptByForgeFiles` is `['meta.json']` at every hook point and `['meta.json', 'code-approval-notes']`
   after Approve the code and after the merge. A step's and an approval's menus offer neither. The same offers say whether
   a hook done by User may stand at the hook point (`doneByYou`, false after the merge, so its drop line is not offered
   there) and whether its lists may name the code (`signsOffTheCode`, from the build on).
4. **The edits.** `save-approval-step` is `{ kind, stepKey, name, mustSignOff, alsoSee, showMe,
   askedAgainAfterMergeThresholdLines }`, where each of the last four is `null` to keep the stored value; the threshold only
   on `approve-the-code`. An entry picked into one list that the other list held is moved there by forge, so the dialog may
   send both lists as they stand. `add-hook` and `save-hook` take a hook done by User's fields as they take any hook's.
5. **A refusal's row.** A refused approval edit answers with `draftRefusalPlace` at its step's row (`{ kind: 'step', stepKey
   }`) and the field `mustSignOff` (`nothing-to-sign-off`), `mustSignOff[<n>]` or `alsoSee[<n>]` (`constitution-to-sign-off`,
   `in-both-lists`, `delivery-still-read`) or `askedAgainAfterMergeThresholdLines` (`under-one`, `not-a-whole-number`,
   `draft-edit-field-not-of-its-step`). A hook done by User's is at the hook's row, at `mustSignOff[<n>]` or `alsoSee[<n>]`
   (`reads-the-code-before-it-exists`), or at `workDoneBy` (`blocks-after-the-merge`). A `delivery-still-read` raised by a
   move or save of a hook has no row (`lines/5-E-unowned.md` item 2): show it with the draft's other refusals.
6. **The page files 5.E changed so the page compiles** (`lines/5-E-unowned.md` item 1): a hook done by User reads as a row of
   the kind `person` with no tag and the one detail "Work done by: You" (`ViewModeModel.ts`), is left out of the Artifacts
   panel's rows and the hook dialog's deliverers, and opens the hook dialog as a new agent hook would; a `kept-by-forge`
   entry reads as its file name with the source "Kept by forge". Each is the smallest change that compiles, for 5.F to
   replace with PD25 and the menus.
7. **Two gaps the smallest changes of item 6 leave** (review 5.E-D2). `HookPointModel.hookFitsOffers` judges a hook done by
   User by `doneByYou` alone, so a drag of one whose lists name the code offers the drop line before the build, where forge
   refuses it at `mustSignOff[<n>]`: read `signsOffTheCode` too when a list holds `{ kind: 'the-code' }`. And
   `HookDialogModel.formOf` opens a hook done by User as a new agent hook, so its Save sends the hook as an agent's and
   forge replaces the person's lists: until PD25 is built, open it in its own dialog or not at all.
