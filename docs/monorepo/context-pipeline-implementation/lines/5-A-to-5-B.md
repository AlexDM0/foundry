# Lines from 5.A to 5.B

Paths are from `apps/forge/`. 5.A built the approvals in the record and the draft (decisions [23], [51], [66], [67], [96],
[102], [127], [128], [130], [131], [137], [153], [156], [163], [167], [174], [180]); the rule file's sentences are 5.A's
own and are in `.claude/rules/forge.md` already.

1. **The lists' types** (`src/domain/tracker-model/@types/Pipeline.ts`). `ApprovalLists<Entry>` holds `mustSignOff`,
   `alsoSee` and `showMe` (`'what-changed-since-signed-off' | 'the-whole-artifact'`). An approval step's entries are
   `StepApprovalEntry` (`delivered-file`, `constitution`); a hook done by User's are `ApprovalEntry`, which adds
   `the-code`. `TicketPhase.specApproval`, `planApproval` and `ticketApproval` are `SwitchableApprovalStep`;
   `MergePhase.codeApproval` is `CodeApprovalStep`. Approve the code's fixed rows, "The code of the ticket" and "Notes of
   earlier reviews", are stored by no list: the flow adds them itself. `RunPositionsUtil.positionsOfRoute` gives each
   row's `signsOff` with the code first on Approve the code, which the flow may read as the files an approval waits for.
2. **The reader of a version's lists for a ticket.** A ticket reads its lists from its own version [176]: take the
   version the ticket's record names (as `HookPointMoves` reads `pipelineVersion`) and read
   `RunPositionsUtil.approvalStepOf(version.definition, stepKey)` for a step, or the `SignOffHook` of its hook point by
   `PipelineDefinitionUtil.placedHookAtAHookPointOf(definition, hookId)`. A `delivered-file` entry may hold `*`; match it
   against the record's files with `DeliversMatchingUtil.patternMatches`, as `HookRunUtil.readsVersionOf` does. An
   entry nothing on the ticket's route delivers, or whose deliverer is off, is dormant and asks nothing [174].
3. **The threshold's reader.** `definition.mergePhase.codeApproval.askedAgainAfterMergeThresholdLines`, a whole number of
   at least 1 that starts at `DEFAULT_RE_REVIEW_THRESHOLD_LINES`; no other approval has it. 5.G reads it.
4. **`SignOffHook`** (`workDoneBy: 'you'`): `hookId`, `name`, the two lists and `showMe`, and no bound, network or "When
   it says no". `Hook` stays the hooks whose work runs as a job (agent, script), and `HookAtAHookPoint` is what a hook
   point holds; `PipelineDefinitionUtil.placedHookOf` answers only a hook whose work runs, so `HookPointMoves.enteredHookOf`
   and `HookRuns.nextHookOf` give `null` for a hook done by User. It stands at every hook point but after the merge,
   where it is refused `blocks-after-the-merge` at `.workDoneBy` [23], [180]. Today a ticket at such a hook waits there: it never
   passes (no job runs it, `HookPointStateUtil.hooksHavePassed` is false) and nothing is launched. Make it halt the ticket
   for User and pass on its sign-offs [51], [180], and count it in `hooksPassedOf`; its sign-off is the progress's at a
   hook done by User [180].
5. **`kept-by-forge` entries.** `ContextEntry` gains `{ kind: 'kept-by-forge'; file: 'meta.json' | 'code-approval-notes' }`
   (`FILE_NAME_OF_KEPT_BY_FORGE_FILE` names them). `HookRunUtil.readsVersionOf` counts only `delivered-file` entries, so
   a hook that names `meta.json` never runs again because the file grew [135]; check it with a spec. A run's launch
   should hand `meta.json` through `readFilesForRun`'s `keptByForge` (5.H) and the notes once they exist; `Board.ts`'s
   `filesReadByHookOf` and `HookRunUtil.readEntriesOf` skip such an entry today.
6. **The reading rule `if-person-approved`.** It stays in `DocumentReadingRule` (`Pipeline.ts`), in
   `DEFAULT_DOCUMENTS_OF_ROLE` and in `PipelineFile.ts`'s `DOCUMENT_READING_RULES` until 9.A. Once 5.D no longer reads it,
   make nothing offer or read it: `PipelineFile.ts` and `PipelineDefaults.ts` are yours after 5.A.
7. **The new edits for `docs/cli.md`** (the row of `pipeline edit`): `save-approval-step` carries, beside `stepKey` and
   `name`, optional `mustSignOff`, `alsoSee`, `showMe` and, on `approve-the-code` only, `askedAgainAfterMergeThresholdLines`;
   an absent one keeps the stored value, and an entry picked into one list that the other list held moves there. A hook
   of `add-hook` and `save-hook` may be `{ name, workDoneBy: "you", mustSignOff, alsoSee, showMe }`, and a hook's
   `context` or `reads` may hold `{ kind: "kept-by-forge", file: "meta.json" | "code-approval-notes" }`. The section on
   `pipeline-versions/<n>.json` and `pipeline-draft.json`: the definition's format is 9.
8. **The new refusals for `docs/reference/refusals.md`** (the row of `pipeline-draft-refused`): `nothing-to-sign-off`
   (at `.mustSignOff`), `constitution-to-sign-off` and `in-both-lists` (at the entry), refused also by a dialog's check;
   `delivery-still-read` (at the approval's entry), refused by the edit that drops the deliverer; and
   `reads-what-nothing-earlier-delivers`, now named for its reader (`readerName`), is also refused at an approval's or a
   hook done by User's entry by `pipeline update`. `moved-after-its-sign-off` reads each approval's own "You must sign
   off" and every hook done by User's before the hook, the code counting against a hook that may change it.
9. **The install.** No installed text names these fields; nothing of the install changes for 5.A.
