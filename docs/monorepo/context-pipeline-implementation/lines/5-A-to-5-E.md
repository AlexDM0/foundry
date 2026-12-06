# Lines from 5.A to 5.E

Paths are from `apps/forge/`. The types are in `src/domain/tracker-model/@types/Pipeline.ts`; `lines/5-A-to-5-B.md`
items 1, 4 and 5 describe them.

1. **The fields to map.** On every approval of the definition (`ticketPhase.specApproval`, `planApproval`,
   `ticketApproval`, `mergePhase.codeApproval`): `mustSignOff`, `alsoSee` (entries `{ kind: 'delivered-file', fileName }`
   or `{ kind: 'constitution' }`) and `showMe` (`'what-changed-since-signed-off' | 'the-whole-artifact'`, starting at
   the first). On `codeApproval` alone: `askedAgainAfterMergeThresholdLines`, a whole number of at least 1 that starts
   at Airlock merge's re-review threshold [130], [163]. Approve the code's fixed rows, "The code of the ticket" and
   "Notes of earlier reviews", are in no list: the contract may name them as constants of the step. No switch of a
   second review exists [128].
2. **A hook done by User**: `{ hookId, name, workDoneBy: 'you', mustSignOff, alsoSee, showMe }`, whose entries may also
   be `{ kind: 'the-code' }` from the build on. **A file forge keeps** in a hook's `context` or `reads`:
   `{ kind: 'kept-by-forge', file: 'meta.json' | 'code-approval-notes' }`, with the source "Kept by forge" and never by
   default [137], [138]; `FILE_NAME_OF_KEPT_BY_FORGE_FILE` (`constants/PipelineDefaults.ts`) gives the names
   `meta.json` and `code-approval-notes-*.md`, and `HOOK_POINTS_THAT_MAY_READ_THE_CODE_APPROVAL_NOTES` where the notes may
   be offered.
3. **The narrowings to take out.** Until the contract carries them, `PipelineRecordMappingUtil.definitionOf` leaves the
   approvals' lists, the threshold, every hook done by User and every `kept-by-forge` entry out (`hookPointsOf`,
   `contextEntriesOf`), and its spec compares against `definitionWithoutTheApprovalsLists`;
   `BoardCommandReadingUtil.oneDraftEditsOf` refuses as malformed an edit that holds a hook done by User or a
   `kept-by-forge` entry (`contractEditOf`), and relays `save-approval-step` with its name alone. Map them and drop the
   narrowings with the spec's helper.
4. **The edits' shapes.** `save-approval-step` `{ stepKey, name, mustSignOff?, alsoSee?, showMe?,
   askedAgainAfterMergeThresholdLines? }`: an absent field keeps the stored value; the threshold on another approval is
   refused `draft-edit-field-not-of-its-step` at `askedAgainAfterMergeThresholdLines`; an entry picked into one list that
   the other list held is moved by forge, so Gaia's dialog may send both lists as they stand (decision [102], PD11).
   `add-hook` and `save-hook` take the hook done by User's fields without `hookId`. The reader is
   `src/adapters/pipeline-setup/DraftEditPayloadSchemas.ts`.
5. **The problems at rows.** An approval's problem names its field under `definition.ticketPhase.<approval>` or
   `definition.mergePhase.codeApproval`: `nothing-to-sign-off` at `.mustSignOff`; `constitution-to-sign-off` at
   `.mustSignOff[<n>]`; `in-both-lists` at `.alsoSee[<n>]` with its `entry`; `under-one` and `not-a-whole-number` at
   `.askedAgainAfterMergeThresholdLines`; `reads-what-nothing-earlier-delivers` (now with `readerName`) and
   `delivery-still-read` (with `fileName` and `readerName`) at `.mustSignOff[<n>]` or `.alsoSee[<n>]`. A hook done by
   User's are under `definition.hookPoints.<hook point>[<n>]`, the same codes, `reads-the-code-before-it-exists` at
   `.mustSignOff[<n>]` or `.alsoSee[<n>]`, and `blocks-after-the-merge` at `.workDoneBy`: a hook done by User is not
   offered after the merge, so its menu has no drop line there. `PipelineDraftRefusalMappingUtil.problemPlaceOf` places an approval's path at
   its step row already; a field under it is the step's field.
