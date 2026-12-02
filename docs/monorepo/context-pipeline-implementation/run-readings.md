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
