# Lines from 9.B to 9.C

Paths are from `apps/forge/` unless they start at the root. 9.C applies what 9.E and 9.A have not already made true.

1. **`docs/cli.md`, the session record's paragraph** (`<data>/artifact-sessions/003.json`): "the documents endpoint
   answers it as unreadable" is untrue from forge 7.0; the artifacts endpoint serves the files of a ticket whose session
   record cannot be read, with an empty session (`lines/5-J-unowned.md` item 2, `stage-5-leftovers.md` item 13).
2. **`docs/cli.md`, "The pipeline agent"** (under "Jobs and sessions"): its first message holds the current step's
   prompt and the setup record's facts only in a setup. Beside a board document (`pipeline document-agent`) the first
   message is the skill's line, then `resources/prompts/PipelineAgentDocumentPrompt.md` with
   `DocumentBesideTheAgentSection.md`, the document's text as labelled data, and no setup facts and no step. The facts
   of a setup also name the next gate id, the next prepare step id and the next hook id (`stage-8-leftovers.md` item 11,
   `lines/8-B-unowned.md` item 2).
3. **`docs/cli.md`, the old sections** that still describe what the run retired: `### <data>/constitution-sources.json`
   (sources are gone, decision 89), the "frontmatter" of a ticket in `ticket network` and `ticket hold` (the ticket's
   state, `<data>/ticket-states/003.json`), "Apply ... stores in `pipeline.json`" in `pipeline billing`, and the row of
   retired client kinds once 9.E and 9.A removed them.
4. **The installed text, merging main** (`stage-5-leftovers.md` item 13): `resources/templates/Reference.md`, "Jobs,
   decisions and incidents", says "With merge approval on, a `bring-up` job resumes the ticket's last worker ... before
   User reviews the code". Word it "Where Merge is "You approve the code", a `bring-up` job, when User asks for it before
   the approval, has the agent that last had the code merge the main line into the branch"; and take the change into
   `cli/adoption/FrozenClaudeInstall.json` with the install recording, raising `INSTALL_VERSION`. No installed text may
   name merging main before User's Merge, `merging-main` or a merge accept.
5. **`.claude/rules/forge.md`, sentences untrue at C9 or after 9.A:**
   - "Names": "`pipelineAgent` as a `pipeline.json` role key". No file stores `pipeline.json` any more (`docs/cli.md`,
     "`<data>/pipeline.json`"); once 9.A removes the old record's shape, the sentence keeps only "`pipeline-agent` as a
     job kind and role".
   - "One reference per fact", the row of `Reference.md`: check that the three `docs/cli.md` sections it names (ticket
     format, ticket moves, exit codes) still are the ones `Reference.md` copies, since the ticket's format is now its
     state file `<data>/ticket-states/003.json` and its files are artifacts.
6. **`.claude/rules/skills.md`** (9.B's, then 9.C's): 9.B made it true at C9 (the rework threshold now reads the
   Re-review step's `thresholdLines`). After 9.A removes the old record, check that `LIFECYCLE_LIMITS` and
   `DISPATCH_PROTOCOL` still give the default with no pipeline, as the sentence says.
