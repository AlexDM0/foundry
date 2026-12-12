# Readings the run built

Where a question of behaviour came up that no decision settles, the package built Claude's recommendation and wrote it
here: the package, the question, the options, the reading built, and why.

## 0.C

- **How the frozen spec is shown not to depend on the passes' timing.** Options: `bun test --rerun-each 20`, as the
  plan says; 20 separate runs of the file. Built: 20 separate runs, all green. Why: under Bun 1.4.2 `--rerun-each` runs
  the file's hooks only in the first round, so every case of a spec on the build job drive fails its reruns, the
  unchanged `HephaestusBuildJob.spec.ts` too (35 of 70 at `--rerun-each 2`).
- **Where the spec reads the ticket's status.** Options: the row in `progress.json`; the ticket file's `status:` line.
  Built: the ticket file's `status:` line, in one function. Why: a draft and an abandoned ticket have no row, and the
  plan asks for one reader that 2.D can move to the board store.
- **What happens while the ticket's status cannot be read.** Options: drop the git calls and records; fail the case;
  hold them for the next point whose status can be read. Built: held for that next point. Why: no call or record is
  lost, so an added one still fails, and a stage that files the request before its status adds no false failure.
- **When a pass "changes nothing".** Built: the pass adds no new distinct git call to the current point, logs no record
  and leaves the status. Why: every pass asks git again, so "no git call" never holds.
- **When `ticket reopen` ends.** Options: one pass after the verb once it settles; the relaunch of the builder. Built:
  at the reopened ticket's next build launch. Why: the relaunched builder keeps moving the board on a flow stage that
  records no second build of a landed branch, so what follows the launch is the fake's, not forge's.
- **When `a pause` pauses.** Built: at the first pass that shows the build job launched, before the pass settles.
  Why: settling first lets the ticket land before the pause, which then holds no move.
- **When the ticket waits for User's merge.** Built: its row is queued with a green tree, not accepted, and no job is on
  the ticket. Why: the board's own check asks git for the branch tree, which would add a call to the capture.
- **`merge update, conflicted`.** The plan expected the ticket to leave the queue and go back to its agent. Today the
  abort leaves the branch as it was, its green still current, so the ticket is queued again in the same point and no
  agent takes it back. Built: the table holds that, as today's behaviour; stage 5 amends it.
- **The reviewer's Acceptance items.** Built: A1 and A2, the items of the ticket body template that `ticket add`
  files, so Customs accepts the reviewer's claims. Why: the reviewer must claim every item of the ticket.
- **The closed `text` fields.** Built, beside the plan's list: `job-ended.cause`, `job-launched.target`,
  `merge-landed.target`, `merge-started.target` and `ticket-held.reason`. Why: each is a code or the main line, never
  free text, in the records the variants log.
- **A git call in the table.** Built: one line, the folder, the arguments (JSON-quoted when not plain), the hook policy
  in brackets, and the standard input and ceiling when set. Why: a failure names the call as the table holds it.
- **A lost git call shown by a mutation.** A changed resolve in `merge update` passed, since the same point asks the
  same calls elsewhere: the table holds distinct calls per point. The planted cases of `FrozenRouteTable.spec.ts` show a
  lost and a changed call failing; the mutations shown live were an added call, a changed closed value, a changed
  status and an added record.

## 0.E

- **The version raise.** Options: raise every endpoint the board's entity keys touched (board, commands, monitor,
  events); raise only the board. Built: forge's system version 6.0, minimum 6.0, and only the board's path, `v5` to `v6`
  from 6.0. Why: the minimum supported rises to 6.0 with the major, so no forge 5 client is served, as forge 5.0 did.
  The commands document loses the optional entity and track keys and the draft edits `within-entity` and
  `within-track`; a 6.0 client sends none of them, and a sent retired edit is refused (Gaia's
  `BoardCommandIngestion.spec.ts` holds it), so the commands keep v3. The monitor's entity keys were add-on keys, and
  the events carry no entity, so these keep their versions as forge 5.0 kept theirs. Gaia supports 6.0 and raises its
  own page contracts as 4.6 did: `gaiaBoard` 4 to 5, `gaiaBoardCommand` 3 to 4, and its system version 4.6 to 4.7.
- **The package version of `forge-contracts`.** Options: leave it at 5.0.0 for 1.F to raise; raise it with the system
  major. Built: 6.0.0, with its entry in `bun.lock`, read as one of the contract's version constants the cut gives 0.E.
  Why: the package's README raises its major with a system major and with a removed type, and 0.E does both; 1.F
  raises no second major for the same unreleased line.
- **A stored `pipeline.json` of version 5 with `entities` or `tracks`.** Options: raise the pipeline version so the
  version alone refuses it; keep the version and refuse by the retired keys. Built: read as `older` and refused with the
  older-pipeline wording, the file left as it was; the pipeline version stays 5. Why: a pipeline of this version
  without those keys is today's pipeline, so a version raise would refuse every board's pipeline for no change.
- **The pipeline setup record.** Options: migrate the record's draft, steps and refusals; refuse the older format.
  Built: `formatVersion` 5; a record of format 4 is refused as an older format and set up again. Why: its draft, steps
  and refusals held entities and tracks, and stored formats are not migrated before 1.0.
- **`log.jsonl` written by a forge with entities.** Options: raise the log's format version; keep the retired kinds
  readable, as the log keeps `refresh`; refuse the retired words with the older-format advice. Built: a record of a
  retired kind (`entity-assigned`, `need-declared`, `stage-started`, `seal-set`, `seal-lifted`, `package-return`,
  `dependent-fix-filed`), a retired decision kind or a retired job outcome makes the log unreadable, and its sentence
  ends with `OLDER_FORMAT_ADVICE`, as any unknown record kind's, decision kind's and job outcome's does; a retired
  field on a kind still logged (`entity`, `stage`, `entitiesToAssign`, a gate run's `track`) is dropped on read. Why: a
  version raise would refuse every board's log, which has no version field to raise; keeping the kinds readable keeps
  their types; and the advice is what decision 139 and conventions section 6 give for an older stored format. A
  dropped field changes no meaning of its record.
- **`progress.json` written by a forge with entities.** Options: raise the file's version; refuse the retired words
  with the older-format advice. Built: a decision of a retired kind or a job outcome `needs-declared`, `refused` or
  `package-return` makes the file unreadable, worded with `OLDER_FORMAT_ADVICE`, as a retired task status and job kind
  already were; the retired keys on rows and jobs (`entity`, `stage`, `needs`, `homeEntity`,
  `dependentsFixedOnTrack`) are kept as unknown keys and written back. Why: a version raise would refuse every board's
  progress file; the file keeps unknown keys by design, and a retired word gets the older-format advice.
- **Drafts, tickets, `start.json`, `airlock-facts.json` and `gate-profiles.json`.** Options: raise each file's version;
  keep the versions and drop or keep the retired keys. Built: they keep their versions; a draft's or ticket's `entity`
  and `crosses` stay as unknown keys, written back byte for byte; `airlock-facts.json` keeps `conflictedFiles` alone; a
  gate profile run stored with `entity` or `track` reads as malformed (`GateProfilesFile.spec.ts` holds both). Why: each
  change only drops keys, and a profile run of an entity names a gate set that no longer exists.
- **A proto-track.** Options: remove the proto kind with its gate set; keep the kind and run the board's gates. Built:
  it stays a track kind and runs the board's gates, as a normal track does; its own gate set, its level of the pipeline
  and the draft edit `within-track` go. A track landing's merged-tree pass is still requeued (`gate-set-changed`) when
  the board's merge gates changed while it ran. Why: decision 139 removes the gate set and keeps tracks; the requeue
  guards the board's set now that the track runs it.
- **A conflict resolution's settlement.** Options: keep reading the kept Airlock facts; read none. Built: it reads no
  kept Airlock facts; an unreadable facts file matters only to the Airlock agent's first message. Why: the kept facts
  carried only what a crossing ticket's stages needed.
- **A draft ticket on a board that has a pipeline.** Options: keep a refusal in its place; offer `ticket-ready` as on a
  board without entities. Built: `ticket-ready` is offered to a draft as soon as it reads ready, as on a board without
  entities before. Why: the only refusal in its way was `ticket-without-entity`.
- **The constitution commit's list of files.** Options: narrow it to `CONSTITUTION.md`; keep the list. Built: the
  commit keeps its list, which now always holds `CONSTITUTION.md` alone; its spec keeps a second file under a neutral
  name. Why: narrowing it to one file is a refactor beyond taking entities out, and the list costs nothing.
- **The fake builder of a scratch board.** Options: keep writing beside its working folder; write in it only. Built: it
  commits a line in its working folder only, its handoff says so. Why: the folders it wrote beside it were the homes
  and whitelisted packages of an entity.
- **The recording of a forge from before system versions.** Options: keep the earlier recording; retake it from a forge
  in this repository's history. Built: `hephaestus-fetch-versions` is retaken with a scratch clone of `202fd249b^`,
  forge's last commit at the repository root, install version 28, before system versions. Why: the clone the earlier
  recording named (code `018612099a0a`) is not in this repository's history.

## 1.B

- **The new format constant's name.** Options: change `PIPELINE_FORMAT_VERSION` to 6 in place; add the new one beside
  it under another name. Built: `PIPELINE_DEFINITION_FORMAT_VERSION` (6) beside today's `PIPELINE_FORMAT_VERSION` (5).
  Why: today's reading of `pipeline.json` and its readers stay until 1.E, and the cut adds beside, never in place.
- **The bridge's file name.** Options: `PipelineBridgeUtil.ts`, as the cut names it; another name. Built:
  `utils/PipelineFromDefinitionUtil.ts`. Why: "Bridge" is a retired component name, and
  `architecture/ComponentNames.spec.ts` refuses it in any file of forge.
- **A repeated name through the bridge.** Options: hand today's readers the repeated name; refuse the definition;
  give a later holder of a name its id beside it. Built: the later gate or prepare step is named `<name> (<id>)` in
  today's `Pipeline`, prepare steps first, one name space for both. Why: today's readers find a gate by its name, so a
  repeat would run the wrong gate, and a refusal would refuse a definition the new record allows and 1.D's dialogs may
  write ([103]). Costs, until 1.E moves each reader to `GateId`: a reader that shows, logs or keys a gate profile by
  the bridged name shows the id, against [103]'s "Lint check, Build", which Gaia's new screens (1.F) follow from the
  record's own names; and a green stamped through the bridge on such a board goes stale once when its reader moves to
  `PipelineDefinitionUtil.phaseHashOf`, which hashes the raw name (pinned in `PipelineDefinitionUtil.spec.ts`).
- **The ticket step's model and effort.** Options: hand them to `agents.productOwner`; hand them to no role. Built: no
  role; the default is the product owner's launch default, tied to it by a spec. Why: in stage 1 no job runs the
  Ticket step's agent: the product owner writes a single ticket, and it runs on forge's fixed model and effort [179],
  which handing it the Ticket step's pair would break. The Ticket step is not the product owner: it is one of the six
  agents of [142], configured as [91] says once a stage runs it as its own job. Until then the Ticket step's model and
  effort are stored and validated but run nothing, so no dialog of stage 1 offers them (lines to 1.D, 1.E and 1.F).
- **A prepare step's network.** Options: leave `network` out of `PrepareStep` until its runner reads it; keep it, as
  1.A section 3.5 types it, and hash it. Built: kept, and `canonicalPrepareStepOf` hashes the domains only of a step
  that reaches, so a step that does not reach hashes as a step of `pipeline.json` did. Why: 1.A gives the field and
  its refusal ([107]) to 1.B, and the hash must stale a green for what changes a gate run. Until 1.E's runner reads
  the step's own `network`, today's `GateRun.prepareConfinementOf` opens the whole network to every prepare step, and
  a green stamped through the bridge, which drops the field, goes stale once when 1.E moves the hash.
- **The re-review after a conflict while review is off.** Options: always hand today's `airlock.reReview`; only with
  the review phase on. Built: only with it on, with `review` and its re-review. Why: the re-review after a conflict is
  off when review is off, and today's default pipeline has no `airlock`, so the frozen route of a board with review off
  holds.
- **Refusal codes.** Options: the note's proposals (`under-one`, `names-no-gate`, a new code for a gate twice in one
  step and for two rows with one id); today's codes where they fit. Built: `under-one`, `has-no-command`,
  `reaches-no-domain`, `not-an-identifier`, `holds-an-identifier-twice`, `identifier-not-issued` and
  `unknown-board-settings-key` new, an empty name or command naming the record that holds it, as today's rows do; a placement keeps
  `names-no-gate` and `names-twice`, naming the gate's id. Why: an id read where a name was read keeps today's sentence
  true; the new ones have no code today.
- **Who checks the board settings.** Options: 1.B the fields and 1.C the format version; 1.B the whole document. Built:
  `PipelineFile.boardSettingsReadingOf` reads the whole document, its format version included; 1.C's ingestion reads
  the file and hands it the parsed document. Why: the checks of billing and the agent's program move with the record
  (1.A section 9.3), and splitting one small document's reading in two would repeat its key list.
- **The frozen problems table.** Options: retake today's rows; add rows of the new record beside them. Built: today's
  rows unchanged, since no sentence of `pipeline.json` moved; rows with a `record` added for the definition and the
  board settings, written from the sentences the validation's spec claims, since no earlier implementation has them.

## 1.C

- **What the hold does with a move that still changes today's `Pipeline`.** Options: keep writing `pipeline.json` until
  1.D moves the moves; write nothing; store the changed `Pipeline` as the record. Built: the hold maps it into the
  record (`adapters/pipeline/utils/PipelineRecordsOfPipelineUtil.ts`, 1.A section 6 read backwards) and writes the next
  version where the definition changed and `board-settings.json` where a setting changed; a gate or prepare step the
  applied version holds keeps its id, a new one takes the next. The moves' own writes, where they set any, come first
  and the mapping then writes nothing, so one hold never writes two versions. Why: from S1-C the store refuses `pipeline.json`, so
  writing it would make every board unreadable after its first `gate` verb, and writing nothing would lose the change;
  this keeps the `gate` verbs, the settings verbs and Apply working until 1.D writes the record itself. 1.E removes the
  mapping with the old record.
- **How such a version is applied.** Options: always an update; an Apply when the setup record moves in the same hold.
  Built: `apply-pipeline` when the setup record is written or removed in the same hold, else `update-pipeline`, always
  `command-line`. Why: today only an Apply changes the pipeline and the setup record together. The hold does not know
  the command's channel (neither `CommandRequest` nor `ControlContext` carries it, and a relayed verb arrives by the
  API route), and the version format requires one, so a version made by Gaia between S1-C and S1-D says
  `command-line`. No state of that window ships; 1.D's moves carry the channel and set their own writes, which the
  mapping then leaves (`lines/1-C-to-1-D.md`).
- **Which version files must be readable.** Options: the applied one and those a ticket names; every one. Built: the
  applied one (the highest number) judges the pipeline; an older file of any number makes it older; a damaged earlier
  file leaves the list of versions and reads as malformed by its number. Why: 1.A section 2 limits a malformed pipeline
  to the applied version or one a ticket names, and no ticket names a version until 2.D, which refuses the ticket that
  names a damaged one when it reads it; a format below the store's is the board's, whichever file shows it.
- **A file in `pipeline-versions/` named by no number.** Options: malformed; not a version. Built: not a version, never
  read; an Apply over an unreadable pipeline removes it with the rest. Why: a stray file (an editor's backup) says
  nothing about the pipeline, and refusing a board for it would stop work for no damage to any version.
- **A version whose stored number differs from its file name.** Built: malformed (`not-one-of`, the name's number the
  one choice). Why: the name is what every reader finds it by, and the codes of `PipelineProblem` are 1.E's now.
- **The board settings in today's reading.** Options: an unreadable settings file leaves the pipeline readable; it
  makes the bridged pipeline unreadable too. Built: older or malformed settings make the bridged reading older or
  malformed. Why: they were part of `pipeline.json`, so the `gate` verbs refuse to write over them as before, and an
  Apply over an unreadable pipeline rewrites them. Such an Apply removes the version files only where the versions
  themselves are unreadable: over damaged settings alone it rewrites `board-settings.json`, keeps every version and
  builds on the applied one, since 1.A section 2 removes versions only over an unreadable pipeline history.
- **A gate or prepare step renamed through today's `Pipeline`.** Options: a new id; the old id, matched by position;
  the old id, matched by command. Built: a row whose name the base no longer holds keeps the id of the one base row left
  unmatched that runs the same command; with none or several, it takes a new id. Why: ids must not move when a name
  changes, and a setup's Apply renames by rewriting the whole pipeline; position moves with every add or remove, while a
  command that matches exactly one dropped row is the same gate under its new name.
- **The content hash of an Apply.** Options: make the mapping hash-stable; hash both sides in their stored form. Built:
  neither in 1.C; lines to 1.D. Why: the bridge's `Pipeline` names every default explicitly, so the stored hash differs
  from the draft's, and the comparisons are in `PipelineSetupApplies.ts`, which is 1.D's. From S1-C to S1-D a
  half-applied setup is not finished and its retry refuses `pipeline-moved`; that is why `CrashMatrix.spec.ts` (5) and
  `DrivePass.heldTargets.spec.ts` (1) are red, not a hand-written `pipeline.json`.
- **Write-once of a version file.** Options: a guard in the hold; the move's numbering. Built: the move numbers N+1 from
  the applied version; over an unreadable pipeline the store numbers it one above the highest removed file's name. No
  guard throws. Why: shipping code throws no `Error` (`architecture/ErrorThrows.spec.ts`), and no refusal detail names a
  version in the way; the shared detail types are not 1.C's.
- **The gate profiles' re-key by `gateId`.** Options: re-key `gate-profiles.json` now, beside the old shape; leave it
  for the workflow to reassign. Built: not built; the item of 1.C's entry is not met and waits on the workflow
  (`lines/1-C-unowned.md`, item 6). Why: the run is made in `GateProfiles.ts`, which no package of stage 1 owns, a
  draft's gate has no id until 1.D, and every reader finds the gate by its name; lines cannot move an owned job.
- **`storedPipelineText`.** Built: an older board's `pipeline.json` while one is stored, else the applied version's
  file. Why: it shows what the board holds as its pipeline, which is that file now.

## 1.D

- **The setup's draft.** Not a reading: the cut's 1.D "Done when" settles it ("the draft has left the setup record,
  whose format version rises"), and the item is **not met**. It stays in the setup record because moving it reaches
  past 1.D's files: the setup's edits of keys no definition holds (`tools`, the constitution's path, the role pairs),
  which 1.A section 8 takes out of the draft, are the setup walk's and the pipeline agent's (8.A, 8.B); the setup
  record's edit list and Undo are what Gaia's old Pipeline tab reads and sends through the contract until 9.A removes
  them ("Add beside, remove last"); and Apply's two holds are 8.C's. A copy in `pipeline-draft.json` beside the setup
  record's would make two drafts, not one. Put to the workflow as a change of the cut (`lines/1-D-unowned.md`, item 10).
  Until then a board has one draft at a time: an edit, an update and a rollback of the one draft are refused
  `setup-in-progress` beside an open setup record, and a setup or update record opened beside the one draft with
  changes is refused `pipeline-draft-open` (a draft with none is dropped with the opening).
- **The `gate` verbs beside an open setup record.** Options: edit the setup's draft; refuse; apply a version as today.
  Built: apply a version as today; the setup's Apply then refuses `pipeline-moved`, as it did. Why: it keeps the
  behaviour of the base [47] and the 0.C variants. This is not 1.A section 3.6 ("a `gate` verb during setup edits that
  draft"): it follows from the setup's draft not having left the setup record, and goes with that item.
- **A `gate` verb on an open draft.** Built: the verb's edits join the one draft, which is applied whole as the next
  version, its other changes with it [144]; a draft the verb leaves equal to the applied version applies nothing and is
  dropped; on a board with no version the verb applies even an unchanged draft as version 1 (`gate none`). The verb logs
  its own record as before, then `pipeline-version-applied`, and no `pipeline-draft-changed`. A draft made on another
  version than the applied one is refused `pipeline-draft-base-stale` before that shortcut, so it is never dropped
  for nothing.
- **The `gate` verbs from a session.** Options: refuse a relayed verb while a draft has changes; apply only its own
  edits; relay none. Built: relay none: `gate prepare`, `add`, `order`, `none`, `remove` and `approval` are User's
  only (`UNRELAYED_VERB_OF_CONTROL_KIND`), as `pipeline edit`, `update` and `rollback` are. Why: each applies the one
  draft, User's unfinished changes with it, and a version records `appliedBy: 'USER'`; a session that applied the
  pipeline would both publish User's draft and be recorded as User. `gate assistant` and `gate reach` write the board
  settings, apply no version, and still relay.
- **A rollback beside a draft with changes.** Options: drop the draft as before; refuse unless warned. Built: refused
  `pipeline-draft-open` unless the command carries `discardsDraft: true`, which a client sends after its own warning
  [110]; at the command line `pipeline discard` is the warning, so the CLI has no flag. A draft with no changes goes
  with the rollback, and the log sentence names the changes a rollback discarded.
- **The update record's verbs.** Options: keep `pipeline update`, `edit <S>`, `undo` and `discard <S>` and name the one
  draft's verbs otherwise; give the names to the one draft. Built: the second (D16a): `pipeline edit`, `update`,
  `discard`, `rollback` and the read-only `pipeline versions` act on the one draft and its versions; Undo goes [163]
  (D11a) for the one draft: it has no Undo. The update record's kinds, `pipeline-draft-undo` among them, stay for a
  client until 9.A removes them with Gaia's old Pipeline tab, listed as client-only and named to 1.F; they edit the
  setup record's draft, not the one draft, and go with it. User edits a setup's draft from the command line with
  `pipeline propose <S>`, the pipeline agent's verb outside a job.
- **The channel a version records.** Options: a field on every command; one on the context. Built:
  `ControlContext.commandChannel`, absent read as `command-line`. Nothing sets it yet: `CommandRoute.ts` is 1.F's, and
  1.F is asked to set `api` there (`lines/1-D-to-1-F.md`). Until S1-F every version and draft change records
  `command-line`, whichever channel it came by.
  An Apply still stores through the hold's mapping and records `command-line`, since its second stage runs in
  Hephaestus's own hold with no command; 8.C, which owns Apply, records its channel with the request.
- **The revision of a draft not yet open.** Built: `0`; the first edit makes revision 1. Why: a client that read no
  draft sends what it read, and a draft opened in between makes it stale, as it should.
- **The Ticket step's pair in `save-agent-step`.** Built: the edit carries no model or effort for `ticket`, refused when
  sent, so the stored pair stays (`lines/1-B-to-1-D.md`); every other agent step must send both.
- **A Board handed only today's `Pipeline`.** Options: no versions; that pipeline as version 1. Built: version 1, made
  by a domain copy of 1.C's mapping (`PipelineDefinitionOfPipelineUtil.ts`), so in-memory Boards of the specs edit and
  apply on what their readers read. Shipping paths take it too: `readingBoardOf` (`ReadingBoard.ts`) hands the Board a
  `pipeline` and no records, from `PresenceReader.ts`, `TrackReadingSubcommands.ts` and `MergesCommand.ts`. On those
  read-only Boards the applied version reads as a made-up version 1 (`appliedAt: ''`), so a reader moved to the version
  accessors must first have its records passed (`lines/1-D-to-1-E.md`). No move runs on them, so nothing is written.
- **The content hash of an Apply.** Built: both sides hashed in stored form, the draft as the store would read it back
  (`lines/1-C-to-1-D.md`), so a half-applied setup is finished and a retried Apply never refuses `pipeline-moved`.
- **A ticket's `pipelineVersion`.** Built: written after `task`, `null` while no version is applied; the parser reads it
  last of all keys, so an older ticket with another fault is told that fault first. A missing key refuses the ticket with
  `OLDER_FORMAT_ADVICE` [46]. Stamped by the Board at every filing, never written again. A value below 1 is refused
  `not-a-version-number`, and a quoted one is worded as a version, not a task.
- **Moves over unreadable versions.** Built: refused in the domain too (`pipeline-versions-unreadable`), beside the
  commands' `older-pipeline` and `malformed-pipeline`, so no move builds a version beside a damaged history.


## 1.F

- **The system version.** Options: raise forge to 6.1 for the added endpoints, kinds and key; keep 6.0. Built: 6.0, every
  registry entry dated 6.0. Why: 0.E raised the major and nothing was released since, so the cut's "absorb" holds, and a
  client built for 6.0 then calls every endpoint this forge serves.
- **Where the one draft's commands sit in the contract.** Options: inside `ForgeBoardCommand`; a union of their own,
  `ForgePipelineRecordCommand`, beside it. Built: their own union, listed in `FORGE_CONTROL_COMMAND_KINDS` and
  `BOARD_COMMAND_CONTRACT_KINDS`. Why: Gaia keeps exhaustive maps over the board's offered kinds; growing that union
  breaks three Gaia files that are 1.G's, while a union of its own changes no Gaia file.
- **The endpoints' shape.** Options: one endpoint for the record; one for the versions, one for a version, one for the
  draft. Built: the three, as the cut names them; the list carries no definitions, one version carries its definition,
  and the board document carries the applied version with its definition and the draft's count without its definition.
  Why: the board document is published on every change, so it holds what view mode and the footer need, and the
  rest is read when a screen opens it. The board state, published on every change too, carries the same: the applied
  version and the draft's summary, never the version list, the draft's changes or a file's location.
- **An unknown or unreadable version at its endpoint.** Built: versions forge cannot read answer 200 with their verdict,
  as the list and the draft do; a number no readable list holds answers 404 with the refusal document of
  `unknown-pipeline-version`, naming the numbers that exist; a path segment that is no whole number a bare 404. Why: an
  unreadable record is a reading, not a missing thing, at all three routes, and a 404 over versions forge cannot read
  would say none exist.
- **A draft command's `result`.** Options: forge's records as the applier returns them, as for every other board kind;
  the contract's documents. Built: the contract's draft or version (`PipelineRecordCommandResultDocument`), the draft
  with `differs` as the Board judges it after the hold. Why: `pipeline-edit-check` stores nothing, so its answer is the
  dialog's only reading of the checked draft, and a client must not read forge's own record shape.
- **The old document's `application`.** Options: keep counting `pipeline-applied` records; read the stored versions.
  Built: `appliedRevision` and `appliedAt` from the applied version; `constitutionCommit` the newest Apply's record's only
  when the applied version is `apply-pipeline`, else `null`; `application` `null` only while no version is stored. Why:
  the cut's "Done when" (the applied version is read from the stored versions); an Update or a rollback commits no
  constitution, so the newest Apply's commit belongs to no version they wrote.
- **Where a refused edit of the draft falls.** Options: leave the refusal's facts as they are; a typed place beside them.
  Built: `fields.place`, `{row, field}`, the row as the contract's `RowReferenceDocument`, for the refusals of the
  draft's edits; a definition problem's index path is read against the edits made again, unchecked, on the board as it
  stands. Why: decision 96 shows a refusal at its row or in the dialog, and an index path is no row a client can find;
  the refusal's own fields stay, so the change only adds.
- **The dialog's check.** Built: `pipeline-edit-check` is answered on a read of the board, with no hold, no wake and no
  launches-held refusal. Why: it stores nothing and a dialog sends it as a field changes.
- **The route table.** `HephaestusServer.ts` is named by no package; the endpoints cannot be served without three of its
  lines, so 1.F changed it and proposes itself as its owner in stage 1 (`lines/1-F-unowned.md`, item 1).
- **Readers of today's `Pipeline` in 1.F's files.** Not met in full, put to the workflow (`lines/1-F-unowned.md`, item
  5): the stored pipeline's documents read only the new record, and no file of 1.F reads today's reading of
  `pipeline.json`; today's `Pipeline` stays in the members that map the setup's draft, draw the Pipeline view's flow
  (live too, since it draws the draft and the applied version in one shape) and fill the old `pipeline` document from
  the applied version made into that shape, since that draft is today's `Pipeline` (1.D's open item) and the setup's
  Apply hashes in that shape. The members are named in `lines/1-F-to-1-E.md`, item 2.
- **The routes recording.** Not retaken: `cli__hephaestus__routes` records the commands and pictures, whose answers did
  not change, and its specs pass as recorded.

## 1.E

- **What of the old record goes while the setup's draft is today's `Pipeline`.** Options: remove the type with every
  part type; remove the reading and keep the shape the setup's draft and 1.F's named members use. Built: the second, as
  `lines/1-F-to-1-E.md` item 2 and `lines/1-F-unowned.md` item 5 ask. Gone: `BoardRecords.pipeline`, `pipelineChanged`,
  `BoardInput.pipeline` with the Board's version 1 made of a handed `Pipeline`, `Board.pipeline()`,
  `Board.pipelineChanged()`, `BoardContents.pipelineReading`, `StoreReadFace.readPipeline()`, the bridged reading of the
  store, `PipelineFromDefinitionUtil.appliedPipelineOf`, `PipelineFile.read` (the reading of `pipeline.json`), the
  adapter's copy of the mapping (`PipelineRecordsOfPipelineUtil.ts`), the hold's mapping of a changed `Pipeline`, and
  `PipelineUtil`'s readers of gates, hashes, reviews and written folders. Kept: `Pipeline` and its part types,
  `PipelineFromDefinitionUtil.pipelineOf` (now with `setupShapeOf`), the domain's mapping for Apply, and `PipelineUtil`'s
  `contentHashOf`, `resolvedInstructionsOf` and `minimalPipelineOf`. Why: the typecheck then fails at any reader of the
  old reading, while the setup's draft keeps its one shape until 1.D's item 10 moves it.
- **What the readers read.** Built: `AppliedPipeline`, the applied version's definition with the board settings (empty
  where none are stored), `null` as an absent `pipeline.json` was: no version, or unreadable versions or settings; the
  Board's `appliedPipeline()` reads it as stored or as the hold applied it, and `AppliedPipelineUtil` answers each
  reader's question (review, re-reviews, switches, route, a role's step, gates and prepare steps, hashes). Why: one
  reading that every reader shares keeps the semantics the bridge gave them, field by field (1.A section 6).
- **Which version a ticket's Ticket phase reads.** Options: the applied version for every reader; the ticket's own
  `pipelineVersion` for its route and its Ticket phase's switches. Built: the second, as 1.A section 3.7 and Question
  3's recommendation have it. `BoardRecords.pipelineOfTicket` (the ticket's version's definition with the board
  settings, `null` while no pipeline is applied) answers the route of User's first save, of the intake's close (per
  draft: a spec-then-plan draft opens its documents, a one-ticket draft is submitted) and of a draft's progress, the
  ticket approval of a submit, and the spec and plan approvals of the documents' moves and of the ticket documents
  route. Gates, models, bounds and the review phase stay on the applied version. Why: a draft filed under a
  spec-then-plan version keeps that route when a later version changes it, and a switch turned off later no longer
  reaches a ticket already in its Ticket phase.
- **The gates a run executes and records.** Options: re-key gate runs, manifests and job records by `GateId`; keep the
  run's own shape (`PipelineGate`, `PipelineStep`), made from the definition. Built: the run's own shape, a repeated
  name given its id beside it as the bridge did. Why: the manifests and job records store that shape, and re-keying them
  is a stored format of its own that no decision of stage 1 asks for.
- **The phase hash.** Built: `PipelineDefinitionUtil.phaseHashOf` everywhere a green is stamped or judged. Why: one
  hash for every stamp and every comparison; it equals today's hash while gate names are unique and no prepare step
  reaches the network, so only a green on such a board goes stale once (1.B's reading).
- **The constitution agents read.** Options: the installed default always, as the bridge read it; `CONSTITUTION.md`
  whenever main holds it; `CONSTITUTION.md` once an Apply stored the sources of main's constitution. Built: the third,
  read through `Board.constitutionIsTracked()` (constitution sources stored or written in the hold) and
  `InstructionFiles.trackedConstitutionPathOf`; launches, the checks-definition check, the documents' constitution
  numbers and the Pipeline view's instruction entries read it (a setup's draft that names its own constitution path
  shows that one). Why: an Apply stored those sources exactly when it wrote `constitution.path` into `pipeline.json`
  before stage 1, so the boards that tracked a constitution track it again and the others read the default, as they
  did; the bridge had dropped it. `forge/constitution.md` (2.C) replaces it.
- **Instruction lists and reading rules per role.** Built: none in a version, so every role reads its default list and
  its default reading rules, as the bridge already read them; the specs that configured lists or rules through
  `pipeline.json` were removed or now test the defaults. Why: 1.A section 6, until 6.A and 6.B.
- **A review without a re-review, a merge-train re-review without a review.** Built: neither exists; the specs that held
  them were removed. Why: 1.A section 6, the re-review has no switch and the re-review after a conflict is off with the
  review phase.
- **What the `gate` verbs answer.** Options: the applied record; the pipeline document they always printed. Built: the
  document they always printed, made from the applied version and the board settings in the setup draft's shape, its
  content hash in that shape and its phase hashes the ones greens are judged by; the API's command answer keeps its
  `pipeline` key (`CommandRoute.ts`). Why: an installed skill and a client read that output; nothing in stage 1 asks to
  change it.
- **Apply's write.** Built: `TrackerChanges.applyPipeline` maps the setup's draft into the next version and the board
  settings in the domain, with the rules the hold's mapping had (a version only where the definition changed, the
  settings only where they changed, unreadable versions replaced and numbered by the store); the hold writes the moves'
  writes alone. Why: the hold's mapping read `Board.pipeline()`, which is gone.
- **The frozen problems table.** Retaken without its three rows about `pipeline.json` as a file (a directory in its
  place, bytes that are not UTF-8, text that is not JSON): no file is read any more. Every other row reads the setup
  draft's document, unchanged.
- **The frozen installed surface.** `pipelineVersion` added under 53 in `cli/FrozenInstalledSurface.json`: the installed
  `Reference.md` names the ticket's `pipelineVersion` and `status --json` shows it, so the spec was red when 1.E was cut;
  it is 1.D's table, named in `lines/1-E-to-1-D.md`.
- **The drive's change of a pair while a pass runs.** Built: the next version file is written as `pipeline update`
  writes it (`writeNextPipelineVersion`), since the case's launch callback is synchronous and cannot wait for a command;
  the written definition is checked by the draft's own check (`definitionProblemOf`) and a definition it refuses throws.
  Every other change of the drive goes through the draft and `pipeline update`, or the board settings' own verb. A
  change of a pair keeps the step's applied name. Deviation from the cut's order inside 1.E, kept for this one case.
- **The real-system twin.** Built: it runs to the reviewer's launch under version 2 on the real Talos and then rolls
  back; the delivery is the default spec's. Why: the recorded flow of a real board's processes has no landing stage, and
  `HephaestusBuildJob.integration.spec.ts` stops at the same place. The case of `HephaestusDrivePass.integration.spec.ts`
  that named a builder file in `pipeline.json` is removed: a version names no file, and the recorded stage it played is
  of that file.

## 1.H

- **The light theme under [141].** Options: take the mapping's light values too; keep the library's light values.
  Built: the library's light values stay, but the review bar, which [98] enters as drawn (#007d8d). Why: [141] names
  the dark values; the light ones were decided earlier and hold every pair.
- **The dark link.** Options: the mapping's #ff7a2e; #ff8136, which holds `--link` on `--wash` over `--surface`; the
  first value along the same hue that holds every ground link text meets, the dialog's included. Built: #ff914c (4.57
  on `--wash` over `--raised`, 4.85 on `--link-tint` over `--raised`, where #ff8136 reads 4.11 and 4.36), listed as an
  argued deviation. Why: the contract's 4.5:1 floor binds every text pair, and a third exception needs the owner. It
  departs from [141]'s explicit value, so it is also put to the owner (`lines/1-H-unowned.md`, point 3; review 1.H-D3).
- **`--soft-signal` after E2.** Options: keep it as a token; fold it into the count pill. Built: the count pill's own
  `--count-pill-ink` (light #fa5f01, dark #fa8c58); every ring is `--signal` [163]. Why: the pill is its only use left.
- **The count pill's tint.** Options: the final artboards' 10%; the specification's 8%. Built: 8%, which gives the
  2.65:1 on the page that [98] accepted. Why: the specification outranks the artboards.
- **The count pill on the rail's hovered and current row.** Options: move the rail's attention count off the row's
  wash; admit that ground in the named exception. Built: the exception holds it at a light floor of 2.4 (2.42 measured;
  dark 5.18). Why: [98] accepted the orange number on the page, and the row's 5% wash moves it by 0.2.
- **The count pill on a selected table row** (the forges table's waiting count, `--wash` over `--surface`; review
  1.H-D2). Options: keep the row's wash off the pill; admit that ground in the named exception; brighten the dark ink.
  Built: the exception holds it at floors 2.5 light and 4.2 dark (2.58, 4.24). Why: Gaia's stylesheet styles no library
  class, so the wash cannot be lifted off the pill alone; a brighter dark ink departs from the mapping's #fa8c58 [141];
  the pill is the exception [98] accepted, and a selected row moves it by 0.26, as the rail's row does.
- **The graphite switch and checkbox.** Options: graphite only on the pipeline's screens, by a variant; graphite in the
  library for every screen. Built: the library's `Switch` (track `--ink`, knob `--bg`, off `--ink-disabled`) and
  `Checkbox` (`--ink`) in both themes. Why: [98] says a switch that is on is graphite and names no checkbox; the
  mapping makes the code snapshot's checkbox graphite in dark only. The checkbox follows the switch beside it on every
  screen and in both themes, and rule 12 keeps orange for work, what waits on User and the primary button; a setting
  is none of them.
- **The checked card's fill.** Options: the link tint on every checked card; the mapping's soft fill on the runner
  only. Built: a plain checked card takes the `--signal` ring and no fill; a runner card sets `chosenLook="filled"`,
  which reads `--choice-checked-tint` (dark rgba(250, 140, 88, 0.08), as the mapping draws it; light `transparent`).
  Why: E2 moved the rings only; the light theme stays as it is.
- **A question's checked card.** Options: the `--signal` ring; its own chosen tint and edge. Built: its own tint and
  edge (`--decision-fill`, `--decision-edge`). Why: it answers what waits on User, which the orange tint marks; it is
  not the selection of a setting.
- **The board's dark epic tints.** Options: keep them; regrey them over the new step. Built: each slot's fill at 16%
  over `--surface`, its ink on it 6.5:1 or more. Why: the old tints sat darker than the new step and read as holes.
- **The hook a refused move returned to.** Options: the mapping's crimson ring and the specification's "Deviations"
  line; [163]'s orange ring. Built: the 2px `--selection-ring` [163] (C3); 1.H corrects the "Deviations" line.
- **The warn `CountBadge`.** Built: it becomes the count pill on every screen that shows what waits on User. Why: one
  meaning per colour and form across Gaia (the guidelines' FC11).
- **Generic pieces in the library.** Built: `Toggletip`, `ChipListField`, `DisclosureList` and `MenuGroup`, each with
  behaviour of its own, as the library's constitution admits for one consumer; the nine parts that know the pipeline
  stay in the board's `parts/` folder.
- **Where a closed toggletip hands the focus.** Options: back to its "?" after Esc and after a press outside; after Esc
  only. Built: after Esc only, as the library's `Menu` does. Why: a press outside put the focus where User pressed, and
  taking it back would move it away from there.
- **Delivers' "at most" field.** Options: the library's `NumberStepper`, which always holds a number; a text field.
  Built: a mono text field with the placeholder "no limit"; a whole number of at least 1 is the limit, an empty field
  is no limit, and anything else stays as typed under the part's refusal while the entry keeps its last accepted limit
  (review 1.H-C2). Why: the specification says an empty field means no limit, which a stepper cannot show, and a typed
  "0" or "2x" read as no limit or as 2 changed what User wrote without saying so.
- **A domain or a file name typed twice.** Options: the part refuses it; the part hands it on and the caller decides.
  Built: `ChipListField` and Delivers hand on every non-empty value; an empty Enter adds nothing. Why: whether a value
  is refused is a rule of the draft, said by the dialog's refusal in place, not by the part.
- **The board's own popovers.** Options: move them onto `--popover-surface` in 1.H; hand it on. Built: handed on in
  `lines/1-H-unowned.md`. Why: those stylesheets are no file 1.H owns; on the library's parts the popover look holds.

## 1.G

- **Where the board's record lands in Gaia's model.** Options: a new top-level key `pipelineRecord` of `ForgeBoard` and the page's
  `BoardDocument`; a key `record` of the board's pipeline facts. Built: `pipeline.record`, beside the old `applied`. Why: the facts hold
  everything of a board about its pipeline in one place, and the page's fixtures build the facts in two places but the whole board in
  nine, none of them 1.G's; the record's place there costs two one-line fixture changes (`lines/1-G-to-1-I.md`, `lines/1-G-unowned.md`).
- **One page contract or three.** Options: a page contract version per route; one `gaiaPipelineRecord` (1) for the three answers, each
  `{pipelineRecordVersion, versions | version | draft}`. Built: one. Why: the three are parts of one record, change together, and the page
  and server ship together.
- **Gaia's version.** Built: Gaia 4.8, a minor: three routes added, `pipeline.record`, five command kinds, and the answer's
  `pipelineRecordResult` and `draftRefusalPlace`, each a key or kind it only adds; the board's, the command's and the answer's page
  contract versions stay. `SUPPORTED_FORGE_VERSION` stays 6.0, forge's current version (1.F absorbed its additions into 6.0).
- **Where a refused edit's place reaches the page.** Options: leave it in the refusal's raw `fields.place`; a typed key. Built: the answer's
  `draftRefusalPlace`, read from `fields.place` by its shape, `null` where none is named or it does not read, so the view shows the refusal at
  the dialog's top; the raw `fields` still carry it. Why: the page reads no forge shape, and a place Gaia cannot read must not hide the
  refusal.
- **An edit naming an id the forge never issues.** Options: relay it for the forge to refuse; refuse it in Gaia. Built: Gaia refuses an id not
  of the form `gate-<n>` or `prepare-<n>` as `malformed-body` naming `edits`. Why: the page's types promise that form, and a body that
  breaks it is a stale or broken page, as every other misshapen body.
- **A `null` in a draft edit.** Built: Gaia's edits hold `null` where the contract leaves a key out (`model`, `effort`, `thresholdLines`,
  `reReviewAfterConflictThresholdLines`, `forgeOnly`), and the mapper leaves it out, so the forge keeps the stored value; `discardsDraft` is a
  boolean the page always sends, sent to the forge only when true. Why: the page's contract holds no optional key elsewhere.
- **One recording per new endpoint.** Built: `hephaestus-fetch-pipeline-versions`, `-version` and `-draft`, each its own scratch forge of
  Example Catalogue; the draft's recording holds the five commands' answers too, since a command is no new endpoint. Why: the cut's
  "Done when" names one per endpoint, and the commands' answers are read by the same ingestion as the draft.
- **The ticket documents' recording.** Built: its pipeline's route is set by `pipeline edit` and `pipeline update` from the command line,
  and both tickets are filed after it, since a ticket runs the Ticket phase of the version it was filed under; the builder's rule to read
  the plan only once User approved it goes, since a version holds no reading rule. The specs that read it now hold the route in both
  readings and `one-ticket` in the old reading of a single-ticket pipeline, which the forge fills from the version.
- **Files the relay needs that no package names.** Options: hand every line to an owner and wait; change them by the smallest change that
  compiles, as the cut lets 1.F change a Gaia file. Built: changed, and named in `lines/1-G-unowned.md` with a proposed owner. Why: a read
  route cannot be served without its wiring in the page server, nor recorded without its registration, and every commit must be green.
- **The recording of a forge from before system versions.** Built: retaken with a scratch clone of `202fd249b^`, as 0.E did; it answers
  the same install version 28 and code as before.

## 1.I

- **Which board shows view mode.** Options: view mode only where the board's record carries an applied version; view mode in place
  of the live flow wherever a pipeline is readable. Built: view mode wherever the record's applied version is not `absent`, its
  `older` or `malformed` reading said in a banner; a board whose record is absent but whose old `applied` reads still shows today's
  live flow. Why: forge 6.0 always fills both, so a real board always reaches view mode, and the board shell's spec and the painted
  B1 boards, whose files 1.I does not own, still read the old live flow (`lines/1-I-unowned.md`, item 4); 9.A removes it.
  Changed in review: view mode only for a `readable` applied version; an `older` or `malformed` one lands on the setup landing or
  its agent step with the reason, "A new setup replaces it when it is applied", since a stored format that cannot be read is set up
  again and a banner alone left no way out.
- **The head's "Artifacts", "Board artifacts" and "Gates".** Options: draw them now, leading nowhere; leave them out until their
  panels exist. Built: left out. Why: their panels are stage 2's (PV3, PV7) and stage 6's (PV4), and a control that opens nothing
  is worse than none.
- **What "Edit pipeline" and "Continue editing" open.** Options: the draft's edit mode, which 1.J builds; today's edit mode,
  started by `pipeline-update-start`. Built: today's, at `pipeline/edit`, so the button works between S1-I and S1-J
  (`lines/1-I-to-1-J.md`, item 1). Changed in review: the button reads "Edit pipeline" even while a draft has changes, since today's
  edit mode opens the applied pipeline and "Continue editing" would promise the draft; the note still names the draft, and 1.J
  brings the label back with the draft's edit mode.
- **"Help" in Gaia's top bar.** The brand bar is the shell's, which no stage 1 package owns. Built: the key "?" and the panel; the
  bar's button is put to the workflow (`lines/1-I-unowned.md`, item 1).
- **An earlier version's address.** Options: view state only; a route. Built: `#forge/<trackerId>/pipeline/version/<n>`, so a
  reload and the back button keep it; the applied version's own number shows view mode as it is.
- **The Details of what stage 1's record holds.** Built: "Work done by" for every row ("Agent · Opus · high", "You",
  "Hephaestus"), a gate step's "Gates" as mono chips in run order ("None placed" when empty), Re-review's "Runs when", Airlock merge's
  "Re-review after a conflict" ("Review is off for this board" with Review off), and the two rows without a setting under "What it
  does". Why: the specification's Details show the dialog's settings, and stage 1's record holds no instructions, context, delivers,
  network or bound for a step; no entry is drawn for a setting stage 1 does not run.
- **A step that is off in view mode.** Options: muted ink alone; muted ink with "Off". Built: muted, with the tag "Off" and no
  Details. Why: view mode has no switch, so "Off" would otherwise not be said to assistive technology, and the help panel names it.
- **When a version was applied.** Built: the footer says "just now" within a minute, the clock on the viewer's day, else "21
  November, 11:40"; the menu says "Applied 21 November, 11:40", "Applied at setup, 3 November" for the setup's version, and "Rolled
  back to version 1, …" for a rollback, which the specification does not draw. Why: a rollback's version copies another, and the menu
  is where that is looked for.
- **"More for this pipeline" opens upward.** The library's `Menu` opens only downward, so in the bottom bar its items fell off the
  page. Built: the view's own popover over its trigger, with the library's dismissal, in the board's classes; a placement above for
  the library's `Menu` is put to its owner (`lines/1-I-unowned.md`, item 3), and 1.J's footer needs the same.
- **The help panel's place.** Built: the library's side panel over the page's right edge, as 1.H's `PipelineSidePanel` is, not a
  column beside the phases. Listed in the specification's "Deviations". It is mounted in `PipelineView.tsx`, so it opens on every
  pipeline screen, setup and edit mode among them.
- **"applied just now" after setup.** Built: "Version 1 · applied just now", without "by you", as the specification writes it after
  setup; any other time keeps "by you". The footer's moment is read again on each new board and each minute, so "just now" ages.
- **A read Gaia could not reach.** Options: read again on every board change; ask again on a timer; tell User to reload. Built:
  asked again every five seconds through the board's clock until it answers, as its sentence says; the versions are otherwise read
  again only when the applied version changes, since they change only then and a read on every board change would be a request per
  stream update. A single version's failure has its own sentences.
- **The key "?".** Built: it opens and closes the panel anywhere on the page but in a field, Escape closes it too. Why: the
  specification gives "?" with `aria-keyshortcuts`; typing "?" into a field must stay typing.
- **1.G's line in `PipelineFixture.ts`.** Accepted as made: the absent record is the base, and 1.I's fixtures `view-mode*` fill it.

## 1.J

- **Which controls stage 1 offers in edit mode.** Options: every control the specification draws; only those whose setting
  stage 1 runs. Built: the three phase settings ("How a ticket starts", "Run the review phase", "Who approves the merge") and
  the three approvals' switches ("Ask for approval of the spec", "… of the plan and test criteria", "… of the ticket"). No
  switch on Build gates or Review gates, no pencil, no "Add a hook", no drag handle, no hook point and no "Artifacts", "Board
  artifacts" or "Gates". Why: the gate steps' `enabled` is 6.C's, the dialogs are stages 4 to 6, hooks stage 4, the panels
  stages 2 and 6 (1.A section 4); the handoff says no control is offered for a setting stage 1 does not run, and a control
  that does nothing is worse than none. PE4 is painted with Build gates on for this reason.
- **When the draft opens.** Options: send an open on "Edit pipeline"; let the first change open it. Built: "Edit pipeline"
  goes to `pipeline/edit` and sends nothing; edit mode shows a copy of the applied version, "Draft · from version N", and
  the first change sends `pipeline-edit` at revision 0, which the forge opens the draft for. Why: opening is no change
  (1.A section 3.6), and a draft opened on every visit would be a stored file for a look. "Continue editing" goes to the
  same route and reads the draft with its changes; today's `pipeline-update-start` is no longer sent from view mode.
- **Which draft edit mode shows while the board and an edit's answer race.** Built: the draft an edit left (the command's
  result) while the board only lags behind it, else the board's standing, read whole through Gaia's relay by its revision;
  a draft at the board's own revision needs no read. The board contradicts the left draft, which is then dropped, once
  another version is applied, the draft it named is gone or cannot be read, it names a draft of another base version or a
  revision below one it already named (a discard and a new draft elsewhere), or it moves beyond the left draft. A refused
  edit drops the left draft too, so the board's standing takes over and is read again. Why: the draft shown is the one in
  the board's store; only the short wait before the board catches up is bridged. A draft discarded and opened again
  elsewhere before the board ever named the left one is not seen until the next edit, which the forge refuses as stale.
- **The head's tag: [58]'s "Editing a copy of version N" or the specification's "Draft · from version N".** Built: the
  specification's. Why: the artboards PE1 and PE2 draw it, the handoff (section 3.12, after [113]) names the tag so, and
  [58]'s sentence predates the one stored draft of [92], which outlives a visit and can hold changes; "Editing a copy"
  reads wrong for a draft reopened with four changes. Decision [58] is asked to follow the specification's wording
  (`lines/1-J-unowned.md`).
- **A setting changed while its edit is on its way.** Options: queue the second change; ignore it; disable the controls.
  Built: a change sent while another edit or an update is on its way is not sent, and "Update pipeline" waits while an edit
  is on its way, as every board control does nothing while its command waits; the row shows the state only once the forge
  answered (no view applies a command before the forge answers). The shared row's switch has no disabled state, and a
  local answer takes milliseconds.
- **Where a refusal of a change or an update stands.** Built: in the footer before "More for this pipeline", in crimson with
  the diamond, "Not updated: " or "Not changed: " before the forge's sentence verbatim, for the command sent last only,
  where PE6 draws "Not updated: …". A refusal of stage 1 names no row of a hook, so no row is outlined; the failure box under a row comes with the refusals
  across hooks (stage 4).
- **A stored draft that cannot be read.** Built: edit mode says "The draft cannot be read: <reason>. Discard it to change
  the pipeline again.", shows the applied version read only, and offers only "Discard changes", whose question reads
  "Discard the draft?". Why: the forge refuses every move of such a draft but its discard.
- **A setup's draft.** Built: `pipeline/edit` stays in view mode while the one draft is a setup's, since only its Apply
  applies it and the forge refuses an edit of it.
- **1.I's lines.** Taken: "Edit pipeline" and "Continue editing" take their label from `ViewModeModel.editLabelOf` and the
  way in as a prop (`editRoute`), so `view/` knows no edit mode; "More for this pipeline", the record's reads with the
  painted context (now `PaintedPipelineScreen`) and the phases (`PipelinePhases.tsx`, which takes a phase's head and a
  row's switch from its caller) moved to the pipeline folder's root, with `view/ViewModePhases.tsx` composing them; an
  earlier version opens from edit mode through the same menu and route, and the draft stays. The view model's off approval keeps its "Off" tag; a row with a switch carries
  no tag, as the switch and its "Off" say its state.

## The cut of stage 2

- **Who builds "Help" in Gaia's top bar and the library `Menu`'s upward placement** (`stage-1-leftovers.md`, item 6;
  `lines/1-I-unowned.md`, items 1 and 3). Options: 2.H, Gaia's one package of stage 2; 9.D, the by-eye pass. Built:
  9.D. Why: no screen of stage 2 needs either, since the Artifacts panel opens from the head of view and edit mode and
  not from the footer's menu, and 9.D builds each difference between a painted screen and its artboard; giving them to
  2.H would widen a package for work its screens do not reach.
- **What "Open" on a ticket's markdown artifact opens in stage 2** (spec: "A ticket's artifacts", TK2). Options: the
  markdown editor that edits and signs off (ED3), which 5.D and 6.F build; today's document preview, read only; no
  "Open" until the editor exists. Built: today's document preview, read only, for every markdown artifact, and the
  frame of [165] for an HTML one. Why: the specification opens an artifact read only once it is past its step, stage 2
  has no command by which Gaia edits an artifact, and a row whose file cannot be read from Gaia leaves TK2 without its
  one action.

## 2.B

- **A new service folder needs a place in the layer table** (`architecture/ImportDirection.spec.ts`, which no package of
  stage 2 owns). Options: name the file in `lines/2-B-unowned.md` and leave `src/services/artifact-storage/` unplaced,
  which fails `verify:forge`; put the port in an existing service folder, against 2A section 4 and the cut; place the
  folder. Built: the folder is the layer `artifact-storage-service`, the lowest service, which every other service
  reaches, recorded in `lines/2-B-unowned.md`. Why: the tracker's write (`tracker-service`) calls forge's side, and
  forge's side needs nothing above `src/adapters/`.
- **The deliverer kind of a file forge keeps** (2A section 5 names it `forge`). Options: `forge`, with an allowance in
  `architecture/ProductNameLiterals.spec.ts`; another word. Built: `kept-by-forge`. Why: the spec refuses the program's
  name standing alone as a literal, and "Kept by forge" is the specification's own words for such a file.
- **How `performArtifactWrites` gets the standing and the hold's own write.** Options: an injected function at
  construction, which cannot see the Board of a hold; a second argument per call. Built: a second argument,
  `{ standingOfFile, commitHold }`, and the call does content, the records, `commitHold()`, then the removals, the order of
  2A section 6.2 in one call. Why: the standing is the Board's of that hold, and one call keeps the order in one place.
- **A queued write to a ticket whose record cannot be used.** 2A's outcomes have no answer for it, since the Board holds
  such a ticket first. Built: the outcome `record-unusable` with the reading, and nothing is written. Why: a damaged
  record is never overwritten.
- **A ticket with no record that does not start one** (a queued write, a read, a run's files). Options: a fresh record
  with no earlier entries, and `not-delivered` on a read; damage. Built: damage. A queued write answers `record-unusable`
  with the reading `absent` and writes nothing; `readArtifact` answers `record-unusable`; `readFilesForRun` holds the
  ticket. Why: from 2.D every filing writes the ticket's record, so a filed ticket with none had it removed outside
  forge, which decision 77 reports as damage and decision 182 holds; a fresh record would drop its files and sign-offs
  in silence. Corrected after the first review round.
- **A queued version that is not the hash of its bytes.** Built: the outcome `version-differs-from-content`, judged
  before anything is written. Why: a stored version is never rewritten, so wrong bytes under a version would stay
  damaged for good.
- **A second writing of one run's read copies.** Options: replace the folder; refuse. Built: refused as `unwritable`;
  a run writes its copies once, into a folder the call creates. Why: a replaced copy may be open in the run's agent,
  and a new folder needs no atomic write. A crash's leftovers go with `removeReadCopiesOfTicket` before the next run.
- **The record's problems** (2A section 5.2 names `not-json`, `field-invalid`, `seal-differs`, `names-another-ticket`).
  Built: the stored-file problems the pipeline's records share (`StoredRecordProblem.ts`), each naming its field, with
  `not-a-version`, `seal-differs` and `names-another-ticket`. A format version below 1 reads `older-format`; one above it,
  or none, is damage. An entry kind or a key this build does not know damages the record. Why: one vocabulary of field
  problems across the stored records, and a field named in the alert tells a person what to undo.
- **Names in a run's context.** Built: a name matches a stored file ignoring letter case, `*` stands for any run of
  characters, and `meta.json` is not served before 5.H. Why: 2A section 4.2 makes two names that differ only in letter
  case one name wherever names are matched, and section 6.3 gives `meta.json`'s answer to 5.H.
- **Bytes through the atomic-file library.** 2A section 4.2 widens `writeFileAtomically` to bytes. Built:
  `writeBytesAtomically` beside it, and `createWholeFileAtomically` widened. Why: a spec of `cli/tickets/` that 2.D owns
  reads `writeFileAtomically`'s calls as text, so widening it would break a file 2.B does not own ("Add beside").
- **A name the files storage cannot hold** (empty, `.`, `..`, or with a path separator, or a ticket number that is not
  all digits). Built: answered `unreachable` with the name, never thrown and never written. Why: the adapter answers
  verdicts, and no such name reaches it from forge's side.

## 2.F

- **Which round the two controls by hand take from the log** ("as Hephaestus's launches do"). Options: Hephaestus's
  count alone, the review jobs' granted rounds since the ticket last went into review, plus one; that count plus each
  `ticket rereview` logged since. Built: the second, in the one function the launch uses (`Playbook`,
  `nextReviewRoundOf`). Why: by hand no review job ends `round-granted`, so the first would number every bar of a
  by-hand review 1; Hephaestus never logs `ticket-rereviewed`, so its launches count as before. Amended after review:
  the two controls also go one past the highest round a `review-recorded` holds since the ticket last went into review
  (`Playbook.nextReviewRoundByHandOf`), so a bar added after a review that held or did not hold never repeats its
  round; Hephaestus's launches keep the count alone, since a reviewer carrying on its own review stays in its round.
- **Where a refused waiver, or a grant whose proposals are gone, sends the work.** Options: back to the builder, as
  today; to the reviewer, as a review that does not hold. Built: the reviewer; the job ends `does-not-hold` with its
  cause and the ticket stays in review. Why: the work is past the review, and [53] and [147] give work after the review
  to the agent that last knew the code, the reviewer that proposed the waiver.
- **How a review that does not hold reaches its own reviewer.** Options: keep the review job alive and resume it; end
  it `does-not-hold` and carry its session on in the next review job of the same round, as a builder's session was
  carried on. Built: the second. The ticket stays in review, the Playbook launches the round again, and
  `JobResumption.sessionOwnerJobIdOf` carries the reviewer's session on, told the items that do not hold and the
  findings of its newest review record. Why: it reuses the launch, the gates of the review phase, the rework count from
  the job's start and the round verdict as they are, so a fix over the threshold gets a fresh reviewer by the rule that
  already grants one. A review that ended before its reviewer, its branch not brought up to the target, still goes back
  to the builder: the ticket going back in progress tells the two apart.
- **Whether the round rules gate the fresh reviewer of a reviewer's own fix** ([53], [147]). Options: a fix over the
  threshold always gets a fresh reviewer; the same round verdict as any review. Built: the round verdict: round 2 on
  the rework alone, from round 3 on only when the findings also converge, else the work passes on with the
  `rounds-not-converging` notice. Why: [53]'s "second review" is round 2, which the rework alone grants; a fix pass is
  the same reviewer's rework, and without the convergence rules each round that does not hold could ask for one more
  reviewer with nothing to bound the rounds. `docs/cli.md`'s row says so.
- **What bounds a reviewer's own fixes.** Options: the failed passes; the red-handoff ladder of its session. Built: the
  ladder, as the builder's returns were counted: each return counts with the reviewer's red handoffs, the one past
  `RED_HANDOFF_RESUMES_BEFORE_PARKING` parks the ticket `red-resumes-spent`, and an unhold gives the reviewer a fresh
  count of both its returns and its red-handoff resumes, since a review keeps its round where a build after an unhold
  starts a fresh attempt. Why: it keeps the bound of today's return and leaves `FailedPassUtil.ts`, which 2.F does not
  own, unchanged.
- **A stored claim with `handoffContradicted`.** Options: refuse the log, as an older stored format before 1.0; read it
  and keep the known keys. Built: read, the field dropped on reading (`LogFileIngestion.spec.ts` reads such a line).
  Why: the log is one file the board cannot set up again without losing its history, and its reader already keeps only
  the known keys of a claim.
- **The retake of `FrozenLogProblems.json`.** The case "a claim whose handoffContradicted is not a flag" is removed,
  since the reader no longer checks the key [124]; the thirteen stored `review-recorded` samples of the other cases drop
  `"handoffContradicted":false` from their claim, so each sample is a line forge writes today. Every other row, and
  every sentence, is unchanged.
- **The finding class `handoff-claim-false`.** Options: remove it from the vocabulary; keep it. Built: kept. Why: no
  decision names it, and removing it would make every stored review that used it unreadable; a reviewer that finds a
  claim false without a hand-over can still use it. Its wording is for 6.A's instructions.
- **Who is "the next agent of the step that asked"** [152]. Options: the next job of the asking job's kind; the next
  build or review job of the ticket. Built, after review: the next job of the asking job's kind, build or review, on the
  ticket, for an answer that came after the asking job ended (`LaunchFacts.outlivedAnswersOf`). The asking job is the
  one job live on exactly the question's tickets when it opened, since the log's `decision-opened` and `incident-opened`
  name the tickets but not the job; a question of another kind of job (a document, pipeline or merge agent, the
  product owner), or one whose asker is not the one live job, reaches no builder or reviewer. Why: [152] names the
  step that asked, and [125] keeps a reviewer from being told a builder's answers.
- **Where the answer is "shown on the ticket".** Options: a new ticket record in the log; the existing
  `decision-answered` and `incident-answered` records. Built: the existing records, nothing new; showing them on the
  ticket is open. Why: a new kind of record reaches the monitor's map (`MonitorSnapshotAssembly.ts`) and the contract,
  which 2.F does not own. `lines/2-F-unowned.md` item 5 gives it to 2.G (the ticket's answered questions in the
  contract) and then 2.H (Gaia's ticket page shows them).
- **The findings a refused merge after a conflict re-review names.** Options: a review record; the re-review's report.
  Built: the report's findings, each `<class> in <file>: <summary>` under "Does not hold: <items>". Why: a conflict
  re-review records no `review-recorded`; its report is the only record of it.
- **The frozen table of 0.C.** No record of the table loses a field: `review-recorded` keeps `claims`, whose items the
  table does not hold, and the table already leaves the hand-over, the review account and a review that does not hold
  out ([124], [147]). Built: no amendment; twenty separate runs of the frozen spec are green.

## 2.D

- **Who writes the ticket's own document in stage 2.** No run of the Ticket step's agent exists yet, and the hand-over is
  2.E's. Options: build a Ticket agent now; keep the filer's text as version 1 of `ticket.md` (against 2A-D1); keep the
  filer's text as the ticket's request and leave the own document not delivered until its step's agent hands it over.
  Built: the third. `ticket add --body` and `ticket edit --body` set the request, edited while the ticket is a draft or
  ready for review and refused from committed on, as the body was; readiness, the landing's Acceptance and the
  builder's `{{ticketBody}}` read the request. Why: 2A section 8 makes filing write no version and hands the request to
  the first step's agent; reading the request where the text is read keeps every route of today running until 2.E
  and 6.A give the Ticket step its run.
- **Where the clash of two rows' Delivers is refused.** Options: at every edit of the draft; at "Update pipeline" only.
  Built: a name without `*` that another row already delivers, an entry its own list fully covers, the own document
  that is not one file and a storage not installed are refused at every edit (the dialog's check); two entries with
  `*` that a name could match both are refused at "Update pipeline" only, at the later row, with the shortest name
  both match as the example. Why: decision 156 gives the clash to "Update pipeline", and an edit in two steps must not
  be blocked half way; the dialog's refusals are those 1A section 9 places in the dialog.
- **Which rows are compared across.** Built: the rows of one route, each with forge's own files (`meta.json`,
  `code-approval-notes-*.md`) first; a row switched off still counts. Why: a ticket runs one route, and a step switched
  on again delivers again.
- **A file's place in the flow before 3.A stores it.** Built: read from the ticket's status: a draft is at the earliest
  step of its Ticket phase whose closing approval has not signed, a ticket ready for review at its last approval,
  committed and in progress at Builder, in review at Reviewer, reviewed at Airlock merge, settled past every row. The
  approvals' "You must sign off" are forge's defaults (`spec.md`, `plan.md`, `ticket.md`) until 5.A stores them. Why:
  2A section 9 derives the position from the status and jobs in stage 2.
- **A ticket's state's format.** Built: `ticket-states/<number>.json`, format 1, the required keys first in a fixed
  order and each optional key only once set; a key the board does not know makes the state unreadable. Why: a JSON
  record has a fixed shape (2A section 3), and an unknown key is how an older or newer writer shows.
- **A board of the older ticket files.** Built: a `.md` file under `<data>/tickets/` or a file under
  `<data>/committed-content/` refuses the whole board, verdict `older-ticket-store`, with `OLDER_FORMAT_ADVICE`. Why:
  decision 46 and the root's rule before 1.0; the folder `<data>/tickets/` is the files storage's now, which holds
  folders, never `.md` files.
- **The installed reference's `contentHash`.** The surface spec of what is installed fails once the CLI drops a field
  an installed file names, and the raise is 2.E's alone. Built: the field is carried in
  `FIELDS_THE_INSTALLED_FILES_NAME_UNTIL_THE_NEXT_RAISE` of `cli/InstalledSurface.status.spec.ts`, handed to 2.E. Why:
  `bun run verify` stays green at S2-D without a raise 2.D may not make.
- **The waiver's review round.** Built: the round of the ticket's newest `review-recorded`, the review that proposed it;
  1 where none is recorded. Why: the waiver entry names its round, and the proposing review is the one the landing
  accounts from.
- **A Ticket phase row whose approval is switched off.** Options: the row stays open for good; it closes once the flow
  moves past it by status; it closes once it delivered a file. Built: it closes once a version of its own file is
  delivered, so a draft on "Spec, then plan" with the spec's approval off moves to the plan when the spec arrives.
  Why: a draft has no status of its own per row, and the delivery is the only fact the record holds of that row.
- **The Re-review row's place.** Options: the review round from the log; the newest review job's role. Built: a ticket
  in review is at the Re-review row while the newest review job launched on it is a re-reviewer's. Why: the launch
  record names the role the hand-over comes from; the round count can pass a review by hand that launched no job.
- **A queued file judged by the storage.** Built: the storage checks the standing each file had when the change queued
  it, not the standing after the whole change. Why: a hand-over and the move it causes are one change; judged after,
  the file is past its step and the write would be refused unrepaired.
- **A waiver on the page.** Options: read each ticket's record on every page read; keep the records of the store's
  newest write. Built: the store keeps the records its newest write left, and the reading Board opens on them. Why:
  the page's read is synchronous and takes no lock; Hephaestus writes on every pass, so the page is at most one pass
  behind, and a store that has not written answers no waiver.
- **The held ticket's log entry.** Built: `ticket-record-held` with the record's `verdict`, and `ticket-record-released`,
  each logged by the pass that first sees the change; the refusal is `ticket-record-unusable`. Why: `ticket-held` is
  the user's hold's log kind already; a second meaning under one name would mislead every reader of the log.
- **A ticket's storage when its version cannot be found.** Kept: the files storage, as `lines/2-B-to-2-D.md` item 1
  states for a `pipelineVersion` that names no version file. Why: an unreadable pipeline is refused by every write
  already, and 2.B's port was built and specified on this rule.

## 2.C

- **Which constitution a run reads** (`stage-1-leftovers.md`, item 11). Options: ask git for `forge/constitution.md` at
  every launch and read the installed default when the main line holds none; keep 1.E's reading, the board's once an
  Apply stored the constitution's sources; read it from the main line while the main checkout holds the tracker's
  `forge/constitution.md`. Built, after the first review round: the second and the third together. The board has its own
  constitution once an Apply stored its sources or the main checkout shows the file
  (`BoardContents.constitutionInCheckout`); a launch then reads it at the main line's tip
  (`InstructionFiles.mainConstitutionOf`), reads the installed default only where git confirms the tip holds no such
  file, and refuses `instructions-missing` naming the file where git cannot read the main line. Why: a checkout off the
  main line no longer hides an applied constitution; a failing git no longer swaps in the default without a word; a
  constitution that came by a pull or a clone is still found; and a board with neither asks git nothing, so the frozen
  table of 0.C holds with no amendment.
- **The served path of a constitution the main line lacks.** Options: serve the path a launch would read, which needs
  the state read's own main line reading in `BoardState.ts` and `HephaestusRoutes.ts` (2.G's); serve
  `InstructionFiles.trackedConstitutionPathOf` as before. Built: the second, an accepted divergence in stage 2: a
  `forge/constitution.md` the checkout shows but the main line does not hold yet is named by the state read, V11's list
  and the versions' numbering, while each launch reads the default. Why: forge alone writes `forge/`, so the case is a
  hand-placed file not yet committed; the files that would close it are 2.G's (`lines/2-C-to-2-G.md`, item 10).
- **The folder's name.** Options: the literal `forge`; derived from `PRODUCT_NAMES`. Built: `BOARD_DOCUMENTS_FOLDER` is
  `PRODUCT_NAMES.PROGRAM`, `forge` for this build. Why: `.claude/rules/forge.md` derives every folder from
  `PRODUCT_NAMES`, so the build and the released program never write each other's board documents in one repository.
- **The one commit of board documents.** Options: a new module and job kind; the constitution commit made general.
  Built: `ConstitutionCommits.commitBoardDocuments` takes any set of `BoardDocumentCommit`s; the job kind
  `constitution-commit`, its refusal reasons and the module names stay; one constitution keeps its subject, any other
  set shares `Update the board documents`. Why: the job kind and the reasons are stored values, and an Apply is still
  the one caller in this stage.
- **The refusal of a branch that changes `forge/`.** Options: a check at the landing; a Customs check of the job's own
  range; a Customs check of the branch as a whole against its target. Built, after the first review round: Customs
  V20, `board-document-changed`, in the builder's, the reviewer's and the Airlock agent's columns and in the resolution
  scope of a tracker in a folder. A job with a target (every build and review) is judged on the branch's net change
  against it (`merge-base <target> HEAD`, then the `-z` diff), so a `forge/` commit of a failed, blocked or wound-down
  attempt is refused with the attempt that passes, and an attempt that undoes it passes; a path the branch holds only
  through a merge of its target passes. A resolution, with no target, is judged on its own range. It fails the job as V5
  does, never sends the session back. Why: attempts share the ticket's worktree and no path resets it, so only the
  branch as a whole says what lands; both calls are of shapes Customs and the launch check of the agent configuration
  ask already, which on a branch off the main tip are the same calls, so the frozen table of 0.C holds with no
  amendment. A session that wrote a board document is not coached into another try.
- **A root tracker's Airlock work.** Options: run V20 on every resolution, red gate fix and conflict re-reviewer fix;
  judge a root tracker's Airlock work as its data folder and agent configuration are: a resolution by V10 alone, a fix
  by no scope check. Built: the second. Why: a check of a root tracker's Airlock work asks git calls the frozen table of
  0.C does not hold (the conflict flow), which the cut forbids in this package; the gap is the one V5 and V13 have, and
  an amendment of the table with its decision closes all three. It narrows the cut's Done-when "a branch that changes
  `forge/` never lands" for that work; `lines/2-C-unowned.md` item 9 asks the cut owner to narrow it or amend the table.
- **A board document's versions.** Built: `BoardDocumentVersions.versionsOf`, `git rev-list <main line> -- <path>`,
  newest first, with a recorded call shape and no caller in stage 2. Why: [134] and [173] make the commits the versions,
  and no screen of stage 2 shows them; 6.D and 6.E read them.

## 2.G

- **Forge's system version for a ticket's artifacts.** Options: a minor, 6.1, for added endpoints, keys, an edit kind and an
  attention kind; a major, since a closed union of the monitor and the board gains a value. Built: 6.1, the minimum staying
  6.0, and `monitor` staying 6. Why (corrected in the first review round; the precedent of forge 4.5 was wrong, its incident
  kind is an open text): the attention kind, its stamp word and its action label are closed lists, so a Gaia built for 6.0
  cannot read a 6.1 forge that holds a ticket. Forge 6 is not released (main serves 5.0) and its minimum is 6.0, so no
  released client reads it; a further raise of the same unreleased major would keep nothing. `hephaestus-api.md` states this
  as the rule "A major not yet released"; the release fixes the numbers again.
- **Gaia's fleet for the held ticket.** Options: raise `fleet` to 13 and serve 12 beside it without the new kind; keep 12.
  Built: 12, with `ticket-held` named in its row of `contracts.md`. Why: the fleet's one reader is Gaia's own page, which the
  same Gaia serves; a page of 4.8 or older left open across the update shows the entry without its kind's word until it is
  loaded again, which does not merit a second fleet endpoint and the code to filter it.
- **The routes of a ticket's artifacts.** Built: `tickets/{ticketId}/artifacts` (the list, or the hold), `.../{fileName}`
  with `?version=` (the bytes), and `artifact-storages` (installed storages and the applied version's choice), each v1.
  Why: the list and the storages need the storage port, whose reads are asynchronous; the board document is built
  synchronously on every publish, and a storage's reachability may be slow.
- **The ticket's folder and storage.** Options: on the storages' answer; on the ticket's list. Built: the list names
  `storageAdapterId` and `folder`, since both are a ticket's own; the storages' answer names what is installed and the
  board's choice. Why: TK6's "Open the ticket's folder" and the storage's name over a held list are read with the list.
- **A file the route does not serve.** Options: a refusal of `OperationRefusal` with words of its own; a plain 404 with
  the port's verdict. Built: 404 `{refusal: 'artifact-not-served', verdict}`, and Gaia answers its own `not-found`. Why:
  the list already says why a file is not served; a new refusal wording is the shared forge files' owner's, 2.C's in this
  group, and the page needs no second sentence.
- **The bytes' content type.** Built: `application/octet-stream` with `nosniff`, `sandbox` and `no-store` at forge and
  at Gaia, the bytes unchanged. Why: the file's name says how to show it; a type forge guessed would let a browser run
  an HTML artifact outside 2.H's frame.
- **The held ticket's attention.** Options: from the log's newest `ticket-record-held` without a release; from the
  Board's held tickets. Built: both, the log's first with its stamp, then a ticket the Board holds that no pass logged
  yet, its stamp empty; `metaText` names why by the verdict, the stamp word `held since`, the action `Open`. Why: the
  read side's Board knows the records only after the store's first write, and the log alone misses a hold until a pass.
- **The storage's refusal place.** Built: `{row: null, field: 'ticketArtifactStorage'}`; a Delivers entry's place is its
  step's row with the field `delivers[<n>]`. Why: "Stored in" is the board's and no row's; the entry's index lets the
  dialog mark the one entry.
- **The older ticket store in Gaia.** Built: nothing; Gaia shows the forge's refusal sentence as it is. Why: Gaia types
  no unreadable tracker's file, and rule 4 shows a forge's refusal verbatim.
- **`CommandRoute.ts`'s channel** (stage 1's leftover 4). Found: the route already sets `commandChannel: 'api'`, and
  `HephaestusRoutes.pipelineRecord.spec.ts` holds that an update and a rollback from a client record `api` and the
  same update from the command line `command-line`. Built: nothing more.

## 2.E

- **Who delivers `ticket.md` in stage 2.** No run of the Ticket step's agent exists (2.D's reading). Options: build a Ticket
  agent; let the end to end spec plant the file; User's `artifact edit` at the Ticket step. Built: the third; the spec's
  `ticket.md` is delivered by User at the Ticket row while the ticket is a draft, stamped `person` at row `ticket`. Why:
  2A section 8 lets User write the own document at its step, and the edit is the verb 2.E builds; the agent is 6.A's.
- **Where the job folder is.** Options: `<data>/jobs/<J>/`, which the session cannot write; a folder beside the ticket's
  worktree; one inside the job's Hatch folder. Built: `<worktrees>/hatch/<J>/hand-over/`, made at launch. Why: the Hatch
  folder is the one folder a session may write besides its worktree, so no sandbox rule changes, and it is outside the
  worktree [64]; `artifacts` is the storage's own folder name, which the storage boundary spec keeps to the storage.
- **How the read files reach the Board.** Options: in the command, as base64; every file read outside the lock and carried
  in the hold's context; the folder listed outside the lock and only the matching files read in the hold. Built: the
  third. The folder is listed with sizes outside the lock with the pending requests and passed to the applier as
  `ControlContext.handedOverFolder`, with a reader; the applier reads and hashes only the files that match the row's
  Delivers, before the Board's change. A link is never followed (`lstat` and `O_NOFOLLOW`), and a folder swapped while
  it is read gives nothing read. Why: a working file of any size is never read, on no pass; the storage writes the same
  bytes in the hold anyway; [64] asks for the read before the Board's change, which holds. A Delivers that changes
  between the listing and the hold can name a file as ignored that now matches: the agent hands over again.
- **The answer's way back.** Built: the Hatch reply's `done` variant carries `handOver`, printed after the `done` line; a
  reply rebuilt from its `hatch-applied` record after a lost reply carries none, and a second hand-over answers again.
  Why: a repeated hand-over is harmless (same bytes add no version), and the log keeps no answer it never needs.
- **A too large file.** Built: named as too large in place of the missing entry it would fill, never read; a file the row
  delivered before that grew past the limit is withdrawn by that hand-over, as the answer says. Why: [181] names it as a
  missing file is named; the hand-over holds what forge can store.
- **The run's end.** Options: a resumable Customs check; a failed pass. Built: Customs V21 `expected-artifact-missing`,
  last in the builder's and the reviewer's columns, not resumable, so the job ends `failed` and counts as a failed pass;
  `ExpectedArtifactsUtil.shortfallAtRunEndOf` is the one function, reading the record and the folder's too large files.
  Why: [65] and [181] say a failed pass; 4.B calls the same function at a script's end.
- **Which roles hand over.** Built: builder, reviewer and re-reviewer, each for its own row (Builder, Reviewer, Re-review);
  the Bouncer refuses every other role. Why: a conflict re-reviewer, the product owner and the Assistant have no row
  whose Delivers they fill.
- **More files than an entry takes.** Built: stored as 2.D's matching stores them, named `tooMany` in the answer, and not
  a failed pass at the end. Why: [157] counts the entry's files; only a missing or too large file fails [65], [181].
- **`ticket edit` without its body options.** Built: `--request <markdown>` and `--request-file <path|->` replace the whole
  request; `--append`, `--body` and `--body-file` are gone from `ticket edit`; `ticket add --body` still files the request;
  `ticket show --json` names it `request`; the command's field is `requestText`. Why: 2A section 8 keeps one edit of the
  request; an append was the body's, which nothing appends to any more [123].
- **`artifact edit` from a session.** Built: never relayed (`UNRELAYED_VERB_OF_CONTROL_KIND`); a session changes its
  step's files only by its hand-over. Why: 2A section 8 makes the product owner's relayed edit no artifact edit.
- **The first message.** Built: the builder's and the reviewers' briefs name the job folder (`{{artifactFolder}}`) and the
  step's file names (`{{deliveredFiles}}`, one sentence, "no file" by default) and tell the agent to run the verb. Why:
  [64] names the folder in the first message; [124] makes the default Delivers empty.
- **The frozen table of 0.C.** Built: no amendment; filing's verbs are not in the table, and twenty separate runs of the
  frozen spec are green. Why: the table holds the route from a committed ticket.
- **A resumed session's job folder.** A reviewer fixing its own review, a builder catching up with the target, or a new
  build or review job that resumes a stale-green session runs under a new job and so a new Hatch folder, which its
  sandbox alone may write. Options: key the folder to the session's first job, with a second writable folder in the
  sandbox; copy the folder it worked in into the new one at launch and name the new one in the resume message. Built:
  the second; the job whose session it carries on is the newest of its kind and ticket that ended before it launched
  (`LaunchFacts.sessionPredecessorJobIdOf`, given the stale-green owner as the launch reads it). Only the first instance
  copies, before a session of the job could write its folder; a new folder that is a link gets nothing, and each file
  is made new without following a link, so no write leaves the folder. Why: no sandbox profile or frozen table changes,
  and a hand-over from the new folder withdraws nothing the row delivered before.
- **A run that ends while its ticket is held.** Options: judge it on the record, which fails it; skip V21; wait. Built:
  the job waits in Customs while the ticket is held, as it does on an unreadable start; once the record is usable, a run
  whose ticket was held after its launch (a `ticket-record-held` record) has its folder handed over by the pass in the
  hold, then V21 judges it. A refusal of that hand-over leaves the record as it is. A record made usable again changes
  nothing the pass's fingerprint reads, so the sweep forces a pass while a job waits in Customs on a held ticket, as it
  does for a held target. Why: 2A section 6.2, "A held
  ticket": the run keeps its hand-over in its folder and the pass hands it over once the ticket is usable again.
- **Document agents do not hand over in stage 2.** Options: give the Spec and Plan agents a job folder, the verb and
  V21 now; defer. Built: deferred; `DocumentAgentPrompt.md` names no folder, and the document agent's Customs column has
  no V21. Why: a document agent still delivers its spec or plan through the old document path, since 2.D did not move
  the spec and plan onto the port (`lines/2-D-unowned.md` item 8); a hand-over of its row's other files beside that
  path would split one row's delivery over two stores. The package that moves the spec and plan onto the port gives the
  document agents the folder and the hand-over with it; 6.A words the prompt (`lines/2-E-unowned.md` item 9).
- **The hand-over's log record.** Built: none; the ticket's record holds each version and withdrawal, and the hand-over
  writes no log record and no `madeFrom`. Why: the record's type is open with `lines/2-D-unowned.md` item 8; its taker
  writes the record with `madeFrom` from the hand-over (`lines/2-E-unowned.md` item 10).
- **The Hatch format.** Built: `HATCH_FORMAT_VERSION` raised to 2: the reply carries `handOver` and `ticket-edit` names
  its body `requestText`. A request of format 1 waits for a Hephaestus that reads it. Why: a stored file of an older
  format is refused before 1.0, not read in a new shape.
- **`artifact hand-over --json`.** Options: drop `--json`; print the answer as JSON. Built: the second; the `done`
  line stays prose, as every relayed verb prints it, and the answer follows it as JSON. Why: every command but `hook`
  and `help` takes `--json` (`HelpText.flags.spec.ts`), and a script reads the answer's lists.

## 2.H

- **Where a ticket's artifacts open.** Options: a section of the detail panel's ticket form; a page of its own. Built: a
  route-only page at `artifacts/ticket/<id>[/file/<name>[/version/<version>]]` under Tickets, its view in
  `page/board/views/ticket-artifacts/`, linked from the ticket's Overview as "Open the artifacts" and from the held
  ticket's entry in what waits on User. Why: the specification draws TK2 as the ticket's page with a breadcrumb and a
  three-column table that a side panel cannot hold, and a view may not import another, so the detail panel links to it.
- **What "Open" shows of a markdown artifact.** Options: the documents page's preview, which lives in another view; the
  page's own drawing. Built: the markdown drawn from its text by the page's renderer into the sandboxed `srcdoc` frame
  without scripts, as a ticket's description is. Why: a view imports no other view, and hoisting the documents page's
  preview with its comments, proposals and diagrams is a move for the editor's stages (5.D, 6.F).
- **Who uses a file in the Artifacts panel.** Options: "Used by nobody yet" for every file, as the record holds no Context;
  the order of the pipeline. Built: the order: every agent step after the deliverer uses the file, the approval right
  after its step in the Ticket phase signs it off, and the ticket's own document is also available at Approve the code.
  Why: it is what a run of this stage is given and what the drawn lines say; the record's Context and sign-off lists
  replace it when they come (4.A, 6.C).
- **What a name in an open Artifacts row does in edit mode.** Built: it folds that step's Details open, as in view mode.
  Why: the new pipeline view has no step dialogs yet (6.F); a link that opens nothing would mislead.
- **The sign-off column of a delivered file no approval signed.** Built: "Also available" once the file is past its step,
  nothing while its step still runs. Why: the list names no approval's "You also see" yet; a file still being written
  is not available to anyone.
- **"Open the ticket's folder".** Options: a new Gaia command that opens Finder; the path shown. Built: the button
  "Show the ticket's folder" folds out the folder's path under the alert, named for what it does. Why: a command that opens a folder is a new Gaia contract kind with a server
  feature, more than this package's screens; it stays for a later Gaia package (9.D proposed).
- **How the artifact frame gets the artifact.** Options: the server serves the artifact's bytes as the frame's document;
  the page posts them to a fixed frame page. Built: the page posts the HTML once over the versioned `gaia-artifact-frame`
  protocol, and the frame writes it as its own document. Why: the frame then needs no session and no route that serves a
  ticket's bytes as HTML under Gaia's origin, as the diagram frame does.
- **How the page keeps the artifact from navigating away.** Found in headless Chrome: written before the frame's own page
  has loaded, the artifact cuts that load short, so the frame loads once for both and an artifact's navigation was not
  caught; one that navigates while it is written was never caught, and the remote page then ran in the frame under its
  own policy. Built: the frame's `csp` attribute holds every document of the frame to its policy, and the frame's files
  answer `Allow-CSP-From` with Gaia's origin, so the browser refuses a page the frame navigates to; and the page sends the
  artifact only once the frame's own page has loaded, so a load past the second is a navigation and takes the frame down.
  The navigation's request is still made, as the security review says.
- **What of Gaia's origin the artifact frame loads.** Options: `'self'`; the frame's script by its full address. Built:
  the full address, built for Gaia's origin when the policy is served and when the page sets it. Why: `'self'` let an
  artifact's `<script src>` ask Gaia's server for any path.
- **The held ticket in the fleet's attention view.** Built: "Held" in the error tone, opening the ticket's artifacts, as
  in the board's inbox. Why: the same entry should read and open the same from both places.
- **A withdrawn file opened at its last version.** Built: "Withdrawn · the last version · <who, when>". Why: no later
  version exists, so "An earlier version" would mislead.
- **The held ticket's colour.** Built: "Held" in the failure colours, as an escalated question's row, and counted on
  Tickets. Why: a held ticket is a record that failed and needs User; TK6's alert is the same failure.
- **`--artifact-frame-ground`.** Built: set once in the light block and named in `StyleContract.spec.ts` among the tokens
  the same in both themes, read only from the frame's rule in the new `artifacts.css`.

## The close of stage 2

- **Who takes the move 2.D did not build.** Options: leave S2-D open and send 2.D back before stage 3; give the move to
  the stage that first reads it (4.C, whose agent hook reads a run's context); a continuation package 2.I now. Built:
  2.I, cut from the run's branch, beside 3.A, merged before 3.B is cut. Why: stage 2 is merged and green, so sending 2.D
  back blocks nothing it guards; 3.B and the move both change `Board.ts` and the log's types, so the move goes first;
  and stage 4 should not start with stage 2's Done when still open.
- **Who shows the answered questions on the ticket.** Options: 2.G and 2.H as 2.F proposed (both merged); 5.E and 5.F;
  6.E and 6.F. Built: 5.E, then 5.F. Why: stage 5 builds what asks User and what User answers on the ticket, so the
  answer is shown beside the other asks.
- **The program check spec's bound.** Options: plant the programs once and launch them before the cases; raise the
  bound. Built: the bound raised from 500 ms to ten seconds, fixed on the run's branch since no package owns the spec.
  Why: on this machine the first launch of a freshly written script waits one to three seconds on the system's scan,
  and a warm-up launch cannot be made of the program that hangs; every case already has the shared 90-second deadline.

## The cut of stage 3

- **Where 2.I runs.** Options: beside 3.B in one group, each owning part of the shared files; alone before 3.B. Built:
  alone, in group 1, and 3.B cut from S2-I. Why: both change `Board.ts`, `TicketDocuments.ts`, `Jobs.ts`,
  `Playbook.ts`, `DocumentAgentControls.ts` and the log's types, and 3A's list cites the document's members that 2.I
  moves; two owners of one file in a group are against the cut's rules.
- **2.I's effort.** Options: medium, as 2.D ran; high. Built: high. Why: it is the part of 2.D that three review rounds
  left open, about a hundred files with the document agents' flow and its stored records, each of which must keep
  working.
- **Who gives the document agents the job folder and the hand-over.** Options: 2.I, which moves the spec and the plan
  onto the port; 6.A with the instructions. Built: 2.I, with 6.A wording the prompts. Why: 2.E deferred it only because
  the spec and plan were not on the port (`run-readings.md`, 2.E); once they are, a row's other files would otherwise
  be the one delivery with no hand-over.
- **Who owns the rule file and the CLI reference in stage 3.** Options: no package, as the handoff's table says; the
  shared forge files' owner of each group. Built: 2.I, then 3.B. Why: 2.I needs them as 2.D and 2.E did, and 3.B adds a
  refusal, a stored key and two records that `docs/cli.md`, `docs/reference/refusals.md` and the rule file name.
- **The stage's end to end.** Options: a new drive spec with a hook list given by the spec; the frozen table only, as
  the handoff says. Built: the frozen table of 0.C, with no amendment, owned by 3.B; the earlier stages' end to end
  specs pass with it. Why: nothing runs a hook in stage 3, so a drive with a list would wait for ever; the waits are held
  by 3.B's interleavings spec in the domain.
- **A held ticket at a hook point** [182]. Options: the Playbook's leave passes it over, as dispatch does; it leaves
  and its exit is refused. Built: passed over; it keeps its hook point until it is released. Why: a held ticket's writes
  are refused, so a leave would fail in Hephaestus's hold every pass; a held ticket keeps its state, as a parked one
  keeps its hook point (3A section 1).

## 3.A

3.A wrote no code; each reading below is in its note's section 9, and 3.B builds it.

- **The format of the ticket's state** (9.1). Options: an optional key `hookPoint`, the format stays 1; a required key
  with `null`, the format rises to 2. Built: the optional key. Why: a state without it means a ticket at no hook point,
  so nothing stored before reads wrongly, and the reader refuses an unknown key, so a newer file never reads as older.
- **The status of a ticket at a hook point** (9.2). Options: the status it entered with; the next phase's status; a
  status of its own. Built: the status it entered with, the move into the next phase being the exit. Why: the frozen
  table holds the statuses, and a next phase's status would make the ticket look ready to `candidateOf` and the
  Airlock's lists, so every reader would need the check.
- **The hook points around forge's merge of the main line** (9.3). Options: entered where the job ends, after that
  merge; entered before it. Built: after it, until 5.G removes the merge. Why: the merge is part of today's job and gated
  as its own; before it, it would run outside a job.
- **The exit when the board changes while a ticket waits** (9.4). Options: computed at the leave from the stored
  `entry`; the exit's move stored at entry. Built: computed at the leave. Why: [43] keeps only the list of hooks, and
  today's code reads the review switch at each move; `entry` is stored as a fact of the past.
- **A ticket that comes back to the queue** (9.5). Options: it enters the hook point before Approve the code again; it
  is queued directly. Built: it enters again, the queue its only exit. Why: it left the queue and its acceptance [36],
  its code or target changed, and with every queue an exit the queue's choke point has no plain queue to reason about.
- **A move by hand on a ticket at a hook point** (9.6). Options: each move back out of the flow clears the state first,
  with a record; all refused; the state kept. Built: cleared first, with `hook-point-left` and its `how`. Why: these are
  the deliberate overrides that repair a stuck ticket; [163] D17 returns a reopened ticket to `committed`, which enters
  `after-the-ticket` again.
- **A delivery by hand** (9.7). Options: it enters `after-the-merge`; it does not. Built: it enters, with no commit
  handed over. Why: [37] runs those hooks when a ticket is delivered, whoever landed it.
- **The agent of the step before a hook point while the ticket waits** (9.8). Options: a new message or findings return
  the work and the ticket leaves; the agent resumes while it stays. Built: the return. Why: one thing at a time [10],
  nothing beside the flow at a hook point [6]; 4.D and 5.D build the returns.
- **Records of an empty hook point** (9.9). Options: none, but where an earlier pass wrote one; both at every pass; none
  ever. Built: the first. Why: the audit trail is of hook runs; the newest record must name the newest pass's version;
  the frozen table holds with no amendment.
- **The age of a ticket's position** (9.10). Options: only a hook point stores since when; every move stores it. Built:
  only a hook point. Why: status and jobs already give the position at a step, and a position stored at every move is
  the mark one forgotten path makes wrong.
- **A ticket of a track at `after-approve-the-code`** (9.11). Options: entered at every queue under "You approve the
  code" and dormant under "Airlock only"; entered under both. Built: the first. Why: [171] runs those hooks with no
  approval, and [38] makes a hook point whose step is off dormant.
- **User's `ticket ready` of a draft** (9.12). Options: it enters `after-the-spec-or-ticket-step`, the commit its exit;
  it is refused while that hook point is not dormant. Built: it enters. Why: [35] runs those hooks whoever filed it, and
  refusing takes away a verb User has for a reason User cannot see.
- **`merge update` on a ticket at a hook point** (9.13). Options: refused in the offer and the domain; let through as a
  return. Built: refused. Why: it changes the code the hooks run on, or takes the ticket out of the queue while its
  state says it waits.
- **The findings of an abandoned finder** (9.14). Options: a `draft` finding enters `after-the-spec-or-ticket-step` and
  a `committed` one is a move back; both moves back. Built: the first. Why: a draft finding has had no submit hooks [35].
- **The version a hook point reads** (9.15). Options: the Ticket phase's from the ticket's own version, the rest from
  the applied one at entry; the applied version everywhere. Built: the first. Why: [176] has a ticket finish its own
  route, so the applied version would skip a "Spec, then plan" ticket's `after-the-plan` hooks [11].
- **An effect reading on a ticket at a hook point** (9.16). Options: let `effect-reading` through the launch choke
  point; hold it until the ticket leaves. Built: let through. Why: it reads a document's effect for User and moves
  nothing of the ticket.
- **The document agent while its document waits** (9.17). Options: it stays `awaiting-answer`, its own turn's resumes
  let through and a new message a return; every resume refused. Built: the first. Why: those resumes finish the turn
  that marked the document ready; refusing them would throw inside Hephaestus's hold.

## 2.I

- **The retake of `FrozenLogProblems.json`.** Options: leave the table, since the hand-over record moved no row; add a
  row for the new field shape. Built: one row added, "the made-from field madeFrom of artifact-handed-over holds an
  empty object", read as `fields.madeFrom.files is not a list`. Why: the table holds one row per field shape, and the
  log can give that reason since `artifact-handed-over` exists; every other row and every sentence is unchanged.
- **When a run's read-only copies go.** Options: at the end of the run, at each place a job ends; when the ticket's next
  run reads its files, the copies of every run of the ticket that is no longer live; never, until the ticket goes.
  Built: the second, with all of them going with the ticket (`ReadCopyFolders.removeReadCopiesOfEndedRuns`). Why: a job
  ends at many places, and a crash ends none of them; the next run's launch is the one place every leftover passes, and
  the live runs of the ticket keep theirs, so a plan's agent beside a spec's agent loses nothing.
- **What a document agent's version was made from.** Options: the files its row reads by Delivers, as a worker's
  hand-over; the spec version the plan's agent was given and its snapshot's commit. Built: the second: a plan's
  `madeFrom.files` holds the spec version its attempt names, a spec's none, and `mainCommit` is the commit its snapshot
  was stamped with. Why: that is what the agent read; its session writes the document, so it has no hand-over folder
  for its document.
- **An approval's main line on the old documents endpoint.** Options: the main line's tip at the approval, as before;
  the `mainCommit` of the approved version's hand-over record. Built: the second, empty for a version that a person or
  the edit session made. Why: [33] shows what a version was made from, which is the run's, and the approval keeps no
  commit of its own since the sign-off entry has none; the contract keeps its shape (`lines/2-I-unowned.md` item 13).
- **An unreadable session record on the documents endpoint.** Options: keep naming it as the spec and plan; name the
  record that is in the way. Built: `artifact-session`, worded "a ticket's edit session record". Why: the refusal names
  the file a person must repair; the route recording records no unreadable case, so it is not retaken.
- **A document agent's ready while its ticket is held** (review 2.I-D1). Options: judge V21 on the record, which reads as
  holding nothing and fails the job; let the ready pass with nothing written; refuse the ready as held and keep the job.
  Built: the third: V21 is not judged while the ticket is held, and `markReady` refuses `ticket-record-unusable`. Why:
  [182] holds a ticket whose record cannot be used without failing its runs, as a worker's job waits in Customs; the
  agent is told why and calls the document ready again once a message resumes it.
- **The versions the session record names** (review 2.I-D4). Options: the content hashes 2A section 6.4 names
  (`readyAtVersion`, proposals' base and applied versions); the numbers, a version's place among the file's version
  entries. Built: the numbers (`readyAtNumber`, `baseNumber`, `appliedNumber`, `forSpecNumber`, a comment anchor's
  `versionNumber`). Why: the record's version entries are only ever appended, so a number names one version for the
  ticket's life, and the session, its anchors and the endpoint's numbers move over unchanged; the hash stays the
  version wherever a sign-off or a run names it. 5.D may name versions by hash when the session serves any artifact.
- **What a run reads until a step's Context exists** (review 2.I-D5). Options: nothing beyond the ticket's text, spec
  and plan; every Delivers entry of the rows before the run's own in the ticket's flow. Built: the second
  (`ArtifactStepUtil.namesReadByRowOf`). Why: the record holds no Context list before 6.B, and stage 2 already reads
  the pipeline's order for "Used by" (`stage-2-leftovers.md` item 9). In the pipeline forge proposes the builder and the
  reviewers deliver nothing [124], so a reviewer gets no builder's file [125]; a board that adds one to the builder's
  Delivers gives it to its reviewers until 6.B lets each step name its own.
- **The texts a Board that only reads holds** (review 2.I-D2). Options: no texts, so the board document's ticket shows
  its request and a "Spec, then plan" ticket no Acceptance items; read them through the port on every read; the texts
  the store's newest write held, as its records are. Built: the third (`StoreReadFace.documentTextsAsLastWritten`, held
  by `BoardStateReader.ts`). Why: the read side is synchronous and reads the records the same way; Hephaestus writes on
  every pass, so the texts are as fresh as the records beside them.

## 3.B

- **The searches again at S2-I.** 3A's searches (sections 5 and 6) run at `60f6745bd` find the same lines in the same
  files, the line numbers moved as `lines/2-I-to-3-B.md` says. Two paths the list does not name were read by 3A
  section 4's rules: `Jobs.reopenEndedJob`, which moves an ended job back to `running`, reopens only an intake or a
  pipeline agent's session, which works no ticket, so it needs no check; and a document agent's ready reaches
  `TicketDocuments.markReady` through `DocumentAgentSessions.verifyTurnEnds` (2.I), which is the entry. Built: no
  further check. Why: neither starts a phase of a ticket.
- **Where the state's types live.** Options: `@types/Ticket.ts`, as 3A says; a file of their own. Built:
  `@types/HookPoint.ts`, with `HookPointName` moved there from `@types/Pipeline.ts`. Why: `Pipeline.ts` imports
  `Ticket.ts`, so a ticket's type that names a hook point from `Pipeline.ts` is an import cycle, which
  `ImportDirection.spec.ts` refuses; the new file imports neither.
- **The code handed over where the entering hold reads no commit or tree.** Options: a new git call in each such hold;
  the commit and tree as `null` where the hold read none. Built: `HandedOverCode.commit` and `tree` may be `null`. The
  waiver's grant reads the tree alone; a regate, a requeue and User's accept read no commit; a landing reads no tree;
  the accept takes its tree from the row's green and its target from the newest `merge-queued`. Why: the cut forbids a
  new call shape, which would amend the frozen table and the git recording; nothing reads the commit in stage 3, and
  the queue's exit needs only the tree, which every entry before the queue carries.
- **The body at a later exit.** Options: judge the ticket's text again when the Playbook's leave commits it; take the
  judgement made at entry. Built: the entry's judge for an exit in the same change; at the Playbook's leave the body
  counts as judged at entry, the documents' approvals judged again (`BODY_JUDGED_AT_ENTRY`). Why: the body's judge reads
  markdown, which the model cannot; the Playbook holds no judge; an edit while a ticket waits is 5.D's return.
- **The hook point after the ticket step on the other route.** Options: enter it at every submit, ready and finder's
  abandon; only on the single ticket route. Built: only for a draft whose own route is "Single ticket"; on "Spec, then
  plan" its documents enter the Ticket phase's hook points at their ready, and a submit, ready or finder's draft there
  commits or moves back as before. Why: [176] and 3A reading 9.14; the hook point there follows the documents.
- **A track's ticket after Approve the code.** Options: enter only while User approves the code; enter at every queue
  and let dormancy pass it. Built: the second, which is the same rule: under "Airlock only" the hook point is dormant
  [38]. Why: one rule of dormancy, read where every other entry reads it.
- **The leave while new work is held.** Options: derive it only when launches may start; derive it always but for a
  held ticket. Built: always. Why: the leave starts nothing, and the next phase's launch still waits for the pass that
  may launch.
- **A held ticket at a hook point** [182]. Options: pass over only a record hold; pass over any hold. Built: any hold,
  the record's and a park's among them. Why: a park keeps the hook point (3A section 1), and a hold of any reason keeps
  a ticket's launches.
- **`merge update` on a waiting ticket.** Options: `merge-update-of-a-ticket-not-waiting`; `ticket-at-a-hook-point`.
  Built: the second. Why: it says why, and the same refusal guards every move at a hook point.
- **The forecast at a hook point on the board document.** Options: add the step to the contract; leave it out of the
  board document. Built: left out, its later steps kept. Why: stage 3 changes no contract, and 4.F draws the hook point.
- **Where the key is documented.** Options: in `docs/cli.md`'s "A ticket"; in a section of its own. Built: "A ticket at a
  hook point". Why: `resources/templates/Reference.md` copies "A ticket" into an installed file, and 3.B raises no install
  version.
- **The records' activity.** Options: none; Forge. Built: Forge, as `ticket-record-held`. Why: a wait at a hook point is
  forge's doing; no record is written in stage 3.
- **A document's ready with its review off.** The session's ready shows the head approved at once, as it did; the
  pipeline's `ticket-document-approved` and the commit of a ticket whose documents are both approved are the exit, made
  when the ticket leaves. A waiting ticket's agents are not launched, so the plan's agent waits for the leave.
- **The retakes of the two frozen tables.** `FrozenTicketStateProblems.json`: the sentence of an unknown key lists the
  new key `hookPoint` last, and four rows are added for a stored hook point that is not an object, names a hook point
  the format does not know, lacks its `entry`, or hands over code without its target. `FrozenLogProblems.json`: three
  rows added, one per new field shape (`hook-point`, `hook-point-entry`, `hook-point-leaving`); every other row and
  sentence is unchanged. Why: each table holds one row per reason a stored file gives, and the new key and shapes give
  new reasons.
- **Which hook points a ticket passed, for its lists.** No record is written for a hook point passed with no hooks, so a
  list read for a hook point the ticket never waited at must know whether the ticket is past it (its list empty, 3A
  section 2) or before it (the list it would read now). Options: the ticket's place in the flow as
  `ArtifactStepUtil.positionOf` gives it; a record at every pass; the status alone. Built: the place, the hook points
  before it in the run order behind it, and every one once the ticket is done on main
  (`ArtifactStepUtil.hookPointsBehindOf`), with the hook point of each document its session called ready, as its row
  stays open until User approves it (`TicketArtifactMoves.hookPointsOfReadyDocumentsOf`). Why: 3A reading 9.10 gives a step's position to `positionOf` and keeps the
  log free of empty passes; the place already decides a file's standing, so the two read the same flow. A ticket in
  review stands at its reviewer's row while it waits in the queue, so the hook points around Approve the code read as
  ahead there (`lines/3-B-to-4-F.md`).

## The cut of stage 4

- **Where [183] is built.** Options: in 4.E with "May change the code", after 4.C and 4.D, as the handoff orders it;
  in a package of its own beside 4.D. Built: 4.E keeps [183] and is cut after 4.C only; "May change the code" is a new
  package, 4.H, after 4.D and 4.E. Why: [183] reaches every code agent's launch, which exists today, and needs 4.C's
  files, not 4.D's; split, it runs beside 4.D, and 4.H is no later than the handoff's 4.E.
- **4.E beside 4.C or after it.** Options: beside, each owning part of the launch files; after. Built: after. Why: both
  change `HephaestusWording.ts`, `HephaestusForeground.ts` with `DrivePassRequest.ts`, `ReportSchemas.ts` and the
  Customs files (an agent hook adds a launch, a report and a Customs column; [183] changes the gates of each), and two
  owners of one file at once are against the cut's rules. After 4.C it runs beside 4.D and costs nothing on the
  longest chain.
- **The contract and Gaia in two halves.** Options: one 4.F and one 4.G after 4.D, as the handoff says; the record's
  hooks (4.F, 4.G) after 4.A and the ticket's hook runs (4.I, 4.J) after 4.D. Built: the halves. Why: the record's half
  needs nothing of 4.D, so edit mode, the largest Gaia work, builds while 4.D does.
- **4.D whole.** Options: a domain part after 4.A and a drive part after 4.B, 4.C and it; one package after the three.
  Built: one. Why: the drive part needs every member of the domain part, so the split adds a link to the longest chain
  while 4.A takes about as long as 4.B and 4.C.
- **A script hook's run is a job.** Options: a job of its own kind, outside the agent slots, as an effect reading is; a
  run record of its own, as a merged tree's gate run is. Built: a job, `script-hook`, beside the agent hook's
  `agent-hook`, both added by 4.C in every file that branches on the job kind; 4.B builds the line, and 4.D joins the
  job to the line. Why: a restart finds a run in flight in `progress.json` with the other jobs; the job's id is the
  run's identity [34]; the job's records already reach the activity; and one owner adds both kinds to the same files.
- **The move past a hook by hand.** Options: 4.D, as the handoff's 4.D, 4.F and 4.G say; 5.C, as 3A section 8 says.
  Built: 4.D, with its command and its record of who and why; 5.C adds the move past an approval and shows every move by
  hand on the ticket. Why: the handoff is the plan of the run and a note is corrected to it; [29] lets a ticket whose
  hook could not run wait only until it is run again or moved past, so stage 4 needs both.
- **An agent hook's instructions in stage 4.** Options: offer "Write" in edit mode now; read the instructions as a
  board document committed under `forge/agents/<name>.md` on the main line, with "Write" from 6.F. Built: the second;
  4.A's refusal [178] reads the main line through 2.C's reading of the board's documents, 4.G shows the refusal's
  sentence at the hook's row without "Write", and the end to end spec commits the hook's instructions itself. Why: the
  board's documents in the draft are 6.D's and their editor 6.F's, and a dialog offers no control that nothing runs yet.
- **A hook done by User in stage 4.** Options: in 4.A's record now; in 5.A. Built: 5.A; 4.G draws PD25's frame only.
  Why: a type is built in the stage that runs it (handoff section 7), and the sign-off runs in stage 5 [51], [180].
- **The install raise of stage 4.** Options: 4.D, as the handoff's table says; 4.E. Built: 4.E, once, to 55, then 4.H.
  Why: the briefs' gate placeholders are the one installed change of the stage; a hook's instructions are the board's
  own document, and a new command makes no installed file wrong.
- **The rule file among packages that run side by side.** Options: an owner per group, with the others' lines; each
  package editing its own sentences. Built: 4.D, then 4.H, own `.claude/rules/forge.md`, `docs/cli.md` and the
  refusals' reference; the others add beside, change no behaviour a sentence states, and hand their new sentences. Why:
  one owner per file at a time, and no rule is untrue at any merge.
- **The verbs that run a hook again and move a ticket past one.** Options: under `hook`; under `ticket`. Built: under
  `ticket`. Why: `forge hook` is Claude Code's entry (`hook session-start`, `hook bash-domains`) and exits 0 whatever
  happens.

## 4.A

- **A hook's instructions: a field or the hook's id.** Options: a field naming the document under `forge/agents/`; the
  hook's id naming it. Built: no field; the document is `forge/agents/<hookId>.md` (`hookInstructionsPathOf`). Why:
  [163] D8b names the instructions by the stable id forge gives the hook, so a rename keeps them; the cut's "its
  instructions' name under `forge/agents/`" reads as that name.
- **Which format rises.** Options: the definition's and the draft's envelope; the definition's alone. Built:
  `PIPELINE_DEFINITION_FORMAT_VERSION` 7 to 8, which a draft carries as `definitionFormatVersion`, so a draft of format
  7 is older too; the draft's own `formatVersion` stays 1. Why: the draft's envelope did not change, and a format names
  the shape it guards.
- **Where each refusal runs.** Options: every hook refusal in the stored definition's check; the ones that read the
  whole pipeline at "Update pipeline" only. Built: a hook's own fields and its place (a secret beside the code, the code
  before Builder, "May change the code" off the two hook points, a block after the merge, "Returns the work" after the
  ticket) and its Delivers against another row are in `PipelineFile.definitionReadingOf`, so a dialog's check refuses
  them in place and a stored file holds none; what it reads against earlier rows, a return its phase cannot answer and
  two wildcard entries that clash run in `HookRulesUtil.updateProblemOf` at "Update pipeline" and at a `gate` verb that
  applies the draft; the instructions [178] at `pipeline update` only, which reads the main line. Why: 3.13's "The
  dialog" and "Update pipeline" columns, and an edit made before its deliverer must not be refused on the way.
- **A secret to an agent hook.** Options: an unknown key; a refusal of its own. Built: the edit's closed shape has no
  `secrets` for an agent hook (malformed at `hook.secrets`), and a stored one is refused `secret-to-an-agent-hook`.
  Why: the shape is the rule (1A choice 11), and a stored file is untrusted JSON, worded by name.
- **"Earlier" across routes [174].** Options: the route the definition has now; any route that runs the hook point.
  Built: any route, every step and hook kept whether on or off. Why: [174] keeps a name whose only deliverer is on the
  route not taken or off, dormant, and refuses only a name nothing delivers or delivers only later.
- **"Its phase" for a hook that returns the work.** Options: the phase's steps only; the phase's steps and the hooks
  before it in that phase. Built: both, with the code counted where a row before it in the phase may change the code
  (Builder, Builder fixes the merge, Reviewer, Re-review, Approve the code, a hook with the worktree). Why: an earlier
  hook of the phase runs again on a new version of what it reads, so returned work can change what it delivers.
- **The sign-off a move is judged against [57].** Options: wait for 5.A's lists; the lists today's code reads. Built:
  each approval of the Ticket phase signs off what its step delivers (as `ArtifactStepUtil` reads it), on or off, on
  any route that runs the hook point, matched by any name both entries could hold; 5.A adds its stored lists. Why: the
  cut has 4.A build the check and 5.A its cases; an approval switched off is kept, as a switch may wake it.
- **An edit of a hook the draft does not hold.** Options: a Board refusal reason of its own; a problem of the edited
  draft. Built: `pipeline-draft-refused` with `names-no-hook` at `hookId`. Why: `BoardRefusal.ts` and its wording are
  4.D's in stage 4, and the problem is worded by the pipeline's own wording file.
- **[178] where the main line cannot be read.** Options: let the update through; refuse it. Built: refused
  `instructions-unreadable`, also in a control context that reads no board document. Why: fail closed.
- **The frozen pipeline problems retaken.** Every stored definition of the table gained an empty `hookPoints`, since a
  definition without it is malformed now, and its sentence stayed; the sentence of an unknown definition key lists
  `hookPoints`; eleven rows were added, one per reason a stored hook gives. Taken from this build, since no earlier one
  had hooks.
- **A hook that returns the work with no count sent (4.A review).** Options: malformed; the default count. Built: a
  `returns-the-work` edit with no `atMostTimes` reads as 2 (`DEFAULT_HOOK_RETURN_COUNT`); a stored hook still carries
  its count. Why: [54] gives each hook its own count, "two when nothing is set", and the dialog starts at 2.
- **Where a clash of a hook's Delivers with a step is judged (4.A review).** Options: always at the hook; at the later
  of the two. Built: at the later row, the step's own entry where the step runs after the hook point on a route that
  runs both, named as delivered by the hook. Why: handoff 3.13 judges a clash "at the row of the later one", and
  "already delivered by" a step that runs later misnames the order.

## 4.B

- **Where a script hook's program comes from.** Options: run its command as a shell line in the ticket's worktree or a
  snapshot, as a gate runs; export the main line's whole tree for each run; read the files its words name from the main
  line. Built: the third, through `MainLineReads.textAt` at the main line's tip. A word with a `/` (no `..`, no data
  folder path, no option) names a file of the main line and is handed as the path of a read-only copy in the job's
  hatch folder; the program's copy may run. A relative program the main line lacks is refused as "could not run"; a
  bare program is the machine's, found on the search path, and an absolute one is taken as named, both refused inside
  the worktrees root or the snapshot. A bare argument stays as written. Why: [21] forbids the branch's program, and a
  path resolved in a working directory that may be the snapshot would find the branch's file; the words are split,
  never given to a shell, so no word becomes a second command. Limits: a copy is text, and a script that imports
  another file of the repository finds only what its own words name; such a program is the machine's (`bun run …` in
  the snapshot, as the spec's Staging smoke) or names each file.
- **The working directory.** Built: the snapshot of the code for a hook that reads code; else the job's hand-over
  folder, which the program alone writes. The hand-over folder is the one folder the line writes in both cases: the
  snapshot is read only, as a hook's snapshot is [17]. Why: a script that reads code is run against that code (the
  spec's `bun run smoke:staging`), and one that reads none writes its deliveries where it stands.
- **The run's identity and its folder for deliveries.** Built: `<prefix>RUN_IDENTITY` (the job's id) and
  `<prefix>DELIVERIES_FOLDER` in its environment, the read copies' paths after its own arguments. Why: [115] gives the
  arguments to the files; [34] and [64] name no channel for the rest, and a variable leaves the arguments to the board.
- **Secrets at the launch.** Options: refuse only at the record (4.A); also at the launch. Built: also at the launch,
  fail closed: a secret on a hook that reads code, a name that is no variable name, or a name the line's environment
  already sets (compared without case) is "could not run" before anything is read or launched. Why: Talos's copy wins
  over the launch's environment, so a secret named `PATH` would replace the line's search path; a stored record of an
  older run may not hold 4.A's refusal.
- **Damaged and unmatched Reads.** Built: the run starts without them, and the launch answers their names for the log,
  as an agent's first message names them [182]. Why: a script has no first message; the decision lets the run start.
- **The constitution in a script's Reads.** Built: `readsConstitution` reads it at the main line's tip and hands it as
  one more copy, `constitution.md`; absent, it is named as matching nothing; unreadable, as damaged. Why: 2A section
  6.3 joins it for 4.B; the request keeps it apart from the delivered files' names.
- **The verdict.** Options: the exit status alone; a missing or too large expected file over the status. Built: exit 0
  is yes, any other no; the bound, a signal, the end of Talos's lease, a pause, a failed spawn and a lost line are
  "could not run"; an expected file still missing or over 64 MiB after the hand-over is "could not run" whatever the
  exit status. Only a program that exited hands its folder over. Why: [28], [65], [181]; a program that crashed before
  it wrote what it delivers never reached its answer, and a no would return work for a crash; a stopped program's
  folder holds a part of its work.
- **A lost line, and a paused one.** Built: lost is "could not run"; a line a clean quit paused runs again as its next
  instance under the same identity, with its Reads read again. Why: [29] runs nothing again by itself after trouble with
  the run; a pause is forge's own stop, not the hook's, and the identity lets a hook report once [34].
- **The read copies' folder.** Built: `<job id>-<instance>`, as `RunContextFiles` names an agent's run. Why: an agent's
  launch removes every copy of the ticket whose name no live job has, by that form.
- **The domains.** Built: the network is on for a hook that names a domain and off for one that names none, as a gate's
  is; the line's confinement holds no list of domains. Why: [107] asks a domain where the network is on, and the gate
  lines' confinement, which 4.B reuses through `LineSandbox.ts`, is all or nothing today.
- **`BoardChildren.ts`.** Options: hand the field as a line; take it. Built: taken, one optional field of
  `LineChildRequest`. Why: the cut gives 4.B `launchLine` to fill `environmentFromTalos`, which needs the request's
  type, and no other package changes the file (`lines/4-B-unowned.md`).

## 4.C

- **Where an agent hook's run holds a slot.** Options: a launch slot while it runs, as a document agent's turn does;
  none, as an effect reading and a script hook's run hold none. Built: none. Why: the run is the hook point's own work
  while its ticket waits with no job of a phase, it is bounded in turns, and a slot would make the Playbook's launch of
  a hook wait behind builds that do not depend on it.
- **How a run's verdict is stored.** Options: a log record of its own; the job's end. Built: the job's end, with the
  outcomes `said-yes`, `said-no` and `could-not-run` and the findings of a `no` on `job-ended` (`findings`). Why: 4.D
  reads which hooks passed from the log, one record per run, and the run's identity is its job [34].
- **The bound in turns.** Options: a figure in the prompt, as the call budgets were; a field of the launch Talos counts;
  Hephaestus counting the session's top-level turns and stopping it at the bound. Built: the third; the session is
  stopped once it starts a turn past the bound and its run could not run (`turn-bound-reached`). Why: [148] states no
  budget in a prompt; the launch's shape and its frames stay as they are, so `TALOS_PROTOCOL_VERSION` stays (2), and the
  turns are counted as a builder's calls are, from the event log.
- **Where the run works.** Options: the snapshot as its working folder; a folder of its own with the code in it. Built:
  `<worktrees>/sessions/<job>/`, the code of a hook that reads it a detached checkout of the commit handed over at
  `code/` there. Why: the ticket's branch holds instruction files an agent loads from its working folder up, and its
  instructions come from the main line only [19], [87]; the sessions folder is Hephaestus's own, so Regrouping counts no
  leftover there; the readers' snapshot folders add it, so no other job's own-refs check counts its HEAD.
- **A read-only snapshot.** Options: a writable snapshot to use and throw away ([17]); one the agent only reads, as the
  cut says. Built: read only: the profile writes only the Hatch folder, denies its own session folder that holds the
  snapshot and the ticket's worktree, and Customs holds the snapshot clean and unmoved (`hook-agent-on-snapshot`: V16,
  V4, V13, V14). Why: the cut's wording, and a write the sandbox lets through is then caught, not thrown away unseen.
- **Two Customs columns.** Options: one column, whose git checks a run with no code cannot pass; a column per place.
  Built: `hook-agent` (V1, V21) and `hook-agent-on-snapshot` (V1, V16, V4, V13, V14, V21). Why: a run with no code has
  no checkout to ask git about, and a check that cannot answer fails closed.
- **A run that cannot start.** Options: a launch refusal of its own, which `DrivePass.ts` (4.D's) would have to read;
  nothing spawns and the hold ends the run. Built: the second: `settleRuns` ends a `launching` run whose hook is unknown
  or whose code was not handed over `could-not-run`, and the launch spawns nothing for it in between. Why: no file of
  4.C reads a new refusal, and the hold before the launches settles it in the same pass once 4.D wires it.
- **A hook agent's crash.** Options: could not run at once; today's interruption and its resumes. Built: today's. A
  session that exits with no `result` could not run (`no-verdict`). Why: [162] resumes an agent that could not run
  where it can; the crash bound already ends what keeps failing.
- **The constitution in a hook's Context.** Options: a ticket file of the call's answer; data in the first message.
  Built: data in its own section of the first message, read at the main line. Why: 2A section 6.3 joins it to the
  call's answer at the launch, and it is no ticket's file with a version.
- **A missing report.** Options: leave `reportVerdictOf` to throw on `undefined`; answer it as a missing report. Built:
  the second (`required` at `$`). Why: a hook's session that ends with no structured output reaches Customs with no
  report, and a throw in the hold would take the pass down.
- **A hook's hand-over.** Options: build the hook's row in the domain now; admit the hand-over and leave the row to 4.D.
  Built: the second: the Bouncer admits it, the run's end judges the hook's Delivers (`Board.hookRunShortfallOf`), and
  the domain's hand-over row is 4.D's (`lines/4-C-to-4-D.md` item 12). Why: the row reads 4.A's hook of the ticket's
  version and 4.D's `ArtifactStepUtil.ts`, which 4.C cannot reach.

## 4.D

- **The version of what a hook reads.** Options: a stored list of the files a run read; a key of the run's log record.
  Built: `readsVersion` on the hook's `job-launched`: each delivered file its Context or Reads names at the version the
  ticket's record holds, a name it does not hold yet as `none`, and `code <commit>` for a hook that reads code; none for
  a hook that reads nothing of the ticket, which runs once for each pass through its hook point (its events are counted
  after the wait's newest `hook-point-entered`). The constitution is read at the main line and counts as nothing. Why:
  [24] keys a run by what it read and [135] keeps the meta file out; the log is the one place the passes are read from,
  and a key on the launch needs no second record.
- **What decides a hook's standing.** Built: the newest of its run's launch and end, User's run again and User's move
  past, of the present version. A no of a hook that never blocks passes, and so does a run that could not run of a hook
  that neither blocks nor delivers; any end of a run other than a yes or a no is "could not run". Why: section 3's
  tables, and fail closed for an end with no verdict.
- **The count of returns.** Options: since the ticket was filed; since User last unheld it. Built: `hook-point-left`
  `returned` of that hook, counted since the ticket's newest `ticket-unheld`. Why: a park past the count is undone by
  User's unhold, which gives the tries back as an unhold does for failed passes.
- **Returns-the-work where a hook point cannot return.** Built: at `after-the-ticket` and `after-the-merge` a blocking no
  halts for User whatever is stored. Why: [167] and [23]; 4.A refuses the setting, and an older stored record fails closed.
- **The return after the spec.** Options: withdraw the spec's ready mark; leave the ticket a draft with its documents as
  they are. Built: the second: the ticket leaves its hook point and stays a draft, and User edits, readies or approves.
  Why: [167] returns it "to draft for User"; the documents' session file has no owner in stage 4, and 5.D builds a
  person's edit while a ticket waits.
- **The return after the plan.** Built: forge queues the plan's agent a message naming the hook and its findings
  (`HookReturnWordingUtil.ts`), which starts the agent at the next pass. Why: reading 9.8 of 3A.
- **The returns from the build on.** Built: the ticket leaves with no exit's move, so the Playbook's next launch is the
  agent of [53]: the builder (a build of the same attempt, carrying its session) where the ticket is in progress, the
  reviewer where it is in review and the review phase is on, else the builder after a move back in progress; after
  Approve the code it also leaves the queue with its acceptance [36]. The message naming the findings and the next gates
  is 4.H's (`lines/4-D-to-4-H.md`).
- **Run again and move past.** Options: under `hook`; under `ticket`. Built: `ticket rerun-hook` and
  `ticket move-past-hook`, each with a required `--reason`, logged with `by: USER`. Run again is open to a hook whose run
  ended with no yes; move past to any hook of the wait that does not run. Both are relayed verbs no role may relay. Why:
  [12], [29], [32]; `forge hook` is Claude Code's.
- **The attention entry.** Options: a new attention kind now; an entry of an existing kind until the contracts name it.
  Built: the second, a `ticket-held` entry keyed `hook-wait:<ticket>`, fed from `Board.hookWaitsOf`; 4.I adds the kind
  and the feed. Why: the attention kinds are the contracts' (4.F, then 4.I).
- **A held ticket.** Built: a hold of any reason, a question or an incident naming the ticket starts no hook's run and
  returns nothing [182]; the merge queue's mark and the wait itself do not hold a hook's run.
- **The forecast while a ticket waits.** Built: `at-hook-point`, then one `hook-run` step per hook still to pass;
  `currentStepIndex` stays `null`. Why: the board document leaves both out until 4.I maps them.
- **A script hook's job.** Built: launched after the hold by `ScriptHookRuns.launchDue` (the hook's command split into
  words, its bound in minutes as milliseconds, a snapshot through `AgentHookSessions.placeOf` when it reads code), its
  launch recorded in a hold of its own, its end judged in the next pass's hold before the Playbook, so the next hook
  launches in the same hold. Its line's state joins the pass's fingerprint, since no child observation covers a line
  child under the job's folder.

## 4.E

- **Which runs the function knows.** Options: the run order alone, walking forward from the agent's row; the run order
  with the rows a run's commits enter. Built: the second (`NextGateStepUtil.ts`): each run names the row its commits
  enter (the builder its step, "Builder fixes the merge" and the merge of the main line in the review their fixed rows,
  a conflict at the merge Airlock merge), and the next gate step is the first gate step at or after that row; a
  reviewer's commits enter Review gates. Why: the reviewer runs after Review gates, so a pure walk would give it Airlock
  merge, where [147] and [183] send its fix back through the review's gates.
- **When the review's gate step is off.** Options: the review phase's switch alone, as `stepIsDormant` reads it; whether
  a review runs for the ticket. Built: the second (`Board.reviewIsSetFor`). Why: a track-merge ticket runs its merge
  review while the phase is off, and Hephaestus then runs the review's placements; telling its reviewer no gate would
  make its definition of done untrue. Build gates and Airlock merge have no switch in the record, so only Review gates
  can be off; 6.C's gate step switches reach the same function.
- **Which run a job makes.** Options: one per launch message; one per job, from its kind, the merge it fixes and its
  merge job's state. Built: the second (`JobNextGateSteps.ts`): a build job is the builder, a review job the reviewer, a
  worker sent back to fix a merge of the main line (a line merge, a catch-up before the review, a merge before the code
  approval) fixes the merge of its phase, a conflict re-reviewer under a job in `merging-main` fixes that merge in its
  job's phase, and every other Airlock agent works at the merge. Why: it is the phase whose gates Hephaestus runs on the
  job's commits (`JobGateRuns.gatePhaseOfJob`, the merged tree's run), so the message and the gate run cannot differ.
- **Instruction files without the placeholder.** Options: fill `{{nextGates}}` only where a file names it; add the gates
  after the instruction files that do not. Built: the second (`NextGatesText.instructionsNamingTheGatesOf`). Why: a
  board's own files, the re-reviewer's and the conflict re-reviewer's defaults name no gates, and [183] holds for every
  agent that changes code; the gates are then named once, never twice.
- **Folders in a resumed session's message.** Options: from where the session starts, as its first message names them;
  from the project's folder. Built: the first message from where the session starts; a resumed instance's line, which
  Hephaestus words without the session's place, from the project's folder, as stored. Why: the place is read from git
  at the launch only; the two differ only on a folder tracker, whose first message names the project's folder.
- **An answer delivered to a resumed session.** Options: the gates after the answer too; none. Built: none. Why: the
  session was interrupted while it waited for the answer; the message it works from named the gates, and the answer
  changes no gate.
- **A gate the agent could not run.** Options: a required field of every report; an optional one. Built: optional
  `gatesNotRun` (`{ name, reason }`) on the builder's, the reviewer's and the Airlock agent's report. Customs V15 takes
  a gate named there as named, not as a missing claim, and asks claims only for the next gate step's gates (`nextGates`
  on the subject, where it asked them for every gate of the catalogue before). Why: an agent that ran every gate has
  nothing to name, and the recorded fake reports of `src/testing/` (4.D's, then 4.H's) need no change; Hephaestus runs
  every gate itself, so the field changes no gate run.
- **Only the builder claims gates.** Options: a claim in every report; the builder's only, as today. Built: the
  builder's only; every other agent is told the gates and to run them, and names the ones it could not run. Why: V15
  runs only for the builder, and a claim changes nothing Hephaestus runs [52].
- **The stale-green session's resume.** `AgentChildLaunch.ts` (4.C's, no owner after it in stage 4) words a resumed
  stale-green session's red handoff itself; one call there adds the gates through `DrivePassRequest.nextGatesLinesOf`
  (`lines/4-E-unowned.md` item 2).

## 4.F

- **What a hook dialog needs from forge.** Options: Gaia copies forge's hook rules; Gaia asks `pipeline-edit-check` for
  every choice; forge serves them. Built: the board's `pipelineRecord.hookRules`: a new agent and script hook's fields
  but the name (from `PipelineDefinitionUtil.newHookFieldsOf`), the count a new "Returns the work" starts at, and per hook
  point whether a new hook there may read the code, change it, return the work and halt for User, each judged by
  `HookRulesUtil.placementProblemOf` on a new agent hook with that one choice. Why: `lines/4-A-to-4-F.md` items 4 and 5
  ask for the defaults beside `newHookFieldsOf`; two of the four rules are written inline in `placementProblemOf`, so a
  probe of forge's own check keeps one reference of each rule, and a later change of a rule reaches Gaia unchanged.
- **The registry entry of an addition with no endpoint.** Options: a compatibility-path entry per addition; none. Built:
  none; `ForgeCompatibilityRegistry.spec.ts` claims that 6.2 adds no endpoint, so a client built for 6.1 calls each at
  the version 6.2 serves. Why: the registry holds endpoints and compatibility paths only (the contracts' README), and
  the hooks only add keys and command kinds to documents the registry's endpoints already serve.
- **Closed value lists under a minor.** Built: forge 6.2 and Gaia 4.10, minors, though the hook point names, a hook's
  kinds of work, code access and "When it says no" are closed lists a client checks. Why: as 6.1 argued in
  `hephaestus-api.md`, forge 6 is not released.
- **A refused edit of a hook id the draft does not hold.** Built: `names-no-hook` is placed at the row of the id it
  names, with no field, as `unknown-gate-identifier` is. Why: the dialog of that hook is the one that sent it.
- **A secret sent to an agent hook through Gaia.** Options: Gaia refuses the body; Gaia passes it on for forge to refuse
  as malformed; Gaia leaves it behind. Built: left behind; the page types hold none. Why: Gaia's shape check passes over
  a key it does not name everywhere, and forge never sees the secret.
- **The page's contract versions.** Built: `gaiaBoard`, `gaiaPipelineRecord` and `gaiaBoardCommand` stay at 5, 1 and 4.
  Why: the keys only add, and the page and the server that reads it ship together, as 2.G added `delivers`.

## 4.G

- **A hook done by User in edit mode.** Options: no "You" card; the card disabled; the card offered with PD25's frame
  alone. Built: the third: "You" is picked like the other two, its dialog holds no field yet and "Add hook" waits with
  "Choose at least one file to sign off". Why: the cut gives 4.G PD25's frame only; the record holds no hook done by
  User until 5.A, so nothing is sent, and 5.A adds the two lists and "Show me" into the frame that stands.
- **An agent hook's instructions in its dialog.** Options: "Write" and "Open" now; the row with its source and path.
  Built: the second: "<Name> instructions", "This board's", and `forge/agents/<hookId>.md`, or "No instructions yet" for
  a new hook; no "Write", no "Open". Why: the editor is 6.F's, and a dialog offers no control that nothing runs yet; a
  hook with no instructions is refused by "Update pipeline" at its row in forge's words.
- **"A snapshot of the code" where no code exists.** Options: hide the checkbox before the build; show it disabled with
  why. Built: disabled with "No code exists before the build." while the forge's offers say the hook point may not read
  the code, and still checkable to clear where a hook already has it. Why: the design keeps the field in every hook
  dialog, and a disabled control says why.
- **"When it says no" where a choice is not offered.** Built: the choice disabled, with the line "After the ticket, a no
  can only halt for you." after the ticket, the design's line after the merge, and "Not offered at this hook point."
  elsewhere; a hook's own choice stays enabled, so a forge refusal names it. Why: [167] and [23], read from forge's
  `offersAtHookPoint`.
- **Where a hook may land.** Options: ask `pipeline-edit-check` for every hook point when a hook is lifted; judge from
  forge's offers and let the forge refuse the drop. Built: the second: the hook points drawn whose offers cover the
  hook's code access and its no, and its own; a sign-off of what it delivers is judged by the forge on the drop and
  shown in place. Why: one probe per hook point per lift is a burst of commands, and the offers are forge's own rules.
- **A refused move's words.** Built: the title in Gaia's words, "<Hook> can't go <hook point>", over the forge's
  sentence verbatim. Why: the design's two-line box; rule 4 keeps forge's sentence as written.
- **The status line of a move.** Built: for a move by keyboard only; a move by pointer shows every drop line instead.
  Why: the design places the line under the keyboard's description, and its words name keys.
- **"Update pipeline" refused at a row.** Built: forge's sentence in a failure box under a step's or a hook's row, the
  row in the crimson ring, "Edit hook" in the box of a hook, and "Not updated: 1 problem, at <row>" in the footer; a
  refusal at a gate or a phase keeps the footer's full sentence. Why: forge refuses one problem at a time; the step
  dialogs and the Gates panel of the new view are not built yet.
- **The Artifacts panel's "Used by".** Built: a hook's Context or Reads, by the exact text of a Delivers entry; a step's
  file also counts every later agent step until steps have Context lists (6.C); what a hook after the merge delivers is
  the last group, "Delivered by Changelog note", which is the After-the-merge group of the panel. Why: decision 119 and
  `stage-2-leftovers.md` item 9.
- **Example Storefront's hooks.** Built: version 3 holds Test criteria, Architecture check, Post to #storefront,
  Staging smoke and Changelog note; version 2 lacks Changelog note; Plan no longer delivers `test-criteria.md` and the
  Builder no longer delivers `architecture-report.md`. Why: `stage-2-leftovers.md` item 9: the fixture let them deliver
  what the hooks now do.
- **A dormant hook point in view mode.** Built: drawn as its dashed line with "Show the kept hook", as in edit mode,
  without the edit controls. Why: a reader of the version sees what it keeps; the fold changes nothing.
- **"Add a hook" at a dormant hook point.** Options: offer it there too, as "Every hook point shows 'Add a hook'" reads;
  offer it only at a live hook point. Built: the second: a dormant hook point's kept hooks can be moved, edited and
  removed, and a moved hook may land there, but it offers no "Add a hook". Why: the specification's own row for the
  dormant fold names move, edit and remove only, and a hook added where no ticket passes would run nowhere until a
  setting wakes it; moving one there is a deliberate keep.

## 4.H

- **Where a hook's commits are gated.** Options: a gating step of the hook's own beside the build job's; the gate run
  outside a slot the stale greens use. Built: the second (`HookCommitGates.ts`, called by
  `StaleGreenRegates.settleTicketsAwaitingGreen` for each target before its stale greens, also while dispatch is
  stopped), keyed and kept by `MergedTreeGateRuns.ts`, the run's job its owner. Why: the cut and 3A section 8 name that
  run; its kept outcome is what makes a crash between the gates' end and the hold settle once.
- **How a hook's green is recorded.** Options: a new log record of the hand-over; the commit on the run's `job-ended`.
  Built: the second: `Board.handOverHookCommits` updates `handedOver` with the commit and tree and ends the run with its
  verdict and that commit, and `HookRunUtil.standingOf` counts a run that ended with a commit at the version its code
  part names. Why: no log kind is added (its readers include 4.I's monitor table), and without it the hook would be due
  again on its own commits forever; every other hook of the wait that reads the code runs again on them, as [24] says.
- **A hook that committed and said no.** Options: throw its commits away; gate and hand them over, then let its no act.
  Built: the second. Why: what it fixed passed the gates and is the newest code; its no then returns the work, with its
  findings, as any blocking no does [53].
- **A hook whose commits stay red.** Options: park the ticket as a build's red does; the run could not run. Built: past
  `RED_HANDOFF_RESUMES_BEFORE_PARKING` resumes the run could not run (`gates-red`), and the worktree goes back to the
  commit handed over. Why: [29] makes a hook's failure a wait for User with "run again" and "move past", and nothing
  ungated may stay on the branch. The red handoff message the hook is resumed with still says the last red "parks the
  ticket for User"; the ticket does wait for User, and the message is 4.E's shared prompt (`lines/4-H-unowned.md`).
- **A gate that cannot judge a hook's commits.** Options: open the build's incident; the run could not run. Built: the
  second (`gates-could-not-run`). Why: [29] again; an incident would hold a ticket that already waits at its hook point.
- **Putting the worktree back.** Options: reset at each launch; reset after every pass where no run holds it. Built: the
  second (`AgentHookSessions.restoreWorktreesAtHandedOverCode`, `git reset --hard` and `git clean -f -d`, ignored files
  kept), only for a wait that holds a hook with "May change the code", and a first launch refuses a worktree not clean
  at the commit (`worktree-not-at-handed-over-code`). Why: a run that ended any other way (Customs refused, stopped,
  past its bound) leaves commits no gate passed; a reset before the next launch alone would let "move past" carry them on.
- **A wait whose hand-over names no commit** (`regated`, `requeued`). Built: a hook that changes the code could not run
  (`no-code-handed-over`), as a hook on a snapshot. Why: the same rule for every hook that reads code; `lines/3-B-to-4-E.md`.
- **The confinement of a hook in the worktree.** Built: the worker profile a reviewer fixing its findings gets, with the
  gates' and the ticket's network, asking User nothing and loading no skill (`LaunchProfile.ts`). Why: it runs its gates
  as its definition of done [183] and commits on the ticket's branch.
- **The instruction files of a hook in the worktree.** Options: keep every instruction file away, as a hook on a snapshot;
  load the ones its branch holds, as a reviewer that fixes its findings. Built: the second (the worker profile, its
  instructions root the repository). Why: it changes the code under the project's rules and passes the same gates; its
  role brief stays its hook's instructions alone.
- **Its gate claims.** Built: it claims none (`claims-none`), its column has no V15, and its report may name
  `gatesNotRun` (`lines/4-E-to-4-H.md` item 5). Why: Hephaestus gates its commits itself before its verdict counts.
- **The reviewer's session after a return.** Built: `lines/4-D-to-4-H.md` item 3 as proposed: a review that held carries
  its session to the next review of its round when a return lies between them; the returned work's message
  (`LaunchFacts.returnedWorkOf`, `HephaestusWording`) takes the place of a review that does not hold. The planner's
  message stays in `HookReturnWordingUtil.ts` (item 4): no gate is the planner's.
- **Files taken from finished packages.** `LaunchProfile.ts`, `HookLaunchText.ts` with `HookAgentPrompt.md` and
  `constants/HookRunCauses.ts` (4.C's), `DrivePass.ts` (4.D's), and the testing allowlist of
  `architecture/ImportDirection.spec.ts` with its table in `docs/development/architecture-tests-and-testing.md`, which
  now lets the specs of `src/services/hephaestus/` and `cli/hephaestus/` use `HookRunWorld.ts`. Why: each is part of the
  hook's launch in the worktree or its specs, and no running package owns them.

## 4.I

- **The next versions of `board` and `monitor`.** Options: serve the board at v7 and raise `monitor` to 7 with a
  registry entry each; raise only the system minor. Built: forge 6.3 and Gaia 4.11, `/api/v6/board` and `monitor` 6
  kept, the registry unchanged. Why: `hephaestus-api.md`, "A major not yet released": forge 6 is not released, so a
  change that would raise a contract number or a path version raises only the minor, as 6.1 and 6.2 did.
- **Which stamp word and action label a hook's wait takes.** Built: `held since` and `Open`, as `ticket-held`. Why: both
  are closed lists a client checks; the wait opens the ticket where User acts, as a held ticket does.
- **Where a ticket's hook runs sit in the board document.** Options: a `hookId` on each job and ended job; the ticket's
  own `hookPoint`. Built: the ticket's `hookPoint`, each hook of its wait with its runs at this wait (read from the log
  since the ticket last entered that hook point), User's moves and the moves forge takes now. Why: a view of the ticket
  reads one place, and the ended jobs keep only the newest few.
- **How a hook's standing is read without a Board method.** Options: add a `Board` query (Board.ts is 4.H's while 4.I
  runs); read it from what the Board answers. Built: the second, in a pure util (`TicketHookPointViewUtil.ts`): the
  forecast's `hook-run` steps are the hooks still to pass, `hookWaitsOf` names the one that stops the ticket, a live
  `jobId` is a running hook, any other pending hook is due. Why: one reference of each rule stays in the Board; a line
  to 4.H keeps the two lists of User's moves in one constant.
- **Approve the spec at its hook point.** Built: a ticket at its hook point serves no `approval` in its `draft`
  (`DraftProgressReading.draftProgressOf`), so neither the board nor the inbox offers the approval forge refuses there
  (`ticket-at-a-hook-point`, `approve-document`); a question or a proposal of its agent still shows. Why: 3A section 8.
- **The fleet's link of a ticket's failure.** Built: `hook-wait` opens the ticket's artifacts as `ticket-held` does,
  from the entry's `ticketIds`. Found, not changed: forge serves a ticket's own entry with no `ticketIds` (the contract
  says so), so in the fleet both kinds open the ticket's served place, not its artifacts; the board's inbox, which reads
  the `target`, opens the artifacts. Left for 4.J or the fleet's next owner: read the ticket from the target.
- **The page's contract versions.** Built: `gaiaBoard`, `gaiaBoardCommand` and `fleet` stay at 5, 4 and 12. Why: the
  keys and kinds only add, and the page and the server ship together, as 4.F and 4.9 read it.
- **The route recording.** `cli__hephaestus__routes` was recorded again and holds no answer that moved, so it is not
  changed.
- **The standing of a hook of a ticket forecast for none** (review 4.I-D1). Options: read every hook as passed where the
  forecast names none (as built first); read it from the log of the present wait; wait for a Board query. Built: the
  log of the present wait, by `HookRunUtil.standingOf` with no `readsVersion`, with the Board's wait for the hook that
  stops the ticket. Why: a ticket at the hook point after its spec or plan is a draft or ready for review and has no
  forecast, so the first reading served each of its hooks as passed with no offer, also the one that could not run; the
  Board's own query is 4.H's (`lines/4-I-to-4-H.md` item 3).

## 4.J

- **TK8's hook.** Options: Staging smoke after Approve the code, as `lines/4-G-to-4-J.md` item 3 names it; Test criteria after
  the plan, as `pipeline.md` draws TK8. Built: Test criteria, with its `test-criteria.md` not delivered and `plan.md` at `8c3d`;
  Staging smoke paints a no that halts (`TK8-said-no`). Why: the design outranks a line, and decision 117 gives the screen to a hook
  that should deliver.
- **"Run again" asks why.** Options: send at once, as TK8's plain button; ask why first. Built: both moves ask why in one row under
  the alert. Why: forge refuses either move without a reason (`hook-move-without-reason`), and the page sends no reason User did not
  give.
- **Where a ticket's hook runs show.** Options: under the artifacts table; on the ticket's form. Built: the form's "Hooks" block,
  after Next; the artifacts page keeps TK2, TK5 and TK6 as drawn and carries TK8's alert only. Why: the form is where a ticket's state
  is read, and the artifacts page is a list of files.
- **A passed hook point's list.** Options: the artifacts endpoint's `hookPoints`, which Gaia does not read yet (6.E); the applied
  version. Built: the applied version, placed by the ticket's status (`lines/3-B-to-4-F.md` item 3): a draft past the spec's and the
  plan's hook points as its documents are called ready or approved, one ready for review past both, a committed or building ticket past the ticket phase's, one in review past the
  build's, and once in `mergeQueue.queuedTicketIds` past the review's (forge queues a ticket for merge only past that hook point), and
  once in a target's merge `order` (accepted, or needing no accept) past Approve the code's too; a reviewed one, landed, past Approve
  the code's; a delivered one past all. Why: outside a wait the board carries no ticket's version; 6.E's reading of the ticket's own list replaces it.
- **A hook's files not delivered.** Options: by the artifact's `deliveringRowId`; by the names the hook delivers. Built: by name,
  "Not delivered" for a file the waiting hook delivers. Why: the artifacts contract names no hook as a deliverer yet.
- **A cause in words.** Built: Gaia words forge's stored cause codes (`HookRunWordsUtil.ts`), "It ended without delivering ..." for
  `delivery-short`, the hook's own bound for `time-bound` and `turn-bound-reached`, and an unknown or absent cause as "Its run ended
  without an answer." Every cause forge stores on a hook run's end has its sentence: `ScriptHookFailure`'s and `HOOK_RUN_CAUSES`'
  (`apps/forge/src/services/hephaestus/`), the commit gates' among them. Why: the cause is a code, not forge's sentence, so the boundary words it.
- **Files taken beyond the cut's list.** The hook points' names moved from 4.G's `HookPointModel.ts` to
  `page/board/utils/HookPointNameUtil.ts`, its callers in `views/pipeline/` changed to it, since a view imports no other view; the
  styles of the ticket's views in `styles/board/artifacts.css` and `detail-panel.css`; `page/Screens.visual.spec.ts` for TK8's marks
  (`lines/4-G-unowned.md` item 2); `docs/design/pipeline.md` for the deviations (item 3 there).

## The cut of stage 5


- **The approval of the code's half without wiring runs beside the domain.** Options: 5.G whole after 5.B, as its note
  hands its commands to 5.B; 5.G's job and services at C5 and its ask again with 5.I. Built: the split. Why: the
  bring-up, the queue and `merging-main`'s end need no command and no Playbook step, so they leave the longest chain.
- **The commit record's sites with the Airlock's ask again, in 5.I.** Options: 5.H's sites in 5.H after 5.B; a package
  of their own beside 5.G's Airlock work; one package. Built: one, 5.I. Why: both notes' sites are the same files, and
  the order "the end, the ref, then the reset" spans them.
- **5.D holds the chain's files first.** Options: 5.B first, as the handoff's table says; 5.D first. Built: 5.D. Why:
  5.B waits for 5.A's lists anyway, and 5.D needs the files for its commands, pins and findings.
- **5.D keeps the log kinds `ticket-document-*`.** Options: new log kinds for the session of any artifact; the old kinds
  with `document` holding the file's name. Built: the old kinds. Why: the log's types are 5.G's at C5; renaming a kind
  is 9.A's, and the field is text.
- **The effect reader in three steps.** Options: 5.D alone, as the handoff says; three owners. Built: three (section 5).
  Why: its service sits in 5.G's job-kind files and its type in the contract's mapper, which run beside 5.D.
- **Old control kinds until 9.A.** Options: removed by the package that adds the new; kept while a mapper names them.
  Built: kept, each refused with a sentence that names its replacement; 9.A removes them. Why: "Add beside, remove
  last", and the mappers and `ControlCommand.ts` have owners that run side by side.
- **The documents endpoint gone, not emptied.** Options: gone; kept serving what the artifacts endpoint serves. Built:
  gone, in 5.J. Why: the handoff allows either, and a second route to the same data is a second contract to keep.
- **The reference documents may lag.** Options: 5.G owns `docs/cli.md` and `refusals.md` at C5 and 5.D hands its
  sentences; 5.D owns them and 5.G hands. Built: 5.D owns them, 5.G hands its lines to 5.B with those for the installed
  reference, and its line for `hephaestus-api.md` to 5.L, the first contract package after it. Why: 5.D adds and removes
  verbs, which the reference must name; no sentence of the rule file states `merging-main` (checked at stage 4's close),
  so no rule is untrue at any merge, and the job's states in `docs/cli.md` are right again at 5.B's first commit.
- **One raise of `INSTALL_VERSION` in the stage.** Options: each owner that changes an installed file raises it; the
  first raises and later owners retake at the same number. Built: 5.D raises it to 56; a later owner retakes at 56 when
  it only adds names or changes a text, and raises again only when it removes a name of 56's frozen surface. Why:
  nothing is released between stages [46], and `InstalledSurface.spec.ts` lets a retake add names to a frozen version
  but never remove one.
- **The state's key `commit` until 9.A.** Options: removed in 5.I; removed in 5.L; kept unwritten until 9.A. Built: kept
  unwritten. Why: its writer and its last reader change in packages that run side by side.
- **`ticket show` in 5.I.** Options: the contract package, as `stage-3-leftovers.md` says; 5.I. Built: 5.I. Why: 5.I
  owns the verb's file for the last recorded commit, and one owner changes it once.
- **The rule file's first owner.** Options: 5.D first, with the command files, as the draft had it; 5.A first. Built:
  5.A, then 5.B, 5.C, 5.I; `docs/cli.md` and the refusals' reference stay with 5.D first. Why: the rule file states the
  pipeline definition's format, which 5.A raises, and a change that makes a rule untrue updates it in the same change;
  5.D and 5.G make no sentence of it untrue, and 5.B depends on 5.A anyway.
- **5.D beside 5.G over the job-kind files.** Options: 5.D after 5.G, owning the job-kind files next; 5.D beside 5.G,
  building on the document agent's job as typed and handing the job's own change to 5.B. Built: beside. Why: after, the
  longest chain is five packages deep with four of effort high; beside, the part of 5.D's "Done when" that needs the
  job's type (a session's turn on a file that is neither the spec nor the plan, the Ticket step's agent's role) is done
  at S5-B.
- **A resumed session's gates on a folder tracker.** Options: leave `lines/4-E-unowned.md` item 5 for a later stage;
  5.G, which owns `JobResumption.ts` first and launches the bring-up's resuming messages. Built: 5.G. Why: [183] binds
  the bring-up's resuming message too, and a folder tracker would tell it a wrong folder for every gate.
- **`artifacts.css` and `detail-panel.css`.** Options: 5.C, as `stage-4-leftovers.md` item 25 proposes; 5.M then 5.O.
  Built: 5.M then 5.O. Why: 5.C changes forge only, and the ticket's views that show every move by hand are 5.O's.
- **Values the contract mirrors.** Options: remove `merging-main` from forge's job states in 5.G and
  `if-person-approved` from the reading rules in 5.B, with the contract's lists in the same change; keep both values,
  entered or read by nothing, until 9.A. Built: kept until 9.A. Why: `BoardVocabulary.parity.spec.ts` makes a differing
  union a compile error, and the contract's files belong to the contract packages that run beside 5.G and 5.B; so does
  the contract's `MergePlacement` value `before-human-code-review`, which Gaia's pipeline views name.
- **The flow graph's node with 5.G.** Options: `PipelineFlowGraph.ts` with the contract's files, its node removed in
  5.N, as the handoff's line to 5.E says; with 5.G. Built: 5.G, then 5.N. Why: the node places itself
  `before-human-code-review`, a value of 5.G's `MergePlacement`, so the two go in one change.

## 5.A

- **Where a hook done by User lives in the types.** Options: `SignOffHook` in the union `Hook`, which every reader of a
  hook's run (5.D's `HookRuns.ts`, `HookRunUtil.ts`, `HookPointMoves.ts`, `Board.ts`, `AgentHookSessions.ts`,
  `ArtifactControls.ts`) would have to narrow while 5.D owns them; `Hook` kept as the hooks whose work runs as a job, and
  `HookAtAHookPoint` (`Hook | SignOffHook`) what a hook point holds. Built: the second, with
  `PipelineDefinitionUtil.placedHookOf` answering only a hook whose work runs and `placedHookAtAHookPointOf` any hook.
  Why: "add beside": no file of a package running beside 5.A changes, and 5.B wires the hook done by User into the flow.
- **A ticket at a hook done by User before 5.B.** Options: pass the hook, as nothing can sign it off yet; refuse to
  apply a version that holds one; let the ticket wait. Built: the ticket waits: no job runs the hook, so it never passes
  and nothing is launched; a person may move the ticket by hand. Why: fail closed; a sign-off asked for is never skipped,
  and 5.B makes the wait a halt with its sign-off.
- **Approve the code's fixed rows.** Options: store "The code of the ticket" and "Notes of earlier reviews" as entries
  that cannot be removed; store neither and count the code's row in the refusals. Built: neither is stored; the code's
  row counts for `nothing-to-sign-off` and is the first of Approve the code's `signsOff` in `RunPositionsUtil`. Why:
  1.A section 3.2: a row that is always there needs no record, and none can remove what is not stored.
- **`the-code` in an approval step's list.** Options: a refusal of its own; no such entry in an approval step's type.
  Built: an approval step's entries are `delivered-file` and `constitution` only, so a stored or sent `the-code` there is
  `not-one-of` at its `kind`; a hook done by User may name it, refused before the build as
  `reads-the-code-before-it-exists`. Why: before the build no code exists, and on Approve the code the code is the fixed
  row.
- **Picking a file of the other list.** Options: refuse an edit that holds a file in both lists and leave the move to
  Gaia's dialog; move it in forge. Built: forge moves it: an entry the edit puts into one list that the stored other list
  held leaves that list; an entry new to both is refused `in-both-lists`, as a stored file with both is. Why: the "Done
  when" asks that picking moves it, and the command line has no dialog.
- **`delivery-still-read` against `reads-what-nothing-earlier-delivers`.** Options: one check at "Update pipeline" for
  both; the edit that takes away a deliverer refused at once. Built: an edit (any kind) that leaves an approval's or a
  hook done by User's file with no deliverer before it, where one delivered it before the edit, is refused
  `delivery-still-read` at the approval's entry; an entry already undelivered is left to "Update pipeline", which
  refuses it `reads-what-nothing-earlier-delivers`. Readers are matched by step key or hook id, not by place. Hook
  readers of Context or Reads keep 4.A's check at "Update pipeline" alone. Why: [96] shows the refusal in the dialog of
  the row whose Delivers loses the entry; widening it to hook readers changes 4.A's behaviour, which no decision asks.
- **The reader in `reads-what-nothing-earlier-delivers`.** Options: keep `hookName` and put an approval's name in it;
  rename it `readerName`. Built: `readerName`. Why: the reader is a hook or an approval; the problem is forge's own and
  only its wording and frozen table read the key.
- **A step's Context.** The handoff asks that `meta.json` and the notes stay refused in a step's Context; no step has a
  Context before 6.B, and a step's or an approval's type has no `kept-by-forge` entry, so neither can be stored there.
  6.B keeps it so when it adds the step's Context.
- **The contract's mappers before 5.E.** Options: leave `PipelineRecordMappingUtil.ts` and `BoardCommandReadingUtil.ts`
  untouched and red; narrow them for what the contract cannot carry yet. Built: narrowed, as 4.A did for hooks: the
  record's mapping leaves the approvals' lists, hooks done by User and `kept-by-forge` entries out, and the command reader
  refuses an edit that holds either of the last two. Why: every commit is green, 5.E is cut after 5.A so no package
  owns those files now, and 5.E takes the narrowings out (`lines/5-A-to-5-E.md` item 3).
- **The format numbers in specs of other owners.** `TrackerPipeline.spec.ts` (5.H's file's spec) and
  `HephaestusRoutes.pipelineRecord.spec.ts` (the contract chain's) write a version of the definition's format; 5.A moved
  their number from 8 to 9 and changed nothing else. Why: a version of format 8 is older now, and the specs would read a
  verdict they do not mean.
- **Approve the code's default lists.** Built: "You must sign off" empty (the fixed row signs off the code) and "You also
  see" `spec.md` then `ticket.md`, each dormant on the route that does not deliver it [174]; the Ticket phase's approvals
  sign off their step's own document. Why: the spec's PD21, PD22 and the table of "Approvals", with the pipeline forge
  proposes delivering no builder's or reviewer's file.
- **Where a hook done by User may stand** (review of 5.A). The cut puts it "at every hook point but after the ticket
  [167]"; [167] lets a blocking hook after the ticket halt for User, which is what a hook done by User does, and refuses
  only "Returns the work" there. [180] makes a hook done by User halt the ticket, and [23] refuses a blocking hook after
  the merge. Options: offer it everywhere; leave out after the ticket, as the cut says; leave out after the merge.
  Built: every hook point but after the merge, refused `blocks-after-the-merge` at `.workDoneBy`. Why: the decisions win
  over the cut, and a sign-off after the merge would hold a ticket already on main, which [23] refuses of any hook.

## 5.H

- **When a record's kept refs are dropped.** Options: after the hold for every removed or refiled ticket, as the note's
  section 5.2 says, with a `for-each-ref` at each; just before the record itself is removed, and only for a record that
  names a commit or cannot be read. Built: the second, in `TicketArtifacts.performArtifactWrites` through the hold's
  `dropKeptCommitsOf`. Why: every filing starts a record, so the first runs git at every filing and `clear`, in flows
  whose recorded git 5.H does not own; dropping before the record goes leaves, after any crash, either the record
  (whose next `clear` or refiling drops its refs) or neither, and a drop git refuses keeps the record as a leftover
  the next filing of its number drops and removes, so no ref outlives its record but in the next reading's case. A
  refiled leftover's refs go before the hold, as its record does (2.A); a drop refused there cannot keep the record,
  which the filing replaces (the next reading).
- **A drop git refuses at a refiling** (review 5.H-D8). The leftover's record goes and the new one replaces it, so its
  refs stay under the number's prefix; the next drop of that number's record takes them only where that record names a
  commit, since a record read whole that names none is removed without asking git. Options: go on with the filing and
  leave those refs until a later drop of the number or the person; refuse the filing until git drops them; ask git at
  every removal whatever the record names. Built: the first. Why: it needs git to refuse a ref's delete twice for one
  number, which is a broken repository the person mends; refusing would stop `ticket add` over a local ref that holds
  only objects and is never pushed, and asking git at every removal adds a call to every `clear` and filing in flows
  whose recorded git and frozen route 5.H does not own.
- **A commit that is no full object name, handed to `recordCommit`.** Options: refuse the change; write it as given;
  write `null`. Built: `null`. Why: the ingestion refuses anything but 40 or 64 lower-case hex digits, so a written
  `''` or short name would hold the ticket; a refusal would refuse the whole hold over a fact for later analysis; the
  note writes `null` where there is no commit to read.
- **A person's run and a sign-off of the code.** Options: the dedupe reads only `person` commit entries; it reads a
  sign-off of the code at the row as an end too. Built: the second. Why: the note closes a person's run by its
  sign-off (handoff 3.14), so after a review's sign-off the next review's start must be written, and an unsigned end
  after a sign-off must not.
- **A keep that fails.** Options: report every commit of the transaction as not kept; try each ref alone after a failed
  transaction. Built: each alone. Why: `update-ref --stdin` is all or nothing, so one commit git lost would leave every
  other commit of the hold, and of the sweep, without its ref until it was pruned too.
- **Who logs a ref that was not made or not dropped.** Options: `writeTracker` logs it; it returns it. Built:
  `TrackerWritten.commitRefProblems`, logged by 5.I with `recorded-commit-not-kept`. Why: the log's types are not 5.H's
  in this stage, and the hold is already written when the keep runs.
- **Where git runs for the refs.** Options: the tracker's folder; the repository root. Built: the root,
  `projectLocationOf(workspace.rootDirectory).repositoryRoot`. Why: git runs at a toplevel only
  (`architecture/GitRunsAtAToplevel.spec.ts`); the refs are one set for every folder of the repository.
- **`keptByForge` optional.** Options: required in `FilesForRunRequest`; optional. Built: optional. Why: its callers
  (`RunContextFiles.ts`, `ScriptHookReads.ts`) are 5.I's to fill from a run's Context or Reads, and absent asks for no
  kept file, which is what they ask today.
- **The call shapes of the kept refs.** Options: a file of their own; `src/testing/RecordedGit.ts`, which no row of the
  cut names. Built: `RecordedGit.ts`, as part of the git recording 5.H owns first. Why: a step's `answeredAs` is typed by
  `GIT_CALL_SHAPES`, and a second list would be a second reference for one recording; the file goes to the git
  recording's next owners (`lines/5-H-unowned.md`).
- **Where a hook done by User records User's run** (review 5.H-N0-12 of the note). Options: at every hook point; only
  at the hook points that hold the ticket's code, after the build, after the review and after Approve the code; not
  at all. Reading: the second. Why: B19 records each step that can change the code; before the build no branch exists,
  and after the merge the code is on the main line [116], so a run there changes no code of the ticket and adds a start
  and an end with no commit. Built so far: at every halt (5.I's reading "A hook done by User"); `lines/5-H-unowned.md`
  item 3 hands the change.

## 5.E

- **Approve the code's fixed rows in the contract.** Options: a constant of the contract naming the two rows; a type with
  their keys; none. Built: none; `CodeApprovalStepDocument` names them in its docblock, and its lists hold neither. Why:
  forge keeps no value for them either, and their words are the page's own; a constant read by no client is noise.
- **What a hook dialog's menu ends with.** Options: Gaia copies forge's rule (`meta.json` everywhere, the notes after
  Approve the code); forge serves it. Built: `hookRules.offersAtHookPoint[<hook point>].keptByForgeFiles`, in menu order,
  read from `KEPT_BY_FORGE_FILES` and `HOOK_POINTS_THAT_MAY_READ_THE_CODE_APPROVAL_NOTES`; beside it `doneByYou` and
  `signsOffTheCode`, each a probe of `HookRulesUtil.placementProblemOf` on a new hook done by User, as 4.F probed the others.
  Why: one reference of each rule, which reaches Gaia unchanged when it changes.
- **The page files the widened unions break.** Options: keep the page types narrow and drop a hook done by User and a
  `kept-by-forge` entry at the page's mapper, for 5.F to widen; widen the page types and make the views compile. Built: the
  second, with the smallest change in each view (`lines/5-E-unowned.md` item 1). Why: the page types pass 5.E, then 5.J,
  which may run beside 5.F, so 5.F could not widen them itself; every commit must be green.
- **The registry entry and the route recording.** Built: no registry entry, since 6.4 adds no endpoint
  (`ForgeCompatibilityRegistry.spec.ts` claims it); `cli__hephaestus__routes` not retaken, since its five generic answers
  do not move. Gaia's forge recordings retaken at 6.4, the unversioned forge of `hephaestus-fetch-versions` from a scratch
  clone of `202fd249b^`, as 0.E did.
- **A refused hook update read at the update, not the edit.** A hook that reads the notes of the reviews of the code
  before Approve the code is refused only by "Update pipeline", as forge's other reader checks are, and an update's
  refusal carries no `place`; the route spec holds the update's refusal and its problem's path.
- **The page's contract versions.** Built: `gaiaBoard`, `gaiaPipelineRecord` and `gaiaBoardCommand` unchanged. Why: the
  keys only add, and the page and the server ship together, as 4.F read it.

## 5.G

- **Where the queue whatever the green is built.** Options: in `ReviewOutcome.ts` and `GateSettlement.ts`, as the cut
  says; in the hook point's exit, `MergeQueueMarks.queueWhileGreen`. Built: the job ends and enters its hook point in
  5.G's files, and the queue whatever the green is a line to 5.B (`lines/5-G-to-5-B.md` item 7). Why: the queue is the
  exit of the hook point after the review or the build, in `MergeQueueMarks.ts`, which no package beside 5.G owns and
  5.B owns first; a stamp of the current pipeline on a green the run did not earn would make the record untrue.
- **A stored job in `merging-main`.** Options: read it, and leave it stuck; refuse it as an older format. Built:
  refused (`ENTERED_JOB_STATES` in the progress file's check; `RETIRED_JOB_STATES` names `merging-main`). Why: before
  1.0 an older format is refused and set up again, and no step moves a job out of that state any more.
- **The nodes before User's code review.** Options: remove only `merge-before-human-code-review`; remove it with the
  re-review and the gates drawn with it. Built: all three (`re-review-before-human-code-review`, `gates-review-again`).
  Why: they drew the one merge that no longer happens; a bring-up is User's choice at the approval, not a step.
- **The phase a bring-up gates in.** Options: whether the ticket runs a review, read in the hold; the job's role. Built:
  the role, a builder's in the build's phase and a reviewer's in the review's (`BringUps.gatePhaseOf`); its launch
  takes the last worker's role, or with none ended the reviewer where the ticket runs a review. Why: the observation
  outside the lock reads job files, not tickets, and a gate run's manifest is read for one phase; a ticket at Approve
  the code was last a reviewer's exactly while it runs a review, so the two agree, and the next gate step names the
  same gates.
- **The bring-up's checks.** Options: Customs as for a build; checks of its own. Built: its own, each a red handoff to
  the same session (`BRING_UP_CHECKS`): the head holds the asked tip, the worktree is clean, and where the report
  names resolved files the resolution is sound (`MergeRun.resolutionIsSound`). A report that is not the Airlock
  agent's form ends `failed` (`no-report`), an agent that could not run. Why: Customs judges a builder's or reviewer's
  report and work; the bring-up reports as an Airlock agent, and the note's checks are these three.
- **What a bring-up merges with no ask logged.** Options: refuse the launch; the target's branch. Built: the target's
  branch (`BringUps.mainLineTipToMergeOf`). Why: 5.B logs `code-bring-up-asked` before it launches one; a planted job
  or an ask lost to a crash still merges the main line, and the check reads the same value.
- **Where an abandoned bring-up's reset runs.** Options: in `DrivePass.ts`, as the note's line to 5.I says; after every
  hold of the build job pass. Built: the second (`BringUps.resetAbandonedBringUps` from `runBuildJobEffects`), driven
  by the log: the ticket's newest abandoned bring-up with no job launched since. The same code is the recovery after a
  crash between the end and the reset; the hold opens one `setup-failed` incident (`worktree-repair`) where
  uncommitted changes outside a merge stand in the way. Why: the files are 5.G's and the reset needs no wiring of the
  flow; 5.I adds 5.H's end entry and ref before it.
- **User's stop and a session past its budget.** Options: end as a build does; as the note says. Built: User's stop
  abandons (`stopped-by-user`); a resumed session past its budget on a red handoff counts red again and abandons once
  the resumes are spent; past its budget otherwise it ends `stopped` (`out-of-calls`), a stall. Why: reading 7 of the
  note; a bring-up is never parked, since the approval that follows is User's own look at the code.
- **The last worker after an ask again.** Options: count every Airlock agent; count one only where its slot was given up
  keeping the branch. Built: the second, by the agent's ending cause `code-asked-again` (`CODE_ASKED_AGAIN_CAUSE`),
  which 5.I's release writes. Why: a freed slot resets the branch, so that agent's work is gone with the merge.
- **The standing's inputs.** Options: the Board reads the record and the log itself; pure values handed in. Built: pure
  (`CodeApprovals.standingOf`): the records of this pass from the record that brought the ticket to Approve the code,
  the approvals before and in this pass, a move by hand, the live bring-up and the branch reading. Why: the read face
  holds no record (2.A section 6.2); `choosing` and `bringing-up` carry `null` where git could not tell or no job
  launched yet, rather than an invented value.
- **A stored `merge-conflict` red handoff.** Options: refuse it; word it as a red merge. Built: worded as "the merge of
  …" in the plain red handoff message. Why: its prompt went with `merging-main`; the stored format is not 5.G's, and no
  step writes one any more (`lines/5-G-unowned.md` item 3).
- **A resumed session's gates.** Options: from the project's folder, as 4.E left the resuming line; from where the
  session starts. Built: from where it starts, at its launch and at its later delivery
  (`JobResumption.resumeLineOf` takes the place; `deliverResumeMessages` reads it as the launch does). Why:
  `lines/4-E-unowned.md` item 5; on a folder tracker every gate's folder was wrong.
- **A folder tracker's bring-up and its project's scope** (review 5.G-D3). Options: the three checks of the note alone;
  the Airlock's scope checks too, on a tracker in a project folder. Built: the second (`BRING_UP_CHECKS.inProjectScope`,
  `MergeRun.resolutionScopeVerdictOf` over the commits since the job's start), a refusal a red handoff to the same
  session as the other checks. Why: a bring-up's commits pass no Customs, and the Airlock judges only the commits after
  the branch tip it takes, so without it a folder tracker's bring-up could land a change under `forge/`, in a data
  folder or outside the project's reach; `merging-main` sent a conflict to the job's own session, whose report went
  through Customs, and the Airlock agent's resolution, which the bring-up reports as, is judged so.
- **Whether a bring-up's agent may ask User** (review 5.G-D4). Options: the worker's profile, which may ask; no
  question tool, as an Airlock agent. Built: no question tool (`LaunchProfile.ts`). Why: the bring-up reports as an
  Airlock agent, its message says it cannot ask, and a question would add a wait on User inside the step User chose to
  skip waiting for.
- **A held ticket at the approval of the code** (note review 5.G-N0-11, the note's reading 14). Options: every move of
  the note passes over a held ticket until it is released (the four commands refused, `start-code-review` and
  `launch-bring-up` passing over it, no Airlock claim with its place kept, the sweep passing over it); refuse only what
  starts a run [182] and let the review start and the ask again go on. Read: the first, handed on 5.B's and 5.I's lines
  after both were merged, and built only in part (`lines/5-G-unowned.md` item 10). Why:
  the review's start queues 5.H's entry of the person into a record that cannot take it, an ask again moves a ticket
  whose head [182] keeps as its state, and every check runs again on the first pass after the release.
- **The code handed over at the hook point after Approve the code** (`lines/4-D-to-5-G.md`; the note's reading 15,
  review 5.G-N1-13). Options: the commit signed off, with its tree and target; the commit the review started at, the
  note's reading 9, as the line names it. Built: the commit signed off (`CodeApprovalMoves.ts`, `handedOver`), and for
  a move by hand the branch's commit at the move. Why: the hook checks the code User approved, which [24] holds at its
  version; a commit User made during the review is in the signed commit and not in the review's start, and the signed
  commit is the one the Airlock lands.
- **The other files of Approve the code's "You must sign off"** (`lines/5-G-to-5-B.md` item 15, review 5.G-N0-10).
  Options: the approve signs each open file, as the note's review read it; the approve is refused until each is signed,
  as 5.B built it. Read: the first, as [80] asks for one button that signs all that are still open, and the code is
  the fixed row of that list; 5.B's refuses "Approve the code" while a file is open and `ticket sign-off --all` leaves
  the code out, so no one control signs them all. Built: 5.B's, which was merged before the line was written; the gap
  is open for stage 9's close (`lines/5-G-unowned.md` item 10, review 5.G-D9). Why: [80] settles it.

## 5.F

- **The constitution in an approval's menus.** Options: offer `constitution.md` in both lists, as the menu's table says, and
  let the forge refuse it in "You must sign off" (`constitution-to-sign-off`); offer it only in "You also see". Built: the
  second (`SignOffListsModel.menuOf`), listed as a deviation in `apps/gaia/docs/design/pipeline.md`. Why: a dialog offers no
  choice the forge refuses, as the hook dialog does with the rules of each hook point.
- **"The code of the ticket" in a hook done by User's menus.** Options: a fixed row, as at Approve the code; an entry of the
  menu where `signsOffTheCode` holds. Built: an entry of both menus, in words, with the source "The ticket's branch", moved
  between the lists as any file. Why: a hook done by User may sign off or only see the code, and only from the build on, so
  it is a choice, not a fixed row; no artboard draws it, so its source line is the run's own.
- **The switch "Ask for this approval" in the dialog.** Options: an immediate edit, as the row's switch; part of Save.
  Built: part of Save, sent as `set-step-switch` after `save-approval-step` in the one command, only where it changed. Why:
  Cancel undoes nothing that was sent, and one saved dialog is one change.
- **"You" after the merge.** Options: offer the card and let the forge refuse it (`blocks-after-the-merge`); disable it where
  `doneByYou` is false. Built: disabled, unless the hook already is one. Why: as above; a placed one keeps its card so its
  refusal can still be read.
- **What the Artifacts panel names at Approve the code.** Options: `spec.md` and the ticket's document by the old rule; what
  "You also see" holds. Built: the lists alone, with `code-approval-notes-*.md` also available at Approve the code by its
  fixed row "Notes of earlier reviews". Why: decision 120 names the lists; the fixed row always shows the notes.
- **An approval's and a hook done by User's Details.** Options: "Work done by: You" alone, as 5.E left it; every setting of
  the dialog. Built: the second ("You must sign off", "You also see", "Show me", and at Approve the code the fixed rows as the
  lead and "Asked again after the merge"). Why: the spec's Details show every setting of a row's dialog.

## 5.D

- **How a file that is no spec or plan has a session.** Options: a new store; the ticket's session record, keyed by file
  name as it already is. Built: the record (`ArtifactSessions.ts`), with `documentsOpened: false` on a record that holds
  only such files, so it opens no document and starts no spec agent; the documents' opening drops it. Why: the store
  and its format are named by file already, and every reader takes a record's being there as the documents' opening.
- **A save of such a file on an older version.** Options: merge three ways as the spec's save does; refuse. Built:
  refused `artifact-version-moved`, and an anchored comment must name the current version. Why: the Board holds the
  texts of the documents' versions only; a merge needs them, and reading every file's every version for it is cost no
  decision asks for.
- **Where a hook's file is at its step.** Options: never, as the step rows read it today; while its ticket waits at that
  hook's hook point. Built: the second (`TicketArtifactMoves.standingOfFile`, by the hook whose run made the first
  version), and, after review, also until a switched-on Ticket phase approval the ticket has not passed, whose "You must
  sign off" names the file, signed its current version. Why: [95] lets User edit what a hook delivered, and [127] keeps
  every change at the file's step, which for a file an approval signs off lasts until it signed; TK1 opens such a file
  to edit while its approval waits. Approve the code's lists are 5.B's: the flow places no ticket at that approval yet.
- **When a pinned file's hook asks the person again.** Options: at every later hand-over; only at one from changed
  inputs. Built: the second: the hand-over's run read another `readsVersion` than the run that made the version the
  person edited (the `job-launched` records); one with no such record reads as changed. Why: [27] asks again when the
  hook's inputs change; a run again on the same inputs makes the same file and need not ask.
- **How the person is asked again.** Options: a decision; an attention kind; an offer in the file's session. Built: the
  offer: the hook's bytes are stored with no entry, a proposal with no edits carries them (`offer`), and a board
  message asks; Apply makes the hook's version current, stamped by its run, which ends the pin; Discard keeps the pin.
  Why: no new log kind (the log's types are 5.G's), no decision kind (the progress file's), and the session is where a
  person already applies or discards an agent's change.
- **What ends the turn bound of a document agent.** Options: its first version; its first ready or an approval. Built:
  the second (`documentWasDelivered`), counted in top-level turns of the agent's current instance (reviewed: counted
  over every instance, as a hook's bound, an agent once past it was stopped in the turn of each later message; and since a
  hook's return takes the ready away, a ready that entered the document's hook point counts too). Why:
  [170] binds the agent until it first delivers its document, and a document is delivered at its ready; a version alone
  is still a draft.
- **What an agent past its bound does.** Options: fail as a hook could not run; stop and wait for User. Built: stop and
  wait for the next message. Why: the agent works with User; failing would start no agent again but for a message
  anyway, and keeps nothing User may want.
- **How Compact and Clear work.** Options: a compaction line through the agent adapter; end the agent so a fresh one
  starts. Built: the second, vendor-free: the agent ends `replaced` (`compacted by User`, `cleared by User`) once its
  session ended, and the next turn starts a fresh agent with the document at its current version; after a Compact its
  first message also carries the conversation so far from the session record. Why: the port names no compaction, and
  forge holds the whole conversation; the fresh agent starts at the next turn, not at once, so it holds no slot idle.
- **Findings at an approval.** Options: a comment; a command of its own. Built: `artifact-findings-send`, which queues
  the findings as User's message to the agent of the spec, ticket or plan that made the file's current version, and
  refuses any other maker (`findings-without-their-agent`). Why: [95] and [128]: findings go to the agent that made the
  work, nothing is sent to a hook, and nothing reaches the builder from an approval.
- **A hook's no after the spec or the ticket step.** Options: nothing, as before; the document's agent. Built: its
  findings go to the agent of the ticket's own document as the board's message, and the document is no longer ready,
  so its step opens again; the plan's return does the same. Why: [95]; with the approval off a ready document is past
  its step, so its agent could not answer otherwise.
- **An edit of the ticket's text at a hook point** (`stage-3-leftovers.md` item 10). Options: keep the wait; leave it
  and enter again. Built: the wait is left `returned`, naming no hook, so no hook's count of returns grows; a person's
  edit of `ticket.md` enters again at once, and a new version of the spec or the plan enters again at the document's
  next ready. Why: every hook then runs on the new version, and a document not yet ready has no hook point to wait at.
- **A plan out of date and `if-person-approved`** [163]. Options: remove both values; keep them, read by nothing.
  Built: kept: the standing never judges `out-of-date`, and a stored `if-person-approved` reads as `always`. Why:
  `DocumentStanding` and the reading rule are mirrored by the contract's mapper, which 5.J and 9.A own.
- **The two causes of `stage-4-leftovers.md` item 10.** Built: `ticket-left-the-hook-point` for a run still gating after
  its ticket left the hook point, and `handed-over-code-has-no-commit` for a wait whose hand-over names no commit
  (`no-code-handed-over` stays for a wait that handed none over). Why: each names what happened.
- **A paused script hook line launched again** (item 7). Built: `ScriptHookRuns.recordLaunches` records the instance its
  line was launched as on the job (`Board.recordLaunchedInstance`), only when higher. Why: `RunContextFiles` keys a
  run's read copies by its job's instance.
- **The effect reading's two control kinds.** Options: remove them; refuse them. Built: refused `effect-readings-gone`;
  the agent's kind is a retired kind with no verb (`RETIRED_CONTROL_KINDS`). Why: "Add beside, remove last": the
  contract's mapper and `Bouncer.ts` still name them.

## 5.B

- **Which approval a ticket waits at for a sign-off.** Options: a stored position; one computed from the ticket. Built:
  computed (`ApprovalSignOffs.approvalOfTicket`): a hook done by User that is next at its hook point, Approve the code
  while the ticket is queued under merge approval, ticket review while it is ready for review on the route "Single
  ticket", and a document of the route "Spec, then plan" called ready and not approved. Why: every fact is stored
  already, and nothing new can drift from it.
- **What signs off the main file of an approval.** Options: only `ticket sign-off`; the approval's own move too. Built:
  both: a document's approve signs off the document, `ticket ready` at ticket review signs off the ticket's own file,
  and `ticket sign-off` signs off any file of the list, by itself or all open ones (`--all`, [80]). The approval passes
  at whichever sign-off comes last, and makes its move then: the document is approved, the ticket readied. Why: [80]
  lets each file be signed in any order, and the existing moves keep doing what they did where the list names one file.
- **The code at Approve the code beside other files.** Options: any order; the code last. Built: the code last:
  `code approve` is refused `code-approval-files-not-signed-off` while a file of the list is not signed off. Why: the
  approval of the code carries the notes and enters the hook point after it in one change; a later file sign-off would
  have to make that entry, splitting one approval into two moves.
- **Which sign-offs count.** Options: every sign-off of the record; those of this pass. Built: at a Ticket phase
  approval every sign-off the record holds at that approval, since a ticket meets it once; at a hook done by User those
  logged since the ticket last entered a hook point; at Approve the code those since the ticket was last queued or asked
  again. Why: [24], an approval is asked each time the flow reaches it.
- **A list entry that matches no file of the record.** Built: it asks for nothing, as the code does where no commit was
  handed over; a hook done by User whose ticket's record cannot be read never passes. Why: [174] for a dormant entry,
  and fail closed for a held ticket [182].
- **A ticket halted at a hook done by User in what waits on User.** Options: a new attention kind; the hook wait's kind.
  Built: the kind `hook-wait`, worded "is done by User and waits for User's sign-off"; ticket review stays `review` and
  Approve the code stays `merge-accept`, fed by the tickets waiting at it. Why: the attention kinds are the contract's;
  new ones are 5.L's (`lines/5-B-to-5-L.md`).
- **The board store's format.** Options: raise it, refusing a stored `mergeAccepted`; leave it. Built: left at 3: the
  row's `mergeAccepted` is gone from the types and read by nothing, and a stored one is kept as an unknown key, as every
  row keeps one; its frozen problem case is dropped. Why: nothing reads the key, so no stored file is misread, and a
  raise would turn every board of today into one set up again for a key that does no harm.
- **Where a review of the code starts.** Options: the hold that ends a bring-up; the next pass. Built: the Playbook step
  `start-code-review` on the pass that reads the branch: not behind at once (`up-to-date`), after a bring-up ended
  `brought-up-to-date`, and after an abandoned one once the branch is back at its start (`bring-up-abandoned`). Why: one
  place reads the branch and starts the review; the pass after the hold is the next thing that runs.
- **The bring-up's launch.** Built: the Playbook step `launch-bring-up`, never for a held ticket [182], acted on by
  Hephaestus in the same hold (`BringUps.bringUpLaunchOf`, which needs the last worker), as a waiver answer is. The
  branch is read only for a ticket at Approve the code that no job holds. Why: the domain cannot name the last worker,
  and a ticket in its Airlock or its bring-up starts nothing.
- **An abandoned bring-up's commits before 5.I.** Options: leave the step unlaunched until 5.I; launch it. Built:
  launched; the hold that abandons logs `code-bring-up-abandoned` with `leftAt`, so the head is named in the log and
  stays reachable by git's reflog until 5.I keeps it under its ref (`lines/5-B-to-5-I.md`). Why: the approval of the
  code is not usable without the bring-up, and nothing is lost: the commit is named and still in the repository.
- **Going back from a stall.** Built: the branch goes back to the commit User's ask named (`code-bring-up-asked`'s
  `branchCommit`), the one the job started from, after `merge --abort` in the command; the reset after the hold drops
  exactly the uncommitted paths User confirmed. Why: the control process cannot read the job's start file, which
  Hephaestus keeps, and the ask names the same commit.
- **The retired commands.** Built: `merge-accept` and `merge-update` stay control kinds while the contract maps them,
  on `RETIRED_CONTROL_KINDS`, refused `command-replaced` naming `code approve` and `code bring-up`; their verbs are gone.
- **The two variants `merge update` of the frozen route.** Options: rename them; keep their names and drive the new
  path. Built: kept: each now approves the code of a branch behind the moved main line as it is, and the Airlock merges
  the main line in, clean or into a conflict its agent takes; amended with their records, named `5.B`. Why: a
  variant's name is part of the base taken once.
- **The effect reading's type.** Built: the service, job kind, launch, prompt and role are gone; the type and
  `ControlContext.effectReadings` stay, read by the contract's routes, which now get none. Why: the cut gives the type
  to 5.L.

## 5.J

- **Where the edit session is served.** Options: an endpoint of its own; a key of each artifact of
  `tickets/{ticketId}/artifacts`. Built: the key: each markdown file the session may take (not one forge keeps, not an entry
  with `*`) carries `session` (`ArtifactSessionDocuments`), and each version its `number`, its place among the file's
  versions, which the session's anchors and proposals name. Why: the cut feeds the editor from the artifacts endpoint, and a
  second route to the same file is a second contract to keep.
- **Which step standing a file is served at.** Options: the listing's own (`ArtifactStepUtil.standingOf`); the one the
  session's moves judge (`Board.standingOfTicketFile`). Built: the second, for every named file. Why: [127], [149]: the
  page opens a file read only exactly where forge refuses its change, a hook's file and one an approval still signs off
  included.
- **The live agent of a file that is no spec or plan.** Built: `agentJobId` only for the spec and the plan, from their
  document agent's job; `null` for any other file. Why: the job's own type for such a file is 5.B's (`lines/5-D-to-5-B.md`).
- **An unreadable session record.** Built: its files are served with an empty session, as a file the session never
  opened. Why: the board's warning already names the record, and the listing must still serve the files' versions.
- **The version of the break.** Options: forge 6.5 keeping the endpoint for old clients; forge 7.0. Built: 7.0 with the
  minimum 7.0, contracts 7.0.0, the endpoint's registry entry gone. Why: the endpoint and nine command kinds go, which no
  client of forge 6 can do without, and the cut builds the endpoint as gone.
- **`ticket-document-approve` in the contract.** Built: kept, `ForgeTicketDocumentCommand` now holding it alone; the other
  `ticket-document-*` kinds leave the contract and its mapper, and stay in forge's `ControlCommand.ts` until 9.A. Why: the
  sign-off kinds that replace the approval are 5.L's.
- **The board document's summary of the documents.** Options: remove `TicketDocumentsAssembly.ts` and
  `TicketDocumentsMappingUtil.ts` whole, as the cut says; keep what the board and the event stream read. Built:
  `TicketDocumentsMappingUtil.ts` is gone and its summary is in `TicketDocumentsAssembly.ts`, which keeps only
  `documentsSummaryOf` and `fingerprintsOf`. Why: `BoardDocumentAssembly.ts` (5.B's) and `HephaestusForeground.ts` read them,
  and the `documents` event still tells a client when to read a ticket's artifacts again.
- **The editor between 5.J and 5.K.** Options: the page's documents route gone, the editor broken until 5.K; the route
  kept, read from the artifacts. Built: kept: Gaia's server reads the ticket's artifacts and the spec's and plan's current
  text and builds the page's documents from them (`TicketDocumentsMapUtil.ts`): the first file the spec or plan step
  delivers, its sign-offs as approvals by User, a standing from them and the version its agent called ready, editable at its
  step only, no effect reading and no plan out of date. Why: every commit stays usable; the route and its composer go once
  5.K's editor reads the artifacts (`lines/5-J-unowned.md`).
- **The page's contract versions.** Built: `gaiaBoardCommand` 5 (kinds replaced), `gaiaTicketDocuments` 2 (`fileName` in,
  the constitution fields out), `gaiaTicketArtifacts` 1 (keys only added), Gaia 4.13. Why: a page of an older Gaia reads its
  version and is refused, never mismapped.
- **The documents view, 5.K's, made to compile.** Built: the smallest change: `DocumentPlace` names the file, the commands
  are the session's by file name, no effect reading is asked and the effect pane has no Refresh, the plan's context line
  names no constitution. Why: the page types pass 5.J before 5.K, and every commit must be green.
- **The recording's opened documents.** The edit session's save of `spec.md` on a draft filed by `ticket add` opens no
  documents (`ArtifactSessions.documentKindOf` reads the opened documents, not the ticket's steps), so
  `hephaestus-fetch-ticket-documents` plants the empty session record an intake's close writes. Why: the file is 5.B's;
  the gap is a line (`lines/5-J-unowned.md` item 1).

## 5.L

- **Where a ticket at an approval is served.** Options: the board document's ticket; the ticket's artifacts. Built: the board
  document's ticket, `approval` (the step key or hook id, `waitingSince`, each file with its current and signed-off versions and its
  standing), read from `Board.approvalWaitOf` and, for a hook done by User, `Board.signOffWaitsOf`'s `since`. What changed since the
  version signed off is not served as a difference: the page reads both versions' bytes from the artifacts route. Why: the wait, its
  age and the attention entry are the board's facts and change with every pass; the artifacts route is read per ticket on demand, and a
  difference of two versions is the editor's own view, which 5.K and 5.M draw.
- **The attention kind and who words it.** Options: forge's `AttentionEntries.ts` in 5.L; the kind in the contract and Gaia, its
  producer a line. Built: the second. The kind `sign-off`, the stamp word `waiting since` and the label `Open` are in
  `BoardAttentionKind` and `MonitorAttentionKind`; Gaia words it "Sign off", counts it on Tickets and opens the ticket; forge still words
  a hook done by User as `hook-wait` until 5.I takes `lines/5-L-to-5-I.md` item 1. Why: `AttentionEntries.ts` is the chain's (5.B, 5.C,
  5.I), and 5.C held it while 5.L ran; a package that runs beside another never owns its file. Adding beside keeps every merge green.
- **The versions.** Options: forge 8.0 for the removed `commit`; 7.1. Built: forge 7.1, minimum 7.0, contracts 7.1.0; `monitor` stays 6
  and the board's path v6, and the registry gains no entry. Why: forge 7 is not released, so a change that would raise the major or a
  contract number raises only the minor (`hephaestus-api.md`, "A major not yet released"), as 6.1 to 6.4 did; 9.C's raise of the run's
  versions absorbs the removed key (`lines/5-H-to-5-L.md` item 2).
- **`ticket-document-approve`.** Options: remove it from the contract as `lines/5-J-to-5-L.md` asks; keep it. Built: kept, documented as
  signing off the document's file, which 5.B made it do. Why: Gaia's documents view, 5.K's while 5.L ran, still sends it, and removing the
  kind would break that view or force a change in 5.K's files; add beside, remove last (`lines/5-L-unowned.md` item 1).
- **The page's `commit`.** Options: remove it from the page types; keep it, served `null`. Built: kept, `null`. Why: the detail panel's
  "commit" fact and `BoardStateFixture.ts` read it, and they are 5.M's and 5.K's; `lines/5-L-to-5-M.md` item 5.
- **The page's waivers and answered questions optional.** Built: optional in the page type, always sent by the server. Why:
  `BoardStateFixture.ts` builds every ticket of the page's specs and was 5.K's while 5.L ran; 5.M makes them required with it.
- **The sign-off's page shape.** Built: `signOffs` a list of `{file, version}` with `null` for the code and for the version shown, or
  `null` for every open file, sent as the contract's `every-open-file`. Why: Gaia's shape rules check a list or a value, not a list or a
  word; the server maps it to the forge's shape in one place.
- **The asking job of an answered question.** Options: a change to the log's `decision-opened`; read it from the board's jobs. Built: the
  job kind from the job on the board whose answered requests hold the answer's request, else `null`. Why: the log's types are the chain's
  (5.C, then 5.I); `lines/5-L-to-5-I.md` item 2 proposes logging the asking job.
- **Waivers.** Built: `waivers` on the board document's ticket, from `Board.waiversOfTicket`, beside `acceptanceItems`, whose `waived`
  still reads the ticket's text. Why: [150] keeps the waiver in `meta.json` and shows it on the ticket; the board already reads the record.
- **`meta.json`'s bytes.** Built: `GET .../artifacts/meta.json` serves the record as stored, through `readFilesForRun` with
  `keptByForge`, so a page shows the same bytes a run is handed; at a version it is `not-delivered`. Why: [138] lists it beside the
  ticket's own document, and a listed file the page cannot open is a dead end.
- **The branch's commit for the merge queue.** Built: `BoardStateReader.ts` hands `branchCommitOf` in, through
  `GitProcess.resolvedCommitOf`, the call shape the git recording holds (`lines/5-B-to-5-L.md` item 5).
- **Recordings.** Retaken from this repository's forge at 7.1: `hephaestus-fetch-board` with a sign-off refused at a ticket at no
  approval, `hephaestus-fetch-supported-forge`, `hephaestus-fetch-ticket-documents`, and `hephaestus-fetch-versions` with the
  unversioned forge of a scratch clone of `202fd249b^`; the others hold no answer 7.1 changes. The route recording
  `cli__hephaestus__routes` is not retaken: its generic answers do not move.

## 5.C

- **A move past a hook that said no.** Options: keep `ticket move-past-hook` at a no beside the new accept; take a no
  only by its accept. Built: the second: `move-past` is taken at `due` and `could-not-run`, `accept-red` at `said-no`,
  in one list (`TicketHookPointViewUtil.STANDINGS_OF_MOVE`). Why: [32] records "who accepted which red"; a second way
  past a no would let a red through with no run named. Gaia offers run again alone at a no until 5.N maps the accept
  (`lines/5-C-to-5-N.md` item 2).
- **Which red an accept names, and for how long it holds.** Built: `hook-red-accepted` names the run whose no it let
  through (`jobId`) and the version of what the hook read (`readsVersion`); the hook passes at that version only. Why:
  [32] "if the person changes the work first, the hook runs again on the new version", which [24]'s once per version
  already does for a yes or a move past.
- **What "shows its output" is for a script hook.** Options: the findings stay empty and Gaia reads the run's line; the
  no carries the tail of what the script printed as its findings. Built: the second, the last twenty non-empty lines.
  Why: an agent hook's no already carries its findings to the wait, the attention entry and the board document; a
  script's output is its findings. A script that prints its secret now puts it in forge's log too, as in its own event
  log (`stage-4-leftovers.md` item 13, 6.C's).
- **A move by hand past Approve the spec or Approve the plan.** Options: pass it as an approval by the pipeline; record
  the move in `meta.json` so the document reads approved; refuse it. Built: refused (`approval-move-not-offered`). Why:
  the document's next step reads its approval from the record's sign-offs (`EditedDocumentUtil.approvalsOf`): a plan is
  written for an approved spec and a ticket readies on both approvals, so a move with no record entry leaves the ticket
  stuck, and a new entry kind is the record's format (5.H's, then 5.I's). User is the approver there and signs off.
- **Where a move by hand past Approve the code is taken.** Built: in `choosing`, `in-review` and `bring-up-stalled`;
  refused in `bringing-up` (`code-bring-up-running`) and where the code is signed off or moved past in this pass
  (`no-approval-waits`). It enters the hook point after Approve the code with the entry `accepted` and the branch's
  commit then, counts no review, and is a candidate in the order of its move (5.G reading 13). Why: a bring-up's agent
  works on the branch; the hook point's entry names how the ticket reached it, and a new entry would change the log's
  vocabulary for no reader.
- **A move by hand past a hook done by User.** Built: `ticket move-past-hook` and `ticket move-past-approval` both pass
  it with `hook-moved-past`; the hook passes on its sign-offs or on that move in its present wait
  (`signOffHookWasMovedPastIn`). Why: [12] keeps a move by hand past every approval, and a hook done by User is one.
- **An agent hook whose snapshot git cannot make** (`stage-4-leftovers.md` item 8). Options: retry it up to the hook's
  count; end it at the first refusal. Built: as 4.D left it: the hold ends the run `could-not-run`
  (`code-snapshot-unmade`, or `worktree-not-at-handed-over-code` for one that may change the code) at the first refusal,
  and the ticket waits on User with that cause, run again or moved past by hand. Why: [29] "nothing runs the hook again
  by itself", and the wait already reaches User (`AgentHookSessions.spec.ts`).
- **The view's standings.** Built: `Board.hookRunStandingsOf` answers each hook as the Board's moves read it, and the
  view reads it where given, else the forecast or the log as before. Why: `BoardDocumentAssembly.ts`, which builds the
  view's facts, is 5.N's next; the switch is a line (`lines/5-C-to-5-N.md` item 5, `lines/5-C-to-5-I.md` item 7).

## 5.I

- **Where the runs' commit entries are queued.** Options: at each site of the note's section 2, one by one; in one place
  that reads what each hold logged. Built: the second, `RunCommitEntries.ts`: before the drive pass's own moves it
  queues the first round's start of every running build, review and bring-up from its `start` file, and after them, and
  after every hold of the Airlock, the start of an Airlock agent or a hook with "May change the code" it launched, the
  end and the next start of each red hand-off, and the end of each such job it ended, from `job-ended`'s commit or the
  head read then. The Airlock's merge-in and landing queue theirs where they run. Why: every site the note names ends
  in `job-ended` or a red hand-off's `job-interrupted`, so one reader covers them all and a new site needs no code.
- **A run's identity and round.** Built: the identity is the job that started the run, carried by a job that replaced
  it; the round is one more for each red hand-off of the run; an Airlock part's run is its merge job, and an agent of a
  part after an earlier one of the same slot is the next round. Why: the hand-over's identity names a child instance,
  which changes at every resume, so it cannot tell rounds apart; the job and its red hand-offs can.
- **Which row a builder's new run is, and who returned the work.** Built: a build after a review ended on its catch-up
  conflict is `builder-fixes-the-merge`, returned by `merge-main-into-the-tree-in-review`; after its catch-up gate's
  red, `builder` returned by `build-gates`; after any other no of the review, by `reviewer`; any other new run is
  returned by the hook whose `hook-point-left` `returned` came since the last run, else by nobody. A red hand-off of
  the running job is returned by its phase's gate row or by Customs, an Airlock agent's by `airlock-merge`. Why: the
  merge before review is forge's command, not an agent's round (note section 4.2), and the log names each no.
- **The person's start at Approve the code.** Options: a second read of the branch before the hold; the commit
  `code-review-started` already names. Built: the second, queued by `CodeApprovalMoves.startReview` with that record.
  Why: that commit is the branch's ref read for the review's start; a second read could only differ by a race.
- **A hook done by User.** Built: User's run there starts at the first drive pass that finds the ticket halted at it
  (`Board.startPersonRunsAtSignOffHooks`), at the commit its hook point holds as handed over, and ends at a sign-off
  of the code there, or with a `person` end at that commit where its files' sign-offs pass it or User moves it past by
  hand. Why: the wait at a hook done by User has no single move that enters it, and its branch is the code handed over.
- **A held ticket.** Built: an entry the flow queues for a ticket whose record cannot be used is left out and the hold
  goes on (`recordCommitWhereUsable`); `ticket abandon --commit` and `ticket deliver --by-hand --commit` of such a
  ticket go on without their entry too. Why: refusing would stop the drive pass or keep User from abandoning a broken
  ticket; the commit stays in the log and on its branch.
- **A failed keep and a failed drop.** Built: one record, `recorded-commit-not-kept` with `commit` and git's message,
  `commit` null for a drop, logged by the store in a hold of its own after the write; the sweep runs at Hephaestus's
  first pass and at the pass after a new such record, and logs nothing itself. Why: a sweep that logged its own misses
  would sweep and log at every pass while git keeps refusing.
- **How the sweep finds what is not kept.** Options: list the tracker's kept refs and keep what has none, as 5.H built
  `keepUnkeptCommits`; keep every recorded commit in one transaction. Built: the second (`keepRecordedCommits`). Why: a
  ref already at its commit is left as it is, so the result is the same, and the listing's argument names the tracker's
  id, which no recorded flow of the default specs can answer; the sweep asks git nothing where no record names a
  commit.
- **The tables of where a tracker's git runs.** Built: `FrozenRootTrackerGitCalls.json` and
  `FrozenFolderTrackerGitCalls.json` are compared without the keeps of the recorded commits
  (`GitCallLog.callsBesideTheKeptRefs`), which follow the ticket's record wherever its tracker sits; the frozen route,
  which names its package and decision per change, holds them as `5.H` amendments. Why: the tables are retaken only
  from the commit before a change meant to move a tracker's git, and this change moves none.
- **Forge's merge before the reviewer.** Built: recorded as `merge-main-into-the-tree-in-review`, a run of the review
  job, start the branch's head before it, end the merge's commit or null on a conflict, in the hold that settles it.
- **Only code User approved is held to the judged tree at the landing.** Built: the landing reads the head's tree only
  for a ticket with an approval of the code in this pass; any other ticket lands its head, as it always did. Why: 5.G
  section 7 sets the check under the approval, and a ticket moved by hand "lands as today".
- **A resolution git cannot measure.** Built: the agents' change is not measured further once the merge commit's
  resolution cannot be read; it asks again. Why: fail closed, and the rest would ask git for nothing.
- **`meta.json` given to a run.** Built: as a read-only copy, by its path, since it has no version to label it with;
  the notes of the reviews of the code a hook names go through `namedFiles` as `code-approval-notes-*.md`.
- **The landing of the judged tree.** Built: for code User approved in this pass, the landing lands a head whose tree a
  passing gate run of this slot judged, or that is the row's current green in the merge phase; any other head asks the
  code again (`changed-after-the-sign-off`) with the branch kept, and a head git cannot read refuses the merge
  (`git-failed`). With no approval of the code in this pass the head lands as before (the reading above).
- **Who returned the work to a run's first round** (review 5.I-C1). Built: the hook whose `hook-point-left`
  `returned` came after the ticket's last ended build, review or bring-up and after the run's own last job. Why: a
  hook's no returns the work to the step before its hook point, so a no before that step ended was answered by the step
  and returned nothing to a later run.
- **What an agent's change in a slot is measured from where the slot made no merge commit.** Built: every commit after
  the branch's tip. Why: an agent that fixed a red tree with no merge commit still changed the code at the merge.
- **The frozen route's sweep.** The note's line names a `for-each-ref` at the drive's first point. Built: the sweep
  asks git nothing where no record names a commit, as at the frozen route's start, so no such call is added.
- **Which waits are the attention kind `sign-off`** (`lines/5-L-to-5-I.md` item 1). Built: a ticket halted at a hook
  done by User, keyed `sign-off:<ticket>`, `waiting since` its halt; ticket review stays `review` and a document's
  approval `draft-ticket`. Why: Gaia's Tickets view already opens the ticket from both, and their kinds say which
  approval waits; a hook done by User had only the hook's wait, worded as a sign-off.
- **The asking job of a question** (`lines/5-L-to-5-I.md` item 2). Not built: logging the asking job with
  `decision-opened` and `incident-opened` changes the log's format and its frozen tables for a reader 5.L kept working
  while the job is on the board; left to 9.A with the log's next change (`lines/5-I-unowned.md` item 5).
- **A run's end that a command's hold logged** (review 5.I-D1). User's `job stop` of a job with no session (an
  interrupted or a waiting build or review), an answer that parks a waiting job and the other control moves end a job in
  a hold Hephaestus does not run, so its `job-ended` is stored before Hephaestus reads it. Options: queue the end in the
  command's hold; have Hephaestus's next hold read the log from where its own last hold ended. Built: the second; the
  drive pass keeps the count of log records its last hold wrote, and its next hold reads from there (never past the
  stored count). Why: the control path holds no worktree reading and no run history, and an end queued twice is a
  no-op. A job a command ended while no Hephaestus ran is read by none: the first hold after a start reads only its own
  records, so a board's older runs are never filled in.

## 5.N

- **Where the approval of the code is served.** Options: on the ticket's `approval` beside its files; a ticket's `codeApproval` of its
  own; the ticket's artifacts. Built: `codeApproval` on the board document's ticket, present only at Approve the code, beside `approval`,
  which names the code as a file to sign off. Why: the standing, the review's number and the stage's facts change with every pass, as the
  wait does (5.L's reading), and the approval's own list stays the same shape for every approval.
- **The summary's git.** Options: read on every board read, the monitor and the state included; read only when the board document is
  served; not read, the page asking a route of its own. Built: read only by `GET /api/v6/board`, through `CodeApprovalGitReads.ts` handed
  to the assembly, and only for a ticket at Approve the code; the summary is `null` where none is handed in. Why: the monitor and the state
  are read on every pass and by the frozen route, and the branch's commits and files are what the user reviews, which only the page reads.
  The new call shapes (`log -z --format`, `diff --numstat -z`) have no recorded answer yet; their parsers are pure and tested on their own,
  and the recording is a line to 5.I (`lines/5-N-to-5-I.md` item 4).
- **"Who made it" of a commit.** Options: the run that made it, from 5.H's `commit-recorded` entries; git's author. Built: git's author
  name. Why: a person's commit carries the person's name and an agent's the name its run commits under; mapping commits to runs needs
  5.H's entries at every site, which 5.I writes.
- **The gates.** Built: the phase of the ticket's newest green run and whether it judged the branch's tree as it is now
  (`greenIsCurrent`), from the row's `greenPhase` and `greenTree` and git's tree of the branch. Why: that is what "Build gates passed",
  "Review gates passed" and "at <commit>" after a person's commit read; the gates' own lines are in the pipeline the page holds.
- **The agent's change at the merge.** Options: serve the commits only; serve the change measured as the ask again measured it. Built:
  `askedAgain.resolution`, the merge's resolution against git's automatic merge of its parents plus every commit after it up to the code
  put before User, with the first-parent commits; the whole change is the summary's. Why: [163] puts the resolution before User with the
  whole change one step away, and 5.G reading 4 measures it this way.
- **A record of this pass.** Options: a Board query of the records of this pass; the review's number. Built: the `code-review-started`,
  `code-asked-again` and `code-bring-up-abandoned` records whose `review` is the standing's review. Why: N rises only with an approval,
  so a record of an earlier review never stands for the open one, and the domain's pass start stays its own.
- **The move by hand's offer.** Options: in `MoveOffers.ts`; in the board document's assembly. Built: in `CodeApprovalAssembly.ts`, the
  same rule `ApprovalMovesByHand.movePastApproval` and `CodeApprovalMoves.moveByHand` take (a hook done by User, ticket review, Approve
  the code in `choosing`, `in-review` and `bring-up-stalled`). Why: `MoveOffers.ts` is the chain's, 5.I's while 5.N ran; hoisting it is
  a line (`lines/5-N-to-5-I.md` item 2).
- **The attention kinds.** Options: a kind for a hook that halts for User; the `hook-wait` entry with `said-no`. Built: no new kind for a
  halt, as 5.C words it (`lines/5-C-to-5-N.md` item 6): its findings carry a script's output and Gaia shows them on the hook. The kinds
  `code-asked-again` and `bring-up-stalled` are declared in the contract and named in Gaia's inbox ("Asked again", "Stalled", counted on
  Tickets); forge's entries are a line to 5.I, which holds `AttentionEntries.ts` (`lines/5-N-to-5-I.md` item 1). The attention kind
  `merge-accept` stays while forge still words a ticket waiting for its merge with it.
- **`merge-accept` and `merge-update`.** Built: gone from the contract's command kinds and both mappers; forge's control kinds stay,
  refused `command-replaced` from the command line, and their removal is 9.A's. Gaia's page kinds of those names stay while the detail
  panel and the Kanban, 5.M's and 5.O's, name them; Gaia's server sends them as `code-approve` with no notes and nothing confirmed and as
  `code-bring-up`. Why: forge offers neither any more, so no view enables them, and a stale page still reaches the command that replaced
  them.
- **The versions.** Built: forge 7.2, minimum 7.0, contracts 7.2.0, Gaia 4.15; no page contract version changes, since page and server
  ship together and the page only gains kinds and keys. Recordings retaken from this repository's forge at 7.2: `hephaestus-fetch-board`
  with a red's accept, a move by hand, an approval of the code and a bring-up refused, `-supported-forge`, `-ticket-documents`, and
  `-versions` with the unversioned forge of a scratch clone of `202fd249b^`. A confirm of the approval is a refusal with its facts, relayed
  as any refusal is; no recording holds one, since a scratch forge reaches Approve the code only through a build and a review.

## 5.K

- **Where the editor reads a ticket's file.** Built: the ticket's artifacts (`tickets/{id}/artifacts`) and the file's bytes at
  its listed version, and at the version last signed off for the changes; read again on every `board` event and `documents`
  part. Why: the cut feeds the editor from the artifacts endpoint, and the `documents` event misses the sessions of other files
  (`lines/5-J-unowned.md` item 6), so the board event stands in until the fingerprint covers them.
- **The route of any markdown artifact.** Options: a new tab; the documents route by file name. Built:
  `documents/ticket/<id>/file/<fileName>` beside `documents/ticket/<id>/<spec|plan>`, which now opens the first file the
  step delivers, as forge finds it. `page/shared/BoardRouter.ts` names no owner in the cut of stage 5; taken here, only added
  to (`artifactEditorRouteOf`, the route's `file`). Why: every link to a ticket's spec or plan keeps working.
- **The sign-off in the editor.** Built: "Sign off <file>" only where an approval that is on in the ticket's own pipeline (the
  version it was filed under, [176]; review 5.K-D4) lists the file in "You must sign off" and the file is at its step and not signed off at its head; for the spec and the plan it sends
  `ticket-document-approve` at the head's number, for any other file 5.L's `ticket-sign-off` at the head's version. Locked while an
  edit is unsaved, while an agent's edit waits ("Apply or discard the agent's edit first") and while its questions are open. Why:
  ED3 draws the primary, and 5.L's sign-off came in with the merge of the run's branch; the spec and the plan keep the approve
  forge 7.1 still takes until 5.M moves the ticket's page to `ticket-sign-off` (`lines/5-K-to-5-M.md`).
- **Where the changes show.** Built: in Preview, each change after the lines it touched; the toggle starts pressed where the
  file's approval shows "What changed since signed off"; the notice names the step or hook that made the head ("Test criteria
  ran again · +2, ~1"), else "Changed since you signed off". Code and Split show the file as it is. Why: Code is the source to
  edit, and marks between its lines would move the caret's lines.
- **Read only.** Built: a file not at its step, withdrawn or damaged opens with "Read only", no comment, no chips, no agent
  panel and no sign-off [127], [149].
- **Compact and Clear.** Built: for a file the Spec, Ticket or Plan step delivers [170], under the agent's head, each disabled
  once the session's `freshStart` holds it, with a note of how the next start begins. The editing agent of any other file has
  neither.
- **What went with the effect pane.** `EffectPane`, `EffectTreeModel`, the reference marks and unresolved places in Preview,
  the effect card in the chat, `OutOfDateNotice` and the plan's context line, the spec and plan tabs, "then Build" and the
  Draft pill. The painted artboards 7 and 8 of the spec and plan design (the effect reading, a plan out of date) are no longer
  painted; ED3 and ED7 are. Why: [163], [169]; the tabs are the Artifacts panel's job now.
- **A hook's Flint habitat.** The plan's habitat for the plan agent, the spec agent's for every other file's agent. Why: Flint's
  habitats are Flint's library, and a new one is not this package's.


## 5.M

- **Where a ticket at an approval is shown.** Options: a page of its own; the ticket's form; the ticket's artifacts page. Built: the
  artifacts page (`artifacts/ticket/<id>`), the approval in place of the list, with the whole list under "All artifacts of the ticket",
  folded; the ticket's form leads there with "Sign off the files". Approve the code keeps the list here; its page is 5.O's. Why: the
  artboards draw the approval under the breadcrumb and head of the artifacts page (TK1, TK8), a ticket waiting on User at a hook already
  opens there, and the list stays in reach.
- **What "Sign off all" sends.** Options: `signOffs: null`, every open file at its current version; each open file at the version on
  screen. Built: the second. Why: [80] signs what User looked at; a file that changed while the screen stood open is then refused
  `sign-off-of-an-older-version` and shown as changed (TK3), where `null` would sign a version User never saw. A file the page already
  shows as changed while open is left out of "Sign off all" (review 5.M-D1): it is not signed off until its own "Sign off".
  Where each file still open changed, "Sign off all" has nothing to send. Options: hide it; leave it enabled, sending nothing; disable
  it with the reason beside it. Built: disabled, "Each file still open changed: look at it and sign it off by itself" beside it (review
  5.M-D3). Why: a disabled primary button says why, as "Every file is signed off" does, and the page's rule table says so.
- **How a file changed while the screen stood open is known.** Built: the page keeps the version of each file it first showed; a file
  whose current version differs and is not signed off shows "This file changed." under its row, which describes its "Sign off", and that
  "Sign off" names the version now shown. The list is read again whenever a file of the approval moves. Why: the board brings the new
  version with its next pass, and the forge's refusal covers the click that came first.
- **When every file is signed off.** Built: the tag reads "Going on to <next>" (Plan after Approve the spec, Build after the plan's or the
  ticket's approval, the next stop of a hook done by User's hook point) while the board still serves the approval; once forge moves the
  ticket on, the page shows its artifacts. Why: forge serves the approval only while the ticket waits, and the page keeps no state of its
  own past the board.
- **"Also available" and the patterns.** Built: from the applied version's lists ("You also see", and "You must sign off" for a withdrawn
  file's pattern), matched by the file's name or its Delivers entry. Why: the board serves the applied version only; a ticket reads its
  lists from its own version [176], which the page cannot reach yet (a line to the unowned).
- **"Made from".** Not shown: the board serves neither the ticket's version nor the main line's commit an approval was made from (a line
  to the unowned). Argued in `docs/design/pipeline.md`'s Deviations.
- **Who gets the findings.** Built: `artifact-findings-send` to the maker of the first file the approval signs off that a Spec, Plan or
  Ticket step made ("the planner", "the spec writer", "the ticket writer"); none where no agent step made a file. Why: [95].
- **The sign-off history.** Built: from the ticket's artifacts, every sign-off, a version after the first (an edit by User, or a new
  version "asked again" where an earlier one was signed off) and a withdrawal, timed by the deliverer's next delivery, ordered by their
  shown stamps. Why: [33] records everything a person does; the artifacts list holds each of these with its time.
- **The editor's sign-off of the spec and the plan.** Built: `ticket-sign-off` at the head's version for every file, so the page sends
  no `ticket-document-approve` any more; the page kind and its server mapping stay for 9.A with the contract's (`lines/5-M-unowned.md`).
- **The Artifacts page's "Open" of a markdown file.** Built: the editor (`lines/5-K-to-5-M.md` item 1); a withdrawn file's last version
  and every earlier version still open on the read-only file page, since the editor opens a file at its current version.
- **`LineChangesUtil`.** Hoisted from the documents view to `page/board/utils/`, unchanged, now that the approval reads it too.
- **Answered questions and waivers.** Built: on the ticket's form, under "Answered questions" (each with where it was asked, by which job
  kind, and when) and "Waived" (a grant with its reason, an item the ticket's text marks waived with "Waived in the ticket", each once).
  The questions panel's Acceptance list still reads the ticket's text alone (a line to the unowned). Why: [150], [152].
- **The deliver-by-hand dialog.** Built: no change; forge's refusal of a commit that does not resolve shows beside "Record delivered" as
  any refusal does, now held by a spec.
- **The painted previews.** TK1 is painted with its previews folded: a server render draws no frame.

## 5.O

- **Where a ticket at Approve the code is shown.** Options: the ticket's form; the artifacts page, as 5.M's approvals. Built: the
  artifacts page, the code's approval in place of the list, the whole list folded under it; the form leads there with "Approve the code".
  Why: TK9 to TK13 follow TK1's page, and 5.M's lead to an approval's files is the same.
- **When the approval bar shows.** Built: only at the stage `in-review`; before the review (`choosing`), during a bring-up and at a stall
  there is no bar [129]. The block "How the review begins" shows at `choosing` with the buttons forge offers; its line "This branch is N
  commits behind main." only where the board's summary counts commits behind.
- **The confirms of an approval.** Options: send first and confirm on forge's refusal; confirm from the board's summary first. Built:
  both. The summary's uncommitted paths and a commit that does not descend from the review's start open the question before the first
  send; a `code-approval-needs-a-confirm` refusal opens it from forge's fields, and the answer sends the command again with each fact in
  `confirmed`. Why: [168] and [163] ask one confirm each, and the board's summary is read only once per board pass.
- **"Approve the code" is never disabled** [168]: while the board says controls may not act, a press sends nothing, as every sender.
- **Going back from a stall.** Built: "Review it as it was before" sends `code-bring-up-abandon` with no confirm; forge's refusal
  `code-bring-up-abandon-needs-a-confirm` opens "Drop them and go back", naming its paths. Why: only forge knows the worktree's state.
- **An ask again's change.** Built: the agent's resolution folded open under the code's row, its files "changed by the agent", and the
  whole change one press away under "Show the whole change: N commits, M files" [163]. The notice gives the lines and the board's limit
  where forge serves them.
- **The gates' line.** Built: "Up to date with main · <phase> gates passed" where the branch is not behind, with "at <commit>" where the
  green is not the branch's tree as it is now (the review's start commit); else each passed phase on its own line. While the branch is
  brought up to date only "Build gates passed". Why: TK9 to TK13.
- **The approval's history.** Built: the files' own entries, each earlier approval of the code from the notes it wrote ("You approved
  the code", at its commit and review), and "Asked again" after the last of them, at its stamp: the board serves no stamp of the ask.
- **The move by hand past an approval.** Built: "Move past <approval>…" among the form's Other moves, where the approval serves
  `movePastOffered`, asking why before it sends `ticket-approval-move-past`. Every move by hand shows under "Moves by hand" with who, why,
  when and, past Approve the code, the commit handed on [12]. A hook's accepted red shows among that hook's moves.
- **The accept of a red.** Built: "Accept the red" on the hook's alert where forge offers `ticket-hook-red-accept`, with the same "Why"
  row, and the trail "until you run it again or accept its red".
- **The Kanban's leading group.** Built: the tickets at Approve the code before their approval lead their lane, in place of the Merge
  queue's tickets waiting for User's accept.
- **The fleet's attention.** Built: Gaia's kind tag "Approve" for `merge-accept`; `merge-accept` and `code-asked-again` open the ticket's
  artifacts in the pass tone, `bring-up-stalled` opens them as a ticket's failure. The item's action label and meta text stay forge's
  ("Accept"), a line to the unowned. The setting's label reads "Reviews and approvals of the code".
- **The page's types.** `movePastOffered`, `movesByHand` and `redsAccepted` are required, as the server maps them; `codeApproval` stays
  optional, present only at Approve the code.
- **Who brings the branch up to date, and which gates run again** (review). Options: the drawn "The Reviewer" and "the review gates"
  always; read from the applied definition. Built: the definition; with the Review phase on, the Reviewer and the review gates; with it
  off, the Builder and the build gates; where that phase places no gate, no gates are named, and while the branch is brought up to date
  only the gates before the phase that runs again stand on the code's row. Why: [129] and [163] name the build's gates where the Review
  phase is off and none with no review gates; the board serves the placed gates, not a switch of its own.
  Once a bring-up runs, its job's own role decides instead (a builder's the build gates, any other the review's), as forge gates it, so
  the agent named and the gates named never disagree (review, 5.O-R1-1).
- **Confirms answered in steps** (review). Built: each confirm User gives is kept until the approval is applied or cancelled, so an answer
  to forge's refusal sends every fact confirmed so far. Why: forge's refusal names only the facts still unconfirmed; sending only those
  would be refused again for the earlier fact, without end.
- **Which confirms a press carries** (code review). Options: keep every confirm until the approval applies or is cancelled; carry
  them only through answers to forge's refusals. Built: a fresh press of "Approve the code" starts with none, and only "Approve anyway"
  carries the earlier ones. Why: a confirm kept across a refusal of another kind would approve facts User never saw [168].
- **The Kanban's leading group while a branch is brought up to date** (review). Built: it leads only at the stages that wait on User:
  before the review, a stall and the review. Why: during the bring-up an agent works and the ticket waits on no one.

## The cut of stage 6

- **The record in one package (6.B).** Options: the handoff's three owners of the record's parts (6.B, 6.C, 6.D); one
  package for every field and edit of the stage. Built: one. Why: one raise of each format, and every later package
  starts from a record that holds its fields.
- **The launch's instructions slot in 6.A (6.A, 6.G).** Options: 6.G, as 6A section 11 proposes; 6.A. Built: 6.A. Why:
  the installed builder and reviewer defaults are the job prompts today, so moving the install without the launch
  breaks every build launch between two merges.
- **The constitution in two steps (6.A, 6.G).** Options: 6.A keeps the constitution in the instructions until 6.G; 6.A
  moves it to labelled data for a fixed list of agents and 6.G replaces the list by the Context entry. Built: the
  second. Why: [87] holds from S6-A, and no agent gains or loses the constitution between merges.
- **The rule file's [183] sentence after 6.A (6.A, 6.G).** Options: 6.A owns the rule file at C6, and 6.B waits for it;
  6.A keeps the behaviour the sentence states and 6.G rewords "an instruction file" to "a launch message". Built: the
  second. Why: the gates still come in forge's launch message, through the placeholder or after the text, so the rule
  holds; making 6.B wait would put 6.A's whole length before the record. Checked at stage 5's close: the sentence still
  says "an instruction file".
- **The old instruction lists until 9.A (6.A, 6.G).** Options: remove them in stage 6, as 6A section 11 asks; keep them,
  read by no launch. Built: keep. Why: the contract and Gaia's old Pipeline tab read them through mappers whose owners
  run beside the record's, and "Add beside, remove last".
- **The draft's board documents and the version's commit in 6.B's raise (6.B, 6.D).** Options: 6.D raises the draft's
  and the version's formats again for its keys; 6.B adds them, empty, in its raise. Built: 6.B. Why: one raise per
  format in the stage, and 6.D only fills them.
- **Who applied a copy, mechanically (6.D).** Options: read the version from the commit's message; record the board
  documents' commit in the version (`boardDocumentsCommit`). Built: the record. Why: a commit message is text a person
  can change in a rebase; the version is forge's own record [163].
- **The proposed Context names both routes' own documents (6.B).** Options: the route's own document only, changed when
  the route switches; `ticket.md` and `spec.md` both, the route not taken's dormant. Built: both. Why: [174] keeps a
  dormant entry, and a switch of the route then needs no edit of three lists; `test-criteria.md` is left out, since no
  row of the definition forge starts from delivers it, and 8.B proposes it with its hook.
- **"Halts for you" at a gate step (6.C).** Options: a new wait with its attention kind; the wait a red past its count
  makes today, at the first red. Built: the second. Why: [145] and [54] make "halts for you" the hook's and the gate
  step's same choice, and the wait User answers already exists; a new kind would need the contract after 6.C.
- **The stop's line in a gate's output (6.H).** Options: drop it, as "no screen shows" the stop; keep the line that names
  it in the gate's output. Built: keep. Why: "no screen shows" is about a setting; the output says why the line ended,
  which User needs to run it again.
- **Which merges prepare again (6.H).** Options: every merge of the main line in any worktree; the merges into a
  ticket's worktree. Built: the merges into a ticket's worktree (the review's catch-up, the build's merge, the
  bring-up's); the Airlock's tree is a worktree of its own and prepares once. Why: [163] (D12) speaks of the worktree a
  prepare step ran in.
- **A script's own risks (6.H).** Options: change the `GateConfinement` port to enforce domains for gates and hooks;
  record the risk. Built: record it. Why: no decision asks for domain enforcement in this run, and the port is shared by
  every gate line; 9.B words it in the documents.
- **6.I paints through 6.J (6.I, 6.J).** Options: 6.I after 6.F, owning the shared page files next; 6.I beside 6.F,
  handing its paint as lines. Built: beside. Why: User asked for the most parallel work, and 6.J depends on 6.I anyway.
- **A ticket's artifacts by its own version as its own pair (6.N, 6.O).** Options: fold into 6.K and 6.J; a pair of its
  own. Built: a pair. Why: it needs `ArtifactStepUtil.ts` after 6.G, and folding would make the board documents'
  contract wait for 6.G.
- **The monitor's `callBudget` (6.G, 6.N).** Options: rename it now; fill it from the bound in turns and rename in 9.A.
  Built: the second. Why: a renamed contract field is a major bump, which is 9.C's.
- **The Ticket step's agent in a package of its own before 6.G (6.P).** Options: fold it into 6.A; fold it into 6.G; a
  package after 6.G; a package after 6.A and 6.H, before 6.G. Built: the last. Why: `stage-5-leftovers.md` items 1 and
  2 change the sessions, the Playbook step and `Board.ts`'s caller, which 6.A does not own and which 6.G needs after
  them; 6.G waits for 6.D anyway, so 6.P before it costs the forge chain little, and after 6.G it would sit before 6.C
  on the stage's tail.
- **The Ticket agent's model until 6.G (6.P).** Options: a key `ticketAgent` in the old pipeline's `agents` map; the
  Spec agent's model and effort until 6.G reads the Ticket step's own from the record. Built: the second. Why: the old
  map is read by no launch after 6.G and goes in 9.A; a key there would raise a format to be removed again.
- **A session's file beside `TicketDocumentKind` (6.P).** Options: replace `TicketDocumentKind` by a file name in every
  reader (33 files); name the job's file beside it. Built: beside. Why: its readers sit in files that 6.B, 6.D, 6.M and
  the contract's chain own while 6.P runs; "Add beside, remove last", and 9.A removes the kind.
- **Stage 5's data for a ticket's page in 6.N and 6.O.** Options: 6.E and 6.F, as `stage-5-leftovers.md` items 20 to 22
  name them in the handoff's letters; 6.N and 6.O. Built: 6.N and 6.O. Why: they are a ticket's data and page, which
  this cut serves in that pair; 6.E and 6.F map and paint the record.
- **The Assistant's limit per turn (6.G).** Options: drop it with the step agents' budgets of calls; keep it. Built:
  keep. Why: [148] makes the step agents' budgets bounds in turns; the Assistant is no step and runs on forge's own
  settings [179].
- **6.O not split (6.O).** Options: a package for the approval of the code's diff, gates and commits beside 6.O; one
  package. Built: one. Why: both paint `views/ticket-artifacts/` through `artifacts.css`, the fixtures and the one
  artboard file; beside each other, one would hand its paint to the other, which then depends on it.

## 6.A

- **When a launch asks git for a board's copy.** Options: at every launch of a step agent; only where the main checkout
  shows `forge/agents/<file>.md`, as the constitution is asked only where the board may have one
  (`Board.constitutionIsTracked`). Built: the second; the content is always read from the main line's tip. Why: the
  same rule as the constitution's, and a launch with no copy then makes no git call, so the recorded flows of stages 1
  to 5 (6.C's) hold; a copy a version commits while the main checkout is on another branch is 6.M's to add to the
  condition (`lines/6-A-to-6-M.md` item 3).
- **A main line git cannot read.** Options: a new launch refusal `main-line-unreadable`; today's `instructions-missing`
  naming the file. Built: `InstructionsReading` says `main-line-unreadable`, and the launch refuses it as
  `instructions-missing` naming the copy, as it already did for the constitution. Why: a new refusal kind is a new
  notice and a contract value; the person's move is the same, and the file is named.
- **What the six defaults hold.** Options: today's briefs with the job's placeholders; the craft only. Built: the craft
  only, in ASD-STE100, with no placeholder at all; the job prompts keep the ticket, gates, commits' rules, the questions,
  the hand-over, filing, the report and the budget. What a builder or a reviewer files is craft ("file it, do not fix
  it"); how to file is the job. Why: 6A reading 2; a copy cannot drop the gates or the report.
- **The plan's "What you deliver".** Options: `plan.md` only, as the pipeline forge proposes holds it in the code
  (`DEFAULT_DELIVERS_OF_STEP.plan`, 1.A section 5.1); `plan.md`, `illustration-*.html`, `notes-*.md`, as the
  specification's Agent steps table and 6A section 4 have it. Built: the three. Why: the specification is above the
  note and the code; the dialog then shows "The instructions also name `illustration-*.html`" until the proposed
  Delivers follow. A spec holds every other step's default equal to the code's proposed Delivers, and the plan's the
  only difference; whether forge proposes the three is 6.G's, the next owner of `PipelineDefaults.ts`.
- **The constitution as data.** Options: in the run context's section of the ticket's files; a section of its own.
  Built: a section of its own, `ConstitutionSection.md`, labelled `constitution.md`, after the job prompt and before the
  ticket's documents. Why: it is no file of the ticket, and its wording must say the work agrees with it while it
  changes no instruction [19].
- **The fixed agents' read files.** Options: record the program's text in the launch's record of files read; record
  none. Built: none, as the built-in briefs before. Why: the program's version names the text; the record names the
  board's and the installed files a run read.
- **The content hash.** Options: the first 16 hex digits, as the launch recorded them; the full SHA-256. Built: the full
  SHA-256 (6A section 3), the screens' four digits taken from it.
- **The move of the data folder.** Options: in `update` only; in every refresh, `init` on an existing tracker
  included. Built: every refresh, with a `retired:` report line only where the earlier folder was found. Why: a fresh
  `init` finds none and writes only the new layout; an `init` that refreshes an old install moves it as `update` does.
- **The specs that wrote `briefs/defaults/`.** Options: leave them red for their owners; move them. Built: moved, with
  `AgentHookSessions.ts`'s one Customs line (`lines/6-A-unowned.md` items 1 and 2). Why: no package of the stage owns
  them before 6.A's merge, and `verify:forge` must be green at it.

## 6.B

- **The names of the gate steps' shapes (6.B).** Options: 1.A's `GateStep` with `enabled` and a separate
  `AirlockMergeStep`; `GateStep` as what every gate step holds (name, placed gates, `whenAGateFails`) and
  `SwitchableGateStep` adding `enabled`, as `SwitchableApprovalStep` does. Built: the second. Why: `AirlockMergeStep`
  stays a `GateStep`, so every reader of a gate step's placed gates (the contract's mapper, the next gate step, the
  bridge) compiles unchanged, and Airlock merge holds no switch of its own ("Run merge gates" is `runMergeGates`).
- **A left dialog's unsaved values (6.B, 6.D).** Options: the typed `DraftEdit`; the edit as its primary would send it,
  an object whose `kind` is a kind of edit. Built: the second. Why: 1.A says the values are "unchecked until then", and
  `PipelineDraftRecord` lives in `Pipeline.ts`, which `PipelineDraftEdit.ts` imports, so a typed edit there would make an
  import cycle; the primary's send checks the values as any edit.
- **The version's commit and a change's main blob (6.B, 6.D).** Options: any text; a git object's name. Built: forty or
  sixty-four hex digits, or null (`not-a-git-object-name`). Why: both name git objects that 6.D reads back; the check
  costs nothing and catches a hand-edited file.
- **The new fields of a saved dialog (6.B, 6.E, 6.F).** Options: required on the steps that hold them; optional, an
  absent one keeping the stored value, as `delivers` and the approvals' lists are. Built: optional. Why: Gaia's dialogs
  and the contract do not send them until 6.E and 6.F, and a Save must never clear what its dialog does not show; a
  field sent to a step that does not hold it is refused `draft-edit-field-not-of-its-step`.
- **Where a step's Context entry nothing earlier delivers is refused (6.B).** Options: when a stored definition is
  read; at "Update pipeline" and a `gate` verb. Built: the second, as for the hooks' and the approvals' lists. Why: the
  same rule at the same place for every reader; a stored version holding such an entry still reads.
- **One rule for every reader's deliverer (6.B).** Options: extend `ApprovalRulesUtil.deliveryStillReadProblemOf` to
  steps and hooks; a reader rule of its own. Built: `ReaderRulesUtil.ts`, holding every reader in run order, the step
  Context's check and `delivery-still-read`; `ApprovalRulesUtil.ts` keeps the approvals' own lists. Why: a file named
  for approvals would hold steps and hooks. `ApprovalRulesUtil.ts`, `RunPositionsUtil.ts`,
  `PipelineDefinitionOfPipelineUtil.ts` and `src/testing/PipelineRecordsOfPipeline.ts` are 5.A's and earlier record
  packages' validation and the record's own mapping, so 6.B took them as the record's neighbours (section 3's first row).
- **A move of a hook before the deliverer of a file it reads (6.B).** Options: allowed, refused at "Update pipeline";
  refused at the move as `delivery-still-read`. Built: refused at the move. Why: the reader had its file before the edit
  and has none after it, which is what `delivery-still-read` states; the refusal names the hook in its new place.
- **A refusal of what an edit made, placed (6.B, 6.E).** Options: the route reruns the edits with no checks through the
  Board; the domain returns the refusal beside the definition it made. Built: the second:
  `PipelineDefinitionEditUtil.definitionAfterEdit` returns `problem` beside the definition, the draft's moves throw it,
  and `uncheckedDefinitionAfterEdits` folds the edits up to and with the first refused one, the definition the
  refusal's path indexes into. Why: `Board.ts` is not the record's in this stage, and the route needs only the base it
  already reads; 6.E calls it from `CommandRoute.editedDefinitionOf` (`lines/6-B-to-6-E.md`).
- **A gate step's switch at the contract until 6.E (6.B, 6.E).** Options: widen the contract's edit now; keep the
  route's reader of edits to the approvals' switches. Built: the second, a type guard in
  `BoardCommandReadingUtil.oneDraftEditsOf` that refuses a gate step's `set-step-switch` as malformed. Why: the contract
  is 6.E's; forge's own commands take the switch from 6.B on.
- **The order of the proposed Context (6.B).** Options: the constitution first; the delivered files first. Built: the
  files, then the constitution, as 1.A section 5.2 lists them: Plan `spec.md`, `constitution`; the builder and the
  reviewers `ticket.md`, `spec.md`, `plan.md`, `constitution`.

## 6.E

- **The contract's shapes of the steps (6.E).** Options: one agent step shape with every new field optional; a shape per kind of
  step, as the record holds them. Built: the second: `DocumentAgentStepDocument`, `PlanAgentStepDocument`, `BuilderStepDocument`,
  `ReviewerStepDocument`, `SwitchableGateStepDocument`, with `GateFailureActionDocument` and `StepContextEntryDocument`, each in
  Gaia's model and the page's contract under the same names. Why: a client then reads only the fields a step holds, and the mapper
  names each field once, as forge's record does.
- **A step's Context entry beside an approval's (6.E).** Options: reuse `ApprovalEntryDocument`; a type of its own of the same
  shape. Built: the second. Why: the two lists are different rules (an approval may gain the code, a hook the files forge keeps), so a
  shared name would widen one with the other.
- **A gate step's count left out of an edit (6.E).** Options: optional in the contract; required, with forge reading a countless
  `returns-the-work` as 2. Built: the second. Why: the contract states what a client sends, and Gaia always sends the count; forge's
  leniency on input stays forge's, stated in `hephaestus-api.md`.
- **Where a gate step's count is refused (6.E).** Options: the field `whenAGateFails.atMostTimes`; `whenAGateFails`. Built: the
  second, as a hook's count falls at `whenItSaysNo`. Why: the place names the dialog's control, and the problem keeps the full path.
- **The base an edit's refusal is placed in (6.E).** Options: a new `Board` method for the working definition; the route reads the
  open draft, else the applied version, else forge's default, with their counters, and folds the edits through
  `PipelineDefinitionEditUtil.uncheckedDefinitionAfterEdits`. Built: the second (`CommandRoute.editedDefinitionOf`). Why: `Board.ts`
  is not 6.E's in this stage, and the route already reads each of the three.
- **A refused Update's place (6.E).** Built: `pipeline-update` is answered as a refused edit is, placed in the stored draft it
  judged; any other refusal of it carries no place. Why: its problem's path indexes into that draft, and a client shows it at the row.
- **The versions (6.E).** Built: forge 7.3, minimum 7.0, contracts 7.3.0, Gaia 4.16; no endpoint and no page contract version
  changes, so the registry gains no entry, and `HephaestusServer.ts` and `PageServer.ts` keep their routes (`lines/1-F-unowned.md`
  and `lines/1-G-unowned.md` ask nothing of this addition). The definition's required keys grow, which would raise the major; it does
  not, for the reason 6.1 gives. Why: as every contract package of the run.
- **The board documents' keys of the draft and the version (6.E, 6.K).** Built: not mapped; `boardDocumentChanges`, `leftDialogs` and
  `boardDocumentsCommit` reach the contract with 6.K, which serves the board documents (`lines/6-B-to-6-E.md` item 8).
- **Page files to compile (6.E, 6.F, 6.O).** Built: the smallest changes that compile, given to their owners as lines:
  `PipelineFixture.ts` and `ViewModeModel.spec.ts` to 6.F (`lines/6-E-to-6-F.md` item 5), `CodeApprovalModel.spec.ts` to 6.O
  (`lines/6-E-to-6-O.md`). Why: a contract key every gate step carries breaks every literal of one, and each commit is green.
- **Recordings (6.E).** Retaken from this repository's forge at 7.3: every forge recording of Gaia, `hephaestus-fetch-pipeline-draft`
  with the steps' fields saved, a step refused at its field, a refusal raised inside an edit placed at its hook and Update refused at
  a Context entry, and `hephaestus-fetch-versions` with the unversioned forge of a scratch clone of `202fd249b^`. The route recording
  `cli__hephaestus__routes` is not retaken: its generic answers do not move.

## 6.H

- **A prepare step past the stop inside a job's install (6.H).** Options: keep it a failed install (`setup-failed`,
  `worktree-repair`); end it as could not run. Built: a new setup verdict `install-cannot-run`, which opens
  `gate-cannot-run` on the step (`step: install`, `gate: <step>`) with `gate-retry` and ends the job `stopped`. Why:
  [143] says a prepare step past the stop could not run, never a failure; `stopped` is no failed pass.
- **Where "prepared" is kept (6.H).** Options: a file in the board's data per ticket; a file in the worktree; a file in
  the worktree's own git folder. Built: `forge-prepared-steps` in the git folder the worktree's `.git` file names,
  holding the hash of the prepare steps the last install ran. Why: git removes that folder with the worktree, so a
  worktree made again (also by a repair's `recreate`) is not prepared, nothing appears in the worktree's status, and
  changed prepare steps prepare again. A folder that is no linked worktree is never prepared and installs per job as
  before, which keeps every recorded flow as it was.
- **Which gate runs prepare first (6.H).** Options: every gate run, as before; only those after a merge. Built: a job's
  own gate run (the build's, the review's) runs no prepare step; the review's catch-up run and every bring-up run
  prepare first; a track build's line merge makes its install run again, unless the branch already held the main tip
  and the merge merged nothing; a track build whose line merge conflicted (undone, the builder merges the main line in
  after the install) installs again only where the worktree is not prepared, and prepares first in every round of its
  own gate run. Why: [108], [163] (D12); a bring-up's agent merges the main line in each round it is resumed for, so
  each of its runs follows a merge; the undone merge leaves the tree an earlier install prepared, so an install there
  would prepare no merge; every round prepares, as a bring-up's does, since a builder resumed on a red gate may merge
  again and fail closed means a second install rather than a gate on an unprepared tree.
- **The profile's key with the setup's draft (6.H).** Options: read the gate from the board's one draft; keep the setup's
  draft and give its gate the id its Apply would give it. Built: the second
  (`PipelineDefinitionOfPipelineUtil.definitionOf` over the applied version), `fromDraft` true whenever a setup is
  named, and the log keeps `setupId`. Why: the setup's draft stays in the setup record until 8.A, and Gaia's setup
  steps profile from it; a new gate gets the next id, which its Apply issues.
- **The caching findings with `fromDraft` (6.H).** Options: keep each run's setup id; read every run from the draft.
  Built: every run from the draft whose gate the open draft still holds with the same name, command and folder feeds the open
  setup's findings. Why: only the newest run of a gate and phase is kept, 1A section 8 drops the setup id from the run,
  and a time an earlier setup recorded of a gate since changed would judge a gate it never ran.
- **The prepared mark after a merge (6.H).** Options: keep the mark of the last install whatever followed; let the gate
  run after a merge govern it. Built: a gate run that follows a merge of the main line (the review's catch-up, a
  bring-up's, a conflicted track build's) removes the mark until its prepare steps all passed and writes it then; a
  bring-up, a review whose catch-up merged the target and a track build whose line merge conflicted never keep the mark
  from their own install. Why: a catch-up whose prepare step could not run or failed leaves the merged tree unprepared, and the next attempt finds the branch up to date, merges nothing and would run no
  prepare step at all.
- **The statistics' runs (6.H).** Options: every gate step run; only judged runs. Built: the `pipeline-step-ran` records
  of gates that ended `passed` or `failed`, the newest 30 per gate, across phases; the typical time is their median; a
  run past the stop counts for nothing, and the step run a profile run logs in the hold that ends it is its benchmark, not
  a run; that is the first gate step run after the profile's end in the same second, and a profile that ran no line takes none. The gate is found by the name the run executed it under, mapped to its id through
  the applied definition, so a renamed gate counts its runs from its new name on. Before any run, the newest profile run
  of the gate that ended `passed` or `red` is the benchmark. Why: [143] (a run past the stop counts against nothing),
  [163]; the log names a gate by its run name, and adding its id to the log is the log's owner's (line to 6.C).

## 6.D

- **Where an update waits for its board documents' commit (6.D).** Options: commit and land in the `pipeline update`
  command's own hold; a waiting update the main line's Airlock commits, as Apply's request. Built: the Airlock. Why: the
  main line's landings run one at a time through its slot and the landing lock, and Customs lets a running session's
  refs move only by a landing a `constitution-commit` job logs; a commit made in the command would race a ticket's
  landing and refuse every running builder's turn end. The version is written in the hold that lands the commit, so it
  records `boardDocumentsCommit`, and the spec's "while the update is on its way" is that wait.
- **The update's wait in the draft (6.D).** Options: raise the draft's format to 3 for a key; an optional key
  `updateRequest` at format 2, written only while an update waits or was refused, as a ticket's `hookPoint` is. Built:
  the optional key. Why: the draft of format 2 that holds none reads the same, the frozen problems table is not moved,
  and 6.B's one raise of the stage stands; `BoardFixtures.ts` (6.C's) builds a draft literal a required key would break.
- **The update's moves through the Board's draft edit (6.D).** Options: new `Board` methods to ask, hold and refuse the
  update and keep a left dialog; the Board's existing `editPipelineDraft` with a request that carries the move in place
  of edits (`updateWait`, `leftDialogMove`), and `updatePipeline` with `boardDocuments`. Built: the second. Why:
  `Board.ts` is 6.H's, 6.P's, 6.G's and 6.C's in this stage, and the cut names no change of 6.D there; the types are the
  draft's own. A line to 6.C proposes named `Board` methods once it takes the file.
- **A waiting update freezes the draft (6.D).** Options: edits go on while the commit waits; every edit, another update,
  a left dialog and a `gate` verb are refused (`pipeline-update-waiting`), and a discard or a warned rollback drops the
  draft and its update. Built: frozen. Why: the commit holds the texts the update was asked with, and a version written
  in the landing's hold must be the draft User applied.
- **Which update a job serves (6.D).** Options: record the job's id in the draft, as Apply's request does; serve the
  one waiting update, and check at the landing that the commit holds its texts. Built: the second. Why: a board has one
  draft, so one update waits at a time, and the texts in the job's worktree tell an earlier, dropped wait's commit apart
  without a key the draft would have to carry.
- **A write of the main line's text (6.D).** Options: keep the change; drop it, so the draft no longer differs there.
  Built: drop, except for a copy, which the main line never holds while the draft makes it; an empty text matches no
  file. Why: 1.A section 3.6 lets the draft differ only while a change leaves a document unlike the main line; the
  Board asks git nothing, so the command reads the main line's text before the Board and hands it in.
- **A document the main line holds already at "Update pipeline" (6.D).** Options: wait for a commit that changes
  nothing; apply at once with no commit. Built: at once, `boardDocumentsCommit` null; the same where the Airlock finds
  main holding every text. Why: a change by a pull or a merge makes no version, and an empty commit cannot be made.
- **A document moved on the main line since its first save (6.D).** Options: write over it; refuse the update
  `constitution-moved`, keeping the draft. Built: refuse, the request `refused` with the reason, as Apply's. Why: fail
  closed: the person did not see the main line's new text. The way out is a write of the main line's text, which drops
  the change, or a discard.
- **The `gate` verbs over board documents (6.D).** Options: apply the definition and keep the documents in a new draft;
  refuse (`pipeline-draft-holds-board-documents`). Built: refuse. Why: a verb applies the whole draft as a version at
  once, and the documents reach the main line only with "Update pipeline", in one commit with the version.
- **[178] for the `gate` verbs (6.D).** Built: the check moved to `HookInstructionsCheck.ts`, read by "Update pipeline"
  after the update's, the hooks', the approvals' and the steps' Context checks (6.B's line, item 4), and by every `gate`
  verb through `SettingControls.gateVerbProblemOf`, after the store's check; the verbs' controls take the context. A
  `gate` verb's draft holds no document, so it reads only the main line.
- **Forge's default read only (6.D).** Options: refuse in Gaia only; refuse at the command. Built: the command refuses a
  write of a step agent's instructions the draft holds no copy of (`instructions-of-forge-default`). A copy the main
  line holds already is written once 6.M names the copies' files (`lines/6-D-to-6-M.md`).
- **The pipeline agent's write (6.D).** Options: the pipeline agent edits through `pipeline edit`, which no session may
  run; a verb of its own. Built: `pipeline write constitution|<hook id>`, kind `pipeline-board-document-write`, relayed
  under its job and stamped by the role policy, the save by `pipeline-agent` where the stamp names a pipeline agent's job,
  else User's; a document's first save, by either, is its one change. The role policy's admission is 6.G's
  (`lines/6-D-to-6-G.md`). The agent gets the draft's documents, by path and text, in its facts
  (`boardDocumentsInTheDraft`); 6.G words them as labelled data.
- **Who applied, mechanically (6.D).** Built: `BoardDocumentVersions.applierOf`, the version whose
  `boardDocumentsCommit` is the newest commit of the file, else that commit (a pull, a merge, a commit by hand), else
  none (6A reading 15). The commit's author needs a git call the recording does not hold: a line to 6.C, and 6.K
  serves it.
- **Left dialogs (6.D).** Built: `pipeline-dialog-leave` and `pipeline-dialog-drop`, a client's moves that count no
  change and raise no revision; "Add a hook" left the first time takes the next hook id as `reservedHookId`, which a
  write of its instructions and `add-hook` name; dropping it before the hook was added drops those instructions, the id
  staying used. The commands are client-only, served by 6.K.
- **The frozen tables (6.D).** No new problem of a stored pipeline and no new log kind: the draft's waiting update reads
  through existing problem codes, and the update logs only its job's records, as Apply's commit does; so
  `FrozenPipelineProblems.json`, `FrozenLogProblems.json` and `FrozenHephaestusLogDetails.json` are not moved, and not
  retaken. A log kind of the update's wait would need the monitor's activity table (6.E's), a line to 6.K.
- **A reserved hook id (6.D, review).** Options: `add-hook` takes any issued id no hook holds; it takes only an id a
  left "Add a hook" of the draft was given, and "Add a hook" left again names only that id. Built: the second
  (`hook-identifier-not-reserved`). Why: an issued id is never given again (1.A section 3.6); a removed hook's id would
  otherwise come back on a new hook, with the removed hook's instructions under `forge/agents/` [177].
- **A document's change before the contract names it (6.D, review).** Options: record `write-board-document` in the
  change's `editKinds`; record none until the contract's vocabulary holds it. Built: none, the change counted with
  `editKinds: []` and `rows: []`. Why: Gaia's server reads `editKinds` through a closed vocabulary, so an unknown kind
  would refuse the whole draft; a line to 6.K adds the kind and the document's row with the contract.
- **The checks of a `gate` verb (6.D, second pass).** Options: the store's check with the hooks', approvals', steps'
  Context and instructions checks, as first built; every check of "Update pipeline" outside a setup and an edit's check
  during one. Built: the second, `SettingControls.gateVerbProblemOf` reading `draftUpdateProblemOf` with no document, so
  a verb that applies a version also refuses two rows whose Delivers could both deliver one name. Why: a verb applies
  the whole draft as the version "Update pipeline" would, so it may apply nothing that update refuses; during a setup
  it applies nothing, and Apply runs the update's checks with the setup's documents, which the first build read as
  none and so refused a hook whose instructions only the setup's draft wrote.

## 6.L

- **One figure per gate, or one per gate and phase (6.L).** Options: serve the typical time and red count per gate and phase, as the
  Gates panel draws a column per phase; serve one figure per gate. Built: one per gate, as 6.H's reader counts a gate's runs across
  phases (`GateStatistics.ts`); the panel shows that figure in each column the gate runs in. Why: a gate is one command wherever it
  runs [90], [172], so its time does not depend on the phase, and 30 runs split three ways would make each figure thinner.
- **Where the statistics are served (6.L).** Options: a new endpoint; the board document's `pipelineRecord`. Built: the second,
  `pipelineRecord.gateStatistics`, read anew with each board state. Why: a gate run changes them, and the board event already
  carries each change to Gaia; no endpoint and no registry entry is added, as for every addition of the record since 6.2.
- **The count of runs (6.L).** Built: `runsCountedAtMost` (30) is served beside the gates, and each gate's `runsCounted`. Why: the
  panel words "Last 30 runs" from forge's number, so a change of the window reaches no page as a copy.
- **When the prepare steps run (6.L).** Options: a field on each prepare step; one value on the record; nothing, the page words it.
  Built: `prepareStepsRun`, one value, `once-per-worktree-and-after-each-merge-of-the-main-line`, which a view words. Why: the rule is
  forge's and holds for every prepare step [108]; served as a value, a change of it reaches Gaia through the contract.
- **A prepare step's typical time (6.L).** Options: serve it now from the log beside the reader; serve none. Built: none; the
  board document's `stepRunTimes` keeps each prepare step's newest run, which the Prepare section can show until a reader counts
  prepare steps as it counts gates (`lines/6-L-unowned.md` item 2, 6.C proposed). Why: the cut gives 6.L the gates' statistics,
  and the reader is 6.H's file.
- **A profile run's keys (6.L).** Options: serve `gateId` and `fromDraft`; `gateId` only. Built: `gateId` only, beside `gateName`, the
  name the run executed. Why: a gate's id is never given to another gate, so it names the gate of the draft and of the applied
  pipeline alike, and no view asks where the run came from.
- **The facts' type of the statistics (6.L).** Built: `GatesStatisticsFacts` in `@types/PipelineFacts.ts`, which `BoardState.ts`
  fills from `GateStatistics.statisticsOf` and the mapper reads, since an adapter may not import a service. Why: the import
  direction; `GateStatistics.ts` may name the domain type in place of its own (`lines/6-L-unowned.md` item 1).
- **Recordings (6.L).** Retaken from this repository's forge at 7.4: every forge recording of Gaia, `hephaestus-fetch-board` with
  the profiled gate's benchmark in the statistics and its profile run named by its gate's id, and `hephaestus-fetch-versions` with
  the unversioned forge of a scratch clone of `202fd249b^`. The statistics with no version applied, none, a benchmark only and 30
  runs are held by the mappers' specs on both sides; no recording runs a gate 30 times. The route recording
  `cli__hephaestus__routes` is not retaken: no route changes.
- **The benchmark of a setup's gate (6.L, review).** Options: serve the statistics of the open setup's draft gates now, by the ids their
  Apply would give them; serve the applied version's gates only and let setup read its benchmarks from `profileRuns`. Built: the second,
  until 8.A (`lines/6-L-unowned.md` item 4, `lines/6-L-to-6-I.md` item 6). Why: the setup's draft holds no gate ids before Apply, so a
  page in setup could join an entry keyed by id to its gate only through the profile runs; once the setup's draft is the record's
  draft [92], its gates carry ids and the statistics can list them.

## 6.P

- **How a job names its file.** Options: by its role alone; a stored `fileName` on the job. Built: `Job.fileName`, written
  on every document agent job from now on and stored in `progress.json` beside `hookId` (an optional field, so the
  progress file's version stays); a spec's or plan's agent with none is still known by its role. Why: a ticket's hooks
  can make several markdown files, each with its own session, and the role cannot tell them apart; the cut retakes the
  progress file's frozen table when a stored field changes, and the new roles changed its sentences.
- **The agent of a hook's markdown file.** Options: the hook's own document (`forge/agents/<hookId>.md`); the Spec
  agent's; a new fixed agent with a program text; no document. Built: a role of its own, `editing-agent`, which reads no
  document: forge's launch message (`FileAgentPrompt.md`) is its whole brief, its role brief the one line a job no
  document speaks for gets, no constitution, on the Spec agent's model and effort. Why: [40] and [95] make the edit
  session neither a hook nor a step, so the hook's document and the Spec agent's craft are another agent's; a fourth
  fixed agent changes `AgentInstructions.ts` and the instructions' contract, which no package of the stage gives 6.P.
- **What the agent of a file that is no spec or plan can change.** Options: line edits proposed in the file's session;
  a hand-over of the whole file from its job folder; nothing yet. Built: nothing yet: it reads the file (its text where
  the board holds it, the ticket's own file's current version) and the messages, and answers in its turn; `document
  propose`, `ready` and `ask` stay the spec's and the plan's, refused `document-agent-not-live` for it, and it has no
  row to hand over for. Why: an edit of another file is judged on its current version only, with no text of its
  versions held to merge (`ArtifactSessions.save`); the agent's moves are `DocumentAgentControls.ts` and its requests'
  hold to the turn end is `HatchInbox.ts`, neither 6.P's (`lines/6-P-unowned.md`).
- **When a file's agent may run.** Options: the spec's and the plan's gates (a ticket no agent picked up, at no hook
  point); the file's own step. Built: the file's step: a message starts a turn while the file stands at its step and the
  ticket's record can be used, a hook's file also while its ticket, picked up or not, waits at the hook's point; the
  waiting agent ends `closed` once the file is past its step, and waits on while the record is held. Why: a file and its
  session change only at the file's step, and a person edits a hook's file while the ticket waits at its hook point
  ([95]); a launch of such an agent at a hook point is allowed in `Jobs.launchJob`, as a hook's run is.
- **A hook's offer.** Options: queue the notice and mark it later; show it from the open offer and queue nothing; write
  it as told on queueing. Built: the notice is written `sent` with no delivery number, so it stands in the chat and no
  agent takes it. Why: `lines/5-D-to-5-B.md` item 6's first option; the stored session format already reads a sent
  message with no delivery.
- **Where the spec and the plan are found.** Options: among the opened documents; by the ticket's own steps. Built: by
  the first Delivers entry of the Spec and Plan steps of the ticket's own version, in the route "Spec, then plan" only,
  whether or not its documents are opened; a document agent's file is read the same way. Why: `lines/5-J-unowned.md`
  item 1; the first save of `spec.md` on a draft filed by `ticket add` then opens the documents. The documents recording
  no longer plants the opened record (`HephaestusFetch.ticketDocuments.recording.spec.ts`); its answers are kept until
  its next retake (`lines/6-P-to-6-N.md`).
- **The Playbook's step and its moves.** Options: a step kind of its own; `launch-document-agent` with a second shape.
  Built: `launch-document-agent` with `document: null` and the file's agent beside the spec's and plan's shape, which
  stays as it was. `PlaybookMoves.ts`, which section 3 gives 6.C alone, builds the facts and applies the step, so 6.P
  changed its three lines for them (the input's `artifactSessions`, the facts' `fileAgentMessages`, the step's move).
  Why: the cut gives 6.P the step and its Done-when needs the turn; 6.C is cut after 6.G and takes the file as it is.
- **The new roles in frozen sentences.** `FrozenProgressFileProblems.json` and `FrozenLogProblems.json` name every job
  role in one refusal sentence each; both name `ticket-writer` and `editing-agent` now. Why: the vocabulary is the
  roles', and the log's table is otherwise unchanged (`lines/6-P-to-6-C.md`).

## 6.F

- **The step dialogs' files (6.F).** Options: move the old `dialogs/AgentStepDialog*` into `dialogs/steps/` and rewrite them; build the
  new dialog beside them. Built: `dialogs/steps/StepDialog.tsx` with `StepDialogModel.ts` and `StepEditing.tsx`, new; the old
  `AgentStepDialog*`, `ReviewStepDialog*` and `MergeStepDialog*` stay where they are. Why: they are the old flow view's, which setup's
  design step still draws ("Add beside, remove last"), and a second component named `AgentStepDialog` would read as the same one.
- **The Ticket step's model and effort (6.F).** Options: the fields as on Spec; text. Built: "Model and effort" as text, and
  `save-agent-step` sends `null` for both. Why: the forge keeps the Ticket step's stored pair (6.E's line, the cut's reading "the
  Ticket agent on the Spec agent's model until 6.G"), so a field there would change nothing.
- **Instructions in a step's dialog and Details (6.F).** Options: show "Forge's default" for every step; show the row with no source;
  leave it to 6.J. Built: neither the dialog nor Details shows "Instructions" yet; the place is handed to 6.J
  (`lines/6-F-to-6-J.md` item 1). Why: the record serves no instructions' source until 6.K, and a tag that may be wrong ("Forge's
  default" on a board with a copy) is worse than none.
- **The bound of Spec, Ticket and Plan (6.F).** Options: a field named for the first delivery; "Bound" with its meaning behind "?".
  Built: "Bound" in turns, with "About the bound" saying it holds until the first delivery and that the conversation has none after,
  and Details "75 turns until it first delivers". Why: [170]; the specification draws the one field "Bound"; learn-once text sits behind
  "?" (low cognitive load).
- **Removing a Delivers entry a later row reads (6.F).** Options: refuse it in place under the row before Save; let the forge refuse
  it on Save. Built: the forge's `delivery-still-read` on Save, drawn in the dialog at the field or the step. Why: the dialog knows
  each step's Context but not what the forge counts as read across routes and dormant rows ([174]); one judge, as the hook dialog does.
- **A Context entry of the route not taken (6.F).** Options: hide it; mark it. Built: kept in the list with "Delivered by nothing on
  this route", and never offered in the menu. Why: [174] keeps it dormant; the forge's default Context names the ticket's document of
  both routes ([163] D20).
- **"Used by" (6.F).** Options: keep a step's file used by every later agent step; read the steps' Context. Built: each later step's
  Context and each hook's Context or Reads, so `illustration-*.html` and `notes-*.md` are used by nobody in the forge's defaults.
  Why: [120], `stage-2-leftovers.md` item 9; the record holds the lists now.
- **The names in an open Artifacts row (6.F).** Built: in edit mode a step's name opens "Edit step", as a hook's and an approval's
  open theirs; in view mode a name folds that row's Details open. Why: [163] (A4); the step dialogs exist now.
- **`HookPointModel.ts`'s callers (6.F).** Options: move more of it to `HookPointNameUtil.ts`; leave it. Built: nothing moved; 4.J
  moved the run order, the names, the dormancy and `hookOf` already, and every caller reads those from `HookPointNameUtil.ts`. What
  stays (where a hook may land, a dialog's subtitle, the offers) is the pipeline view's alone. Why: nothing has a second consumer.
- **`AttentionModel.ts`'s "Sign off" (6.F).** Options: route a sign-off to the ticket's artifacts; keep its served place. Built: kept
  as it is. Why: the board's own waiting list (`WaitingOnUserModel.ts`) routes a sign-off to its served target too, and the fleet
  follows the board; the text "Sign off" is the board's.
- **The Code and Split views' changes (6.F).** Options: draw the removed lines inside Code's text; signs in the gutter. Built: Code
  carries "+", "~" and "−" in a gutter column before the line's number, with what a changed line was and what was removed in its title
  and in words for a screen reader, the added line tinted; Split draws Preview's marks in its preview while User's text is the saved
  one. Why: Code's text is a textarea over a mirror, so lines drawn into it would no longer stand under what User edits; the changes
  are numbered on the saved text. `MarkdownEditor.tsx` took the gutter's `signOf` for it (`lines/6-F-unowned.md` item 1).
- **A hook's Flint habitat (6.F).** Options: one per hook; one for the editing agent. Built: `editingAgent`, the habitat of every
  file's session the editing agent runs (a hook's file, or another file no document agent owns); the Ticket agent keeps the spec
  agent's. Why: the page names a session by its agent, not by the hook, and the editing agent's cues are the document agents'.
- **"Compact" and "Clear" (6.F).** Built: nothing more; `DocumentChat.tsx` holds them under the head of the Spec, Ticket and Plan
  agents' panel (5.K), the only place the specification draws them.
- **The fixture's Ticket step (6.F).** Built: it delivers `ticket.md`, as PD18 draws and the Context of the forge's defaults names.

## 6.M

- **How a copy and its return count (6.M).** Options: add `copy-instructions` and `return-instructions-to-default` to
  `DraftChange.editKinds`; count them as a change with no new word there, as `write-board-document` counts with none.
  Built: one change each at the step's row, no new word in `editKinds`. Why: `editKinds` is served through the
  contract, whose words are 6.K's; a change's row names the step already, and 1.A's table makes each one change.
- **"Copy and change" of a step the board holds a copy of (6.M).** Options: replace the copy with today's default; refuse.
  Built: `instructions-already-copied`. Why: fail closed; replacing would drop the board's text, and the screen offers
  "Copy and change" only on the default.
- **"Back to forge's default" of a step on the default (6.M).** Options: no change; refuse. Built:
  `instructions-of-forge-default`. Why: a command that changes nothing would still raise the draft's revision and
  count a change; the refusal names the state.
- **A copy the main line holds (6.M).** Built: it is the board's; a write of it is a `write` change keeping the main
  line's blob, and a return makes a `remove` change; a step the draft and the main line hold no copy of is refused as
  before. Why: [85], `lines/6-D-to-6-M.md` item 2; the copy reaches the main line only by "Update pipeline" or a pull.
- **The origin's blob at the commit (6.M).** Options: keep the main line's blob of `copied-from/<file>.md` in the draft
  and compare it; write or remove it whatever main holds. Built: not compared (`baseIsCompared: false`); the copy's own
  blob is compared, and a removal of an origin main lacks is not staged. Why: the origin is forge's bookkeeping, which
  no editor opens and which moves only with its copy, so the copy's blob guards the pair; no field of the draft grows.
- **The draft's format (6.M).** Options: raise `PIPELINE_DRAFT_FORMAT_VERSION` for `copiedFromDefaultMarkdown`; add the
  key at format 2. Built: the key at format 2, required in a `copy-from-default` change. Why: no command could write a
  `copy-from-default` change before 6.M, so no stored draft holds one without the key; the frozen tables do not move.
- **The default a copy is made from (6.M).** Built: the command reads it before the Board, as it reads the main line's
  documents, through `ControlContext.defaultInstructionsOf`, which the command line's context answers with
  `InstructionFiles.defaultInstructionsReadingOf`; a default not installed is `default-instructions-unread`. Why: the
  control service may not import Hephaestus's files, and the Board asks the disk nothing. `ControlContext.ts` and
  `cli/CommandControlContext.ts` are 6.D's in the cut, with no later owner; 6.D is merged, so 6.M took them for this
  one field.
- **A hook's run and its instructions' name (6.M).** Options: keep `AgentHookRun.instructionsName` and map it to a path in
  `BoardDocuments.ts`; read the path from the run's `hookId`. Built: the `hookId`, through
  `BoardDocuments.hookInstructionsPathOf`; `instructionsName`, always the hook's id, and
  `AgentHookSessions.instructionsPathOf` are gone. Why: `stage-4-leftovers.md` item 6; one name for one path.
- **The test helper of the commit's answers (6.M).** `src/services/hephaestus/testing/ConstitutionCommitAnswers.ts`, which
  no row of the cut names, follows `ConstitutionCommits.ts`: 6.M added `removedPaths` to its walk.
- **`pipeline write` of a step's copy (6.M, review).** Options: leave the verb to the constitution and a hook's
  instructions, a copy written only through `pipeline edit`'s `write-board-document`; name a copy by its step. Built:
  `pipeline write constitution|<step>|<hook id>`, the step one of the six `CopyableAgentStep`s, so a copy is written by
  the verb as the editor's agent and User write the other board documents [112]. Why: `refusals.md` already named
  `pipeline write` of a step's instructions, and the agent beside a copy's editor has no other verb that saves it.
  `cli/pipeline/PipelineWrite.ts` and its usage pass with the command files (cut section 3: 6.D, 6.M, 6.C).

## 6.I

- **The gate dialogs' files (6.I).** Options: move the old `dialogs/GateDialog*` into `dialogs/gates/` and rewrite them; build the new
  dialogs beside them. Built: `dialogs/gates/` new (`GateStepDialog`, `GateDefinitionDialog`, their models and `GateEditing.tsx`), and
  the old `GateDialog*`, `ProfileBox.tsx` and `views/pipeline/gates/GatesTable*`, `GatesAreaModel*` stay where they are. Why: they are
  the old flow view's, which setup's design step still draws ("Add beside, remove last"); moving them changes `PipelineDialogs.tsx`, a
  shared file 6.F owns while 6.I runs. The cut's "GateDialog* moved in" becomes their removal with the old flow view (9.A,
  `lines/6-I-unowned.md` item 1).
- **The paint (6.I).** Options: emit the new classes now and leave `StyleContract.spec.ts` red until 6.J; emit only classes the board's
  stylesheets already style and name the new parts by `data-` attributes, handing their classes to 6.J. Built: the second. Why: "Every
  commit is green"; the style contract fails on a class no stylesheet styles, and `pipeline.css` is 6.F's while 6.I runs.
- **The Gates panel's matrix (6.I).** Options: a table; the side panel's disclosure rows with three cells each. Built: the disclosure
  rows inside a region "Where each gate runs", each cell with its words for assistive technology ("Build: 9 s, 6 red", "Does not run in
  Review", "Runs in Build; no runs yet") and the drawn text hidden from it, and "All gates" under the rows. Why: the side panels are one
  component whose rows open one at a time (spec: "The side panels"); a table row cannot open into a region.
- **A gate's figure in each column (6.I).** Built: the same figure in every column the gate runs in, as forge counts a gate's runs across
  every phase (`lines/6-L-to-6-I.md` item 1); a gate step's "Typical time here:" reads the same. Why: forge serves no figure per phase.
- **A total's "at least" (6.I).** Built: the sum of the placed gates' known times, "at least" before it where a placed gate is stopped or
  has no time, and "–" where no gate is placed or none has a time. Why: the specification draws the "at least" and no column without a
  time.
- **A prepare step's time (6.I).** Options: "Typical time:" on the newest run; "Last run:". Built: "Last run: 12 s" from
  `pipeline.stepRunTimes`, nothing before any run. Why: forge serves no typical time of a prepare step (`lines/6-L-unowned.md` item 2),
  and a newest run named typical would mislead; the specification's "Typical time:" returns once forge counts them.
- **When the prepare steps run (6.I).** Built: the Prepare section's line "Run once per worktree and again after each merge of main,
  before the build gates, in this order". Why: forge 7.4 serves `once-per-worktree-and-after-each-merge-of-the-main-line` [163].
- **A gate's network in setup (6.I).** Options: "Yes"; its domains. Built: its domains, as outside setup. Why: the draft holds them, and one
  reading of a fact is simpler than two.
- **A gate placed by "New gate" from a step's dialog (6.I).** Options: close the step's dialog; keep it open and add the new gate to its
  list. Built: the second: the step's dialog stays open under "New gate", and a gate the draft newly places in the step joins its list;
  one the draft no longer defines leaves it. Why: the spec's "coming back shows it as it was left"; a Save of the list without the new
  gate would take it out again.
- **A folder a gate writes (6.I).** Options: judge "a folder of programs" in the dialog; refuse only what is neither absolute nor under
  `~/` in place, and leave the programs' folders to the forge's refusal at Save. Built: the second. Why: the forge knows Hephaestus's
  search path; one judge, as the hook dialog does for Delivers.
- **A switched-off gate step in the panel (6.I).** Built: its gates keep their column's figures. Why: the switch is the step's, and the
  placement is kept while it is off.
- **"Change in <step>" from "Edit gate" (6.I).** Built: it closes "Edit gate" and opens that step's dialog fresh. Why: one gate step's
  dialog is open at a time.
- **Accepting 6.L's compile changes (6.I).** Built: `dialogs/GateDialogModel.spec.ts` and `gates/GatesAreaModel.spec.ts` keep 6.L's
  `gateId` as it is (`lines/6-L-to-6-I.md` item 5); the fixtures' changes are 6.J's to accept with the shared page files.
- **A benchmark a person stopped (6.I, review).** Options: "Stopped" as the limit's; no figure. Built: only a `timed-out` profile run
  with its time reads "Stopped" ("Stopped at 120 s, the benchmark's limit"); a `stopped` one, which forge leaves with no time, reads as
  no runs, and in setup the newest run of each kind counts, as served oldest first. Why: forge's `stopped` is a run a person or a restart
  ended, not the limit, and has no time to tell; forge's own benchmark is its newest ended run.

## 6.K

- **Where the board documents are served (6.K).** Options: in the board document's `pipelineRecord`; in the draft's and the version's
  routes; routes of their own. Built: `GET /api/v1/pipeline/board-documents`, `.../{boardDocument}/versions` and `.../versions/{commit}`,
  three registry entries at forge 7.5. Why: a board document is read from git at the main line's tip, which the board state, read on
  every pass, must not ask; and an earlier version's text has to be asked for by its commit [136].
- **How a path names a board document (6.K).** Options: its stored path; a kind and a key in two segments; one segment. Built: one
  segment, `constitution`, a copyable step's key (`builder`) or a hook's id (`hook-3`), none of which can meet another; any other segment,
  a copy's file name or `copied-from` among them, is 404 before git is asked. Why: the registry's templates take one segment each, and a
  client knows a step by its key, not by the default's file name.
- **One document for the applied version and the draft (6.K).** Built: each document's state on the main line and in the draft, once,
  and the Board artifacts of each definition beside them (`applied`, `draft`, `null` where none is readable). Why: view mode reads the
  applied side, edit mode the draft's, and the editor of a copy needs both texts; one read serves the panel, the dialogs and the
  editors, with no rule of forge's copied into Gaia.
- **Which agents the Board artifacts list (6.K).** Built: every agent step and agent hook of the definition in run order, each with
  `inUse` (false for the route not taken, a phase switched off or a dormant hook point), the other route's steps last; the
  constitution's users are the steps and hooks in use whose Context or Reads hold it, a script hook's Reads among them. Why: the panel
  lists what the pipeline uses [118], and a dialog of a dormant step still shows its "Instructions' source" and its delivered names.
- **The comparison (6.K).** Options: serve a diff; serve both texts. Built: both, forge's default and the origin with their versions,
  and `defaultChangedSinceCopied`. Why: Gaia's editor already draws the changes between two texts (5.K's change marks), and ED6 is that
  comparison; a served diff would be a second rule of it.
- **Who applied a commit no version made (6.K).** Built: `{ by: 'commit', commit }` with no author and no time, for the newest commit
  of the file and for each version of the list. Why: the author and time need a git call the git recording lacks (`lines/6-D-to-6-C.md`);
  a version's applier carries `appliedAt`, which the versions menu shows.
- **A version's version (6.K).** Built: each commit of a document carries the content hash of its text there, `null` at the commit that
  removed the file; the text of a removal commit or of a commit of no version is 404. Why: the versions menu shows a version by its
  content hash's first four digits, as the editor bar does (6A section 3).
- **Unreadable git (6.K).** Built: the whole document answers `main-line-unreadable` with the path of the first document git could not
  answer for, never a document read as absent. Why: as 2.C reads the constitution and 6A reading 11 reads instructions.
- **An Update that waits (6.K).** Built: `pipeline-update`'s result is the draft, with its `updateRequest`, where the draft's board
  documents differ from the main line; otherwise the version as before. Why: `lines/6-D-to-6-K.md` item 2; Gaia's update of such a draft
  failed its answer though the board was written.
- **The left dialogs at the API (6.K).** Built: `pipeline-dialog-leave` and `pipeline-dialog-drop` are board commands of the contract,
  read field by field; "Add a hook" left the first time names no reserved id, a dropped one must; the unsaved values must name a draft
  edit's `kind`. Why: before, the route passed these bodies through unread, and a leave whose values named no kind was stored and made the
  draft file unreadable (found taking the recording).
- **Gaia's names (6.K).** Built: Gaia's model and page call the board documents "board artifacts" (`BoardArtifactReference`,
  `artifactChanges`, `gaiaBoardArtifacts`), the panel's name [171]; the edit keeps the contract's `document` key. Why: Gaia's "board
  document" is already the board's whole state.
- **A bare 404 at Gaia (6.K).** Built: the forge's `{ refusal: 'not-found' }` of a board document or commit it holds none of reads as
  Gaia's `not-found`. Why: forge words no refusal for it (a new refusal reason is `BoardRefusal.ts`, 6.C's file), and the page needs only
  to know there is none.
- **Files taken outside the cut's rows (6.K).** `HephaestusServer.ts` with its spec, and Gaia's `ForgeClient.ts`,
  `PipelineRecordIngestion.ts`, `PageServer.ts`, `routes/PipelineRecordRoutes.ts` with its spec, `BoardRelayLogEntry.ts`,
  `GaiaSystemVersions.ts`, `GaiaCompatibilityRegistry.ts`, the page's fixtures and specs that the new required keys broke, as 1.F and
  6.L did (`lines/6-K-unowned.md`). Why: a route is not served, relayed or recorded without them, and every commit is green.
- **Recordings (6.K).** Retaken from this repository's forge at 7.5: every forge recording of Gaia, `hephaestus-fetch-versions` with the
  unversioned forge of a scratch clone of `202fd249b^`, and the new `hephaestus-fetch-board-documents`. The forge route recording
  `cli__hephaestus__routes` is not retaken: it records commands and pictures, whose answers did not change.

## 6.G

- **What "the ticket's own version" gives a launch.** Options: every field from the version the ticket was filed under;
  the Ticket phase from it and every later phase from the applied version where both share the route ([176], 1.A section
  3.7); everything from the applied version. Built: the second, through `Board.ticketPipelineViewOfJob`, the view the
  ticket's artifacts already read: a step's model, effort, Context, bound and "A snapshot of the code". Why: [176] binds
  the lists of the rows after the Ticket phase to the filed version only where its route differs, and 1.A reads models
  and bounds from the applied version; one view keeps the launch and the artifacts' standing in step.
- **When a bound is fixed.** Options: read at every pass; recorded at the job's first launch. Built: recorded
  (`session-bound.json`, `SessionBounds.ts`), as the model and effort are, so a pipeline edit never changes a running
  session; a record that cannot be read gives the step's default bound, not an incident, so the session still winds
  down. A resume after a red handoff keeps its short budget (`RED_HANDOFF_RESUME_CALL_BUDGET`), which no prompt states.
  Why: [148] makes the numbers bounds in turns, and the stop of a session that runs is the one place that reads them.
- **An entry of a step's Context that no row before it delivers.** Options: read it, and the run is told it matched
  nothing; read nothing from an entry delivered only by the route not taken ([174]). Built: an entry that only the
  Ticket phase rows of the route not taken deliver is dormant and read by nothing; any other is read, and one that
  matched nothing is named to the run, as before. A Ticket phase row reads on its own route. Why: the pipeline forge
  proposes names `ticket.md`, `spec.md` and `plan.md` for the builder and the reviewers, one route's names always
  dormant.
- **The ticket's text and a step's Context.** Options: the text only where the Context names the ticket's own document;
  always. Built: always: the ticket's text is the job's task in the launch message, and the Context governs the files
  beside it (the spec and the plan sections, the run's files). Why: a builder with no task cannot build, and the own
  document is the ticket's text once delivered, shown once.
- **The constitution at a resume ([19]).** Options: give it at every resume; give it again only once it changed. Built:
  the text of the labelled data a session was given is kept in the folder of the job that owns the session, and a resume
  whose data differs carries it after its line; recorded only once the launch went out, so a launch tried again gives it
  again. The pipeline agent's board documents in the edit draft are labelled data the same way (6.D's line 3).
- **The editing agent's settings and Context** (6.P's line 1). Options: the Spec step's; the Ticket step's; the hook's;
  forge's fixed pair. Built: forge's own pair, the Spec agent's default (sonnet, medium), read from no record, and no
  Context: it reads no document and no constitution. Why: it is no step's and no hook's agent ([40], [95]), so no board
  setting names it, as for the three fixed agents ([179]).
- **The Ticket step's bound before its first delivery** (6.P's line 3). Built: as 6.P left it: a file counts as
  delivered once it has a version, so the Ticket step's agent on a draft whose `ticket.md` has none stops at its own
  `turnsUntilFirstDelivery` and waits for User's next message, which starts the count again. Why: only a version is a
  delivery the board can see; the agent cannot write the file yet (`lines/6-P-unowned.md`).
- **How the plan is made ([39]).** Options: only the launch text; the launch text and the proposals' wait; a refusal of
  `document ask` alone. Built: alone, the planner is told it works alone, asks User nothing, writes the whole plan and
  calls it ready, and its proposals apply as they come, as nobody waits to Apply them; in a conversation, today's
  session: it drafts, User leads with messages, comments and Apply, and closes it with the approval. Why: the
  specification's help text ("you read the plan when it is done"; "you lead; the planner drafts"); a refusal of the ask
  needs a refusal code, the command files' (6.C's).
- **A reviewer without the code ([175]).** Options for its place: the ticket's worktree; a folder of its own. Built: a
  folder of its own with no checkout, told the commit it reviews (its report's `headCommit`), no gates, and that it
  makes no fix (`ReviewWithoutTheCodePrompt.md`); its sandbox is a hook agent's with no code, which denies it the
  ticket's worktree, and it may still ask User (`LaunchProfile.ts`). Options for its review that does not hold: resume
  the builder as the fixer of the review round (its fix then passes the Review gates and the threshold); send the ticket
  back in progress, the builder resumed as after a failed target catch-up. Built: the second: the review ends
  `does-not-hold` with `REVIEWED_WITHOUT_THE_CODE_CAUSE`, the builder is resumed in its session with the items that do
  not hold and the filed findings, and its fix passes the Build gates, the hooks after the build and a review of the
  next round. Why: the flow has one fixer per review round, a review job, and a builder resumed in a review job would
  report as a reviewer; the second needs no new step of the Playbook, keeps [53]'s count through the handoff cycle, and
  a reviewer that never saw the code reviews the fix again anyway. A review of such a reviewer that settles ends with
  the cause, and `JobResumption.lastWorkerOf` then counts none of the reviews of its role (Reviewer or
  Re-review) since the last other worker, one that ended at its bound or failed included, so it never names such a
  reviewer and it never gets a bring-up, while a reviewer of the other step that had the code stays the last worker. The review
  record keeps no note of a claim, so the builder is told the items and the filed findings only.
- **6.A's line 9, the plan's proposed Delivers.** Not applied: `illustration-*.html` and `notes-*.md` on the plan make
  stage 2's end to end spec refuse its draft, whose builder delivers `notes-*.md` too; 6.G owns neither the spec nor its
  harness. Handed to 6.C (`lines/6-G-to-6-C.md` item 3).
- **6.D's line 4, the relayed command's main line reading.** Not applied: `HatchInbox.ts` has no owner in the cut, and
  `lines/6-D-unowned.md` holds it.
- **When a launch asks git for a copy** (6.M's line 2). Options: at each launch; where the main checkout shows the copy
  or a version committed the board's documents. Built: the second (`LaunchReadingOptions.boardDocumentsWereCommitted`,
  any version's `boardDocumentsCommit`), so a copy "Update pipeline" committed while the main checkout is on another
  branch is read, and a board that never committed one asks git nothing new. Why: a git call at each launch would change
  every recorded flow's calls, which are 6.C's this stage. 6.M's lines 1 and 3 are applied: the copies' file names are
  `INSTRUCTIONS_FILE_NAMES_OF_STEPS` alone, and `CopyableAgentStep` is `Pipeline.ts`'s alone.

## 6.C

- **Where a gate step's switch acts (6.C).** Options: skip the gate run of a switched-off step at each caller; empty the
  gates a run of the phase runs. Built: `PipelineDefinitionUtil.gatesRunInPhaseOf` and `AppliedPipelineUtil.gatesOfPhase`
  give none for a step switched off, and the phase hash counts what a run runs, so a run of such a step passes at once
  and prepares nothing, and a switch turned on stales every green judged without its gates. Why: one place serves the
  build's, the review's, a bring-up's, a catch-up's, a stale green's and the merged tree's runs; a switched-on step
  hashes as before, so no stored green and no frozen table moves.
- **"Run merge gates" off (6.C).** Built: `MergedTreeGating.runGate` asks for no gate run, records no `gate-ran`, and
  settles the merged tree as passed with the stamp of the gates its phase runs, so the agents' change at the merge is
  measured as at a pass. Why: [159] and 5.G section 9; a run of no gate would still log a passed run of nothing.
- **Which version a ticket's gate steps come from (6.C).** Options: the ticket's own pipeline for the count, the switch
  and the gates; the applied version for all; the ticket's pipeline for the count and halt, the applied version for the
  switch and the gates. Built: the last. `Board.redResumesAllowedOf` reads the gate step's `whenAGateFails` from
  `ticketPipelineViewOfJob` ([176]); the switch and the gates a run runs come from the applied version, as the green's
  currency does. Why: a green is judged against the applied version's phase hash (`greenIsCurrent`); a switch read per
  ticket while the hash is the applied version's would leave a ticket filed under another route regated every sweep.
  The two differ only for a ticket whose route the board switched since it was filed.
- **How the Playbook learns a red's count (6.C).** Options: hand the Playbook each ticket's gate steps; read the count the
  hold wrote into the red handoff. Built: the hold writes the gate step's count as `resumesAllowed`, and the pass hands
  the Playbook `PlaybookObservations.redResumesAllowedByJobId`, read from each red-interrupted job's handoff; absent
  reads the lifecycle's own. Why: only the hold knows whether the red was a gate's or a Customs check's; a red past a
  resumed session's grace keeps the count it had (`BuildJobHold.keptResumesAllowedOf`).
- **What keeps `RED_HANDOFF_RESUMES_BEFORE_PARKING` (6.C).** Built: a failed Customs check, a bring-up's failed merge
  check, a review that does not hold and the review's catch-up red returned to the builder keep the lifecycle's count;
  a catch-up red parks at once where Build gates halt for User. Why: none of them is a gate step's red, but the
  catch-up's, whose return counts in the build cycle with the reviews' returns; counting that cycle by two limits was
  weighed and left, the halt alone being the step's own choice that returning would break.
- **The park of a halt (6.C).** Options: park as `red-resumes-spent`; a cause of its own. Built: `gate-halts-for-you`
  (`ParkCause`, the hold `parked:gate-halts-for-you`, the job's end cause), recognised as a red handoff allowing no
  resume. At the Airlock a halt parks as any red past its count, `merge-gate-red`. Why: User sees why the ticket waits;
  the gate's output stays in the job folder's `gate.log` and the parked decision, as for any red. A halt needs no new
  attention kind, so no line goes to 8.D.
- **A bring-up's phase (6.C).** Options: the role it works in (`JobGateRuns.gatePhaseOfJob`); the applied pipeline's review
  phase. Built: the review's gates where the applied pipeline runs a review, the build's where it runs none
  (`BringUps.gatePhaseOf`), whichever worker it resumes, so a reviewer's bring-up and a builder's bring-up of a ticket
  whose reviewer has no snapshot of the code both run Review gates and read their switch and count. Why: [163] (D25f)
  and 5.G section 9 give the review's gates wherever the Review phase is on, and the next gate step the bring-up is told
  names them; since [175] the builder is the last worker of such a ticket, so the role alone ran Build gates. A Review
  phase switched while a builder's bring-up gates leaves its manifest of the other phase unreadable, an incident User
  sees; folding the phase into `gatePhaseOfJob` stays `lines/5-G-unowned.md` item 6's.
- **A reviewer without the code (6.C, `lines/6-G-to-6-C.md` item 1).** Built: `JobNextGateSteps.codeChangingRunOf`
  answers no run for it, so neither its first nor its resuming message names gates.
- **Lines not taken (6.C).** `lines/6-P-to-6-C.md` item 1 (a turn of the Ticket step's agent through the DrivePass, with
  the snapshot's recorded shapes), `lines/6-G-to-6-C.md` item 5 (a DrivePass case of a constitution changed before a
  resume) and `lines/6-D-to-6-C.md` item 2 (who applied a commit no version made, with `log -1 --format=%an%x00%ae`) each
  need a recorded flow place or a reader no gate step needs; they go to `lines/6-C-unowned.md`. `lines/6-H-to-6-C.md`
  item 7 (`cannot-run` as a step ending) changes `PipelineStepEnding`, which the pipeline facts serve through the
  contract; it goes there too. `lines/6-H-to-6-C.md` items 4, 5 and 8 are choices for the log's owner, left as they
  are: a renamed gate's earlier runs and a profile run's mark stay uncounted and unmarked. `lines/6-D-to-6-C.md` item 1
  (named methods on `Board.ts` for the update's wait and the left dialogs) changes no behaviour; left to 8.A, the file's
  next owner. `lines/5-I-unowned.md` item 7's landing after a new sign-off where the main line moved needs an answer set
  of a merge-in over a merged tip; only the case where it did not move is pinned.
- **Files beside the entry (6.C).** `AppliedPipelineUtil.ts` and `PipelineDefinitionUtil.ts` (the switch, the hash and the
  count), `HookCommitGates.ts`, `@types/Airlocks.ts` and `testing/AirlocksHarness.ts` (the fixed count gone from the
  Airlocks' context), `src/lib/git/BranchDiffs.ts` (its diff options exported for the recorded measurement),
  `RecordedGitAnswers.integration.spec.ts` and `src/testing/RecordedGit.ts` (the recorded shapes) have no owner in
  stage 6 after 6.M, 6.H and 6.G; 6.C is forge's last package of the stage and took them.

## 6.N

- **"Made from" (6.N).** Options: the ticket's own pipeline version and a main line commit per approval; what the run that made each
  version read, which 2A section 6.5 designs ("ticket version `9a20`" is four hex digits: a file's version, not a pipeline version).
  Built: both. Each version a run made carries `madeFrom` (the files with their versions the run read and the main line's commit it
  started from), found by the run's logged hand-over (the same run identity, or the edit session's job, the file and the moment); a
  person's or forge's version carries none. The ticket's pipeline carries `filedUnderVersion`. Why: decision [33] shows what a version
  was made from, which is the run's; the version the ticket was filed under is a fact of its own the page also shows.
- **Where the ticket's current step and its pipeline are served (6.N).** Options: the board document; the ticket's artifacts. Built:
  the artifacts' `currentStep` and `pipeline`. Why: a draft's step is read from its record's sign-offs, and the board route reads no
  ticket's record (it is synchronous and serves every ticket); the ticket's page reads its artifacts anyway. The step is the approval
  the ticket waits at (`Board.approvalWaitOf`), Airlock merge while it is queued after its review, else the place
  `Board.standingOfTicketFile` judges a file from (`positionRowId`), which names neither; each hook point's standing is read against
  that step, and one passed without waiting lists none. `Board.ts` is 6.C's this stage (`lines/6-N-to-6-C.md` item 3).
- **A passed hook point's list and the ticket's own version for the page (6.N, 6.G's line 2).** Built: the artifacts serve the phases
  the ticket's runs read (`TicketPipelineView`) and each hook point of its route, `passed`, `waiting-here` or `ahead`, with its list's
  version and that version's hooks in full; a hook point passed without waiting lists none. "Also available", "Used by", the steps'
  model, effort, Context and bound are read from there. Why: one document answers every list a ticket's page shows by its own version
  [176], with no second fetch of a version and no rule of forge's in Gaia.
- **A hook as a file's deliverer (6.N).** Built: forge's `deliveringRowId` names the hook's id; the hook's Delivers entries no file
  matched are listed, under the phase its hook point follows (`after-the-merge` under After the merge), at its hook point's place, a
  step standing judged by the hook point (waiting here: at its step; passed: past it; ahead: before it). Gaia's page keeps
  `deliveringRowId` a row's key only, `null` for a hook's file as before, and adds `deliveringHookId`. Why: the page's views read
  `deliveringRowId` as a step key; widening it would change files 6.J and 6.O own, and the new key only adds.
- **Who made each commit (6.N).** Options: on the board document's commits; on a route of its own. Built: `GET
  /api/v1/tickets/{ticketId}/code-change`, each commit's `madeBy` from the ticket's record: a run made the commits after its start up to
  its end in git's order, an open run (a review under way) every one after its start, a review of the code ends at its sign-off; a
  commit no run made has `null` and git's author names it. The board document's commits keep `authorName` only. Why: the makers need the
  ticket's record, which the board route does not read (see above); the code change route reads it for the one ticket asked.
- **The diff (TK9, 6.N).** Options: a diff of the change since the review started; since the branch left its target. Built: since it
  left its target, `git diff <target>...<commit>` with no renames and no external diff or text conversion, the options and range of the
  files' counts, so the diff shows exactly the files listed; served while the branch exists, whatever the ticket's step, `no-branch`
  otherwise. Why: it is "the change" the code's row lists; a person reviewing at their own tools still sees the same. The new git call
  shape is a line to 6.C for the git recording (`lines/6-N-to-6-C.md` item 2).
- **A bring-up's gates (TK10, 6.N).** Built: `bringUpGates` on Approve the code while `bringing-up` or `bring-up-stalled`, read from the
  bring-up's job folder as the board is read: its run's manifest once written, else the applied pipeline's gates of its phase; each
  gate `passed`, `failed` or `cannot-run` by its kept verdict, the first without one `running` while the job gates, the rest `waiting`;
  none where the manifest cannot be read. Read only: a line that ended but whose verdict the pass has not kept reads `running` until the
  next pass. `JobGateRuns.ts` gained two exported path functions (`gateRunManifestFileOf`, `stepVerdictFileOf`), its only change
  (`lines/6-N-to-6-C.md` item 1). Why: no log record ties a gate's run to its job; the job folder is the one place, and a board read
  must write nothing, which the pass's own reader does at its first read.
- **The monitor's `callBudget` (6.G's line 1).** Built: the bound in turns the job's first launch recorded
  (`SessionBounds.recordedBoundTurnsOf`), its step's default where none is; the field keeps its name and still `null` for any job
  but a build or a review. `JobLiveFactsReader.ts` and its spec, which the cut gives no owner, taken with the monitor snapshot.
- **Where a document agent stands on the pipeline map (6.P's line 3).** Built: `spec-agent` on Spec, `plan-agent` on Plan,
  `ticket-writer` on the ticket's creation, the editing agent of a hook's file on no node of its own, so its ticket stands where it
  waits.
- **`agentJobId` (6.P's line 1).** Nothing to add: 6.P fills it for any file's session, and the contract names no more of the agent.
- **`TicketArtifactMoves.ts` (stage 4 item 21).** Not changed: its hand-over already gives a hook's files to the hook's own row; the
  listing reads that row.
- **Files taken beside the cut's rows (6.N).** `src/services/hephaestus/CodeApprovalGitReads.ts` (the git half of
  `CodeApprovalAssembly.ts`, for the code change), `HephaestusServer.ts` with its specs (the new route's path, as 6.K took it for its
  routes), `JobLiveFactsReader.ts`, and the page's fixtures 5.M, 5.O and 5.K left (`TicketArtifactsFixture.ts`,
  `CodeApprovalFixture.ts`, `TicketApprovalFixture.ts`, `TicketDocumentsFixture.ts`), each changed only to compile against the page's
  types, with `page/board/testing/TicketPipelineFixture.ts` new (`lines/6-N-to-6-O.md` item 6).
- **Versions and recordings (6.N).** Forge 7.6, contracts 7.6.0, one registry entry (`tickets/{ticketId}/code-change`); Gaia 4.19 with
  the route `forgeTicketCodeChange` and the page contract `gaiaTicketCodeChange` 1; `gaiaTicketArtifacts` and `gaiaBoard` unchanged,
  since their keys only add. Gaia's forge recordings retaken at 7.6, `hephaestus-fetch-ticket-artifacts` with the code change of a
  ticket with no branch, with a commit made by hand on its branch and of an unknown ticket, and `hephaestus-fetch-versions` with the
  unversioned forge of a scratch clone of `202fd249b^`; `hephaestus-fetch-ticket-documents` retaken (6.P's line 2). The forge route
  recording is not retaken: its generic answers do not move.

## 6.J

- **Where the editor of a board document lives (6.J).** Options: a screen of the Pipeline tab beside edit mode; the documents tab, as a
  ticket's file. Built: the documents tab, at `documents/board/<edit|view>/<from>/<document>[/changes][/version/<commit>]`
  (`views/documents/BoardDocumentView.tsx`), its routes and the pipeline's routes back (`pipeline/edit[/board-artifacts|/step/<step>|
  /hook/<hookId>]`, `pipeline/board-artifacts`) in `page/board/shared/routing/BoardDocumentRoute.ts`, which both views read. Why: one
  editor for every markdown document ([88]) lives in `views/documents/`, and no view imports another; a route of its own keeps the page
  through a reload, and the route back says which panel or dialog edit mode opens again.
- **A dialog left for the editor (6.J).** Built: "Open" and "Copy and change" in a step's dialog, and "Open" or "Write" in a placed agent
  hook's, send `pipeline-dialog-leave` with the edit the dialog's Save would send, then lead to the editor; the route back opens that
  dialog with the draft's `leftDialogs` entry as its form, and its Save, Cancel or close sends `pipeline-dialog-drop`. A hook not added
  yet reads "No instructions yet" with no "Write". Options for it: reserve an id by leaving "Add a hook" (6.K's line 4) and come back to
  "Add a hook"; write once the hook is added. Built: the second. Why: the route back to an unsaved "Add a hook" needs its hook point,
  form and reserved id in the route and in the draft, and "Edit hook" then offers "Write" at once; an argued deviation in `pipeline.md`.
- **The pipeline agent beside a board document (6.J).** Options: a composer and comments that send nothing; the agent's column with its
  state and no control. Built: the second: "Pipeline agent", "Not started", and that what it writes joins the draft, beside a document
  that can change only. Why: forge serves no command that starts it or messages it beside a board document (`lines/6-K-to-6-J.md` item
  6, `lines/6-K-unowned.md` item 6); its saves through `pipeline write` reach the draft. Comments wait with it, since they are the
  agent's to answer.
- **When the editor saves (6.J).** Built: the board's markdown editor saves on a typing pause and on blur, each save one
  `write-board-document` edit at the draft's revision, as a ticket's file saves; "Draft saved" once the draft holds a text of it. Why:
  the specification's "each save is a version of the copy in the draft"; one way of saving in every use of the editor.
- **Line numbers with no comments (6.J).** Built: the markdown editor's gutter takes `onCommentLines` as optional, so Code shows line
  numbers and the comparison's signs with no "+" where nothing takes a comment (`page/board/markdown-editor/MarkdownEditor.tsx`, which
  `lines/6-F-unowned.md` item 1 proposes for 6.J).
- **The three side panels (6.J).** Built: `usePipelineSidePanels` holds which of Artifacts, Board artifacts and Gates is open; opening one
  closes the other at once, pressing the open one's button lets it slide out. Why: "one at a time" in one column.
- **Board artifacts of an earlier pipeline version (6.J).** Built: view mode reads them as for the applied version; an earlier version's
  panel lists the main line's documents with who uses them in the applied version, and its Details name no source of instructions. Why:
  forge serves the board documents of the applied version and the draft only, and a version does not pin them ([132]).
- **The names the instructions deliver (6.J).** Built: compared as written, so `notes-*.md` matches only `notes-*.md`; an empty Delivers
  row is never "not named"; a hook done by a script or by User gets neither line. Why: forge reads the names under "What you deliver" as
  written (6A section 8).
- **The gate screens' fixture (6.J).** Built: `drawnGatesDefinitionOf` and `gatesBoardStateOf` beside version 3's definition, which other
  specs pin, with e2e in `apps/web`, the prepare step reaching `registry.npmjs.org`, gate steps returning the work at most 3 times, and
  `audit` defined after the benchmark. Why: changing version 3 itself would move every spec that reads its gates.
- **6.I's classes (6.J).** Built: `board-pipeline-gates-heads`, `-cell` (its time and note), `-totals`, `board-pipeline-gate-placed*`
  and `board-pipeline-gate-runs-in`, added to 6.I's elements beside their `data-` attributes, the lone dash in `--ink-4`. "Also takes it
  out of Merge" stays a muted line in the body (a deviation): `PipelineDialogFrame`'s remove action takes no note.
- **An update on its way (6.J).** Built: a `pipeline-update` answered with the draft keeps edit mode; while the draft's `updateRequest`
  waits or is held, "Update pipeline" is disabled and the footer says so in muted words ("The update is on its way: the main line
  commits the board artifacts first.", "The update waits: <reason> (<files>)."); a refused one reads as a failure with git's own text,
  and "Update pipeline" acts again. While it waits or is held the draft reads as it does when it cannot change (no switch, pencil or
  dialog), as the forge refuses every edit then, and once a later version is applied edit mode turns to view mode at it, as an update
  that lands at once does. Why: the specification disables Update "while the update is on its way" and draws no words for it;
  the reasons are forge's codes, worded in Gaia as the board's other codes are (6.K's line 5).
- **Who applied a board document's version (6.J, review).** Options: in the editor bar beside the version; in the Board artifacts panel's
  open row. Built: the open row's "Version" reads "`9b3e` · applied by you with version 3", "committed outside a version" for a commit
  no version made, "changed in the draft, not applied yet" for the draft's text in edit mode, and nothing for forge's default. Why:
  [153] asks for the version and who applied it; the bar's version is already the menu of earlier versions, and "by you" is the words
  view mode's footer gives a version.
- **"Write" in the box of a refused update (6.J, review).** Built: an agent hook with no instructions yet offers "Write" in its box
  ([178]), which opens its instructions in the editor with the hook as where it was opened from, so "Done" opens "Edit hook"; a hook
  whose instructions exist keeps "Edit hook". Why: no dialog was left, and the hook's dialog is where its instructions are named.
- **A hook added in the draft, in the editor (6.J, review).** Built: the editor bar and the breadcrumb name a hook by the draft's agents
  in edit mode and the applied version's in view mode, the hook's id only where neither names it. Why: a hook added in the draft is in
  no applied version yet, and its id means nothing to the person.

## 6.O

- **Where a passed hook point's list is read (6.O).** Options: the ticket form's "Hooks" block, where 4.J lists the hook points, which
  reads only the board document; the artifacts page, which reads the ticket's own pipeline. Built: the artifacts page and the approvals
  read every step's and hook's name and every approval's lists from `GaiaTicketArtifactsDocument.pipeline`, so a file a hook delivered at
  a passed hook point names that hook from the ticket's own list though a later version dropped it; the form keeps the applied version
  (`lines/6-O-unowned.md` item 1). Why: the cut gives 6.O the ticket's artifacts page and its files; the form is in no package's files,
  and reading the artifacts endpoint there is a read of its own.
- **The head (6.O).** Built: the ticket's title and state, then its step over its phase, from `currentStep`; a hook point it stands at
  while its hooks run by its hooks' names over the hook point's phase; done on the main line by "Done on main" with no phase. An approval,
  the approval of the code and a hook that waits on User keep their own head. Why: the specification draws "Builder" over "Build phase";
  a hook point has no step name, and its hooks are what runs there.
- **A hook's file not delivered (6.O).** Built: "Not delivered yet · <hook>" by `deliveringHookId`, under the group forge lists it in,
  and "Not delivered" where the hook the ticket waits on could not run, matched by its id, no longer by its Delivers names.
- **"Made from" (6.O).** Options: the ticket's version and the main line alone, as drawn; every file the run read. Built: "Made from:
  ticket version `2b7e` · `plan.md` version `4f1c` · main at `3e1b77`", the ticket's own document (the first Delivers entry of the route's
  first step, as forge names it) as "ticket version", from the first file to sign off whose current version a run made; none where no run
  made one. Why: decision [33] shows what a version was made from, which is everything the run read; the ticket's version leads it.
- **Who made each commit (6.O).** Built: the approval of the code reads the code change route beside the board and names each commit's
  maker: a step by the ticket's own pipeline, the flow's fixed rows by their names, a hook by its name, a bring-up and an agent's change at
  the merge by its job's role ("Reviewer", "Builder"), read from the board's running and ended jobs, since both have ended by the review, the Airlock's merge and landing as Airlock merge, a person's commit "You", and git's
  author for a commit no run made or while the change is not read yet. Why: the board's commits carry git's author only.
- **"Open the diff" (6.O).** Options: a view of its own at a route; a fold under the code's row. Built: the fold, "Open the diff" and
  "Close the diff" at the row's end, each file of git's diff as text with each line's sign, a hunk's head muted; a branch that is gone or
  a change forge cannot read says so in its place. Why: a route would change `page/shared/BoardRouter.ts`, which no package of the stage
  owns, and the diff is read beside the commits and files it details; an argued deviation in `pipeline.md`.
- **A bring-up's gates (6.O).** Built: each gate forge lists with "Waiting", "Running", "Passed", "Failed" or "Could not run", a dashed
  ring, a ring, a fill or a crimson fill, under its phase's gates ("Review gates"), in the block while the branch is brought up to date and
  in the failure box of a stalled bring-up; where forge lists none, the line naming their phase stays.
- **Files taken beside the cut's rows (6.O).** `views/ticket-artifacts/utils/TicketPipelineUtil.ts` and `CodeDiffModel.ts` are new in
  6.O's folder; `page/board/testing/TicketPipelineFixture.ts` (6.N's, new in stage 6, for this page's fixtures) gained
  `exampleTicketPipelineAt`. `page/board/utils/HookPointNameUtil.ts` is unchanged: its `hookOf` reads a definition's lists, and the
  ticket's own lists are read in 6.O's folder.

## The cut of stage 8

- **The agent's proposals on the one draft (8.A).** Options: keep `pipeline propose`'s field edits and map them into the
  draft; take the draft's closed edit kinds. Built: the draft's kinds, each a change by `pipeline-agent`. Why: one
  draft, one set of edits [92], [164]; a second vocabulary would need its own refusals at the row.
- **`update` goes with `advise` (8.A).** Options: keep an update record with its own draft; refuse it as retired. Built:
  refused as retired (`setup-mode-retired`). Why: the draft left the setup record, edit mode replaced the update record
  (1.J), and a second draft would break [92].
- **The retired kinds answered, not removed (8.A, 8.D).** Options: remove them from forge and the contract now; refuse
  them until 9.A and 9.C. Built: refuse. Why: "Add beside, remove last"; a removed kind is the contract's major bump.
- **The step left is a move (8.A).** Options: Gaia remembers the step it shows; forge records it. Built: forge records
  the step shown and when (`move: 'open'`). Why: [117] asks for the step left on coming back, the setup survives
  closing Gaia on any client, and the resume line's date needs `leftAt`.
- **Continue's hold served, worded by Gaia (8.A, 8.D, 8.E).** Options: Gaia derives the hold from the questions and
  `readyToContinue`; forge serves it. Built: forge serves the hold and its count; Gaia words it. Why: [94] is forge's
  rule, and no rule of forge is copied into Gaia.
- **The agent behind Billing (8.A).** Options: keep the agent required at the start; find it. Built: optional at the
  start, found on the machine when absent, a missing program a hold of Billing. Why: SU1 shows the agent as "Found"
  with "Change", and SU1b is a state of Billing, not a refusal of the start.
- **A stored `constitution-sources.json` (8.A, 8.C).** Options: refuse a board that holds one; leave it unread; remove
  it at Apply. Built: unread, removed by the next Apply in its hold. Why: it holds no setting anyone reads, and Apply
  already removes `pipeline.json` the same way.
- **Apply's refusals (8.C).** Options: keep `constitution-moved` for any move of the main line; refuse only a file Apply
  would write that the main line now holds. Built: the second, with the draft's own checks and `pipeline-moved`. Why:
  SU6d applies on a main line that moved by itself, and SU6c's refusal names a file already on the main line.
- **The settings Apply writes (8.C).** Options: Apply writes the board settings whole; it writes the setup's billing and
  agent beside the settings already written. Built: beside. Why: since 8.A a setting may be written before a version,
  and Apply must not undo it.
- **The defaults cut off the pipeline agent's text (8.H, 8.B).** Options: one package after 8.A; two. Built: two. Why:
  the defaults need nothing of 8.A, and User asked for as much in parallel as the files allow.
- **The contract's step value (8.D).** Options: rename `design` to `pipeline` in place; add `pipeline` beside. Built:
  beside, the old values kept until 9.C. Why: a rename is a major bump; forge stops sending the old values.
- **Gaia painted by one package after three (8.E, 8.F, 8.G, 8.I).** Options: the handoff's two packages, one after the
  other on the shared files; three side by side with a fourth that wires and paints. Built: the second; each package's
  "painted in both themes" is met at S8-I. Why: `cut-stage-8.md` section 2.
- **The old setup step files removed in the stage (8.G, 8.I).** Options: leave `AgentStep*`, `DesignStep*` and
  `SourceChoices.tsx` for 9.A; remove them when their last route goes. Built: remove in the stage. Why: they are the
  setup's own and the stage replaces them; the flow editing they shared stays for 9.A.
- **The pipeline agent's writes beside a board document (8.A, 8.G).** Options: every write a save of the draft, the
  editor's "Ask first" | "Auto-apply" drawn and not built; forge holds a write under "Ask first" as one proposed edit of
  that document until User applies or discards it, and saves it at once under "Auto-apply". Built: the second. Why:
  ED1, ED4, ED5 and ED8 draw the switch, and [112] gives the board document's agent the help "as the spec's editor has",
  whose edits wait under "Ask first".
- **The Board methods of `stage-6-leftovers.md` item 14 in 8.C (8.C).** Options: 8.A, as the leftovers file names;
  8.C. Built: 8.C. Why: they change `Board.ts` only, which 8.C owns after 8.A, and 8.A heads the stage's longest chain.
- **8.B waits for 8.H (8.B, 8.H).** Options: 8.B after 8.A only, taking 8.H's lines if 8.H is merged first; after both.
  Built: after both. Why: the skill is written once against the defaults' spec, and 8.H, a medium package beside the
  high 8.A, adds no time.

## 8.A

- **What the setup's draft is made on (8.A).** Options: forge's default with no base, every Apply refused once any
  version is applied; the version applied when the setup opened, counters and all, its Apply refused only when another
  version is applied meanwhile. Built: the second, the draft's definition forge's default either way. Why: a board that
  holds a version can still be set up again (the Airlock specs do), and the refusal then names the version that moved,
  `pipeline-moved` `{ setupId, appliedVersionNumber }`.
- **Billing with no billing (8.A).** Options: a refusal of its own, as `setup-billing-not-chosen` was; one hold among
  Billing's. Built: `billing-not-chosen` is a hold, judged after the agent and before the cap and the key. Why: [94]
  lists what holds Continue back as one list; the old codes stay worded until the retired refusals go.
- **The API key's presence (8.A).** Options: read the environment in the Board; read it at the edge. Built:
  `ControlContext.billingKeyReadingOf`, filled by `cli/CommandControlContext.ts` from the agent adapter's variable and
  the process environment; a context that reads none holds nothing. Why: the domain does no I/O, and the key is read
  where Hephaestus or the command runs, which is where the agent launches.
- **When the agent's work on a step counts as done (8.A).** Options: the agent's `pipeline ready`; no open question;
  both. Built: both: an open question of the step holds first (`questions-open`, its count), then the agent's word,
  which a later finding, question or change of the step takes back. An agent whose job ended is `agent-stopped`; one not
  started, `agent-not-started`. Why: [94] names both holds, and a word given before a new question no longer stands.
- **The step left (8.A).** Options: a stored "last viewed" step only; `shownStep` and `leftAt`. Built:
  `pipeline-setup-step` move `open` sets `shownStep`, and `leftAt` is when the shown step opened; Continue of a done
  step shown before the current one shows the next. Logged once as `pipeline-setup-step-opened`. Why: an unfinished
  setup opens at the step left, and Back is a move User makes, not a reopen.
- **User's change of the draft and the steps (8.A).** Options: every change reopens the step it belongs to; only a
  change at a step before the current one reopens it, the agent's changes never. Built: the second, the step judged as
  `constitution` for a constitution write and `pipeline` for anything else; a `gate` verb during a setup edits the draft
  and reopens nothing. Why: the record kept this rule for its own draft, and a `gate` verb is no step's form.
- **When the constitution is tracked (8.A).** Options: when main holds the file; when any Apply ran. Built: any
  `pipeline-applied` record in the log, or the file in the checkout. Why: a main that held a hand-made constitution
  before forge's first Apply is not yet the board's.
- **A board document's change counted in the draft (8.A).** Options: a write counts only where the definition differs
  too; every write, copy and return counts as a change with its kind and row. Built: the second, one row per document, a
  write that brings the main line's text back emptying it again. Why: `stage-6-leftovers.md` item 10, and the change
  list then shows what an Apply or an update commits.
- **The retired modes and kinds (8.A).** Options: remove the kinds from the contract with the modes; keep them refused.
  Built: kept and refused `setup-mode-retired`, naming edit mode; `advise` stays a verb that refuses, since the
  installed files at INSTALL_VERSION 57 name it; the log keeps `mode: 'setup'` and reads `update` and `advise` in an
  older log. Why: the contract is 8.D's and the installed text 8.B's; a stored log is never rewritten.
- **The setup record of format 5 (8.A).** Built: refused as older and set up again, as a start over does, never
  migrated. Why: the root `CLAUDE.md`, stored formats before 1.0.
- **The pipeline agent's writes beside a board document (8.A).** Options for storing the agent and its held write: on
  the job; on the edit draft. Built: the draft's `documentAgent` (`jobId`, `document`, `writes`, `proposedEdit`),
  written only once one is started, in the draft's format 3. One agent beside a document at a time; under "Ask first",
  the default of the verb, only a write of its own document is held, a later write replacing it, and holding or
  discarding logs nothing, while an apply logs `pipeline-draft-changed` by the pipeline agent. Why: the draft is 8.A's
  file and goes with the edit it serves; a held write changes no record the log describes.
- **The agent beside a document reads main (8.A).** Options: give the relayed context a main line reading; skip the base
  of the agent's write. Built: the first (`HatchInbox`, `lines/8-A-unowned.md` item 1), and the launch reads the
  document's main line text when the draft holds none. Why: a board document change with no known base cannot be
  committed safely.
- **A start with its billing (8.A, review).** Options: a start with an agent and a billing always opens at the research;
  it opens there only where Billing's Continue would not be held. Built: the second; a cap of 0 or below or an API
  billing whose key's variable is not set opens the record at Billing, and no pipeline agent launches. Why: [94] holds
  Billing's Continue for each, and SU1c names the key as what the pipeline agent's launch lacks.
- **The retakes of the frozen tables (8.A).** `FrozenPipelineSetupProblems.json`: every stored row is now a record of
  format 6, the rows of `mode`, `baseContentHash`, `constitution`, `draft`, `draftRevision`, `edits` and their nested
  keys go with those fields, and the step lists name `billing`, `research`, `constitution`, `pipeline`, `apply`.
  `FrozenLogProblems.json`: two sentences list the logged setup steps, which gain `pipeline`. Both retaken by running
  their frozen specs after the format raise and checking each changed sentence against the field it names.
  `FrozenConstitutionSourcesProblems.json` is removed with the file it describes. Why: the setup record's format moved
  once, and a stored log keeps the steps of earlier setups.

## 8.B

- **The benchmark in the pipeline step (8.B).** Options: the pipeline agent starts a gate profile itself; User starts
  every benchmark and the agent asks about a gate User tells it the benchmark stopped. Built: the second. Why: the
  Bouncer refuses `gate-profile-start` to the pipeline agent and `docs/cli.md` has only User's press start a profile,
  which are not 8.B's files; the skill tells the agent it cannot start one, and asks SU5's `e2e` question with the gate
  as subject once User names a gate that did not finish. A message to the agent when a profile of the setup's draft ends
  is a line to the unowned file (`lines/8-B-unowned.md` item 1).
- **The pipeline agent beside a board document has its own prompt (8.B).** Options: today's setup prompt with the
  research block; a prompt of its own. Built: `resources/prompts/PipelineAgentDocumentPrompt.md` in place of
  `PipelineAgentPrompt.md` whenever the facts carry `besideDocument`, still after the skill's line, whose section
  "Beside a board document" it names. Why: no setup record names that job, so the setup's facts and step block would
  have it start a research step that `pipeline finding` then refuses (`job-serves-no-setup`).
- **The next ids in the agent's facts (8.B).** Options: the agent finds the ids of its new gates from a later message;
  the facts name the next id of each counter. Built: the second, one sentence under "Draft pipeline". Why: a proposal
  that defines a gate and places it in a second gate step must name its id in the same edits, and the draft's JSON shows
  no counter.
- **Where the edit kinds' shapes are written (8.B).** Options: the skill; the installed `reference.md`. Built:
  `Reference.md`, one table of the kinds and their fields, with the shapes of a gate, a prepare step, an entry and a
  document; the skill names the kinds only by what it proposes. Why: `.claude/rules/skills.md` keeps payloads out of the
  skill but for the five relayed verbs, and help prints no payload of `pipeline edit`.

## 8.C

- **Where Apply's channel is kept (8.C).** Options: in the log's `pipeline-apply-requested`, read back at stage 2; in
  the setup record's Apply request; in the setup's draft. Built: the request's `through`, in format 6 with no raise.
  Why: the request is what stage 2 reads in the Airlock's hold, and data is not derived from the log; format 6 is this
  stage's own and no release holds it, so a record with a request and no channel exists only on a board of the run.
- **What Apply judges of main (8.C).** Options: the constitution alone, as before; every document the draft changes.
  Built: every document, each against the main line's blob its change started from: another file, or none where there
  was one, refuses `board-document-on-main` with the path and both blobs; main's text equal to the draft's is no
  refusal; a move of anything else on main is applied over, the commit made on main's tip. A document the caller did
  not read is judged by the commit alone. Why: SU6c names a file already on main, SU6d applies on a moved main by
  itself, and a removed base has no other honest sentence.
- **A copy is never held by main (8.C).** Options: apply at once when main holds the copy's text; always commit a copy.
  Built: always commit, as "Update pipeline" does. Why: a copy writes its origin under `copied-from/` beside it.
- **The draft's checks at Apply (8.C).** Options: in the view's verdict and the request; in the request only. Built:
  the request only, after the record's own refusals and before main is judged; the view's verdict reads no main line
  hook document and no installed storage. Why: SU6c shows both refusals after the attempt, and the checks need what
  only the command reads.
- **A setup over a readable version (8.C, review 8.A-D3).** Options: refuse its start or its Apply beside a readable
  version, as 1A section 2 says; keep 8.A's draft made on the applied version, refused only for a version applied
  meanwhile. Built: 8.A's, said in `docs/cli.md`, "Apply". Why: the Airlock specs and a setup again need it, and the
  refusal then names the version that moved.
- **The stored reason of an Apply the Airlock refuses (8.C).** Options: store `board-document-on-main`; keep
  `constitution-moved`. Built: keep, the next Apply naming the file. Why: the stored reason is the contract's closed
  union, 8.D's in this stage (`lines/8-C-unowned.md` item 9).
- **The Board's moves of a left dialog (8.C).** Options: `leaveDraftDialog` and `dropDraftDialog`; one move. Built:
  `moveLeftDraftDialog` over the command's own `LeftDialogMove`, beside `askPipelineUpdate`, `holdPipelineUpdate` and
  `refusePipelineUpdate`. Why: the command carries the move whole, and the draft's one move already judges its kind.
- **The landed constitution in the recorded flow (8.C).** Options: once the Apply's commit lands, name the main line's
  tip `<main tip>` again; keep naming it by the commit's own placeholder. Built: the second (`onTheLandedConstitution`
  in `RecordedGitFlow.ts`), from "constitution landed" to "constitution worktree made". Why: the fast-forward reads the
  main checkout's `HEAD` back and lands only when it is the commit it moved to.
- **The Apply's commit job in the recorded flow (8.C).** Options: a place for any job's commit worktree; the job the
  walk makes. Built: `J2`, the second job of a board whose first is the setup's pipeline agent; a setup come back to
  keeps its agent's job, so both end to end specs meet `J2`. Why: git is asked with the worktree's whole path.
- **A hook removed in the setup's draft (8.C, review).** Options: keep its instructions in the draft, so Apply commits
  `forge/agents/<hookId>.md` for a hook no version holds; take them out with the hook. Built: the second, for a draft
  of purpose `setup` only, in `PipelineDraftMoves.ts`; a file main holds already stays, and an edit draft keeps
  "Update pipeline"'s behaviour. Why: [177] keeps a removed hook's file so a rollback brings it back, and no rollback
  reaches a hook only a setup's draft held; the cut gives 8.C "a hook removed in the setup's draft leaves no file".

## 8.D

- **The step states of the contract (8.D).** Options: the record's step states keyed by the five steps only, `agent` and `design`
  optional; keyed by all seven values of the step union, forge filling `agent` and `design`. Built: the second, `agent` done once the
  record holds an agent and `design` the Pipeline step's state. Why: "Add beside, remove last"; a key a client built for 7.6 reads stays,
  only `pipeline` is added, and the shapes stay a record keyed by the union (9.C drops both with the values).
- **Gaia's own step union (8.D).** Options: the page types keep `agent` and `design` beside `pipeline`; Gaia's model and the page name
  the five steps alone. Built: the five steps alone, an earlier forge's `agent` read as `billing` and `design` as `pipeline`. Why: Gaia
  supports one forge version, which never sends either, and the page then routes and words five steps; the page files that type change
  broke were fixed for it only, `SETUP_STEP_LABELS.pipeline` still "Pipeline design" so the resume's sentences read, for 8.E to rename.
- **Which step's hold is served (8.D).** Options: the hold of the shown step; the hold of the current step. Built: the current step's
  (`continueHold`), `null` on Apply. Why: Continue finishes the current step; a finished step shown before it holds nothing, since its
  Continue only shows the next.
- **What Apply commits and where tickets are kept (8.D).** Options: the paths and the storage with its name and place; the paths and the
  storage's id. Built: `apply` with `committedPaths` (the setup draft's board documents' paths in its order, through
  `boardDocumentPathOf`) and `ticketArtifactStorage` (the draft's `adapterId`). Why: the installed storages and their places are served
  already (`GET /api/v1/artifact-storages`), and one reference per fact. The version Apply stores is 8.C's rule and is not served
  (`lines/8-D-unowned.md` item 2).
- **The API key's presence on the board document (8.D).** Options: read it in the board state reader with the agent adapter; leave it to
  the command's refusal. Built: `BoardStateReader.ts` reads it through `insideHephaestusControlContextOf(...).billingKeyReadingOf`, the
  context the commands apply with inside Hephaestus, into `PipelineSources.billingKeyReadingOf`. Why: one reading for the hold a client
  shows and the one a press is refused with, and `cli/CommandControlContext.ts` (8.A's, then 8.C's) is not changed.
- **A board document's row in a change (8.D).** Options: add `board-document` to `RowReferenceDocument`; a row union of a change's own.
  Built: `DraftChangeRowDocument`, a row of the definition or `{kind: 'board-document', document}`, only on `DraftChangeDocument.rows`;
  in Gaia `{kind: 'artifact', artifact}`. Why: a refusal's place and a left dialog's row stay rows of the definition, which no client then
  has to read a board document from.
- **The commands of the pipeline agent beside a board document (8.D).** Options: in the one draft's commands, answered as a draft; in the
  board's commands, answered as forge's result. Built: the board's (`ForgeBoardCommand`). Why: forge answers them with a job or the
  draft's agent, not a draft or a version, as the one draft's commands are mapped.
- **The monitor's `pipeline` and its fixture (8.D).** Options: raise `monitorVersion` with a new fixture; add the key in a minor to
  `monitor-v6.json`. Built: the key in a minor, as forge 1.19 added `interruption`; the spec's docblock says so. Why: a key added only
  adds, and a raised `monitorVersion` would refuse every older client.
- **The fleet document carries the forge's pipeline (8.D).** Options: Gaia's server words the rail; it carries the monitor's reading to
  the page and the rail words it. Built: the second, `FleetDocumentForge.pipeline`, a dormant forge keeping its last. Why: V16's "the
  rail can word every forge from the monitor alone" with the wording the page's (8.E's).
- **The recordings (8.D).** `hephaestus-fetch-board` walks a first setup through Billing (held `billing-not-chosen`), Research (the
  agent's `pipeline ready`) and an Apply of the setup draft's gate to version 1, then a second setup with the subscription to its
  constitution, a gate `e2e` added to its draft and profiled before Apply, a step left for the research and opened again, an open question,
  and a `pipeline-update-start` refused `setup-mode-retired`; `hephaestus-fetch-supported-forge` records Example Storefront's monitor
  before any setup (`not-set-up`) and at work with its setup at its research step. Every forge recording of Gaia retaken from this
  repository's forge at 7.7, `hephaestus-fetch-versions` with the unversioned forge of a scratch clone of `202fd249b^`. The forge route
  recording `cli__hephaestus__routes` is not retaken: its generic answers do not move.

## 8.E

- **The paint (8.E).** Options: emit the frame's, the indicator's and the panel's classes now and leave `StyleContract.spec.ts` red until
  8.I; emit only classes the board's stylesheets already style and name the new parts by `data-` attributes and roles. Built: the second,
  the classes and looks handed to 8.I (`lines/8-E-to-8-I.md` item 5). Why: "Every commit is green", and `pipeline.css` is 8.I's, as 6.I
  read it for 6.J.
- **Which steps the indicator links (8.E).** Options: only a finished step, as the specification words it; every step the walk reached
  but the one shown. Built: the second, a finished one with its check and "Done:". Why: after "Back" the walk's own step is reached and
  not finished, and forge opens any reached step (`openSetupStep`); a step to check again is reached too. No step links while an Apply
  commits or is held.
- **Which step the indicator marks current (8.E).** Built: the step the record shows (`shownStep`), not the walk's step. Why: the
  indicator says where User is; the rail's "step 3 of 5" counts the walk's step.
- **When the resume line shows (8.E).** Options: on every mount of a step left before the mount; when the step shown was opened on an
  earlier day than the viewer's today. Built: the second, the date read from `leftAt` as written. Why: a pure rule a spec can hold with no
  clock of its own, and "You left off here on 28 November." reads wrong for a step opened in the same sitting; the stamp only selects what
  is shown.
- **The words of holds the specification does not word (8.E).** Built: `agent-not-started` "Start the agent to continue",
  `billing-not-chosen` "Choose how agents are paid for to continue", `no-agent-program` "Install <agent> to continue" with the agent's
  display name for SU1b's "Install Claude Code to continue". Why: forge serves these holds, and each follows the drawn words' form.
- **Continue on a step shown before the walk's (8.E).** Built: on a finished step, `continue` of that step, which forge answers by showing
  the next; on a reached step that is not finished, `open` of the next. Never held by forge's hold; a step's own form still holds it and
  saves first, so a billing changed after "Back" is kept. Why: forge refuses `continue` of a step that is
  neither the walk's nor finished, and the specification holds Continue only for the step being worked.
- **A step's own form beside forge's hold (8.E).** Built: the frame takes `stepContinue` (commands sent before Continue, and a hold the
  step words), which stands in for forge's hold. Why: forge judges the stored billing, and Billing's Continue saves a choice not yet
  stored, so forge's `billing-not-chosen` would hold a valid choice.
- **"Stop the setup" (8.E).** Options: a command of its own; stop the pipeline agent's job. Built: `job-stop` of the record's agent job
  with `stop`, disabled once the job left the board. Why: forge has no stop of a setup record, the panel then shows "Stopped" with "Start
  again" (SU5c), and the setup's draft stays.
- **Stopped or Failed (8.E).** Built: a launch forge refused, or an ended job whose outcome is neither `closed` nor `stopped`, reads
  "Failed". An agent that left the board otherwise reads as its work stands: the step's open questions, "Proposal ready", and only with
  neither "Stopped". "Failed" and "Stopped" show the failure with "Start again" (`pipeline-setup-resume`) and close the composer. Why:
  forge ends a pipeline agent `closed` both when it waits with nothing to do and when User stops it (`PipelineAgentSessions.ts`,
  `JobControls.ts`), and a message opens a closed agent again (`SetupAgentMessages.ts`); SU5c says "Stopped" is the same as "Failed" with
  its own word, which matches forge's `agent-stopped` hold, given only while the step's work is not done. On a finished step shown before
  the walk's step (Billing after "Back"), which owes the agent no work, the head reads the walk's step, where the agent works. At Billing
  as the walk's step, which an agent change reopens with the agent still attached, all of the agent's steps lie ahead or wait for a
  recheck, so its work is due: "Working", or "Stopped" once it left; never "Proposal ready", since nothing is proposed there.
- **The failure's words per step (8.E).** Built: "It ended before it finished the research." with "What it found so far is kept.", the
  constitution's with "What it wrote so far is kept in the draft.", and SU5c's for the proposal. Why: only the Pipeline step's are drawn.
- **The answered question's follow-up (8.E).** Built: the group holds the question and User's answer; the agent's follow-up is its next
  message in the conversation. Why: forge stores no follow-up on the question, and the transcript ties none to it.
- **The chip in the message (8.E).** Built: the chip's words lead the message, "About e2e: It also needs Redis.", and a sent message
  clears the chip. Why: `job-message` carries text only, and the agent must read what the message is about.
- **A question's subject (8.E).** Built: a finding by its label, any other subject by forge's reference, a link only where the step
  hands `onOpenSubject`. Why: the setup record no longer holds a draft to name a gate by, and the row or panel it opens is the step's.
- **The rail with no reading (8.E).** Built: a forge whose monitor carries no `pipeline` (one not read in full) is worded by its board
  only while it is shown in place, and the monitor's reading wins over the board's report. Why: V16 makes the monitor the source; the
  "no pipeline" question words nothing any more.
- **SU0's start (8.E).** Built: the welcome's "Start with the agent" sends `pipeline-setup-start` with no agent and shows Billing, where
  forge's found agent or its absence stands. Why: the agent is chosen behind Billing [86]; the setup's old agent step before a record is
  not reached from the welcome any more.
- **The step dialogs' question sender (8.E).** Built: `dialogs/PipelineAgentQuestionSender.ts` unchanged: with no agent session it still
  sends `pipeline-agent-advise`, which forge refuses `setup-mode-retired` with its sentence. Why: only the old flow dialogs read it, whose
  words name the advise session and which go with the old flow view (9.A).
- **Coming back to the step left (8.E).** Options: route the bare `#pipeline` of an open record to `shownStep` in 8.E; leave it to the
  router's package. Built: the second; 8.E records the step shown with each move and draws the resume line in the frame, and the bare
  route still shows the old resume summary until 8.I. Why: the cut gives the router to 8.I, which routes the five steps by `shownStep`, and
  routing one screen to the old steps first would change `BoardApp.dom.tsx` and the router's specs, files no 8.E row names.

## 8.F

- **One draft editing for edit mode and the Pipeline step (8.F).** Options: a setup variant inside `PipelineEditMode.tsx`; the draft's
  reading and its editing hoisted into one file both screens compose. Built: `edit/DraftEditing.tsx`, `useShownDraft` (the draft shown
  over the board's standing) and `useDraftEditing` (the phases, dialogs and side panels over a definition), each screen drawing its own
  title row and footer. Why: the step is "edit mode with its dialogs" [82], so the dialogs, moves and refusals stay one code path, and the
  footers differ entirely (no "Update pipeline", "Discard changes" or menu in setup).
- **The Pipeline step while the agent proposes (8.F).** Options: show "Reading the draft…" on each new revision, as edit mode does; keep
  the rows last read until the next revision is read. Built: the second; before the first draft is read the step says "The agent is still
  proposing". Why: the agent changes the draft many times as it proposes ("rows appear as the agent proposes them"); a flash of the
  reading line on each change would close an open dialog and lose the reader's place.
- **The agent's state words in the Pipeline step (8.F).** Options: tell "Failed" from "Stopped" by the record; word every ended session
  one way. Built: open questions first ("2 questions for you"), then "Proposal ready", then "Failed" for a session forge could not start
  or one that ended before the proposal, "Stopped" while it stops, "Not started" with no job, else "Working". Why: nothing the board
  serves tells an ended session from one "Stop the setup" ended; SU5c's "Failed" is the drawn case. 8.E's panel head may replace it
  (`lines/8-F-to-8-I.md` item 2).
- **The ring of a row a question is about (8.F).** Options: a new ring value; the selection ring. Built: the row takes `data-ring`
  `selected`, the `--signal` ring, unless another ring says more (a refused update, a lifted hook). Why: the design asks the `--signal`
  ring, which the selection ring is, and `parts/PipelineRow.tsx` is no file of 8.F's.
- **The Gates panel in setup (8.F).** Options: keep reading a draft gate's benchmark from `profileRuns` by its name; read it from the
  gates' statistics by its id. Built: the statistics by id, as 8.D serves the setup draft's gates there; a benchmark the limit stopped is
  still told from its profile run, by the gate's id. Why: `lines/8-D-to-8-F.md` item 3; a name repeats (decision 103), an id does not.
- **"Write" from an unsaved "Add a hook" (8.F).** Options: add the hook first, then write; leave the dialog under a reserved id. Built:
  `pipeline-dialog-leave` with `{kind: 'add-a-hook', hookPoint, reservedHookId: null}` the first time, the reserved id read from the
  answer's `leftDialogs`, the editor opened on `hook-instructions` of that id with the origin `hook`; the route back
  `pipeline/edit/hook/<reserved id>` opens "Add a hook" at its hook point with the form as left, its primary sending `add-hook` with
  `reservedHookId`, and Cancel dropping the left dialog. Why: no change reaches the draft before "Add hook" (6.K's contract), and the
  route back needs no new form of `BoardDocumentRoute`. The route reopens a dialog only once the draft is read, so a hook the draft adds is
  found.
- **Apply's facts (8.F).** Options: compose "Kept on this machine in `.forge/tickets/`, not in git"; show the storage's own description.
  Built: the description forge serves for the installed storage ("On this machine, in .forge/tickets/"), its name under "Stored in".
  Why: the words of a storage are its adapter's, and Gaia knows no storage's place. "Commits" names `main` as every setup screen does; the
  main line's name is not served. With no file to commit it reads "Nothing: no board artifact changes".
  Where the storage's words cannot be had, "Tickets" says why: "Reading where they are kept…" while the storages are read, the
  reading's sentence once it failed, "Not installed on this machine" for a storage the machine lacks, and "Not chosen yet" with no
  readable setup draft (8.F review).
- **The version Apply stores (8.F).** Options: wait for a served key; read the versions. Built: one above the highest stored version, 1
  with none; "Becomes the next version" where the versions cannot be read. Why: `lines/8-D-to-8-F.md` item 2; over an unreadable pipeline
  forge numbers the version above every one it removed, which Gaia cannot see (`lines/8-D-unowned.md` item 2).
- **Applying and a refused Apply (8.F).** Options: applying only while the command is on its way; until forge closes the setup. Built:
  from the press while the command is on its way, and while `applyState` is `committing` or `held`, a held commit adding its reason under
  the facts; a refusal is forge's sentence of the press, else the refused commit's reason, after "Not applied: ". Why: SU6d holds the
  step until SU7, and a held commit runs on by itself once the main checkout is clean. "Apply pipeline" sends `resumesBoard: true`: a
  first setup has no tickets to hold, and the spec offers no choice.
- **What holds Continue on the Pipeline step (8.F).** Built: every hold kind worded in `PipelineStepModel.holdTextOf`, the billing ones
  without the vendor's name ("Install the agent's program to continue"). Why: forge serves the current step's hold; going back to a
  finished step shows the hold of the step the walk stands at, which may be a billing hold, and no Gaia file outside the allowlist names
  a vendor.
- **Edit mode's hook editing, `views/pipeline/hooks/` (8.F review).** Options: hand "Write" from an unsaved "Add a hook" to the folder's
  owner as a line; take the folder. Built: 8.F takes `hooks/HookEditing.tsx` and `hooks/HookInstructions.dom.tsx`. Why: no package of
  stage 8 names `hooks/` (6.F's in stage 6), the cut gives 8.F that "Write" and edit mode's dialogs, and the dialog's leaving and
  reopening live there; no other branch of the stage changes the folder.

## 8.G

- **Billing's choice saved as made (8.G).** Options: save the choice only on Continue, as before; save each choice as it is made. Built:
  a way to bill is saved when chosen and a cap when its field is left; Continue saves the shown choice first while the record holds none.
  Why: SU1c's "Not set" and SU1d's invalid cap read forge's hold on the stored billing, and [94] keeps the hold forge's; the preselected
  default is no choice of User's, so it is stored by Continue, not by opening the step.
- **An invalid cap (8.G).** Options: judge the cap in Gaia; show forge's hold. Built: a cap that is no number is invalid at once and not
  sent; a number is sent and shows invalid while forge holds Continue on it (`cap-invalid`). Why: no rule of forge is copied into Gaia, and
  a text that is no number cannot be sent.
- **Research's layers (8.G).** Options: draw six layers with "Layout" always empty; draw the topics forge records. Built: the five topics
  forge records, "Layout" left for the round that gives apps and packages a step [139]. Why: forge records no layout finding, and an
  always empty layer would read as research that found nothing.
- **"Rechecking" after a correction (8.G).** Options: a mark forge records; the page's own mark until the finding changes. Built: the
  page marks a finding once a correction about it is sent, until forge records the finding with other content; forge's `needsRecheck`
  shows the same. Why: forge records no correction per finding, and the finding's own change is what "records the corrected finding" is.
  The mark lasts as long as the page.
- **The setup's constitution in the documents editor (8.G).** Options: keep a setup editor of its own; the board's editor handed in by
  the shell. Built: `SetupConstitutionEditor` in `views/documents/`, handed to the step through the shell by 8.I. Why: one editor for
  every markdown document [88]; a view imports no other view.
- **"Ask first" | "Auto-apply" in the setup (8.G).** Options: draw the switch with no effect; leave it out. Built: left out of the setup's
  Constitution. Why: forge refuses the agent beside a document while a setup is open, and the setup's agent writes its draft directly;
  listed as a deviation for 8.I.
- **Comments on a board document (8.G).** Options: a comment store in forge; a comment carried as a message. Built: a selection in the
  document becomes the composer's chip "About line <n>", and the message is sent as `Comment on line <n>: "<quote>"` with the text after a
  blank line; the panel reads its comments back from the transcript, numbered in order, each waiting until the agent answers, answering
  while the agent's newest turn works on the newest one, and applied once the turn after it ended. Why: forge serves no comments on a board
  document, and the transcript is what survives a reload. A selection is taken in Preview and Split's preview, where the text carries its
  source line. The setup's constitution reads its comments, with their chips and states, from the setup agent's transcript in the same
  format, in Preview and at the line's number in Code.
- **An applied edit under "Auto-apply" (8.G).** Options: a record of the agent's writes from forge; the page's own comparison. Built: a
  change of the document's text read again that is not User's own save shows as "Applied edit", from the text before to the text after.
  Why: forge saves the write at once and serves no record of it; the comparison lasts as long as the page.
- **The head of the agent beside a document (8.G).** Options: the setup panel's head words; a state word at every moment. Built: "Not started" with no agent or one beside another document, "Failed" for a
  refused launch, "Stopped" once its job left the board, "Proposal ready" while it holds a proposed edit, "Working" while its turn runs,
  and no state word between turns. Why: forge serves that agent no questions, and a state word between turns would claim work.

## 8.I

- **The router reads the shown step alone (8.I).** Options: honour a `setup/<step>` route the record has reached, else the shown step;
  the record's `shownStep` whatever the route. Built: every route of an open setup shows `shownStep`; "Back", Continue and a step's link
  still send their move and then follow the step's route, which only names it in the address. Why: forge moves the shown step, so every
  client and a reload come back to the step left [117]; a route that won would show one step while the indicator marks another.
- **The agent's choice behind Billing (8.I).** Options: keep `setup/agent` for a record; route the agent's choice to Billing. Built:
  `setup/agent` is gone, a record opens on its shown step, and a fix of the agent's program leads to Billing, whose "Change the agent"
  holds the choice, by the move that opens Billing while the setup shows another step (a route alone shows nothing); a forge with no record leads to the welcome, which starts the setup with no agent. Why: the agent is chosen behind
  Billing [139], and no second screen chooses it.
- **The Pipeline and Apply steps in the frame (8.I).** Options: move both into `SetupFrame`'s layout; keep edit mode's layout for Pipeline
  and draw the frame's head and footer in it. Built: Apply is drawn by `SetupFrame`; Pipeline keeps edit mode's layout with the frame's
  `SetupStepHead` and `SetupFooter`, one wording of the hold (`SetupFrameModel.holdTextOf`). Why: the Pipeline step is edit mode [82],
  whose side panels take the agent's place inside its layout.
- **One reading of the agent's state (8.I).** Options: keep `PipelineStepModel`'s state words beside the panel's; read the panel's. Built:
  the side panel's way back reads `SetupAgentPanelModel.headWordsOf`, and the Pipeline step's own state model went. Why: two functions of
  the same words drift.
- **A question's subject named as the page names it (8.I).** Options: the reference forge serves (`gate-4`, `hook-2`); the name of the
  row or gate in the draft. Built: the Pipeline step names a node or gate subject from the draft's definition, a finding by its label, a
  rule by forge's reference as plain text. Why: the design draws "About e2e", and an id means nothing to User.
- **The chip of a comment (8.I).** Options: no chip for a selection; a chip named by the line. Built: a selection in the setup's
  constitution is the composer's chip "Comment on line 9", sent as the editor sends a comment (`DocumentCommentUtil`, hoisted to
  `page/board/utils/` for its second reader). Why: the composer's placeholder says "select text to comment", and the agent reads both
  comments the same way.
- **A launch forge refused, on every step (8.I).** Options: Research alone shows "Not launched"; every step the agent works at. Built: the
  frame shows forge's reason with its fix and "Look again" under the title on Billing, Research, Constitution and Pipeline. Why: the
  panel's "Failed" says nothing of why; the reason is forge's sentence.
- **The old setup's dead parts (8.I).** Options: leave `apply/ApplyDialog*` and artboards 9 and 10 for 9.A; remove them with the design
  step that drew them. Built: removed, with the design step's tools specs and the old setup's styles. Why: no route reaches them, so
  their specs could only render them by hand, and a dead artboard paints nothing the page shows. `editing/`, `ApplyChangesDialog*`,
  `PipelineAgentPanel.tsx`, `AgentStrip.tsx` and `AgentMeter.tsx` stay: the retired update mode's flow still draws them, 9.A's.
- **The panel head's marks (8.I).** Options: keep the pulsing signal dot for every state but ready and failed; the marks the design
  draws. Built: "Not started" a dashed graphite ring, "Working" a pulsing graphite dot, a question the still signal dot that sends out a
  ring with its words in the link colour, "Proposal ready" no mark, "Stopped" and "Failed" the crimson diamond with crimson words, for
  every panel built on `PipelinePanel`. Why: the design's table of the agent's panel.

## The cut of stage 9

- **Seventeen packages, not four in a row (the cut).** Options: the handoff's 9.A to 9.D one after the other; cut by
  files. Built: cut by files, ten at C9. Why: User asked for as much in parallel as the files allow; the handoff's "one
  after the other" served one session, not the workflow.
- **The removal by layer, with Gaia's reading of the old documents in 9.G (9.G, 9.E, 9.A).** Options: one removal
  package; Gaia's page, then the contract, then forge's record, with Gaia's mapping of the old documents in the contract
  package; the same, with Gaia's mapping in the page's package. Built: by layer, Gaia's mapping and page types of the
  old documents in 9.G. Why: "Add beside, remove last" orders the removal by reader; Gaia can stop reading a field
  forge still serves, so that half runs at C9 and leaves the contract package, which is on the longest chain.
- **The contract's retired values and stage 8's contract items in 9.E (9.E).** Options: 9.C, as `cut-stage-8.md` and
  `stage-8-leftovers.md` name; the contract's owner. Built: 9.E, raising the minor. Why: a removed value or an added
  fact is a contract change made with its mapper; forge 7 is a major not yet released.
- **The minimum supported version (9.E).** Options: keep the minimum at 7.0; raise it to the stage's version. Built:
  raised, with no registry entry for a retired document or kind. Why: no released client reads forge 7 (the major is
  not released), so no older client of it is kept (`hephaestus-api.md`, "A major not yet released").
- **The kind of a ticket's attention entry at Approve the code (9.K).** Options: keep `merge-accept` worded "Approve";
  the `sign-off` kind of 5.L; a kind of its own. Built: `sign-off`, the waiting approval's kind, with the label "Open"
  and the meta text "waits for User's approval of the code on <target>". Why: Approve the code is an approval like the
  others since 5.I, Gaia already words and routes `sign-off`, and a new kind would be a contract change for one wording.
- **A sessionless bring-up's ticket when User stops it (9.H).** Options: held; not held. Built: not held; the ticket
  stays at Approve the code with the bring-up abandoned, as a bring-up that ran out of resumes. Why: User's stop is
  User's choice, and an abandoned bring-up leaves the code as it was signed off.
- **Two versions placing different gates (9.J).** Options: the ticket's version for everything; the applied version's
  gate definitions with the ticket's placements. Built: the ticket's version for the switch, the placements, the order
  and the definitions, as [176] gives a ticket its route. Why: [176] reads a ticket's rows from the version it was
  filed under, and a gate step is a row.
- **The track board's after-the-merge hooks as a DrivePass case (9.N).** Options: a frozen variant; a DrivePass case.
  Built: a DrivePass case. Why: the frozen table is never retaken; an amendment changes a route that changed.
- **The shared page files split for the by-eye pass, closed by 9.P (9.G, 9.D, 9.M, 9.P).** Options: 9.M after 9.D;
  side by side with 9.M's lines for the shared files left to the stage's close; side by side on split files with a
  closing package. Built: 9.G moves the pipeline's artboards and visual cases into `PipelineArtboards.tsx` and
  `PipelineScreens.visual.spec.ts`, as the setup's and the track's already are; 9.D and 9.M run side by side on
  disjoint files, and 9.P applies their lines for each other and 9.M's deviations. Why: User asked for parallel work,
  and stage 9 is the last, so no line may be left to a later stage.
- **The rule files with no owner at C9 (the cut).** Options: give `forge.md` and `gaia.md` to one C9 package and make
  9.E wait for the documents packages; no owner at C9, each C9 package rewriting only the sentence its own change makes
  untrue. Built: no owner at C9; new sentences as lines to 9.E; the documents packages' corrections as lines to 9.C. Why:
  a change that makes a rule untrue updates the rule in the same change, and the edge to 9.E would buy nothing else.
- **The authored recording (9.C).** Options: the handoff's "no recording is stamped authored" for every recording; for
  every forge recording. Built: every forge recording; `path-chooser` stays authored with its warning. Why: a person
  answers its dialog (`.claude/rules/gaia.md`, "Boundaries"), and no package may stand in for that.
- **The dark link (9.F).** Options: [141]'s `#ff7a2e`; the built `#ff914c` as a third argued exception. Built: the
  built value, listed as an argued exception beside [171]. Why: at `#ff7a2e` a link on a hovered row reads under 4.5:1;
  [163] takes Claude's recommendation for a point that is not essential, so the point leaves "Open, for the owner".
- **The research documents (9.B).** Options: rewrite them; mark them as background. Built: marked where they contradict
  section 2. Why: they are the record of how the decisions were reached (`lines/0-E-unowned.md` item 2).
- **An ended benchmark told to the pipeline agent (9.Q).** Options: nothing, the agent learns it from User; a
  `profile-ended` message of the open setup; the agent starting benchmarks itself. Built: the message; the start stays
  User's. Why: [90] shows the benchmark to the agent's questions, and the message needs no new admission, while letting
  the agent start a run would undo the Bouncer's "only User starts a run" that 8.B's reading kept.
- **A log record of a held or discarded proposal (the cut, 9.A).** Options: log `pipeline-draft-proposal-held` and
  `-discarded`; log nothing. Built: nothing. Why: the log records what changed the draft, and a held or discarded
  proposal changed nothing.

## 9.B

- **Forge's operations documents on Gaia's pipeline screens.** Options: describe every control of the new pipeline
  page and the setup in `operations/running-a-board.md`, as it described the old flow; describe what a person does and
  sees in outline and send the reader to Gaia's specification. Built: the outline, sending the reader to "the client's
  own specification", since `architecture/ClientNames.spec.ts` holds that no forge document names a client; the
  specification is `apps/gaia/docs/design/pipeline.md`. Why: one reference per fact
  (conventions section 14); the specification is the one place the screens are written down, and 9.D and 9.P still
  move it, so a second copy here would drift at once.
- **Sections 1 and 3 to 11 of `context-pipeline.md`.** Options: correct the listed sentences one by one; rewrite the
  sections as a summary of section 2 as built. Built: the rewrite, keeping each section's place and the risks' numbers.
  Why: the handoff's list is "not exhaustive" and section 2 wins over any line of them; a summary that cites the
  decisions it rests on is true by construction, where a patched text keeps the shape of the design before decision 48.
- **`hephaestus-talos.md`.** Options: rewrite its "today"s; say once in its opening that they speak of `ddeb7707`, and
  correct in place each decision and paragraph the context pipeline changed. Built: the second. Why: the document is
  the record of the rework's design, and the cut names its opening, decisions 29, 36 and 37 and the storage paragraph,
  with the handoff's further points (22, 44, 48, 3.1, 3.5, section 4).

## 9.F

- **Where `pipeline.md` names what built each part.** Options: a "Built in" and "Held by" line under each section, as
  `screens.md` has; one table after "Where the screens sit". Built: one table, "Where it is built", a row per part with its
  code, its specs and the forge and Gaia versions that first served and relayed it (forge 6.0 to 7.7, Gaia 4.8 to 4.20,
  from the version commits). Why: the specification's sections follow the screens, not the code, and several sections
  share one folder; one table keeps each fact once.
- **Cited sections of `board.md` the run withdraws.** Options: delete "The pipeline flow: what a node opens" and "The
  pipeline artboards and their fixtures"; keep their headings. Built: the first kept as withdrawn with where its rows went,
  the second rewritten to point at `pipeline.md`'s marks. Why: code still cites both headings (`PipelineFixture.ts`,
  `PipelineFlowModel.spec.ts`), and the design reference's rule keeps a cited place standing, marked withdrawn.
- **SU3's artboard row.** Options: delete the row; keep it as a drawing of the later round. Built: kept, worded as no step
  of the setup (decision 139), with the Entities section, its help text and its state removed. Why: a mark never changes
  once cited, and the drawing serves the monorepo round.
- **"Open, for the owner" with every point answered.** Options: delete the section; keep it saying nothing is open and
  by which decisions. Built: kept, one paragraph naming the answers. Why: a reader looking for the open points finds that
  they are settled and where.
- **`gaia.md` rules 7 and 10.** Options: rewrite them; check them. Built: checked, both true at C9, written as lines to
  9.C with no change. Why: earlier stages already took the artifact frame and the dark button's exception into them.

## 9.I

- **Items of the cut found built (9.I).** The cut, checked at `e800d4741`, lists a copy read from the main line, one name
  per fact and the copies' writes and removals (`stage-6-leftovers.md` items 3 to 5) as 9.I's. 6.G built item 3 and 6.M's
  lines 1 and 3 (`fd8973042`: `boardDocumentsWereCommitted`, `INSTRUCTIONS_FILE_NAMES_OF_STEPS` alone, `CopyableAgentStep`
  in `Pipeline.ts` alone), 6.M built item 5 (`lines/6-D-to-6-M.md` items 1 to 4: a copy on the main line written as a
  change keeping its blob, the removal and the origin in the one commit and in `worktreeHoldsTheTexts`, the old
  `hookInstructionsPathOf` exports gone), and the leftovers file was not corrected. 9.I checked each against the code and
  its specs and built nothing again.
- **Which launch asks git for a copy (9.I).** Options: a step whose version lists a copy, as the cut says; any version
  that recorded a `boardDocumentsCommit`, as 6.G built. Built: kept 6.G's. Why: no version lists the documents it
  committed (`PipelineVersionRecord` holds the commit alone), so "lists a copy" would need a new stored field or a git
  read of the commit's paths at each launch; the flows of stages 1 to 8 already answer the call, so it makes no new one.
- **A refused hook edit's definition (9.I).** Options: change `definitionAfterEdit`; hold what 6.B built. Built: specs
  only. Why: `definitionAfterEdit` already returns the definition beside its `problem` and `CommandRoute` already reads
  `uncheckedDefinitionAfterEdits`; `PipelineDefinitionEditUtil.hooks.spec.ts` now holds a save and a move refused
  `delivery-still-read` inside a hook, and the route case is a line to 9.E.
- **The author of a commit no version made (9.I).** Options: read the authors in the `rev-list` call; one `log -1` per
  commit no version made. Built: `log -1 --no-show-signature --format=%an%x00%ae%x00%cI --end-of-options <commit> --` in a git
  module of its own
  (`src/lib/git/CommitAuthorship.ts`), asked only for such a commit; the applier is `{by: 'commit', commit, author:
  {name, email}, at}`, `at` the committer's time. Why: the cut's call shape; a changed `rev-list` would move every recorded
  answer of the documents' route. A commit whose author git cannot tell reads as an unreadable main line, never as an
  applier with no author (fail closed). The recording of the call is 9.N's, so the specs give the author's reading by
  hand.
- **Two files of 9.E's taken (9.I).** `HephaestusRoutes.boardDocumentReadsOf` (one entry) and
  `BoardDocumentsMappingUtil.spec.ts` (one fixture), since `BoardDocumentReads` and `BoardDocumentApplier` grew; 9.E
  starts after 9.I and no other package of C9 owns them (`lines/9-I-to-9-E.md` item 2).
- **`instructions-missing`'s wording (9.I).** Built: "job <id> is not launched: its instructions document or constitution
  <path> is missing, or git cannot read the main line that holds it". Why: the notice carries only the path, which names
  which document it is; the sentence names the three causes the launch refuses for.

## 9.L

- **The new key of the setting of reviews and code approvals (9.L).** Options: `reviews-and-approvals`;
  `reviews-and-code-approvals`; `reviews-and-sign-offs`. Built: `reviews-and-code-approvals`, beside the label "Reviews and
  approvals of the code". Why: the kind notifies a ticket ready for review and a ticket's code waiting for User's approval,
  not a sign-off of a ticket's files, and the key reads as the label does.
- **An older settings file (9.L).** Options: migrate version 1 by renaming its key; refuse it as unreadable with the
  defaults and let the next change write version 2; write version 2 at once on reading it. Built: refused with the reason
  `older-version`, Gaia on its defaults with the settings view's "could not be read" line, and set up again by the next
  change, which the writer makes over an older file as over any unreadable one. Why: before 1.0 a stored file of an older
  format is refused and set up again, not migrated (the root's "Stored formats before 1.0"), and a read never writes.
- **The fleet's ticket of an entry that names none (9.L).** Options: a ticket id served on each entry, a contract change;
  read the ticket from the entry's served place when it opens a ticket. Built: the served place, checked by building the
  ticket's own route from the id and comparing. Why: forge serves a ticket's own entry with no `ticketIds`, the served place
  is the mapped `target`, and the fleet document needs no change.
- **The fleet's sign-off (9.L).** Options: leave it on the ticket's form; open the artifacts, as the board's inbox now
  does. Built: the artifacts, in the decision tone. Why: the fleet opens what the board's inbox opens, and 9.K serves a
  ticket at Approve the code as a `sign-off`, whose approval is on the artifacts page.
- **The inbox's word for `merge-accept` while the kind is listed (9.L).** Options: keep "Accept"; "Approve", the fleet's
  word; drop the entry. Built: "Approve". Why: the accept is gone since 5.I, the record of words is total over the kinds
  until 9.E removes the kind, and the fleet already says "Approve".

## 9.K

- **Where forge learns a ticket's standing at Approve the code for the attention list (9.K).** Options: a new Board query;
  the attention board's assembly reading `codeApprovalStandingOf` and the log. Built: `DraftProgressReading.attentionBoardOf`
  hands `AttentionEntries.ts` each ticket waiting at Approve the code with its stage, whether its pass started with
  `code-asked-again`, the bring-up's stall cause and the moment it waits since. Why: `Board.ts` is 9.H's at C9, and the
  assembly already reads the hook waits there.
- **Which stage waits on User (9.K).** Options: every ticket waiting for its merge; the stages a move of User ends.
  Built: `choosing` and `in-review` are the `sign-off` entry, or `code-asked-again` where the pass started with an ask
  again; `bring-up-stalled` is its own entry; `bringing-up`, `signed-off` and `moved-by-hand` list nothing. Why: a
  running bring-up and a signed-off ticket wait on forge, not on User.
- **The stamp of an entry at Approve the code (9.K).** Options: the ticket's `updated`; the record that started the
  pass, or the stalled bring-up's ending. Built: the second, worded `waiting since` for all three kinds. Why: the
  stamp shows how long User has let it wait; `updated` moves with any edit, and the contract's stamp words have no word
  for an ask again or a stall, so a new word would be a contract change for one wording.
- **The red handoff's stored format (9.K).** Options: raise the format to 2, refusing a stored file with
  `callBudget` or `mergedTip`; keep 1 and read neither. Built: first 1 kept, then, at 9.K's review, raised to 2: a
  stored file of format 1 is refused as of another version, the frozen cases store format 2 without `callBudget`, and
  the frozen cases of the two fields are dropped. Why: the cut asks for the stored format's change, the root rule
  refuses an older stored format before 1.0 rather than reading it leniently, and Done when names no file that still
  names a red handoff's `callBudget`; a red handoff is a job's transient file, so a refused one only stops that job's
  resume with its unreadable file.
- **The job kind in the red handoff's message (9.K).** Options: store the job's kind in the facts; hand it to the
  message. Built: `redHandoffMessageOf(facts, jobKind, handOver?)`; a build, a review and a merge park the ticket, an
  agent hook's run could not run and its ticket waits at its hook point, a bring-up is abandoned. Why: every caller
  knows its job, and a stored field would change every writer's format for a fact the job already holds.
- **`KeptCommitRefs.keptRefsUnder` (9.K).** Options: remove it with `keepUnkeptCommits`; keep it. Built: kept. Why:
  `dropKeptRefs` lists the refs it deletes through it, so a reader remains.
- **Files no row gives 9.K, taken (9.K).** Options: hand lines and leave a commit red; take the lines the change needs.
  Built: taken, each named in `lines/9-K-unowned.md`. Why: every commit is green, and the cut's row missed the other
  red handoff writers and readers and the attention board's assembly; no other C9 package changes them but
  `StaleGreenRegates.ts`, 9.J's, of which 9.K drops one line.

## 9.J

- **What a later version does to a ticket filed earlier (9.J).** Options: a later version's gates reach every ticket's
  next gate run, as before; they reach only tickets filed after it. Built: the second, with the cut's reading of two
  versions placing different gates: the switch, the placements, their order, the definitions and the green's phase
  hash are the ticket's version's (`TicketGatePipelines.ts`, `Board.pipelineOfTicket`). So a `gate` verb no longer
  makes the greens of tickets filed before it stale, and the sweep gates none of them again; a green goes stale by its
  tree, or by a stamp of another version's gates. Why: [176] reads a ticket's rows from the version it was filed under,
  and a version is written once, so a green judged against it cannot be moved under the ticket. The specs that claimed
  a board's gate edit stales an earlier ticket's green now claim the opposite, or file the ticket under the edited
  version.
- **A ticket filed before any version (9.J).** Built: it runs the lowest version, as its Ticket phase already does
  (`BoardRecords.pipelineVersionOfTicket`). A board whose first `gate` verb made version 1 runs that verb's gates on a
  ticket filed before it, and only those. Why: one rule for the ticket's version; the default specs that filed a
  ticket before several gate verbs now file it after them.
- **Whether a ticket runs a review (9.J).** Options: read it from the ticket's version in the gate readers; keep the
  board's one reading, `Board.reviewIsSetFor`, which the cut leaves to 9.E. Built: the board's reading, unchanged, in
  `JobNextGateSteps.ts` and `AirlockClaims.ts`. Why: the Playbook, the queue at the hook point's exit and the sweep must
  agree on whether a ticket goes to review, or a ticket could wait for a review nobody launches; the move is one change
  over every reader (`lines/9-J-to-9-E.md` item 2).
- **The count and halt of a red (9.J).** Built: unchanged, `Board.redResumesAllowedOf`, read from the route's view of
  6.G, in `Board.ts`, which 9.J does not change (`lines/9-J-to-9-E.md` item 1).
- **Reading a ticket's version outside a hold (9.J).** Options: write the manifest only in a hold; read the ticket's
  version from the store in the observation and in the merged tree's ask. Built: the store, through
  `TicketGatePipelines.storedPipelineOfJobOf`, which reads the versions and lists the tickets once per observation or ask, and
  only where more than one version exists. Why: the observation writes a run's manifest at its first read and the ask
  reads its pipeline afresh at every ask; both keep their place, and a board with one version reads no ticket.
- **A job of no ticket the board holds (9.J).** Built: the applied version. Why: `Board.pipelineOfTicket` refuses an
  unknown ticket, and such a job's gates have no version of their own.
- **The next gate step's board shape (9.J).** Built: `pipelineOfTicket` and `ticketByReference` optional on
  `NextGateStepBoard`, a board without them reading the applied version. Why: "Add beside, remove last": the stub
  boards of 9.K's `JobResumption.verdicts.spec.ts` read the type; 9.A removes the fallback (`lines/9-J-to-9-A.md`).
- **Customs' gate catalogue (9.J).** Built: the applied version's, unchanged. Why: it guards the files that define the
  board's gates, which the Airlock runs on every later ticket (`lines/9-J-unowned.md` item 5).
- **Files no row gives 9.J, taken (9.J).** Options: hand lines and leave a reader of a ticket's gates on the applied
  version; take the files the "Done when" needs. Built: taken, each named in `lines/9-J-unowned.md`. Why: the cut's row
  missed the observation, the merged tree's ask and its callers, the track's and the forecast's readings, and a worker's
  toolchain (`LaunchProfile.ts`, taken at the review: an agent told its version's gates must be let run them), and no
  other stage 9 package owns them.

## 9.O

- **How Gaia's interim documents route leaves its registry (9.O).** Options: delete the entry and keep the minimum
  supported at 4.0; keep the entry with `lastNeededBy` and keep serving the route; date it last needed by 4.15 and raise
  the minimum supported to 4.16 by `bun run versions:raise-minimum 4.16`, then remove the entry and the route. Built: the
  last; the system version stays 4.20, since the guard asks no raise of it and 9.E raises it for the stage. Why: the page
  of 4.15 was the last to read the route (5.K's editor, which reads a ticket's artifacts, was merged while Gaia was 4.15,
  and the first 4.16 already held it; 4.13 to 4.15 pages before that merge still read the route), so a client of 4.16 on
  calls nothing removed, and the registry then says honestly which clients are served. The review corrected a first
  reading of 4.13.
- **The interim route's recording (9.O).** Options: remove `hephaestus-fetch-ticket-documents` with its situations; keep
  them. Built: kept, with the route spec's reader removed. Why: the cut removes them only if no other fetch reads them, and
  the forge client's, the board mapper's, the command answer's and the event ingestion's specs read them.
- **The edit session's types and mappers after the route (9.O).** Options: keep `TicketDocuments.ts` and
  `TicketDocumentsDocumentMapUtil.ts` for the parts the editor reads; move them beside the ticket's artifacts. Built: the
  page's message, proposal, anchor and line range types in `page/@types/board/TicketArtifactsDocuments.ts` as the cut
  says, Gaia's model's in `src/shared/@types/board/TicketArtifacts.ts`, and their mappers in
  `TicketArtifactsDocumentMapUtil.ts`. Why: a ticket's artifacts are their one carrier now, and the names of the old files
  would point at a route that is gone.
- **Forge's `documents` event after the interim route (9.O).** Options: remove the event with its fingerprints, as the
  cut's 9.E entry says; keep them as the editor's signal. Built: kept, and the line to 9.E says so. Why: the page's editor
  reads a ticket's artifacts again on the stream part `documents`, and without the fingerprints forge publishes nothing
  when only an edit session moves, so the open editor would go stale.

## 9.H

- **A move by hand past Approve the spec or Approve the plan (9.H).** Options: a `sign-off` entry for each file the approval
  names; a log record alone; an entry of its own in the ticket's record. Built: an `approval-moved-past` entry of `meta.json` naming
  the approval, the document's file, its version at the move, the reason and `USER`, the record's format raised to 2, read as the
  document's approval at that version whatever else the approval's list names, and as the approval passed for those files while the
  document stands at that version; the move then approves the document as its last sign-off would. Why: the document's next step reads
  the record, a sign-off entry would claim User signed files User did not, and a log record is read by none of the record's readers.
- **Where the move is offered (9.H).** Options: keep the rule in `CodeApprovalAssembly.ts`; a function of `MoveOffers.ts`. Built:
  `MoveOffers.approvalMovePastIsOffered`, which offers it at every approval and hook done by User, and at Approve the code at the stages
  that take it; `CodeApprovalAssembly.movePastIsOffered` is its alias for the board document's one reader until 9.E moves it. Why:
  `MoveOffers.ts` is where a view reads what the Board takes, by its own header.
- **`ticket show`'s moves by hand (9.H).** Options: the moves made only; also the moves offered now, each with its command. Built:
  both, the offered ones read by a Board that only reads (`Board.movesByHandOfferedOf`), git not asked, so at Approve the code the
  branch reads as unknown. Why: the leftover asks the moves the view shows, and `ticket show` reads no git today.
- **A file agent's question (9.H).** Options: a decision naming the file in a new stored field; a decision of its job alone, the file
  read from the job's launch record. Built: the second: an `agent-question` decision with the asking job, no `document` and the file's
  name as its header; its answer is queued in the file's session as its next message, whichever agent of the file is live then. Why:
  the decision is stored in `progress.json`, whose format a new field would change, and `job-launched` already names the file.
- **A file agent's edit (9.H).** Options: a version stamped by its run like a hand-over; stamped by its edit session. Built:
  `edit-session` at the file's delivering row (a hook's own row for a hook's file), through the same edit as User's, so an edit of the
  ticket's text at a hook point enters it again; such a version pins a hook's file as a person's does. Why: the edit is made in User's
  conversation, and a later run of the hook would replace it unasked.
- **A file agent's ready (9.H).** Options: enter a hook point as a document's ready does; mark the session only. Built: the session's
  `readyAtNumber` at the current version, no hook point, no approval. Why: such a file has no approval of its own and its standing is
  its step's, a hook's file its hook's.
- **The Ticket step's agent's edits (9.H).** Options: apply each at once; wait for User in ask-first as a document's do. Built: as a
  document's, the file's own proposal mode, ask-first by default, a first write applying at once. Why: the Ticket step's agent works on
  the ticket's own file with User, as the spec's agent works on the spec.
- **A held file agent's requests at a touched snapshot (9.H).** Options: leave them unanswered once the job ends; refuse each. Built:
  each refused `file-snapshot-touched`, as a spec's agent's are `document-snapshot-touched`. Why: a request a session sent is answered
  once, and the agent's turn ended failed.
- **Files the cut does not name, taken (9.H).** Options: lines to an owner and the items half built; take them. Built: taken, listed in
  `lines/9-H-unowned.md` with their proposed owners: `ApprovalMovesByHand.ts`, `@types/TicketRecord.ts`, `EditedDocumentUtil.ts`,
  `AgentQuestions.ts`, `DocumentAgentSessions.ts`, `cli/hephaestus/DocumentLaunchText.ts`, `FileAgentPrompt.md`,
  `TicketDocumentMoveJudges.ts`, `ArtifactSessionControls.ts`, and two specs that planted a record of format 1. Why: User asked for the
  full job; no other package of stage 9 names these files, so taking them conflicts with none.
- **The refusals page's counts (9.H).** Options: fix the family counts only; also the coverage measures. Built: each family's summary
  and the list of families from its table, the families the list lacked added, and the coverage measures taken again by hand from the
  types and the tables. Why: a count is true only against what it counts, and the one-off comparison script is not kept.

## 9.Q

- **Where a gate's id in `pipeline-step-ran` comes from.** Options: carry the id through the run (`PipelineGate` and `GateStep`,
  owned by 9.A and 9.J at C9); name it when the record is logged, from the run name. Built: at the log, by the newest applied
  version that gave the run name (`TrackerChanges.recordPipelineStepsRan`). Why: the run names are unique within a version, so
  the id is exact unless a newer version gave a gate's run name to another gate (a rename and an add, or a swap) while a ticket
  of the older version still runs it; the record is shown only, carrying it would change two other packages' files at C9, and
  `lines/9-Q-to-9-J.md` item 4 asks for the id from the ticket's version. An older record without an id is still found by its run name in the applied version. A benchmark knows its gate, and a draft's gate may share its run name with a version's gate, so a
  benchmark's step run carries its id (`PipelineStepRun.gateId`), which the log takes before the run name.
- **A prepare step that could not run.** Options: log `cannot-run` for gates only; for every step. Built: every step, from the
  exit as a gate's exit is read; the step's verdict stays a setup failure. Why: [143] keeps a line that could not run out of
  every count, and a prepare step's statistics now count failures.
- **A job's gate steps until 9.J takes its line.** Options: change `stepRunsOf` in place with its callers in 9.J's files; add
  beside. Built: `stepRunsWithOutcome` and `stepRunsOfLineWithOutcome` beside the old ones, used by every caller 9.Q owns or
  took; `JobGateRuns.ts` and `JobPreparation.ts` move with `lines/9-Q-to-9-J.md`. Why: "Add beside, remove last"; until then a
  job's step that could not run is still logged `failed`, as before.
- **The log's format "raised once" (the cut).** Options: add a format version to `log.jsonl`; add the fields and the value. Built:
  added, no version. Why: the log has no version field (the reading of 1.x), and an optional field and a new value read every
  older log as before; the frozen tables were retaken for the new value's sentence and the new fields' stored order.
- **What `decision-opened` and `incident-opened` name.** Options: the asking job only for a question; the job the decision or
  incident was opened for, whatever its kind. Built: the second, as `jobId`, absent where it names none. Why: it is the stored
  record's own field, and the answered questions read it only for questions, where it is the asker. The kind is read from the
  job's `job-launched` record, so it outlives the job.
- **A prepare step's statistics.** Options: the gates' shape with a benchmark; a shape of its own. Built: `typicalMilliseconds`,
  `failedCount` and `runsCounted` over the last 30 runs, a job's install included, with no benchmark. Why: a profile runs a gate,
  never a prepare step, and a prepare step that does not pass is a setup failure, never red.
- **Which ended benchmark the setup's agent hears.** Options: every end; an end by itself. Built: a run of a gate of the open
  setup's draft that ended by itself (`passed`, `red`, `cannot-run`, `timed-out`); a stopped run tells nothing. Why: a stop is
  User's and has no result.
- **`cannot-run` in the old pipeline document until 9.E.** Options: serve it as `failed`; as `time-bound`. Built: `time-bound` in
  `BoardPipelineMappingUtil.stepRunTimeOf`. Why: both end as "could not run" under [143] and neither is red; 9.E adds the value.

## 9.N

- **The Ticket step's agent in the closing walk.** The cut walks one ticket on the route "Spec, then plan" "through the Ticket
  step's agent's turn and a proposal on `ticket.md`", but that route has no Ticket step: the agent of `ticket.md` is the Ticket
  step's only on the route "Single ticket" (`ArtifactSessions.agentFileOf`). Options: a second ticket on "Single ticket" in the
  closing spec, with its own snapshot place `document-agent/001-ticket` recorded; the spec's agent's turn and a proposal on
  `spec.md` in its place. Built: the second. The spec's agent proposes on User's spec with the proposals applied as they arrive,
  calls it ready, and User approves the spec where `ticket show` offers the move by hand past it; the plan's agent writes the plan
  alone and hands over its illustration. Why: the route the cut names is the one with document agents, and their snapshots on the
  main line that holds the constitution are new flow stages either way. The Ticket step's agent's own turn is a case of
  `HephaestusDrivePass.ticketArtifacts.spec.ts` on a ticket of "Single ticket", on the recorded flow stage `ticket agent worktree
  made` (its snapshot `document-agent/001-ticket.md`): it proposes on `ticket.md`, the edit waits in ask-first, and User's apply
  makes the agent's version.
- **What the closing walk stops short of.** The cut's walk adds an agent hook after the builder that says no and passes on the
  next version, a reviewer that fixes its own findings, and Approve the code with a bring-up. Options: record every flow stage they
  need on the landed constitution in this package; walk the part the recorded flow holds and leave the rest named. Built: the
  second. The walk reaches the landing through the build, the Build gates, a review round that changed nothing and User's Approve
  the code. Why: an agent hook's instructions are a board document, so a setup that proposes one commits a second file at Apply
  and every stage after it differs, and its snapshot (`sessions/<job>/code`), the reviewer's own commit and the bring-up's merge
  of a moved main line are each stages of their own on the landed constitution; the bring-up is held on the main line's first tip
  by the frozen route's two `code bring-up` variants. Each is a line in `lines/9-N-unowned.md`.
- **The closing twin.** Options: the whole walk on the real Talos; the part a real child can play. Built: the setup to version 1 on
  the closing pipeline and the spec's agent live in its snapshot of the landed constitution. Why: the fake session on the real
  Talos runs no forge verb under its job, so it cannot propose, call ready or hand over; as the board setup's twin stops at the
  builder's launch.
- **Renaming a frozen variant.** The two `merge update` variants are named for a retired verb. Options: edit the base; an
  amendment entry of its own. Built: the entry `variant name` in `FrozenRouteTable.ts`, applied in order with the others, so the
  base stays as taken and every amendment before it still names the old name. Why: the plan forbids editing the base; a rename
  changes no point, call, status or record.
- **A signed commit's author.** 9.I asked for the author of a signed commit read under `log.showSignature`. Options: sign a commit
  in the recording, which needs a gpg key on the recording machine; record the call where the repository sets
  `log.showSignature true` on an unsigned commit. Built: the second, in `RecordedGitAnswers.integration.spec.ts` and
  `CommitAuthorship.integration.spec.ts`. Why: a recording no machine without a key can take is not one any machine retakes;
  `--no-show-signature` is the argument under test either way. Replaced in 9.N's code review: see "The author of a signed commit
  under `log.showSignature`" below.
- **The cases of the cut's list no spec holds** (9.N's review). The cut asks each case of 9.N's list to be a spec or a recorded
  reason why it cannot be. Options: record every flow they need in this package; record why each is left. Built: the second, each
  case in `lines/9-N-unowned.md` with the flow it lacks. Why: each needs recorded flow stages on a repository state no recorded flow
  holds, and no package after 9.N in the stage takes a recording (9.A takes none, 9.C retakes Gaia's and the install recording):
  - an agent hook (said no, then passed on the next version; "May change the code"; the worktree hook; its environment): a setup or
    update that commits `forge/agents/hook-1.md` on the main line, the snapshot `sessions/<job>/code` with its reset, clean and
    Customs calls, and a fake session that reports a hook's verdict. Its logic is held by `HookRuns.spec.ts`,
    `AgentHookSessions.spec.ts` and `HookCommitGates.spec.ts`;
  - after-the-merge hooks on a track board: a track branch, which no recorded flow stage holds;
  - the approval of the code's cases (a person's commit accepted, three reviews with one asked again, `resolvedFiles`, a
    bring-up's launch in the crash matrix, 5.I's four crash tests, the landing after a new sign-off where the main line moved): a
    commit by another author, further review rounds, a conflict resolved on the landed constitution, and the main line moved after
    a sign-off, each a stage of its own; the frozen route's `code bring-up` variants hold the bring-up end to end on the main
    line's first tip;
  - a constitution changed between a launch and its resume, and a main line moved before or during Apply: a second commit of the
    constitution, and the main line moved while the setup's Apply worktree stands; the Airlock's "moved main gets a fresh job" spec
    and the unit specs of 6.G hold them;
  - the [179] draft holding a model for a fixed agent: no draft reaches the launch of the product owner, the pipeline agent or the
    Assistant (`stage-6-leftovers.md` item 22), so the case needs a stored record planted by hand and a launch read from it, not a
    recorded flow;
  - 9.J's second ticket under version 2 while the first builds: a second ticket branch beside the first; its crash case: a
    `gating` ticket in `CrashMatrix.spec.ts` whose version 1 gates run on recorded Talos stages, held by 9.J's own specs.
- **Recorded answers no spec plays** (9.N's review). `checkout --quiet --detach <commit>` was recorded though no code makes it, and the
  scenarios `INSTRUCTION_EDIT_IN_THE_MERGE` (which lost its V11 case) and `COMMIT_WORKTREE_REMOVED` were recorded though no spec
  enters them. Options: give each a case; drop them. Built: dropped, and the recording retaken. Why: no code asks the first, and the
  Customs checks the two scenarios served read the same calls in `MAIN_INSTRUCTION_FILE_MERGED` and `COMMIT_WORKTREE_COMMITTED_IN`.
  The authorship's two shapes and the code change's four are made by code (`CommitAuthorship.ts`, `CodeApprovalGitReads.ts`) but
  played by no spec yet: their consumers' specs are not 9.N's (`lines/9-N-unowned.md` item 11).
- **The author of a signed commit under `log.showSignature`** (9.N's code review). The recorded shape and the boundary case read an
  unsigned commit, for which git prints no signature line with or without `--no-show-signature`, so neither held the flag. Options:
  record a signed commit's answer; prove the flag in the boundary's own spec and drop the shape. Built: the second, with a commit
  that carries a signature header and a planted `gpg.program` that prints one gpg line, and the git recording retaken. Why: the
  flag makes the answer the same as the unsigned commit's, so a recorded answer of it adds nothing a playing spec could tell apart.

## 9.G

- **The stored billing (9.G).** Options: keep reading the old applied `pipeline` for the forge settings' billing; drop the billing card;
  map only the billing out of `pipeline` into a fact of its own. Built: `pipeline.storedBilling` in Gaia's model and the page's contract,
  mapped from `pipeline.pipeline.billing` alone, which the forge settings' billing card reads; the update and advise modes' record
  billing is no longer read. Why: forge serves the board settings' billing only inside the old `pipeline`, and the card is the one way
  to fix a stored billing the agent does not offer; the narrow fact lets 9.E move its source without a page change
  (`lines/9-G-to-9-E.md` item 2).
- **Where the forge's settings open (9.G).** Options: reachable only from a notice's fix; an item of view mode's "More for this
  pipeline". Built: the item, last in the menu. Why: the live flow's footer was the settings' only standing entry, and the design says
  the billing "can be changed later in the forge's settings"; 9.D judges its place (`lines/9-G-to-9-D.md` item 1).
- **A record of a retired mode (9.G).** Options: draw nothing for it; pass it over. Built: passed over: a board shows its applied version
  in view or edit mode, else the setup's welcome. Why: forge refuses the update and advise modes and sends no such record since 8.A.
- **The welcome of a board with no applied version (9.G).** Options: read the old pipeline file's verdict for the banner; read the
  record's applied version. Built: the record's: no applied version shows the welcome with no banner, whatever the old file holds, and an
  applied version that cannot be read shows its reason. Why: the cut's "Done when", and the record is the pipeline since stage 1.
- **The readers of the old applied pipeline outside the old view (9.G).** Options: keep `applied` for them; move them to the record.
  Built: the board's tabs and the proto-track offer read whether the applied version reads; the merge queue's order text reads Approve the
  code's approver of the applied version, else the forge's default approval, as forge's `mergeApprovalIsOn` does; Flint's Apply occasion
  reads the applied version's number. Why: each asks what forge itself reads from the record.
- **`choices` and `hookOf` stay (9.G).** Options: remove them as the cut lists; keep them. Built: kept. Why: edit mode's step dialog
  reads `pipeline.choices` (`edit/DraftEditing.tsx`), and `HookPointNameUtil.hookOf` has seven readers outside the old view; the cut's
  premise for each no longer holds.
- **The change list (9.G).** Options: keep `apply/ChangeList.tsx` for 9.D; remove it and cut `ChangeListModel.ts` to the one draft's
  rows. Built: removed and cut. Why: `ChangeList.tsx` drew only the old flow's change rows, whose document 9.G removes; the one draft's
  change has its own rows, which `draftChangeRowNamesOf` words for 9.D.
- **The parts only the old view read (9.G).** Options: remove the named files only; remove with them every part no remaining screen
  reads. Built: every such part: the panel model's strip, composer tag, session and flow-node questions; the agent choice's start of a
  setup with an agent and its held program choice; the tool list's draft target; the pipeline agent's meter; the old view's 82
  stylesheet classes and its glyphs but the research fold's chevron. Why: the cut removes "everything only it reads", and a part with no
  reader is a stale fact.
- **The profile log (9.G).** Options: remove the follower, the client and the stream route with the old gate dialog; keep them. Built:
  kept, still provided by `PipelineView.tsx`. Why: the route is Gaia's server's and 9.E's, and the new gates panel or gate dialogs may
  show the log again (`lines/9-G-to-9-D.md` item 2).
- **The shared page files' split (9.G).** Options: move the pipeline's view and edit artboards and the board documents' alone; move the
  setup's painters too. Built: the setup's painters (`setupScreenMarkupOf`, `setupScreenDocumentOf`) move into
  `page/testing/PipelineArtboards.tsx` with the pipeline's and the board documents', and the visual cases of all three into
  `page/PipelineScreens.visual.spec.ts`; the two specs' common reads (a colour in an inline style, the elements a label names) are
  hoisted into `page/testing/ScreenMarkupChecks.ts`. Why: so 9.D's pass of the setup touches no file of 9.M's.

## 9.E

- **Where the board's settings go (9.E).** Options: serve the stored billing and the Assistant's switch beside the agent; in a document
  of their own. Built: a top-level `boardSettings` (`{ billing, assistantIsOn }`, `BoardSettingsDocument`) on the board document, from
  which Gaia maps `pipeline.storedBilling` and `assistantIsOn` unchanged. Why: they are the board's settings forge stores beside the
  record, not facts of the agent, and the page keeps its names (`lines/9-G-to-9-E.md` item 2).
- **The step dialog's choices (9.E).** Options: keep `pipelineChoices` in the contract; derive the choices in Gaia from the contract's
  vocabulary. Built: `AGENT_MODELS` added to the contract's `BoardVocabulary.ts` beside `AGENT_EFFORTS`, held by the parity spec, and
  Gaia's `pipeline.choices` built from both. Why: the choices were never a fact of the board, only the values forge reads.
- **The setup record's annotations and roles (9.E).** Options: keep `annotations` and `readByRoles`; remove them with the draft.
  Built: removed. Why: no page reader was left after 9.G, and they described the removed setup draft.
- **The setup summary's counts (9.E).** Built: counted from the setup's draft definition (its placed gates per phase). Why: the old draft
  pipeline they were counted from is gone, and the setup's draft is the pipeline the setup will apply.
- **The setup file's format (9.E).** Options: raise the setup record's format for `board-document-on-main`; raise the draft's too.
  Built: the setup record's format 7, a record of format 6 set up again; the draft's format unchanged. Why: the cut raises the setup
  file once; the draft only gains a value of a reason a commit was refused, which an older draft never holds.
- **The minimum supported (9.E).** Options: keep forge's 7.0 and Gaia's 4.16; raise both. Built: forge 7.8 with minimum 7.8, Gaia 4.21
  with minimum 4.21. Why: the cut keeps no retired document or kind for an older client, and a page of 4.20 would send kinds forge no
  longer takes; forge 7's removals raise only its minor, as its major was never released with them.
- **The kinds forge keeps but Gaia does not send (9.E).** `pipeline-check`, `gate-profile-start` and `gate-profile-stop` stay in the
  contract, served by forge and relayed by its CLI; Gaia's page contract drops them since no page code sends them
  (`lines/9-G-to-9-E.md` item 3). Gaia's offered vocabulary still names them, as forge offers them.
- **The internals the removed kinds leave (9.E).** Options: remove them here; hand them to 9.A. Built: handed to 9.A
  (`lines/9-E-to-9-A.md`): the unraised refusal codes, `TicketDocuments.ts`'s unread moves, the old file's reads, the log kinds and
  the internal `callBudget`. Why: the cut gives them to 9.A, and each sits in a domain file 9.E changes nowhere else.
- **9.J's three readings of the applied version (9.E).** Options: move `reviewIsSetFor`, `gateRunStampOf` and `gateWritablePaths` to
  the ticket's version here; hand them on. Built: items 1 and 5 taken (`redResumesAllowedOf` and the bring-up's gates); items 2 to 4
  handed to 9.A. Why: each moves several readers in the domain together, outside the contract and mappers this package owns.
- **The documents event (9.E).** Built: kept, with its fingerprints and Gaia's stream part (`lines/9-O-to-9-E.md` item 1). Why: the
  open editor reads a ticket's artifacts again on it.
- **A refused hook edit's place (9.E).** Built: no new case; `HephaestusRoutes.pipelineRecord.spec.ts` already holds a save and a move
  of a hook refused `delivery-still-read` at the hook's row and field (`lines/9-I-to-9-E.md` item 3).
- **The recording's refused approval (9.E).** Options: keep asking for a document's approval while its agent's question is open;
  record what a sign-off answers there. Built: the ticket documents recording sends `ticket-sign-off` of the spec, which forge refuses
  `no-approval-waits` while the agent still writes it. Why: the approval kind is gone, and no other command reaches
  `document-has-open-questions`.
- **A record changed by hand in the ticket artifacts recording (9.E).** Built: the recording writes a record of format 2 with nothing
  in it, read as damaged. Why: 9.H raised `meta.json` to format 2, so the old text of format 1 now reads as an older format, not as a
  record changed by hand.

## 9.A

- **The specs' pipelines (9.A).** Options: keep a test-only shape that maps to a definition, as the old record did; build each spec's
  pipeline from the definition. Built: from the definition, in `src/testing/PipelineRecordsOfDefinition.ts`: forge's default definition
  changed in place (`definitionWith`), gates and prepare steps by id (`exampleGateOf`, `examplePrepareStepOf`) placed per phase
  (`definitionWithGates`), the switches named as the definition names them (`switchedDefinitionOf`), and the board settings beside it.
  Where a spec compares what a gate run executes, it reads the run shape (`runShapeOf`, `appliedRunShapeOf`). Why: the old shape's
  names, phases by name and approvals map were the record the stage removes; a second mapping of it in the tests would keep it alive.
- **A definition's run shape (9.A).** Built: `GateRunShapeUtil` (`runNamesOf`, `runGatesOf`, `runPrepareStepsOf`) holds what
  `PipelineFromDefinitionUtil` held for the gate run: each gate and prepare step under its run name. `PipelineGate`, `PipelineStep` and
  `PipelinePhaseOrders` stay, as the gate run's manifest and the `gate` verbs' output keep them. Why: they are the run's shape, not the
  record's.
- **What the `gate` verbs print (9.A).** Options: keep the old record's document; print the definition; print the run shape with the
  switches and the board settings. Built: `AppliedPipelineDocumentUtil` prints `prepare`, `gates`, `phases` (the placed gates by run
  name), `review` and `airlock` while the review phase is on, all four `approvals`, `ticketWriting`, the board settings and `assistant`
  as a boolean; the format version, `constitution` and `agents` are gone. `contentHash` covers the definition (its canonical form) and
  the board settings but billing. The API's answer to a `gate` command carries the same `pipeline`. Why: every reader of the old keys is
  gone, and the hashes keep their meaning: a change moves `contentHash`, a phase's gates move its phase hash.
- **The served old lists (9.A).** Options: remove `defaultInstructionsOfRole`, `defaultDocumentsOfRole` and `fixedDocumentsOfRole` from
  the contract's limits with Gaia's mirrors; keep serving them. Built: kept, as fixed figures in `BoardReadingMappingUtil.ts` typed by
  the contract; forge's model holds none of them (`InstructionEntry`, `DEFAULT_INSTRUCTIONS_OF_ROLE`, `DEFAULT_DOCUMENTS_OF_ROLE`,
  `FIXED_DOCUMENTS_OF_ROLE` and `DocumentReadingRule` are gone, and the builder always reads the plan). Why: the contract is 9.E's and is
  closed, and Gaia's `PipelineFixture.ts`, 9.D's while 9.A runs, names the limits; the contract's drop goes as a line
  (`lines/9-A-unowned.md`).
- **`out-of-date` (9.A).** Built: `plan-out-of-date` is gone from the readiness gaps; the document standing `out-of-date` stays in
  forge's `DocumentStanding`, judged by nothing. Why: the parity spec holds forge's standing equal to the contract's
  `DOCUMENT_STANDINGS`, and Gaia's `TicketOverviewModel.ts` (9.M's while 9.A runs) words it; its removal goes as a line with the
  contract's.
- **The ticket state's `commit` (9.A).** Options: raise the state's format, so a state that holds it is refused and set up again;
  leave it unknown, so such a state reads malformed; read it past. Built: the format stays 1, `commit` is a retired key a read passes
  over and the next write leaves out; nothing writes it, the landing included. `ticket abandon --commit` and `ticket deliver --by-hand
  --commit` stay, as they record a `by-hand` end in the ticket's record; `reopen --commit` and `status --commit` are refused as unknown
  options. Why: a board of abandoned or hand-delivered tickets would lose every such ticket to a malformed read, and the two options
  still record the commit where it is read now.
- **The retired sources file (9.A).** Built: no Apply removes `constitution-sources.json` any more, and nothing names its path. Why:
  no stored format holds it; a file an older build left is never read.
- **The refusals nothing raises (9.A).** Built: `assistant-`, `agent-`, `tools-` and `reach-without-pipeline`, the `BoardRefusal`
  `constitution-moved`, `command-replaced`, `setup-mode-retired`, `effect-readings-gone`, `pipeline-draft-invalid` and the role reason
  `tools-set-by-user-only` removed, and the pipeline problems only the old file raised; `approval-move-not-offered` kept as the guard it
  is. Why: `refusals.md` marked `pipeline-draft-invalid` and `tools-set-by-user-only` as staying until the retired refusals go.
- **A ticket's review switch and gate stamp (9.A).** Built: `Board.reviewIsSetFor` and its readers (the hook points, the Playbook per
  ticket, the Airlock's green sweep and landing, the forecast) read the ticket's own version, and `gateRunStampOf(ticketId, phase)`
  stamps from it; `gateWritablePaths` had no reader and is gone. Why: 9.J's reading of the version a ticket was filed under, so a
  bring-up's next gate step and its gate run name the same phase.
- **The job's call budget (9.A).** Built: `BuildJobSessions.boundTurnsOf` and `attemptBoundTurnsOf`; `DISPATCH_PROTOCOL`'s call budgets
  are gone. The Assistant's `ASSISTANT_TURN_CALL_BUDGET` and its brief's `{{callBudget}}` stay. Why: a step's agent is bound in turns,
  while the Assistant's limit is of calls in one turn.
- **`TicketDocuments.approve` (9.A).** Options: remove the move and rewrite its cases on the sign-off at an approval; keep it.
  Built: kept, handed on (`lines/9-A-unowned.md`). Why: its specs hold the person's approval guards (a moved version, the review off,
  an unnumbered Acceptance, open questions, the draft readied when both are approved), which run through `signOffAtApproval` now and
  need the approval's wait set up to move; a removal that drops those cases is not one this package may make.
- **`TicketDocumentKind` (9.A).** Built: kept. Why: 121 places read it beside the file's name, and it is the document's kind, not an
  old list.

## 9.D

- **How "Help" in the brand bar reaches the help panel (9.D).** Options: the bar dispatches a window event the panel listens to; a
  channel in `page/shared/` provided by `GaiaApp`, the board view asking through it and telling it whether the panel is open; the panel
  state lifted into the shell. Built: the channel (`page/shared/HelpPanelChannel.ts`), with `GaiaShell` drawing "Help" from its route
  (a forge's Pipeline tab, or a forge whose setup shows in place) and from a `helpPanel` prop `GaiaApp` hands it. Why: the board may not
  reach the shell nor the shell the board, `GaiaShell` stays free of hooks for its unfolded specs, and `aria-expanded` needs the panel's
  state back; a painted screen, which hands no `helpPanel`, draws "Help" closed.
- **"Help" as a library button with no `aria-keyshortcuts` (9.D).** Options: add a key-shortcut prop to the library's `Button`; draw a
  raw button of Gaia's own; the library's button without it. Built: the library's button, `aria-expanded` set, listed as a deviation;
  the prop is a line for the library's next owner. Why: 9.D owns only the library's `Menu`, and a raw button would leave the library's look.
- **How a menu leaves a dialog's scrolling body (9.D).** Options: a menu in a portal; `position: fixed` from the trigger's box; the top
  layer through the popover API with a fixed place from the trigger's box. Built: the top layer (`overlays`), placed on open and on every
  scroll and resize; the list control's, the Delivers expectation's and "Add a gate"'s menus overlay. Why: the dialog is itself in the top
  layer and may carry a transform, which a fixed box inside it would follow; a popover after it stands over it. A server render shows no
  top layer, so a painted screen draws such a menu where it sits in the flow, over the dialog's foot.
- **The Ticket step's model and effort (9.D).** Options: send them from its step dialog; keep them as text. Built: kept as text, the
  deviation "Opus · high" stands. Why: forge refuses `model` and `effort` on `save-agent-step` for `ticket`
  (`PipelineDefinitionEditUtil.savedAgentStep`, `draft-edit-field-not-of-its-step`), and 6.G launches the Ticket agent with the stored pair.
- **The small painted points of 4.G (9.D).** PD3's file-name help and "?" of Reads are drawn closed, as the specification draws PD3
  ("'?' of Reads, closed"); "May change the code" shows no hint while off, as the specification words only the disabled and the on
  state; the bound's stepper now stands at its own width with its unit beside it, "turns", "turns until it first delivers" (Spec, Ticket,
  Plan), "minute" or "minutes".
- **A prepare step that could not run (9.D).** Options: no word; the failed count beside the typical time; a line when its newest run
  could not run. Built: "Typical time:" from `prepareStepStatistics` and the line "Could not run last time" when the newest step run's
  ending is `cannot-run`. Why: the specification draws only "Typical time:", and a step that could not run is never red, so it reads as
  its own line rather than as a count.
- **The commit no version made in the Board artifacts panel (9.D).** Built: "committed outside a version by <author>", git's author
  name; no time, as "applied by you with version 3" carries none. The earlier versions' menu of a board document's editor is 9.M's file;
  its author and time go to 9.P as a line.
- **An Apply refused at once (9.D).** Options: "Not applied: " before forge's sentence; forge's sentence alone. Built: forge's sentence
  alone, which already says "was not applied"; a commit refused later keeps "Not applied:" before Gaia's words of its reason. SU6c is
  painted from that sentence through the painted screen's `applyRefusal`.
- **The one draft's change list (9.D).** Options: draw it; remove it. Built: removed `apply/ChangeListModel.ts` and its spec. Why: the
  specification draws no change list (the footer counts the changes, PE7 and PV6 name the count), and nothing read the rows' names.
- **A hook's "Work done by" in Details (9.D).** Built: kept "Script". Why: the specification's Words table and PV1 read "Script" in
  Details, and decision 163 renamed only the runner cards; not a deviation.
- **The profile log's follower (9.D).** Options: draw a benchmark's log in the Gates panel or a gate dialog; drop the follower. Built:
  no screen draws it, as the specification asks for none; the follower's chain (the board's services, the shell's hand-over, the
  view's prop and context, the stream client and Gaia's profile stream route) is left for removal in `lines/9-D-unowned.md`, since the
  shell and the server are not 9.D's files.
- **The brand bar's files for "Help" (9.D).** Options: hand `page/components/BrandBar.tsx`, its spec and `page/styles/gaia.css` to
  their owner as lines; take them. Built: taken, with "Help" drawn there. Why: no package of stage 9 owns them, and the cut's "Help in
  Gaia's top bar" cannot be built without the bar that draws it; the change adds a button and its glyph and moves nothing else.
- **The page files changed only to compile (9.D, `stage-6-leftovers.md` item 25).** Of that list, `ChangeListModel.spec.ts`,
  `GateDialogModel.spec.ts` and `GatesAreaModel.spec.ts` are gone; `PipelineFixture.ts` and `view/ViewModeModel.spec.ts` are 9.D's and
  stand as the merges left them; `BoardStateFixture.ts`, `CodeApprovalModel.spec.ts` and the ticket's specs are 9.M's.
- **A prepare step before any run (9.D).** Options: draw "Benchmark time:" from a gate's benchmark; draw nothing. Built: nothing, listed
  as a deviation. Why: forge's benchmark profiles gates only and records no time of the prepare steps it runs for them.
- **The draft's change rows (9.D).** With `ChangeListModel.ts` removed no screen reads `draft.changes`; the page contract's part and
  forge's serving of them go to 9.P as `lines/9-D-to-9-P.md` item 3, with forge's side named for 9.A.
- **"Help" where no view offers the panel (9.D).** A dormant forge, or one whose repository is missing, mounts no board on its Pipeline
  tab. Built: with a channel the bar shows "Help" on a forge's route while a view follows the channel's asks
  (`HelpPanelChannel.panelIsOffered`), so it never stands where a press reaches nothing, and stands on `#forge/<id>`, whose board shows
  its stored tab, when that tab is the Pipeline tab; a painted screen hands no channel and draws it from its route.

## 9.C

- **The release's versions (9.C).** Options: keep forge 7.8, since no client reads a `gate` command's answer; raise the minor for
  9.A's change of that answer; fix the numbers as forge 8.0. Built: forge 7.9 with minimum supported 7.9, `forge-contracts` 7.9.0,
  `SUPPORTED_FORGE_VERSION` 7.9; Gaia stays 4.21 (minimum 4.21), the page contracts and every endpoint's version stay, and the
  registry gains no entry. Why: a changed answer to a command raises the version (`ForgeSystemVersions.ts`), forge 7 is a major not
  yet released, so the minor rises and no client of an earlier minor is kept (`hephaestus-api.md`, "A major not yet released"), as
  9.E did; the run releases nothing, so the release's renumbering waits for the release. Gaia changes no route or page contract.
- **The Talos protocol (9.C).** Built: `TALOS_PROTOCOL_VERSION` stays 2. Why: no file of the Talos code changed in the stage, and no
  line of 9.N names a changed message.
- **Which Gaia recordings are retaken (9.C).** Options: every recording; every forge recording. Built: every forge recording from
  this checkout's forge at install version 59 and one code version, the unversioned part of `hephaestus-fetch-versions` from a
  scratch clone of `202fd249b^`; not `forge-program`, whose subject is a forge from before versioned answers (install version 27),
  not the browser's (`browser-window-watch`, `launcher-programs`, which open visible windows), the macOS and Bun recordings, which
  no forge moves, nor `path-chooser` (a person answers it, the cut's reading). Why: the cut's goal is one forge code-version stamp
  on what a forge answers; a newer forge cannot stand for one that predates versioned answers.
- **A run on a recorded board (9.C).** Options: drive the Storefront board past a run; a second scratch forge with the fake agent
  that reports. Built: the second, Example Checkout, in the board recording: a gate forge runs alone, Approve the code on, two
  tickets built and reviewed to Approve the code (`board-at-code-approval`), one approved and delivered (`board-code-approved`), the
  other moved past by hand (`board-approval-moved-past`). Why: the Storefront's sessions keep working by design and report nothing;
  a hook's no, a hook's file, a run's versions and a bring-up's gates are left with the reason in `lines/9-C-unowned.md`.
- **The ticket state's retired `commit` in the installed text (9.C).** Built: the key leaves the optional keys and the landing's
  row, and one sentence says a stored `commit` is read past, a ticket's commits being in `meta.json`. Why: the board still reads
  such a file, so the reference names what happens to it.
- **The glossary's sentences 9.A made untrue (9.C).** `lines/9-B-unowned.md` item 1 proposed 9.A; 9.A left them. Built: 9.C, which
  took the glossary for 9.Q's line, rewrote the entries "pipeline" and "prepare step"; the "dispatch" row stays, as
  `DISPATCH_PROTOCOL` still exists.

## 9.M

- **The ticket form's hook points from the ticket's own lists (9.M).** Options: a hook in the form that reads the ticket's artifacts
  through `TicketArtifactsClient.ts`; the board document serving each ticket's pipeline. Built: the read, as a board service
  (`ticketArtifactsReader`) the shell hands to `TicketPipelineRead.ts`, read again whenever the ticket's status, hook point or approval
  changes; until it answers, when it fails and where the board has no reader, the form names its hooks from the applied version. Why:
  the contract already serves the ticket's own lists on the artifacts endpoint, and a view imports no other view's reads.
- **The artifact frame's navigation gap (9.M).** Options: close it by a message from the frame after the artifact is written; keep it
  and say so. Built: kept, named in `apps/gaia/docs/architecture.md`'s security review. Why: the page reads nothing of the frame's
  opaque origin, and anything the frame sends after the artifact is written the artifact can send too, so no message tells the two
  loads apart. The 2.H probe, run again in headless Chrome, shows the navigation's request made and the refused page's own requests
  not made, with two loads counted for a navigation made while the artifact is written and three for one made after.
- **"Open the ticket's folder" (9.M).** Checked: "Show the ticket's folder" folds the path out, as 2.H built and `pipeline.md` lists;
  Gaia still has no command that opens a folder.
- **The editor's gutter and the Flint habitats (9.M).** Checked: the gutter takes comments only where `onCommentLines` is given
  (Code shows numbers and signs elsewhere), and the setup's unused habitats are gone; nothing left to build.
- **The ticket form's state at a hook wait (9.M).** Options: head the form "Waiting on you" as the artifacts page does; keep forge's
  display state. Built: kept, handed to 9.P as a deviation. Why: the form's pill and card show forge's state of the ticket, and its
  "Hooks" block says where it waits.
- **The inbox over a side panel (9.M).** The inbox's holder stood at the side panels' z-index, so an open question panel covered the
  inbox it opened beside. Built: the holder stands above them.
- **TK1's previews (9.M).** `stage-5-leftovers.md` item 26: TK1 paints its previews folded, where the artboard shows
  `illustration-1.html` and `notes-risks.md` open. Checked: neither preview draws in a server render, the HTML one needing the artifact
  frame's handshake with Gaia's server and the markdown one reading the document's theme (`sandboxed-html/SandboxedHtmlFrame.tsx`, in no
  stage 9 package's row). Built: none; TK1 paints them folded, as `TicketApprovalFixture.ts` says, and "Preview" opens each in the page.
  Why: the painting lacks what the browser gives, not the screen; no deviation of the design.
- **Files outside 9.M's row (9.M).** The form's read of its ticket's lists needs a board service: `page/board/Board.tsx` and
  `page/board/@types/BoardServices.ts` give it. The by-eye pass also changed `page/board/testing/CodeApprovalFixture.ts` (the spec's
  sign-off, as the code approval's artboard lists it), added `page/board/testing/PaintedInbox.tsx` and, for `lines/9-L-to-9-M.md` item
  6, `page/board/utils/WaiverLabelUtil.ts`, and took `detail-panel/`'s `DetailPanel.tsx`, `DetailPanelModel.ts`, `TicketDetailModel.ts`
  and `TicketAnswersModel.ts` beside the three the row names. No stage 9 package owns these files; each serves an item of 9.M's entry.
- **A closed-off ticket's hook points (9.M, review).** The form read from the ticket's own lists drew an abandoned ticket's hook points,
  where the applied version's reading shows none. Built: none for a closed-off ticket, read or not.

## 9.P

- **The page contract's unread facts (9.P).** `lines/9-D-to-9-P.md` item 3 offered removing them from Gaia or handing the contract
  part to 9.C, which is merged. Built: removed from Gaia's model, the page's types, both map utils and the fixtures:
  `pipeline.agentDefaults`, `pipeline.gateCacheMarks` and the draft's `changes`; forge still serves them, so the shapes that check
  forge's documents keep them, and the specs now claim they are not carried. Why: no screen reads them and the specification draws
  none; the page and the server ship together, so no page contract version changes. Forge's side of serving them stays 9.A's
  (`stage-8-leftovers.md` item 16).
- **PV8's "Help" (9.P).** Options: hand `GaiaShell` a help panel offered on every painted screen; only on a screen painted with its
  panel open. Built: the latter, so every other screen still draws "Help" from its route, and `PipelineScreens.visual.spec.ts`
  claims only PV8 says `aria-expanded="true"`. The open panel lies over the bar's "Help" at 1440 px, as the panel lies over the page's
  right edge (a listed deviation).

## Leftovers

### L-A

- **What "held" means at Approve the code (L-A, items 1 and 2 of `stage-9-leftovers.md`).** Options: any hold of the ticket (its
  `hold`, a decision, an incident); the hold of decision 182 alone, a record that cannot be used or reached. Built: decision 182's,
  as `ApprovalSignOffs.signOff` already refuses a held ticket's sign-off (`ticket-record-unusable`). `code approve`,
  `code review-as-it-is`, `code bring-up` and `code bring-up-abandon` are refused alike and not offered (review L-A-D1); the Playbook passes over it for
  `start-code-review` and `launch-bring-up`; `AirlockClaims.mergeCandidatesOf` leaves it out with merge approval on or off, its
  `mergeQueued` kept. A bring-up still waits for any hold, as before. Why: the leftover names the record hold, and a ticket with
  another hold still has a usable record, so nothing about it needs refusing. The held ticket stays in `waitingForMerge`, which lists
  the queued tickets that are no candidates: it is queued and waits, and decision 182's own list of what waits on User says why.
  User's move by hand past Approve the code stays taken for it (review L-A-D2): it writes nothing to `meta.json`, and the ticket
  it moves is still no candidate while held, so it lands only once its record reads again.
- **The one control at Approve the code (L-A, `lines/5-G-to-5-B.md` item 15, decision 80).** Built: `code approve` signs off, in its
  one change, each file of Approve the code's "You must sign off" still open at its current version, then the code; a file signed by
  itself before stays as signed; `code-approval-files-not-signed-off` is gone. Why: the screen draws "the one control that approves",
  and no agent changes a file of that list while the ticket waits at Approve the code, so the current version is the one on screen.
  Gaia's second button, "Sign off all files", is `lines/L-A-to-L-G.md` item 1.
- **User's run at a hook done by User (L-A, item 2).** Built: `Board.startPersonRunsAtSignOffHooks` starts a run only where the hook
  point holds handed-over code and is not after the merge, so after the build, the review and Approve the code; a regate, which
  hands the code over by its tree alone, starts it at no commit (review L-A-C1). Why: the note review's reading 10; before the
  build there is no code to start at, and after the merge the code is on the main line.
- **`TicketDocuments.approve` (L-A, item 7).** Options: wire it to a control; remove it. Built: removed, with
  `document-review-is-off` and the hook point action `approve-document`; `document-version-moved` stays for saves, comments and
  questions. Why: the specification draws a document's approval as its sign-off at the approval (TK1's "Sign off" and "Sign off
  all", decision 80), which `Board.signOffAtApproval` already makes, approving the document once its approval passes
  (`approveOnceTheApprovalPassed`); a second path would be a second control with its own refusals. Its specs now approve through that
  sign-off, after the agent's ready.
- **`lines/L-B-to-L-A.md` (L-A).** Built as written: User's discard of the held write beside a board document logs
  `pipeline-document-edit-discarded` on the job, naming the document, and the agent's held write answers its
  `pipeline-document-edit-held` record in the command's result. No other reading was needed.

### L-B

- **A Compact after a Clear (L-B, item 5).** The agent after User's Compact is given the messages delivered after the launch
  base of the first agent launched since User's newest Clear, and the proposals of the agents since that Clear. Where that
  first agent's launch file cannot be read, its successor is given the proposals and no message, rather than a message from
  before the Clear, which User's Clear took away.
- **A held write beside a board document is logged (L-B, item 9).** Options: log nothing, as 8.A read it; log the hold and the
  discard. Built: `pipeline-document-edit-held` on the job, naming the document as a command names it, logged by
  `PipelineDraftMoves` for each held write, a later one replacing it logging again. Why: the audit trail wants every write of a
  board document and its fate, and an apply already logs `pipeline-draft-changed`. The discard's record needs a move of
  `Board.ts`, L-A's file this round: `lines/L-B-to-L-A.md`.
- **The files the editing agent of a hook's file reads (L-B, item 6).** It reads what the hook that made the file named, its
  Context for an agent hook and its Reads for a script hook, from the version its ticket's wait entered with, the wait at a
  later hook point too while that version still holds the hook. Once the ticket waits at no hook point, or its wait's
  version holds no such hook, the agent reads no row's files, rather than a hook of a later version that did not make the
  file.

### L-C

- **Customs' gate catalogue (L-C, `stage-9-leftovers.md` item 8, `lines/9-J-unowned.md` item 5).** Options: the applied
  version's gates, as before; the ticket's version's; the union of the two. Built: the union
  (`TicketGatePipelines.guardedGatesOfJobOnBoard`), read by `BuildJobCustoms.ts` and `AgentHookSessions.ts`, a gate the
  two versions hold alike named once. Why: the applied version's gates judge every later ticket at the Airlock, so a
  worker may not change their definition; the ticket's version's gates judge this worker's own work, so one a later
  version removed must stay guarded while a ticket still runs it. Fail closed: guarding more files refuses more, never
  less.
- **The line environment and the search path (L-C, `lines/9-J-unowned.md` item 6).** Options: the applied version's
  steps, as before; the ticket's version's; the union. Built: the ticket's version's
  (`TicketGatePipelines.toolNamingStepsOfJobOnBoard`), for an agent's search path (`AgentChildLaunch.ts`) and a script
  hook's line environment (`DrivePass.ts`). Why: the job's gate and prepare lines (`JobLines.ts`) and its worker's
  toolchain (`LaunchProfile.ts`) already read the ticket's version, and the agent is told to run that version's gates;
  the union would hand a worker tools no gate of its own names. A list of tools the board settings keep is the
  applied one either way.
- **A bring-up's run with no manifest (L-C, `lines/9-J-unowned.md` item 7).** Built: `BringUps.settleGate`'s fallback
  reads the phase from the ticket's version (`BringUps.judgedPhaseOf`), as `gatePhaseOf` reads it for the run itself.
  Why: the two readings of one run's phase must agree.
- **`passUntilLanded`'s copy (L-C, `lines/9-J-unowned.md` item 9).** Options: remove the drive's own; give the drive a
  hook before its passes. Built: the hook, `beforeEachDrivePass` in `BuildJobDriveSettings`, which
  `HephaestusBuildJob.spec.ts` hands its ticket filing, so the spec uses the drive's `drivePassPlaying` and
  `passUntilLanded` and keeps no copy of either. Why: one landing loop, and a later spec that files late needs no copy.
- **A job's gate step run names its gate's id (L-C, `stage-9-leftovers.md` item 10, `lines/9-A-unowned.md` item 3).**
  Built: the gate run manifest's format 2, each gate with its `gateId` (`GateRunGate`, from
  `AppliedPipelineUtil.identifiedGatesOfPhase`), and the step verdict's format 2, whose gate step run names its
  `gateId` and whose prepare step run names none; a file of format 1 is refused, not migrated, as before 1.0, so a job
  mid-run at the upgrade opens `system-file-unreadable` on its manifest or verdict. The gate's id reaches the
  `pipeline-step-ran` record, so a run of a ticket on an earlier version names its own gate where a later version gave
  the run name to another. Not taken: an Airlock's merged tree run still carries only the run name, which `TrackerChanges.recordPipelineStepsRan` maps by the newest version that gave it; their gates come from
  `AppliedPipelineUtil.gatesOfPhase` through `GateRun.runPipeline`, whose request this change leaves as it is. The `gate`
  command's answer keeps its gates without ids, so no contract changes.

### L-D

- **Which of the board's limits are the old lists (L-D, items 11 and 12).** Options: remove every default of `limits`; remove only
  the retired pipeline file's figures. Built: the latter, `defaultInstructionsOfRole`, `defaultDocumentsOfRole` and
  `fixedDocumentsOfRole` with `InstructionEntryDocument`, `DocumentReadingRule` and the standing `out-of-date`; `defaultAgentPairOfRole`,
  `defaultApprovals` and `defaultTicketWritingRoute` stay. Why: forge still applies the three that stay where no version is applied
  (`LaunchSettings`, `AppliedPipelineUtil`) and the merge queue reads `defaultApprovals`; the three removed name nothing forge reads.
- **The shape of a recorded commit on the board document (L-D, item 3).** Options: the code change's `CommitMakerDocument`; every
  `commit-recorded` entry as the record holds it. Built: the latter, `recordedCommits` on every ticket, each entry's moment, maker with
  its round and job, commit, what returned the work and time, a person's run naming its approval, a move by hand its move; no run
  identity, which is forge's own key. Empty for a record that cannot be used. Why: the item asks for the entries where Gaia draws a
  ticket's runs, and a round's start and end are what a run's drawing needs; the code change's maker answers a different question,
  who made a commit of the branch.
- **Gaia and the recorded commits (L-D, item 3).** Options: map them into Gaia's model and the page now; pass them over. Built: the
  server's shape names `recordedCommits` as passed over. Why: no screen draws them yet, and 9.P removed the page's unread facts for the
  same reason; the screen that draws them adds the mapping with its page contract.
- **The unversioned forge of `hephaestus-fetch-versions` (L-D).** The recording was retaken from a detached worktree at `9dd3ee295`,
  the last commit before forge served `/api/versions` (install version 28), since an earlier one's `init` takes no `--json`.

### L-F

- **The profile stream's removal and Gaia's version (L-F, item 18).** Options: keep `forgeProfileStream` in the compatibility registry
  with a last version; drop it. Built: dropped, and Gaia raised to 4.22 with its minimum kept at 4.21, since no page of 4.21 ever opened
  the route (the follower reached no screen), so no client needs it. The forge client's `followProfileStream` and its recording stay:
  they read forge's own route, which forge still serves.
- **How "Open the ticket's folder" names its folder (L-F, item 21).** Options: the page posts the path it shows and Gaia compares it with
  the forge's; the route takes no body and Gaia opens the path the forge names for the ticket, read afresh. Built: the latter, at
  `POST forges/<trackerId>/tickets/<ticketId>/folder-opening`; a request cannot name another path at all, and no page contract is
  added. Gaia runs `open -a Finder .` in the folder, so the path is never an argument, and refuses a path that is relative, steps
  through `.` or `..`, or ends in a name with an extension, also once its links are followed, since macOS runs a package such as an `.app`
  folder instead of showing it.
  A folder that is gone or refused answers `not-found`; `open` failing answers `answer-failed`; the page then names the path under the
  alert so User can still find it.
- **The chevron on "Preview" (L-F, item 22).** A row of a ticket's artifacts whose file is HTML offers "Preview", which leads to the
  file's own page as "Open" does. Built: the same right chevron on both, since each leaves for another page; the approval's "Preview",
  which unfolds in place, has none.

### L-G

- **How the screens were compared (L-G, item 23).** Painted from the current code at 1440 px in both themes and set beside their
  artboards (the version 2 boards for the fleet, the spec editor's and the pipeline's for the editor, the questions board for the question
  panel); each fleet screen was also painted from the run's base, `feb77846d`, so the run's own changes were read apart. The run changed
  the fleet only by the decided tokens (the edged count pill, the graphite switch and checkbox) and the approval of the code's words.
  Evidence: `.claude/.evidence/leftovers-L-G/` (`side-by-side/`, `diff/`).
- **The painted B1 showed no question panel (L-G).** The panel was in the markup but never slid in, since a server render does not run
  the page's entry. Built: every screen document slides its side panels in, as the board parts' documents did.
- **What was built and what is argued (L-G).** Built: a path among an option's facts breaks rather than run past its card; a large
  option sets its "Recommended" beside its label, so its description and facts span the card, as the questions board draws it; the
  document head's primary keeps to the right edge where the head wraps (ED3, ED7). Argued in `pipeline.md`: the editor's chat at its
  foot, the proposal in Preview, the Questions view's whole cards, the panel as the library's side panel, the fleet as `screens.md` says.
  Not differences of the page: the painted Flint slot and mermaid diagram stay empty, since a server render draws neither.
- **The board clock's readers (L-G, `lines/L-S-to-L-F.md` item 1, taken since L-F had closed).** `BoardClock.ts` names the artifact
  frame's grace among its readers and says a timer may end a wait while `now` is only shown.

### L-H

- **Which figures item 25 redraws (L-H).** `lines/9-B-unowned.md` names four figures; two more drew what it names:
  `running-a-board/lane-versus-view.png` (a reviewed ticket waiting for its release) and `ticket-lifecycle/four-axes.png`
  (`pending`). Built: all six redrawn as SVG sources beside their PNGs and rendered through `render-diagrams.py`, which now takes a
  `<folder>/<name>` of `docs/figures/`; `ways-back.png`, rendered at another scale than its source, was rendered again.
  `architecture/DocumentFigures.spec.ts` holds the sources and alt texts free of the retired words, and each PNG at its source's size.
- **Where a draft ticket stands (L-H).** The redrawn status-to-lane figure follows Gaia's Kanban (`KanbanModel.ts`, `board-menu.md`
  "The Kanban without drafts"): `draft` and `ready-for-review` are on no lane, Tickets' In draft holds them, and a track's `reviewed`
  ticket sits in Done. The operations documents said the Ready lane held a Drafts and a Ready for review group; their sentences in
  `getting-started.md` and `running-a-board.md` now say In draft. Why: the figure and the text beside it must agree, and the code and
  Gaia's design agree with each other.
- **The queued ticket's pill (L-H).** The status-to-lane figure keeps "Reviewing, bar open until it lands" for a queued `in-review`
  ticket, as `running-a-board.md` says and the code does (a passing review leaves the status `in-review`, so `TicketMoves` closes no
  review bar). The glossary's "Careful" under Status words says such a badge reads Awaiting review; left as it is, since no item of
  this round names it. Recommendation: correct the glossary's note with the next change to the glossary.
- **What the research names (L-H).** `data-and-improvements.md` and `compounding-v2.html` are dated to a commit; the G3 sentence now
  says the hash is `PipelineDefinitionUtil.contentHashOf` today and keeps what was true at that commit. Their Sources lists still
  name other files that have moved since (`cli/OpenTrackerForWriting.ts`, `src/services/overseer/`, `src/lib/talos/EventLog.ts`
  among them); `architecture/ResearchCodeNames.spec.ts` holds only util names, so those wait for the research's next version.
- **The root README's Kanban panel (L-H).** `docs/images/forge-kanban.png` still paints a Drafts group in Ready from an older page; it
  draws no retired status, so item 25 does not reach it. Rendering it again needs the panel scripts' Chrome run in
  `.readme-graphics/`, and its board screens need a live mount; left for the next render of the panels.

### L-S

- **The artifact frame's navigation gap (L-S, item 20).** Options probed in headless Chrome: a fresh `srcdoc` frame (a navigation
  before its load leaves one load, the same ambiguity); a Navigation API listener that cancels it (the API fires no `navigate` event in
  an opaque origin); `pagehide` of the written document as a witness (its message never reaches the page); CSP `navigate-to` (never
  shipped). Built: a witness of the artifact's own trusted load, added by the frame script after it opens its document and before it
  writes the artifact, answering with a token the page draws for each frame; the page keeps the frame hidden until that answer and takes
  it down on a load after it, or on a second load that no answer follows within a grace time of one second. Why: no platform means stops
  a frame with scripts from navigating itself, so what can be closed is that no other document is ever taken for the artifact, nor
  shown before the artifact's load is witnessed (a page that accepts the policy, reached after it, shows until its own load ends, since
  the page cannot see it begin); the witness trails the load event by a message, so without a grace time a navigation before load
  would leave the frame hidden but unexplained. The navigation's request still leaves, as `apps/gaia/docs/architecture.md` says. `gaiaArtifactFrame` rises to 2; the page
  and the frame ship together, so Gaia's system version does not change.

### L-E

- **The six forge boundaries with no darwin recording (L-E, item 16).** Each was recorded with `bun run record <boundary>` in
  this checkout; none needs the real home, as each spec runs the built CLI or the setup script under a scratch home:
  `.platform-probes/`, `agent-progress.ts`, `setup.sh`, `setup.ts` and `src/shared/ToolRuntimeUtil.ts` record no answer (their
  specs assert the behaviour itself), so their recordings are stamps; `cli/testing/CliProcess.ts` records the five answers of the
  Hephaestus API's command and picture routes it plays. Options: leave the check listing a missing recording; hold that every
  boundary has its darwin recording. Built: the latter, in `RecordingStamps.spec.ts`, the rule in `.claude/rules/forge.md`. Why: the
  machine forge is built and released from is darwin, so a boundary built without its darwin recording is unfinished work that
  `verify` only listed, which is how these six stayed open through a stage; another OS is still listed, not failed.
- **Why a script hook on a scratch board never ran its line (L-E, item 13).** It did run: under the real Talos the line ran and
  ended at once, in milliseconds, and its record said so. The pass that launched it took its settled look after that end, so
  its settled fingerprint already held the line ended, and every later wake that is not forced, which the data folder's watch
  and the sweep give, skipped the pass as nothing had changed; forge's own end to end specs force every pass, so none saw it.
  Options: force the pass after every launch; leave the settled fingerprint unset when a line stands ended or paused that the
  pass did not see so before its hold. Built: the latter (`ScriptHookRuns.someLineMovedUnjudged`), held by a default spec on
  the recorded Talos stages and a real Talos case, both waking unforced. Why: no event of Talos reports a line's end, as an
  agent's result does, so the check names exactly the state the pass leaves undone; forcing every launch's next pass would
  rerun passes with nothing to do.
- **A script hook's findings and its standard error (L-E, item 13).** Talos keeps a line's standard error apart from its
  events, and a script hook runs with no shell to join the two, as a gate's line does; a script that failed on standard error
  said no with no findings. Options: run the command under a shell that joins them, which a script hook's command avoids by
  design and Windows has no such shell for; read Talos's standard error log beside the events. Built: the latter, standard
  error after standard output, the last 20 lines as before (`BoardChildren.standardErrorOf`). The order between the two
  streams is not kept.
- **The board recording's hook, red and bring-up (L-E, item 13).** Built on Example Checkout after its approved ticket landed:
  the pipeline gains a script hook after the build that reads a snapshot of the code, runs a script committed on the main
  line, delivers `smoke-report.md` and says no on standard output; a third ticket is halted by it (`board-hook-said-no`), its
  red is accepted (`board-red-accepted`) once User's own commit moved the main line past its branch, so it reaches Approve the
  code behind and stands choosing, and User's bring-up stands with its gates (`board-bringing-up`). The Checkout forge runs the
  fake agent that reports and keeps working, so a bring-up, which the reporting sessions do not play, stays at work. The ticket
  moved past by hand is not awaited to land: under merge approval it waits for User's merge, and a wait on the board's stream
  for it ran out the spec's bound. Not built: a hook's file and the run's version and commit on a ticket's artifacts
  (`hephaestus-fetch-ticket-artifacts`, `madeFrom` and the code change's `madeBy`), whose recording drives Example Atelier by
  hand and would need a run of its own; left for the next change of that recording.
- **Found, not fixed: a second ticket at Approve the code that never starts its review (L-E).** In two scratch runs, two
  tickets whose reds were accepted in the same second both reached Approve the code; the first started its review, the second
  stood `choosing` with its branch 0 commits behind for over three minutes, through the sweeps. A forced wake after each
  command did not change it, so the cause is not the settled fingerprint of the script hooks. Recommendation: a follow-up of
  forge's code approval reproduces it in `HephaestusDrivePass.approvals.spec.ts` with two tickets entering in one hold and
  reads `codeBranchReadingsOf` and `CodeApprovalMoves.reviewToStartOf` for the second; the board recording avoids it by letting
  one ticket at a time reach Approve the code.
- **The end to end's cases of item 14 (L-E).** Built on new recorded flow stages: `hook snapshot made` (a hook's snapshot of
  the builder's commit at `sessions/J2/code`, its launch reads, its removal), and the four `hook instructions` stages, a main
  line that holds `forge/agents/hook-1.md` from the start, so the update that adds the agent hook applies at once with no
  constitution commit, and the ticket's flow on it to the landing. Options for the agent hook's instructions: an Apply or update
  that commits them through the main line's Airlock, a second constitution commit flow; a main line that holds them already.
  Built: the latter. Why: the case is the hook's run, and a main line holding the file is a state a board reaches either way;
  the commit's own flow is the setup's, recorded already. `artifact-findings-send` runs on the Ticket step's agent's recorded
  snapshot, with no stage of its own. Left, each a flow of its own no stage holds yet: an agent hook's no passed on the next
  version (a second builder commit on the returned work), "May change the code" (the hook's commit in the ticket's worktree
  and its regate), a track branch, the approval of the code's further cases, the reviewer's own fix and a bring-up in the
  closing walk, item 6 and 9.J's second ticket and crash case.

### M-26

- **Why a second ticket at Approve the code never started its review (M-26, item 26).** A pass reads the branch of each ticket at
  Approve the code that no job holds before the Playbook runs; a ticket the same hold brought there, by leaving its hook point after an
  accepted red, had no reading, so no review started for it in that pass. The pass's settled fingerprint then held the board as it
  wrote it, and no wake after it that is not forced runs a pass, as neither the board nor a target tip changes; in L-E's probe the
  first ticket started only because the second's accept forced one more pass. A ticket that leaves a bring-up in a hold reaches
  Approve the code the same way; one the Airlock asks again does so in a hold of its own after the Playbook ran, read before
  the ask while it stood signed off (found by M-26's code review). Options: force every pass after a command; read the branches
  inside the hold and run the Playbook again; mark the next pass due when a ticket at Approve the code that no job holds was not read
  before the Playbook. Built: the last (`DrivePass.ts`, `codeApprovalAwaitsAPass`), and a hold of the Airlock that logs
  `code-asked-again` marks the next pass due too (`codeWasAskedAgainIn`), held by `DrivePass.codeApproval.spec.ts` on unforced
  wakes with three tickets, the merge order and a branch moved after its approval. Why: it names exactly the work the pass leaves undone, as the waiver answers'
  due pass does; a ticket read and left choosing, behind or held by its record [182], forces nothing, so the board still settles; a
  second Playbook run in one hold would apply other steps twice. Not built: User's own merge of the main line into a ticket's branch
  while it stands choosing behind is not in the fingerprint either, so its review starts only at the next pass that runs for another
  reason; "Review it as it is" starts it at once. Reading every such branch at each wake was left, as no decision asks for it.

### M-27

- **An Airlock's merged tree run names each gate by its id (M-27, `stage-9-leftovers.md` items 10 and 27,
  `lines/L-C-unowned.md` item 1).** Built: `GateRun.PipelineRunRequest` takes the gates with their ids (`GateRunGate`), so
  every step run `GateRun.runPipeline` makes for a gate names its `gateId`, and the merged tree gate outcome
  (`<data>/merge-gates/<hash>/outcome.json`) is format 2: a gate's step run names a gate id, a prepare step's names none.
  An outcome of format 1 is refused, not migrated, as before 1.0: it reads as unreadable, which is logged and is no outcome,
  so the gate runs again or the next start removes its folder; no ticket is held for it. Not changed: the `gate` command's
  run (`GateLineRun`) keeps its gates without ids, as a gate profile sets the id it ran itself, and
  `TrackerChanges.recordPipelineStepsRan` keeps naming a gate step run that carries no id by its run name. Why: after this
  change no run Hephaestus records is without an id, but the fallback is the domain's contract for a caller that has none,
  and removing it changes `PipelineStepRun` for every caller, which the item does not ask for.

### M-28

- **What a "live mount" of the README panels is (M-28, item 28).** The board screens mount Gaia's real page root over the
  panel scripts' own Example Storefront board in headless Chrome (`.readme-graphics/BoardScreenClient.tsx`); no forge runs and
  no home is read, so no scratch forge was needed. The render had broken silently: the panel board, painted and never
  type-checked, lacked an epic's `track` and `mergedToMainAt`, and the page threw before it painted. Built: the two fields, and
  `apps/gaia/architecture/ReadmePanelBoard.spec.ts`, which builds Gaia's Kanban model from that board, so a drift of the board's
  shape fails verification; Gaia's `turbo.json` reruns it when the root README or the panel scripts change.
- **The panels show today's board menus (M-28).** Kanban and Gantt now sit under the board's Progress menu, so the Progress
  panel shows the Gantt view and the README's alt texts and its "Each board in place" sentence say so. Every panel was
  rendered again, because Gaia's bar and menus changed on each; `flint.png` came out byte for byte the same.
- **Flint's stills for the README (M-28).** `ComposePanels.ts` read the stills from the checkout it ran in, so a worktree's render
  drew empty tiles; it now finds the main checkout through git. The stills were captured again (the set of 2026-11-16 kept
  beside them as `root-readme-2026-11-16`), since Flint changed after them; the panel did not change.

### M-E

- **A hook alone at its point that hands a file over and says yes crashed the pass (M-E, found taking item 13's recording).** A
  hook's hand-over skipped the step check a step's hand-over makes, so it never noted where its file stood when queued; the run's
  yes then moved the ticket past the hook point in the same hold, and the storage, judging the file where it stood after the
  change, refused it as past its step, which ends the hold unrepaired and crashes Hephaestus. A hook beside another that held
  the ticket, as every end to end case had, kept it at its point and hid it. Options: skip the storage's step check for a hook's
  file; note the hook file's standing when queued, as a step's file and a withdrawal note theirs. Built: the latter
  (`TicketArtifactMoves.standingOfHookFile`), held by `ArtifactSessions.spec.ts` and a case of
  `HephaestusDrivePass.hooks.spec.ts` on the recorded stages. Why: the storage's check stays whole, and the standing it judges
  is the one the Board's docblock already promises, where the file stood when the change queued it.
- **The ticket-artifacts recording driven past a run (M-E, item 13).** Built: Example Tailoring, a second board of
  `hephaestus-fetch-ticket-artifacts`, whose run's fake builder commits and whose script hook after the build reads the
  ticket's own document and hands its report over; the ticket waits at Approve the code with both. The report's `madeFrom`
  names the version of `ticket.md` the hook read; the builder's commit's `madeBy` names the step and its job. Both are played
  by `TicketArtifactsIngestion.spec.ts` and `ForgeClient.spec.ts`. A script hook's `madeFrom` names no main line commit, as its
  hand-over carries none though its launch read the main line's tip; recommendation: leave it until a screen draws the commit
  a hook's file was made from, as no decision asks for it and the contract allows `null`.
- **Two tickets at Approve the code end to end (M-E, item 14).** Built on new flow stages of a second ticket (`second worktree
  made`, `second tree changed`, `first of two landed`, `second main merged in`, `second merged branch landed`), its calls the
  first ticket's asked of `ticket-002` (`asTheSecondTicket`). With one agent at a time, each ticket's script hook says no; User
  accepts both reds and both reviews start at wakes that are not forced (M-26's fix); User approves the first, which lands,
  and the second, whose review stood started while the first landed, has the moved main line merged in and lands after it.
  Observed, not changed: the second stays in review once the main line moves past it rather than going back to choosing, so
  "Bring it up to date" is not offered then; the Airlock's merge-in brings it up instead. No decision asks for a review
  started on an up-to-date branch to be asked again when the main line moves; recommendation: leave it, as the merge's gates
  judge the merged tree.
- **9.J's second ticket end to end (M-E, item 14).** Built in `HephaestusDrivePass.versions.spec.ts` on the same stages: a
  version that adds a Build gate is written while the first ticket's builder works, as `pipeline update` writes it, since no
  command can wait for the board inside a session; the first is told and runs only its version's gate, its manifest names no
  new gate and nothing gates it again; the second, filed after, is told and runs both. Not built: 9.J's crash case in
  `CrashMatrix.spec.ts`, whose session rows launch builders that commit nothing, so a `gating` row needs the builder's
  commit flow brought into that harness; 9.J's unit specs hold it.

### N-C

- **The closing walk's later cases (N-C, item 14).** Built on stages of their own after the landed constitution, each in a spec
  of its own over `cli/testing/ClosingWalkToTheBuild.ts`, which the closing end to end now shares: a review that does not hold
  resumes its own reviewer, whose fix is gated again and lands (`HephaestusDrivePass.reviewerFix.spec.ts`), and a fix over the
  re-review threshold gets a fresh reviewer in a new session; the main line moves while the review's gates run, User asks for
  the bring-up, the reviewer's session merges the main line, the review's gates run again and the merge lands, or a red on the
  merge returns it past its gate step's count, the bring-up is abandoned, the branch is reset to the reviewed commit and the
  approval starts there (`HephaestusDrivePass.bringUp.spec.ts`); the main line takes a changed constitution while the
  builder's first Build gate runs red, and the line that resumes the builder carries it (`HephaestusDrivePass.constitutionAtResume.spec.ts`).
- **Where a bring-up can be asked for (N-C).** Observed, not changed: a main line that moves before a review job's catch-up is
  merged in by the review itself, so the approval of the code starts up to date and no bring-up is offered; only a move
  after the catch-up, while the reviewer works or its gates run, leaves the ticket choosing at Approve the code. Decision 129
  asks for nothing more; recommendation: leave it.
- **Where the changed constitution reaches a resumed session (N-C).** Observed: a resumed instance's launch carries its resume
  line without the changed data, and the line written to the session once it started carries it (`SessionLabelledData`'s
  notice); the spec reads that written line. Recommendation: leave it, as the session reads only the written line.
- **The commits an abandoned bring-up takes off (N-C).** Observed: `code-bring-up-abandoned` counts every commit between the
  reviewed commit and where the agent left the branch, the main line's own commits included, so a merge of one moved commit is
  named as two taken off. No decision words the count; recommendation: count only the commits the main line does not hold, in
  a follow-up of the approval of the code, as the screen means the work the bring-up made.
- **A setup's proposal with a re-review threshold under one (N-C).** The draft refuses it whole, so the walk then applied the
  default pipeline; the case sets the lowest threshold a board may, one line, and its fix changes two code lines.

### N-B

- **User's own merge of the main line into a branch at Approve the code (N-B, item 26).** Options: read every such branch at each
  wake; leave it to the next pass that runs for another reason, as M-26 did; give the branches of the tickets at Approve the code
  that no job holds to the pass's fingerprint, as target tips are. Built: the last (`DrivePass.branchTipsFingerprintOf`), held by
  `HephaestusDrivePass.behindAtApproval.spec.ts` on unforced wakes, where the review starts on User's merge and it lands. Why: the
  fingerprint is how a pass notices what moved outside the board, and a branch's tip is one `rev-parse` per ticket waiting there;
  User's own commit on a branch in review or signed off now runs a pass too, which finds nothing to do or, for a signed one, asks
  the code again at once rather than at the Airlock's next sweep. Nothing wakes on the change itself: the sweep's wake notices it, as
  it notices a moved main line.
- **A main line that moves while the builder works (N-B).** Found: the builder's Customs refuses the job `foreign-ref-moved`, since
  the main line is a watched ref and User's commit there is no landing forge recorded; a fresh job then builds again. The end to end
  specs move the main line once the builder's job is gating (`BuildJobDrive.enterStageOnceGating`). Recommendation: leave it, as
  failing closed on a moved watched ref is the check's purpose; a later decision may exempt the main line's own moves.
- **The three reviews (N-B, item 14).** Built on one flow: review 1 signed at the builder's commit; User's commit after the sign-off
  asks it again (`changed-after-the-sign-off`, review 2); review 2 signed at User's commit meets a main line that changed User's
  file, whose conflict the Airlock agent resolves, its report naming the file in `resolvedFiles`, past a threshold of one line, so
  it is asked again after the merge (`agent-change-at-the-merge`, review 3); review 3 signed at the merge lands as signed with no
  gate run where the main line held still, and where it moved is merged in again and gated before it lands (decision 160). No
  decision settles a second agent review after the merge-in of decision 160's moved main line, so none is asked: the merge-in made
  no agent change.
- **The approval of the code's crash rows (N-B, item 14).** Built end to end in `HephaestusDrivePass.codeApprovalCrashes.spec.ts`:
  a bring-up launched in a hold by a Hephaestus that died before the spawn is no respawn of the regroup (a worktree job still
  launching) but is launched once by the next one's first pass; a landing whose keep git refused logs `recorded-commit-not-kept`
  and the next pass's sweep keeps it; a keep a crash cut off is kept by the sweep of the next start's first pass; a round of a
  ticket whose record cannot be read waits in Customs, writing nothing, and settles with its one end once the record reads. The
  recorded flow call takes a `standardInput` for the walk, so a refused keep is recorded as git refuses one. A build's start, which
  its spawn keeps in the job's `start` file after the launch hold and the next hold records, is recorded from that file by the next
  start's first pass when a crash fell between the two.
- **The order of a review's start and the build's end in `meta.json` (N-B, its review).** The hold that ends the build and starts
  the review of the code wrote the review's `person` start before the builder's `end`, against `5H-commits-of-a-ticket.md` section
  4.3 (within a hold, a round's end before the next round's start). Fixed: the hold queues the entries of what its observations
  logged before the Playbook runs, and after it only what the Playbook and the moves after it logged, so no worktree is read twice
  (`DrivePass.ts`, held by `HephaestusDrivePass.personCommit.spec.ts`).

### N-A

- **An agent hook's no passed on the next version end to end (N-A, item 14).** Built in
  `HephaestusDrivePass.agentHookReturnedWork.spec.ts` on new flow stages (`returned hook first commit` to `returned hook
  branch merged`), on the main line that holds the hook's instructions: an agent hook after the build reads a snapshot of the
  builder's commit (`sessions/J2/code`), says no and returns the work; the builder's second session commits on it (`<returned
  tip>`), the hook's second run reads a snapshot of that commit (`sessions/J4/code`), says yes, and the ticket lands on it.
  Each run's `readsVersion` names the commit it read. Options for what the hook reads: nothing, which runs again on each pass
  through its hook point; the code. Built: the code, as the item names the next version of what it reads.
- **"May change the code" end to end (N-A, item 14).** Built in `HephaestusDrivePass.hookChangingTheCode.spec.ts` on the stages
  `changing hook builder commit` to `changing hook branch merged`: the hook's agent is launched in the ticket's worktree,
  commits on the builder's commit (`<hook tip>`) and says yes; the build's gate runs again on the hook's tree, and the ticket
  lands on the hook's commit.
- **The hooks after the merge on a track board end to end (N-A, item 14).** Built in
  `HephaestusDrivePass.trackHooksAfterTheMerge.spec.ts` on the stages `track hooks tracker ready` to `track removed`, a track
  branch `track-example-roles` with its own worktree: the track's ticket forks off it, lands on it (`integrated`) and runs no
  hook after the merge; User's Merge to main files the merge-to-main ticket, which forks off the track, builds, is reviewed
  (an empty round commit) and lands on the main line; both tickets are delivered, the hook after the merge runs once for each
  and says yes, and the track's worktree and branch go.
- **Found, not fixed: a Merge to main whose line merge has nothing to merge cannot pass Customs (N-A).** Where the main line did
  not move since the track's branch was made, the line merge settles `merged` with no commit, the merge-to-main ticket's
  builder has nothing within its Brief to change, and Customs' V3 refuses the build (`no-commit-since-start`) until its resumes
  are spent and the ticket is parked. The end to end has that builder commit a note to get past it. Options: V3 passes a
  track-merge ticket's build whose line merge found the main tip held already; Hephaestus skips the builder of such a ticket
  and hands the track's tip to the gates. Recommendation: the former, in a follow-up of forge's tracks, as it keeps one path
  for the merge-to-main ticket and the reviewer still reads the track's whole diff (A4).

### P-14

- **A draft holding a model for a fixed agent ([179], item 14).** Read in the code, then built end to end in
  `HephaestusDrivePass.fixedAgentSettings.spec.ts` on the setup's recorded flow stages, which answer every git call it makes, so it
  needs no stage of its own. Refused, not ignored: no step of the definition is a fixed agent's, so a proposal naming
  `product-owner`, `pipeline-agent` or `assistant` as an agent step is refused by the command line (`malformed-setup-command`,
  `edits[0].stepKey`) before it reaches the Hatch, and the pair of the Ticket step, the one step beside the product owner, is
  refused by the board (`draft-edit-field-not-of-its-step`); the draft is unchanged. A stored draft holding such a key is refused
  by its ingestion as an unknown key. With every other agent step of version 1 on haiku and low, a product owner of an intake and
  the Assistant each launch on forge's own pair. The pipeline agent's launch the spec shows is the setup's, before any version; a
  pipeline agent beside a board document after version 1 has no end to end, as no flow stage records its snapshot, though its
  launch takes no step's pair. Recommendation: leave it, as [179] says a board does not set them and the refusal names the field.
- **Found, not fixed: the setup walk does not see a refused proposal (P-14).** `SetupWalk.relayAsTheAgent` checks only that the
  command queued its request; a proposal the board refuses in the Hatch is logged `hatch-applied` with `outcome: refused` and the
  walk goes on, so a walk's edits can be dropped unnoticed (this round's first try set the Ticket step's pair and applied a version
  without it). Recommendation: have the relay fail on a refused `hatch-applied` of its request, in a follow-up of forge's end to
  end, as every setup walk then proves its edits landed.
- **A main line that moved before or during Apply (item 14).** Built in `HephaestusDrivePass.mainMovedAtApply.spec.ts` on new flow
  stages (`setup main moved` to `moved setup applied`). Moved after the snapshot and before Apply: the Apply's job adds its worktree
  on the new tip, commits and lands with no step of User's, and version 1 records that commit. Moved once the job committed on the
  old tip: the landing finds the main line moved and not past its commit, ends the job `stopped` `target-moved`, removes its worktree,
  and a fresh job (`constitution-commits/J3`) commits on the new tip and lands; User applied once. Nothing to decide: the
  pipeline design's Apply says forge applies on the new main by itself.

### Q-14

- **The pipeline agent beside a board document after version 1 (item 14).** Built in
  `HephaestusDrivePass.documentAgentAfterVersionOne.spec.ts` on stages of its own (`document pipeline agent ready` and
  `document pipeline agent snapshot made`): once the setup's Apply landed version 1, User's `pipeline document-agent constitution`
  launches job J3 on forge's own pair, in a snapshot of its own (`pipeline-agent/J3`, detached on the main line at version 1's
  commit, as no setup record names it). Its first message holds two texts apart: the constitution version 1 committed, under the
  constitution of the board, and the edit draft's text beside it, the draft based on version 1. Under "Ask first" its write waits
  until User applies it; under "Auto-apply" it lands at once. Customs passes each turn end, the idle agent closes, and its snapshot
  goes. How the agent knows the applied version: by its text on the main line, not by its number, as no decision asks the agent
  for the number and the draft's base names it.
- **Found and fixed: a reopened session was not given the labelled data its launch found changed (Q-14).** User's message to the
  closed agent reopens its session on a fresh snapshot; its launch found the document's text changed since the session was given
  it (the agent's own write, or User's edit) and stored it for the resume line, but a reopening message took the line's place
  whole, so the session never read it, and the data was then recorded as given. Every job reopened by a message took this path, a
  product owner's too. Options: leave it, as the agent made the change; append the data after User's message, as a plain resume
  line and a document agent's delivery do. Built: the latter (`JobResumption.resumeLineOf`), as User may change the draft between
  turns and the owner's reading has each session know the current draft.

### P-29

- **A Merge to main with nothing to merge (P-29, item 29).** Reproduced end to end in
  `HephaestusDrivePass.trackMergeWithNothingToMerge.spec.ts` on the stages `nothing to merge built` to `nothing to merge track
  removed`: with the main line unmoved since the track's branch was made, the merge-to-main ticket's builder commits nothing,
  and before the fix V3 refused its build `no-commit-since-start` until its resumes were spent and the job ended. The same held
  after a clean line merge of a moved main line, since Hephaestus commits that merge before the builder's start is recorded.
  No decision settles it; decision 163 and `docs/cli.md`, "Tracks", say only that the merge-to-main ticket's landing delivers the
  track. Options: the merge is never filed when the track already holds the main tip; it is filed and lands with no commit of its
  builder's own. Built: the latter. Merge to main is the only way a track's tickets are delivered and its mark removed, the
  track still holds work the main line lacks, and the reviewer still reads the track's whole diff (A4). The commit a track-merge
  builder owes is the merge of the main tip its line merge recorded, so V3 (`CustomsHistoryChecks.aCommitSinceTheStart`) passes a
  HEAD that holds that tip and asks git nothing more; a HEAD lacking it (a conflicted line merge its builder never merged) and
  every other build still owe a commit (`Customs.trackMergeCommit.spec.ts`). The landed tip is the review's empty round commit.
  A track whose branch equals the main line's tip, which only a merge outside forge leaves, takes the same path: its reviewer
  reads an empty diff and the landing fast-forwards the main line to the round commit. The check reads only the recorded main
  tip, so a Bring main in ticket takes the same path: after a clean line merge, or one that found the tip held, its builder
  commits nothing and it lands on the track, as a no-op fast-forward where no review round commits (`docs/cli.md`, "Bring main in").

### Q-30

- **The commits an abandoned bring-up takes off (Q-30, item 30).** Reproduced first in `HephaestusDrivePass.bringUp.spec.ts`: a
  merge of one moved main line commit was logged as 2 taken off. No decision words the count; decisions 131 and 166 keep every commit
  under 5.H's ref whatever is counted, and 5.G reads the notice as what User can take back. Options: the first-parent chain from
  the start to the head; the range less what the target's branch holds. Built: the latter, `rev-list --count <resetTo>..<leftAt>
  ^refs/heads/<target>`, read in the hold's abandon and at "Review it as it was before". Why: it names exactly what the reset
  takes off the ticket's branch that exists nowhere else, User's own commits made during the bring-up included (5.G), and it reads
  the target's branch rather than the tip User's ask named, since the target only moves on and the agent may have merged a later
  tip. A merge of three main line commits and a merge that fixed a conflict each count 1, end to end on stages of their own
  (`several main commits ...`, `conflicting main ...`), and real git's answer is gathered in `CodeApprovalGitReadings.integration.spec.ts`.
