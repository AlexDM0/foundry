# Lines from 4.F to 4.G

Gaia's paths are from `apps/gaia/`. 4.F took `lines/4-A-to-4-F.md` items 1 to 5; item 6 is below as item 6.

1. **The page types of a hook** are in `page/@types/board/BoardPipelineRecordDocuments.ts`: `BoardHookDocument`
   (`BoardHookFieldsDocument` and its `hookId`, `hook-<n>`), `BoardAgentHookFieldsDocument` (`model`, `effort`, `context`,
   `codeAccess` with `worktree` for "May change the code", `delivers`, `network`, `boundTurns`, `whenItSaysNo`) and
   `BoardScriptHookFieldsDocument` (`command`, `reads`, `codeAccess` `none` or `snapshot`, `delivers`, `network`,
   `boundMinutes`, `secrets`, `whenItSaysNo`), keyed by `workDoneBy`. `whenItSaysNo` is `never-blocks`, `returns-the-work`
   with `atMostTimes`, or `halts-for-you`. A `context` or `reads` entry is `delivered-file` with the exact text of an
   earlier Delivers entry, or `constitution`. `BoardPipelineRecordDefinitionDocument.hookPoints` holds all seven hook
   points (`BoardHookPointNameDocument`, in run order: `after-the-spec-or-ticket-step`, `after-the-plan`,
   `after-the-ticket`, `after-the-build`, `after-the-review`, `after-approve-the-code`, `after-the-merge`), a dormant one's
   list too.
2. **The edits**, each one `pipeline-edit` command: `add-hook` `{ hookPoint, hook }` (appended under the next id),
   `save-hook` `{ hookId, hook }` (the whole hook; its kind of work may change), `move-hook` `{ hookId, toHookPoint }`
   (placed last there) and `remove-hook` `{ hookId }`. A drop line for a move can ask `pipeline-edit-check` with
   `move-hook`: it runs forge's placement and sign-off checks and stores nothing. A change's `rows` name a hook as
   `{ kind: 'hook', hookId }`, and its `editKinds` the four kinds.
3. **A refusal's row.** A refused hook edit answers `pipeline-draft-refused` with `draftRefusalPlace` at
   `{ kind: 'hook', hookId }` and the field: `secrets`, `codeAccess`, `whenItSaysNo`, `boundTurns`, `context[<n>]`,
   `reads[<n>]`, `delivers[<n>]`, or `null` for the hook itself (`moved-after-its-sign-off`, `has-no-instructions`,
   `instructions-unreadable`). An edit of an id the draft does not hold (`names-no-hook`) is at that id's row with no
   field; the row is the id of the hook in the edited draft, so an `add-hook` refused names the id forge would have
   issued. The sentence is forge's, in the refusal's `text`.
4. **What a dialog offers, from forge.** The board's `pipeline.record.hookRules` (`BoardHookRulesDocument`):
   `newAgentHook` and `newScriptHook`, a new hook's fields but its name (Sonnet, Medium, 20 turns; one minute);
   `returnCount`, the count "When it says no" shows while it reads "Never blocks" and a new "Returns the work" starts at
   (2); and `offersAtHookPoint`, per hook point whether a new hook there may read the code (`readsTheCode`), change it
   (`changesTheCode`, only after the build and after the review), return the work (`returnsTheWork`, not after the
   ticket nor after the merge) and halt for User (`haltsForYou`, not after the merge). Forge judges each with its own
   placement rules; Gaia keeps no copy. The offers judge a hook with no secret: a script hook that names a secret and
   reads the code is refused at its `secrets` field (`secret-beside-code`), which the dialog shows in place.
5. **An agent hook's instructions** are `forge/agents/<hookId>.md` on the main line. "Update pipeline" refuses an agent
   hook whose file is not there (`has-no-instructions`, or `instructions-unreadable`), at the hook's row. Gaia's relay
   passes no `secrets` of an agent hook on, and the page types hold none.
6. **A clash of a hook's Delivers with a later step** is refused at the step's own entry
   (`definition.buildPhase.builder.delivers[<n>]`, place `{ kind: 'step', stepKey: 'builder' }`, `delivers[<n>]`), named as
   delivered by the hook: a hook's dialog sees it only through "Update pipeline" or the step's row.
7. **Fixtures.** `page/board/testing/HookRulesFixture.ts` (new) holds `EXAMPLE_HOOK_RULES`, the rules forge 6.2 serves,
   and `NO_HOOKS_AT_ANY_HOOK_POINT`. 4.F changed `page/board/testing/PipelineFixture.ts` (the record's definition takes
   `hookPoints`, each record its `hookRules`) and `BoardStateFixture.ts` (one `hookRules`) only so the page typechecks;
   4.G takes both and adds the fixture's hooks.
8. **The recorded forge.** `hephaestus-fetch-pipeline-draft` holds a script hook added after the build
   (`pipeline-draft-hook-added`, its draft and the command) and one refused at its row (`pipeline-draft-hook-refused`,
   `hook-2`, `codeAccess`), read through `src/adapters/forge-api/testing/PipelineRecordRecordings.ts`.
