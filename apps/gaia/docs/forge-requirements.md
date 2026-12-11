# Forge requirements: system versions, the compatibility registry, and a forge that knows no client

What Gaia needs from forge for the version model of 2026-11-15, written as requirements for forge. Gaia sits on top of forge, and
forge never knows about it: each requirement below speaks of a client or a host, and none asks forge to name one. Forge owns
`packages/forge-contracts`, where most of what these requirements describe is already prepared, and decides every version in it.

## Status

Forge 6.0 meets V1 to V5, V9, V11 to V15, V18 and V19: it answers `/api/versions` with current 6.0 and minimum 6.0, serves identity 1, summary
3, monitor 6 and control 3 at their `/api/v<n>/` paths beside the unversioned ones, carries the system version in the monitor stream, and
takes its documents from `forge-contracts`, every registry entry `shipped`. Forge 6.1, which answers current 6.1 and minimum 6.0, also meets V20, forge 6.2 V21, forge 6.3 V22, forge 6.4 V23, forge 7.0, which answers current 7.0 and minimum 7.0, V24 in place of V12's documents endpoint, forge 7.1, which answers current 7.1 and minimum 7.0, V25, forge 7.2, which answers current 7.2 and minimum 7.0, V26, forge 7.3, which answers current 7.3 and minimum 7.0, V27, forge 7.4, which answers current 7.4 and minimum 7.0, V28, forge 7.5, which answers current 7.5 and minimum 7.0, V29, forge 7.6, which answers current 7.6 and minimum 7.0, V30, and forge 7.7, which answers current 7.7 and minimum 7.0, V14 as reworded and
V16, forge 7.8, which answers current 7.8 and minimum 7.8, serves no retired document or command kind, and forge 7.9, which answers current 7.9 and minimum 7.9, answers each command that changes the applied pipeline or the board settings with the pipeline the `gate` verbs print, and forge 7.10, which answers current 7.10 and minimum 7.10, serves each ticket's recorded commits and no longer the board's old instruction lists and reading rules, the standing `out-of-date`, the gate cache marks, the pipeline agent's defaults or a draft's changes. Gaia supports forge 7.10: 4.1 adds each forge's agent and meets
V11, 4.2 adds a ticket's documents and the pipeline's defaults and meets V12 and V13, 4.3 puts the agent before the billing and meets V14,
4.4 adds the document agents' questions and where each draft stands and meets V15, 4.5 adds the header warning and the
incident kind `system-file-unreadable`, which Gaia shows as it shows any warning and incident, 5.0 replaces groups and release
tickets with tracks and meets V18, 6.0 runs one pipeline per board, so the board names no entity, crossing stage or proto-track
gate set, 4.8 reads the pipeline's record and meets V19, 4.9 reads and relays a ticket's artifacts, a file's bytes and the installed
storages and meets V20, 4.10 reads and relays each hook point's hooks, their edits and the rules of a new hook and meets V21, 4.11 reads a ticket's hook
runs and the wait at a hook and relays its two commands and meets V22, and 4.12 reads and relays an approval's lists, a hook done by
User and the files forge keeps and meets V23, and 4.13 reads a ticket's documents from its artifacts with each markdown file's edit
session, relays the session's commands by a file's name, and meets V24, and 4.14 reads a ticket at an approval, its waivers and its
answered questions, names the wait in what waits on User and relays the sign-off, and meets V25, and 4.15 reads a ticket at Approve the
code and the moves made by hand, names the two new waits and relays the approval of the code, the accept of a red and the move by hand,
and meets V26, and 4.16 reads the agent steps' and gate steps' fields, relays their edits and reads the place of a refusal raised inside
an edit or by Update, and meets V27, and 4.17 reads the gates' statistics, when the prepare steps run and a profile run's gate id, and
meets V28, and 4.18 relays the board documents, a board document's versions and its text, reads the draft's board documents, left
dialogs and waiting update, and relays the copy, the return and the write of a board document and a dialog left and dropped, and meets
V29, and 4.19 reads a ticket's pipeline by its own version, where it stands, a hook as a file's deliverer, what each version was made from
and a bring-up's gates, and relays a ticket's code change, and meets V30, and 4.20 reads the setup's five steps, the step shown and when
it was left, what holds back Continue, the billing key's presence and what Apply commits, relays a setup start with no agent, a step
shown again and the commands of the pipeline agent beside a board document, and carries each forge's pipeline from its monitor to the page,
and meets V14 as reworded and V16.
Since 2.0 forge serves no page of its own, so the
requirements that let a host frame that page, V6 and V8, went with it, and V5 keeps only its half about the monitor stream. The numbers
V6 to V8 are not used again.

## 1. Rules that hold for every requirement

1. **Forge names no client.** Nothing forge serves, and nothing in a package forge depends on, names a program that calls it: a value,
   a path, a query and a sentence speak of a client or a host. `forge-contracts/PackageIsolation.spec.ts` holds this for the package.
2. **One system version, by interoperability.** `major.minor`, never the package version: a change that only adds (a key, a route, a
   command kind, a message kind) is a minor bump, and every client built for that major keeps working; anything else (a key removed,
   renamed or retyped, a value that now means something else, a route removed) is a major bump.
3. **Forge alone decides what it still supports.** Its minimum supported version is the oldest forge version a client may have been
   built for and still be served, whoever calls. Raising it is what retires an endpoint version or a compatibility path.
4. **Endpoints are versioned by path; messages carry the version.** A REST endpoint is served at `/api/v<n>/<endpoint>`, side by side
   with its other versions, and its answer carries no per-endpoint version. A message protocol carries the system version in its
   handshake and every message.

## 2. Requirements

### V1. Serve `GET /api/versions`, unversioned, and never remove it (Must)

**Statement.** Hephaestus answers `GET /api/versions` at that path, open like the identity, with `forge-contracts/ForgeSystemVersions`:
`{ "current": { "major": 1, "minor": 0 }, "minimumSupported": { "major": 0, "minor": 0 } }`, forge's own system version and its minimum
supported, both in forge's own version space. Version 0.0 stands for every forge released before system versions. It answers the path at
every moment it answers anything, starting included, and never moves or versions it.

**Reason.** It is the one call a client of any version makes first, to learn whether it can talk to the forge at all.

**Acceptance.** A spec: the route answers both versions as whole numbers while serving and while starting, with no token; the path is in
the route table's unversioned list. A client's recording of `/api/versions` is then taken from that forge.

### V2. Keep the system version by interoperability, and raise the minimum only to retire (Must)

**Statement.** Forge keeps its versions in `FORGE_SYSTEM_VERSIONS`: the current version raised as rule 2 says with every change to a
route, a document, a command or a message, and the minimum raised only to retire entries of the compatibility registry (V4). Neither is
the package version.

**Reason.** A client reads every forge version it supports with what it knows; an addition under a major bump cuts every running client
off for no reason, and a removal under a minor bump breaks it silently.

**Acceptance.** Forge's contract reference states both rules; a review checklist line asks, for every change to a route or a document,
whether it only adds, and whether it removes something a supported client needs.

### V3. Version each endpoint by its path, side by side (Must)

**Statement.** Every route is served at `/api/v<n>/<endpoint>`, at the versions the registry's endpoint entries name: identity and summary at
v1, commands at v2, the monitor and its stream at v3. A breaking change
to an endpoint adds `v<n + 1>` beside `v<n>`, with a registry entry. The unversioned paths keep answering exactly as before, since
forge's own command line calls them. No answer gains a per-endpoint version or a version triple.

**Reason.** A client built for one forge version calls the endpoint versions that version serves, so an older client and a newer one are
both served without either being updated for the other.

**Acceptance.** A spec per route: it answers at its versioned path as at its unversioned one, behind the same token and origin
guards, and a version it is not served at answers 404 `not-found`.

### V4. Keep the compatibility registry, and raise the minimum by its report (Must)

**Statement.** `forge-contracts/ForgeCompatibilityRegistry` holds one entry per thing forge keeps for clients of its older versions:
every versioned endpoint, and every compatibility path that is no endpoint (an unversioned alias, a payload migration, an older message
form), each with the forge version that introduced it and the last forge version whose clients still need it. Each entry forge has not
shipped is marked `authored` until it ships. `bun run versions:raise-minimum <major.minor>`, run in the package, is the dry run of a raise;
the raise itself is the one-line change to `FORGE_SYSTEM_VERSIONS.minimumSupported`, after which `ForgeCompatibilityRegistry.spec.ts`
fails until each listed entry, and the code it stands for, is removed or its entry corrected. The registry's logic is the
`system-versions` package's, which names no server.

**Reason.** What forge keeps for older clients is otherwise found only by reading the code; the registry says what a raise retires before
it is made, and the guard keeps the code and the registry in step after it.

**Acceptance.** Forge adds an entry with every endpoint version and every compatibility path it adds, and turns each `authored` entry
`shipped` when it ships; the package's specs pass.

### V5. Carry the system version in the monitor stream (Must)

**Statement.** `GET /api/v5/monitor/events` opens with a `handshake` event, `{ "systemVersion": { "major": 4, "minor": 0 } }`, before the
first `monitor` event, and every `monitor` event carries the same `systemVersion` beside the snapshot's own keys.

**Reason.** A stream outlives the `/api/versions` answer it was opened after: a Hephaestus replaced at a restart may be another
version, and the message is where a client learns it.

**Acceptance.** Specs: the stream's first event is the handshake, and each `monitor` event names forge's current system version.

### V9. Take the documents from `forge-contracts`, released on its own version (Must, at the merge)

**Statement.** After the merge into the monorepo, forge's own types of the identity, summary, monitor snapshot and control commands
are the package's, and its served versions, endpoint versions and system version come from `HEPHAESTUS_CONTRACT_VERSIONS`, the
registry and `FORGE_SYSTEM_VERSIONS`. Forge keeps its own assembly, wording and checks; the package holds types, versions and the registry.
The package keeps its own semantic version, and an app depends on it by a version range (`workspace:^`): a forge system minor bump is a
package minor bump; a system major bump, or a removed or changed type, a package major bump. A package release changes no running process.

**Reason.** One definition of each document on the producing and the reading side removes the copy that drifted, and forge and its
clients release apart.

**Acceptance.** Forge's typecheck builds its routes against the package's types; the package is publishable and its README states the
version rule.

### V10. Declare the board stream's documents and the conversation entries in the contract (Should)

The board event stream's events carry forge's internal board state, and the job stream's entries, the profile stream's lines and a
command's applied and refused answers have no type in `forge-contracts`. Gaia reads the event stream as change signals and reads the
board document anew on each `board` event, and types the rest against its own copy (`src/adapters/forge-api/@types/ForgeStreamDocuments.ts`).
Declaring them in the contract, and carrying the board document in the `board` event, lets Gaia type every shape against the contract
and skip the extra read.

### V11. Name each agent vendor forge will run, with the ones it cannot run yet (Should, met by forge 4.1)

The board document's `agent.vendors` lists the vendors forge knows, each with its `displayName` and whether it is `supported`. Forge 4.1
lists the vendors it plans to run beside the one it runs, each `supported: false`, so a client shows them as coming later in their own
names. Gaia names no vendor of its own (`architecture/AgentVendorNames.spec.ts`): its agent step names the unsupported vendors in one line, as
coming in a later version of forge, by the `displayName` forge sends.

### V12. Serve a ticket's documents and take the user's commands on them (Must, met in 4.2)

**Requirement.** In the spec-then-plan route forge serves a ticket's spec and plan at `GET /api/v1/tickets/{ticketId}/documents`
(`forge-contracts/TicketDocumentsDocument`), answers 404 with its refusal's code, fields and sentence for a ticket with no documents,
takes the nine `ticket-document-*` commands at its commands endpoint, carries each ticket's documents summary in the board document and
the stored pipeline's `ticketWriting` and documents rules in its pipeline, and sends a `documents` event after a change of a record. It
adds these as forge 4.2, a minor: a client built for 4.0 or 4.1 is served none of them.

**Reason.** Gaia's document view reads and edits a ticket's documents through its relay; the documents are too large to carry in every
board read, so the board names only where each stands.

**Acceptance.** Met: forge 4.2 serves them, `ForgeCompatibilityRegistry` dates the endpoint 4.2, and the `hephaestus-fetch-ticket-documents`
recording reads each answer. From forge 7.0 V24 replaces the endpoint and the commands but `ticket-document-approve`; the summary, the
pipeline's `ticketWriting` and the `documents` event stay.

### V13. Serve every default a client shows or resets to (Must, met in 4.2)

**Requirement.** Defaults are forge's, and a client requests them. The board document's `limits` names what a pipeline means where it
says nothing: `defaultAgentPairOfRole` (each role's model and effort), `defaultApprovals` (whether each approval is on) and
`defaultTicketWritingRoute`. Forge adds them in 4.2, a minor, beside each role's instruction list and the documents' reading rules,
which forge 7.10 no longer serves since no pipeline stores them.

**Reason.** A client that keeps its own copy of a default drifts from forge the day forge changes it: a dialog would show, reset to and
store against a default forge no longer applies.

**Acceptance.** Met: Gaia's pipeline dialogs, the forge level, the change list, the Apply summary and the merge queue read each default from
the served limits, and Reset to default puts back the served values; no default of forge's is a constant in Gaia's page or server.

### V14. Choose the agent behind Billing, and name how each vendor's agent bills (Must, met in 4.3, reworded and met in 7.7)

**Requirement.** The setup walks Billing, Research, Constitution, Pipeline and Apply, and the agent is chosen behind Billing: no step is the
agent's own. `pipeline-setup-start` carries the agent optionally and a billing optionally; with no agent forge finds the machine's program,
or opens the record with none and why (`agentNotFound`), and `pipeline-setup-agent` changes it there. The record opens at Billing while
Billing would hold its Continue, and with an agent and a billing that hold nothing at the research with its pipeline agent launched. The
record's `billing` is `null` until chosen, and again once a change of agent to a vendor that does not bill that way cleared it. Each of
`agent.vendors` names its `billingOptions`, its default first, each with the environment variable its key must be in and whether a launch
takes a cap. Billing's Continue launches the pipeline agent; forge serves what holds it back (`continueHold`: no agent program, no billing
chosen, an invalid cap, or the API key not set by its variable) and whether the billing's key is set (`billingKey`, never its value), and
refuses the press `setup-continue-held` with that hold. `pipeline-setup-billing` is refused for a way the record's vendor does not bill. A
job not launched because its billing names such a way carries the cause `billing-not-offered`, with forge's sentence.

**Reason.** How an agent can be billed depends on its vendor, so the billing cards Gaia draws come from the chosen vendor's served ways,
worded without Gaia naming a vendor or a key variable of its own; Billing shows the agent found with "Change", and the key not set and an
invalid cap as its own states, from forge's hold.

**Acceptance.** Met: forge 4.3 served the agent before the billing; forge 7.7 serves the agent behind Billing with its hold and the key's
presence, a minor; the `hephaestus-fetch-board` recording keeps a first setup record at Billing with no billing chosen, held for it.

### V15. Let the spec and plan agents ask on their document, and say where each draft stands (Must, met in 4.4)

**Requirement.** A spec or plan agent asks the user a clarifying question anchored on the lines it changes, with two to four lettered
options, each naming what it touches and its effect on the Acceptance, one optionally recommended. The question is an `agent-question`
decision that names its `document` (`spec` or `plan`), its `anchor` (the contract's `CommentAnchorDocument`, at the version the agent read)
and its `placement` (those lines on the head now, `null` once gone); every option names its `letter`. A `decision-answer`'s letters may
carry a `note`, and a one-question decision takes free text alone. The answer reaches the document's agent as its next message, which
names the decision in `decisionId` and carries the answer in parts in `answer` (its `question`, the chosen option's label `choice`
and the user's own words `note`), and the agent then proposes the edit. The agent may give its question a `context`, what it found that
makes it ask, which the decision carries as its `context`. While such a question is open, the document's approval is
refused `document-has-open-questions`, with the forge's sentence. Each ticket being written carries `draft` on the board document: its
`stage` (`spec`, `spec-review`, `plan`, `plan-review`, or `ticket-review` for a ticket in `ready-for-review` on either route), what of it
`waitsOnUser` (`answer`, `proposal`, `approval`), its live `agent` (`jobId`, `role`, `tokens`, `since`) and `waitingSince`. Forge adds them
in 4.4, a minor. What waits on the user leaves out a draft whose agent is still writing it.

**Reason.** Gaia's Tickets view lists the drafts that wait on the user with their stage, what waits and the agent at work, and walks them
oldest wait first; its document page shows each question on its line, answers it, and holds the approval until it is answered, all
without a rule of forge's copied into Gaia.

**Acceptance.** Met: forge 4.4 serves them; the `hephaestus-fetch-ticket-documents` recording holds a spec agent's open anchored question,
the board document's draft of that ticket and the refused approval.

### V16. Say in the monitor where a forge's pipeline setup stands (Should, met in 7.7)

**Requirement.** The monitor snapshot, and every monitor event, carries `pipeline`: the stored pipeline's reading verdict (`readable`,
`absent`, `older`, `malformed`, as the board's `pipeline.applied.readingVerdict`) and, while a setup record is open, its `mode`, its
`currentStep` and the number of steps it walks, else `null`. Forge adds it in a minor.

**Reason.** Gaia's rail says of every forge with no pipeline whether it is not set up yet or where its setup stands ("Setting up · step 3
of 5"), and offers Set up in its count's place. Before 7.7 Gaia knew a forge has no pipeline only by its open `checks-not-set` decision in
the monitor's attention, and where a setup stands only for the one forge whose board it shows; it reads no other board for the rail.

**Acceptance.** Met: forge 7.7 serves it, typed in `forge-contracts/MonitorSnapshotDocument`; the `hephaestus-fetch-supported-forge`
recording holds a forge with no pipeline and no record (`not-set-up`) and one with a setup record at its research step
(`serving-every-contract`), and Gaia 4.20 carries each forge's `pipeline` from its monitor to the fleet document, so the rail can word
every forge from the monitor alone.

### V17. Run a chosen agent program once per choice, not once per command (Should)

**Requirement.** A choice that keeps a program for every forge and has this forge follow it sends `machine-agent-program-set` and then
`pipeline-setup-start`, `pipeline-setup-agent` or `pipeline-agent-set` with `{follows: "machine"}`. Forge runs the program with its
version arguments for each, so the choice runs it twice. Forge runs it once: a follow command whose machine program was checked moments
before, at the same path, takes that check, or one command both keeps the machine's program and follows it. Forge adds it in a minor.

**Reason.** Each run of a vendor's program can take seconds, and User waits on both before the answer comes; Gaia shows the wait in a
panel past a second, but cannot shorten it.

**Acceptance.** A start with a program chosen for every forge runs the program once, held by a spec of forge's command route.

### V18. Run tracks, and serve each track with what it offers (Must, met in 5.0)

**Requirement.** A ticket lands on the main line or on one track, an epic with a track mark. The board document names a ticket's `track`,
`trackMerge` and `trackProposal`, and in its facts whether it settles a dependent on its own line (`settlesADependency`) and on any other
(`settlesADependencyOnAnotherLine`); an epic's roll-up names its `track` (kind, branch, pending kind switch, state, merge tickets,
unsettled tickets, ahead of and behind main, when main last came in, each ticket's gate set, the dependencies not brought in, and one
offer per track command with the refusal it would meet, worded for the API) and `mergedToMainAt`. The forecast names the track a step
lands on and `await-merge-with-main`. The commands endpoint takes `ticket-track-set`, `track-merge-to-main`,
`track-bring-main-in`, `track-kind-set` and `track-kind-switch-cancel`. From forge 6.0 a proto-track runs the board's gates, so the
pipeline names no track's gate set and the board `v6` drops forge 5.0's `tracks`, `trackLevels`, `openedAtTrack`, `within-track` and
`track` on `pipeline-update-start`, `pipeline-agent-advise` and `gate-profile-start`. The board document drops `group` and `releasesGroup`, so the
`board` endpoint goes to v5 in forge 5.0, a major; the commands endpoint only adds and stays v3.

**Reason.** Gaia's Tickets, Epics, track and pipeline views show where each ticket lands, let User put a ticket on a line, merge a track
to main or bring main into it, switch its kind, and show a refused command with the forge's own sentence,
all without a rule of forge's copied into Gaia.

**Acceptance.** Met: forge 6.0 serves them; Gaia's board shapes are typed against the contract, so a key forge drops or adds fails to
compile in Gaia, and the `hephaestus-fetch-board` recording is taken again from forge 6.0.

### V19. Serve the pipeline's record: its versions, a version and its one draft (Must, met in 6.0)

**Requirement.** The board document carries `pipelineRecord`: the applied version with its definition, and where the one draft stands (its
revision, its count of changes and whether it differs from its base). `GET /api/v1/pipeline/versions`, `.../versions/{versionNumber}` and
`.../draft` serve every version's summary, one version with its definition and the draft with its changes, each as a union of reading
verdicts, and a number with no version file is refused `unknown-pipeline-version`. The commands endpoint takes the draft's
`pipeline-edit`, `pipeline-edit-check`, `pipeline-update`, `pipeline-discard` and `pipeline-rollback`, answers each with the draft or the
version it left, records a client's command as come through the API, and places a refused edit at its row and field in `fields.place`.

**Reason.** Gaia's pipeline view shows the applied version, an earlier one, the draft's changes and their count, and edits the draft one
command per change, showing a refusal at the row it falls at, without a rule of forge's copied into Gaia.

**Acceptance.** Met: forge 6.0 serves them, typed in `forge-contracts/PipelineRecordDocuments`; Gaia 4.8 reads and relays them, and the
recordings `hephaestus-fetch-pipeline-versions`, `hephaestus-fetch-pipeline-version` and `hephaestus-fetch-pipeline-draft` are taken from
forge 6.0.

### V20. Serve a ticket's artifacts, a file's bytes and the installed storages (Must, met in 6.1)

**Requirement.** `GET /api/v1/tickets/{ticketId}/artifacts` serves the ticket's files in the pipeline's order, each delivered, not
delivered yet, withdrawn or damaged, with its versions, its sign-offs and the row that delivers it, the storage the ticket's version names
and the folder a person opens, or the hold on a ticket whose `meta.json` cannot be used with forge's sentence. `GET
/api/v1/tickets/{ticketId}/artifacts/{fileName}?version=<version>` serves a file's bytes unchanged, at the current version without one.
`GET /api/v1/artifact-storages` serves each storage installed on the machine with its reachability, and the applied version's choice. The
pipeline record carries each agent step's Delivers and the definition's storage; the draft takes the edit `set-ticket-artifact-storage`
and a `save-agent-step`'s `delivers`; a refused Delivers entry is placed at its row as `delivers[<n>]`. What waits on User holds a held
ticket as the kind `ticket-held`.

**Reason.** Gaia's ticket page lists a ticket's artifacts and shows each one's bytes, and its storage dialog offers what is installed,
without a rule of forge's copied into Gaia; the one path served is the ticket's folder a person opens, and no file is reached by a path.

**Acceptance.** Met: forge 6.1 serves them, typed in `forge-contracts/TicketArtifactsDocuments`; Gaia 4.9 reads and relays them, and the
recording `hephaestus-fetch-ticket-artifacts` is taken from forge 6.1.

### V21. Serve the hooks of each hook point in the pipeline record, and take their edits (Must, met in 6.2)

**Requirement.** A definition, of a version and of the draft, carries each of the seven hook points' hooks in run order, each by its
stable `hookId`, done by an agent (its pair, Context, code access, Delivers, network, a bound in turns, what its no does) or a script (its
command, Reads, code access, Delivers, network, a bound in minutes, its secrets by name, what its no does). The draft takes the edits
`add-hook`, `save-hook`, `move-hook` and `remove-hook`, a change names a hook's row by its id, and a refused hook edit is placed at the
hook's row with its field. The board's `pipelineRecord` carries `hookRules`: a new hook's fields, the count "Returns the work" starts at,
and what each hook point lets a new hook do.

**Reason.** Gaia's edit mode adds, edits, moves and removes a hook one command each, offers only what forge allows at a hook point and
shows a refusal at the hook's row, without a rule of forge's copied into Gaia.

**Acceptance.** Met: forge 6.2 serves them, typed in `forge-contracts/PipelineRecordDocuments`; Gaia 4.10 reads and relays them, and the
recording `hephaestus-fetch-pipeline-draft` holds a hook added and one refused at its row, taken from forge 6.2.

### V22. Serve a ticket's hook runs and its wait at a hook, and take run again and move past (Must, met in 6.3)

**Requirement.** A ticket waiting at a hook point carries `hookPoint` on the board document: the hook point, since when, the version it
entered with, and each hook of its list with where it stands (`due`, `running`, `passed`, `said-no`, `could-not-run`) with the cause or
the findings, its runs at this wait with their outcomes, User's moves with who and why, and the moves forge takes on it now. The
forecast names the wait (`at-hook-point`) and each hook still to pass (`hook-run`). What waits on User, on the board document and the
monitor, names a ticket whose hook could not run, or whose hook's no halts for User, as the kind `hook-wait`. The board commands
`ticket-hook-run-again` and `ticket-hook-move-past` take a ticket, a hook and a reason, and a refused one answers with forge's code and
sentence.

**Reason.** Gaia shows a ticket whose hook could not run with the failure, and lets User run the hook again or move the ticket past it,
without a rule of forge's copied into Gaia.

**Acceptance.** Met: forge 6.3 serves them, typed in `forge-contracts/BoardJobDocuments`, `BoardPageDocuments`, `BoardCommand` and the
attention kinds; Gaia 4.11 reads and relays them, and the recording `hephaestus-fetch-board` holds both commands refused, taken from
forge 6.3.

### V23. Serve an approval's lists, a hook done by User and the files forge keeps, and take their edits (Must, met in 6.4)

**Requirement.** Each approval of a definition carries "You must sign off" and "You also see", each a list of files an earlier row
delivers or the constitution, and "Show me"; Approve the code also its threshold for asking again after the merge, its fixed rows in
neither list. A hook may be done by User, with an approval's lists, which may name the code of the ticket. A hook's Context or Reads may
name a file forge keeps, `meta.json` or the notes of the reviews of the code. `save-approval-step` takes the lists, "Show me" and the
threshold, each kept where it is left out, and a refused edit of a list names the entry it falls at. The rules of a new hook say, per hook
point, whether a hook done by User may stand there, whether it may name the code, and which files forge keeps a hook there may read.

**Reason.** Gaia's approval and hook dialogs show and edit the lists, and offer only what forge accepts, without a rule of forge's copied
into Gaia.

**Acceptance.** Met: forge 6.4 serves them, typed in `forge-contracts/PipelineRecordDocuments`; Gaia 4.12 reads and relays them, and the
recording `hephaestus-fetch-pipeline-draft` holds an approval saved and one refused at its field, and a hook done by User added, taken
from forge 6.4.

### V24. Serve a markdown file's edit session with a ticket's artifacts, and take its commands by the file's name (Must, met in 7.0)

**Requirement.** Each markdown file of `GET /api/v1/tickets/{ticketId}/artifacts` carries its edit session (`forge-contracts/ArtifactSessionDocuments`:
the messages to its agent, its proposals with a hook's offer, the mode, the version its agent called ready, the fresh start a Compact or
Clear left and the live agent), each version its number, and the file the step standing the session's moves judge, so a file past its
step reads as read only. Forge takes the edit session's commands by the ticket and the file's name, Compact and Clear and findings among
them, and no command asks for an effect reading. The documents endpoint of V12 is gone, with an approval's `constitutionCommit`: forge
7.0 is a major and serves no client of forge 6.

**Reason.** Gaia's editor opens any markdown artifact of a ticket, read only past its step, and drives its session, without a second
route to the same data.

**Acceptance.** Met: forge 7.0 serves them, typed in `forge-contracts/TicketArtifactsDocuments`, `ArtifactSessionDocuments` and
`BoardCommand`; Gaia 4.13 reads and relays them, and the recording `hephaestus-fetch-ticket-documents` holds the spec saved and read
from its artifacts, a comment, a Compact and a Clear, and a comment on a file that is no markdown refused, taken from forge 7.0.

### V25. Serve a ticket at an approval, and take the sign-off of its files (Must, met in 7.1)

**Requirement.** A ticket of the board document carries `approval` while it waits at an approval, or a hook done by User, for User's
sign-off: the approval's step key or the hook's id, since when it waits, and each file it asks for, or the code, with its current
version, the version signed off in this pass and its standing (`to-sign-off`, `signed-off` or `asked-again`). It carries the waivers its
`meta.json` keeps and the questions answered on it, each with the question, the answer and the asking job's kind where forge still names
it, and no `commit`. What waits on User has the kind `sign-off` with the stamp word `waiting since`. Forge takes `ticket-sign-off`, each
named file at the version User saw, or every open file, and serves `meta.json` at the file route.

**Reason.** Gaia's ticket page signs off each file of an approval, shows what changed since the version signed off and how long the
ticket waited, and names the wait in its inbox.

**Acceptance.** Met: forge 7.1 serves them, typed in `forge-contracts/BoardPageDocuments`, `BoardReadingDocuments`,
`MonitorSnapshotDocument` and `BoardCommand`; Gaia 4.14 reads and relays them, and the recording `hephaestus-fetch-board` holds a
sign-off refused at a ticket at no approval, taken from forge 7.1.

### V26. Serve a ticket at Approve the code and the moves by hand, and take their commands (Must, met in 7.2)

**Requirement.** A ticket at Approve the code carries `codeApproval`: its stage, the review's number, the review under way, an ask again
with the agent's change at the merge, an abandoned or stalled bring-up, the gates the code last passed, what git tells of its branch,
the notes of earlier reviews and the moves forge takes now. Every ticket carries the moves User made by hand on it; an approval says
whether forge takes a move by hand past it, and a hook of a wait names the reds User accepted and offers the accept of a red. What waits
on User has the kinds `code-asked-again` and `bring-up-stalled`. Forge takes `code-approve`, `code-bring-up`, `code-review-as-it-is`,
`code-bring-up-abandon`, `ticket-approval-move-past` and `ticket-hook-red-accept`, and no `merge-accept` or `merge-update`.

**Reason.** Gaia's ticket page puts the code before User with what to review, approves it with its notes and its confirms, brings the
branch up to date or reviews it as it is, goes back from a stall, and shows every move made by hand; its inbox names each new wait.

**Acceptance.** Met: forge 7.2 serves them, typed in `forge-contracts/BoardPageDocuments`, `BoardJobDocuments`, `BoardReadingDocuments`,
`MonitorSnapshotDocument`, `BoardVocabulary` and `BoardCommand`; Gaia 4.15 reads and relays them, and the recording
`hephaestus-fetch-board` holds a red's accept, a move by hand, an approval of the code and a bring-up refused, taken from forge 7.2.
Forge 7.2 declares the two attention kinds before it words them.

### V27. Serve the agent steps' and gate steps' fields, take their edits and place every refusal of the draft (Must, met in 7.3)

**Requirement.** Each agent step of a definition carries its Context, files an earlier row delivers or the constitution; Spec, Ticket and
Plan their bound in turns until their first delivery, Plan how the plan is made, Builder, Reviewer and Re-review their bound in turns,
and the reviewers whether they read the code. Each gate step carries what a red does, returning the work at most its count or halting
for User; Build gates and Review gates their switch, Airlock merge "Run merge gates". `save-agent-step` and `save-gate-step` take these
fields, each kept where it is left out, and `set-step-switch` takes a gate step. A refusal raised inside an edit, and a refused
`pipeline-update`, name the row and the field they fall at.

**Reason.** Gaia's step and gate step dialogs show and edit these fields, and show a refusal at the row and field it falls at, also one
an edit raises at another row and one Update raises at a stored entry.

**Acceptance.** Met: forge 7.3 serves them, typed in `forge-contracts/PipelineRecordDocuments`; Gaia 4.16 reads and relays them, and the
recording `hephaestus-fetch-pipeline-draft` holds the steps' fields saved, a step refused at its field, a refusal raised inside an edit
placed at its hook and Update refused at a Context entry, taken from forge 7.3.

### V28. Serve the gates' statistics, when the prepare steps run and a profile run's gate by its id (Must, met in 7.4)

**Requirement.** The board's pipeline record carries, for each gate of the applied version in its order, its typical time and how often
it was red over its newest runs, at most a count the forge names (30), or before any run the time of its benchmark, or neither; and the
fact that each prepare step runs once per worktree and again after each merge of the main line into it. Each profile run names its gate
by the gate's id beside the name it ran under.

**Reason.** Gaia's Gates panel shows each gate's typical time and red count over the last 30 runs, the benchmark's time before any run,
and "No runs yet" for a gate with neither; its Prepare section says when the prepare steps run; a renamed gate keeps its profile.

**Acceptance.** Met: forge 7.4 serves them, typed in `forge-contracts/PipelineRecordDocuments` and `BoardPipelineDocuments`; Gaia 4.17
reads them, and the recording `hephaestus-fetch-board` holds a profiled gate's benchmark in the statistics and a profile run by its gate's
id, taken from forge 7.4.

### V29. Serve the board documents, their versions and their text, and take the copies, the writes and the left dialogs (Must, met in 7.5)

**Requirement.** `GET /api/v1/pipeline/board-documents` serves the constitution, each of the six steps' instructions with forge's
default, the board's copy and the default it was copied from, whether the default changed since, each agent hook's own instructions,
each with its stored path, its text on the main line and who applied it (the version whose update committed it, else the commit) and the
draft's change, and the Board artifacts of the applied version and of the draft: who uses the constitution, and each agent's source,
path, version and the file names under its "What you deliver". `.../board-documents/{boardDocument}/versions` lists a board document's
commits on the main line, newest first, and `.../versions/{commit}` serves its text there, read only. The draft names its board
documents' changes, its left dialogs and its update waiting for their commit; a version its board documents' commit. The draft takes
`write-board-document`, `copy-instructions` and `return-instructions-to-default`, an `add-hook` under a reserved id, and the commands
`pipeline-dialog-leave` and `pipeline-dialog-drop`; an Update whose board documents wait answers the draft.

**Reason.** Gaia's Board artifacts panel, the editors of the constitution, a copy and a hook's own instructions with their earlier
versions, and a step's "Instructions' source" show and change the board documents through the draft, without a rule of forge's copied
into Gaia.

**Acceptance.** Met: forge 7.5 serves them, typed in `forge-contracts/BoardDocumentsDocuments` and `PipelineRecordDocuments`; Gaia 4.18
reads and relays them, and the recording `hephaestus-fetch-board-documents` holds a copy committed by hand with its version and text, a
copy and a write in the draft, their refusals, a dialog left and dropped and an Update waiting, taken from forge 7.5.

### V30. Serve a ticket's artifacts by its own version, a bring-up's gates and a ticket's code change (Must, met in 7.6)

**Requirement.** `GET /api/v1/tickets/{ticketId}/artifacts` also serves the ticket's current step (a row, or the hook point it waits at),
the pipeline it runs on (the phases its runs read, the version it was filed under, and each hook point of its route with whether it is
passed, waited at or ahead and the hooks of the version its list is read from), a hook as the deliverer of a file, its files not
delivered yet among the list, and on each version what the run that made it read (`madeFrom`: files with their versions and the main
line's commit). The board document's ticket at Approve the code serves a bring-up's gates, each with its standing. `GET
/api/v1/tickets/{ticketId}/code-change` serves the change of the ticket's branch since it left its line: each commit with who in the
ticket's runs made it, the files with their counts and git's diff, or no branch, or unreadable.

**Reason.** A ticket's page heads with its step, shows a passed hook point's list and "Also available" from the ticket's own version,
names "Made from", lists a hook's undelivered file under its hook, names who made each commit of Approve the code, opens the diff and
lists a bring-up's gates, without a rule of forge's copied into Gaia.

**Acceptance.** Met: forge 7.6 serves them, typed in `forge-contracts/TicketArtifactsDocuments`, `BoardPageDocuments` and
`TicketCodeChangeDocuments`; Gaia 4.19 reads and relays them, and the recording `hephaestus-fetch-ticket-artifacts` holds a ticket's
pipeline and current step, and its code change with no branch, with a commit on its branch and for an unknown ticket, taken from forge 7.6.

## 3. What Gaia does with a forge that misses a requirement

Gaia supports exactly one forge system version (`SUPPORTED_FORGE_VERSION`, forge 7.10) and keeps nothing for an older forge: forge 1 to 6,
and a forge that serves no V1 to V3, as every forge from before system versions, read as older, and Gaia offers Update forge.

| Missing | Gaia shows |
| --- | --- |
| V1 | The forge as older than Gaia can talk to: it serves no `/api/versions`. Gaia offers Update forge. |
| V2 | An addition under a major bump makes Gaia show the forge as newer than it can talk to until Gaia is updated. |
| V3 | A forge that publishes V1 but serves no versioned paths answers Gaia's calls 404 and reads as unreachable: V1 and V3 land together. |
| V4 | Nothing at runtime: the registry is a build-time definition, and Gaia's endpoint versions are derived from it as prepared. |
| V5 | Nothing different: Gaia takes the forge's version from `/api/versions` at every round of its watch. |
| V9 | Nothing at runtime. |
| V10 | Nothing different: Gaia reads the board document anew on each `board` event. |
| V11 | Only the vendors forge lists: no card stands for one it does not name. |
| V12 | Nothing: forge 7.10 serves a ticket's documents through V24. |
| V13 | A forge before 4.2 is older than Gaia can talk to, and Gaia offers Update forge. |
| V14 | A forge before 4.3 is older than Gaia can talk to, and Gaia offers Update forge. |
| V15 | A forge before 4.4 is older than Gaia can talk to, and Gaia offers Update forge. |
| V16 | Nothing: forge 7.10, the one version Gaia supports, serves it. |
| V17 | A program chosen for every forge runs twice before the answer comes; Gaia's wait panel says what forge checks meanwhile. |
| V18 | A forge before 5.0 is older than Gaia can talk to, and Gaia offers Update forge. |
| V19 | Nothing: forge 7.10, the one version Gaia supports, serves it. |
| V20 | Nothing: forge 7.10, the one version Gaia supports, serves it. |
| V21 | Nothing: forge 7.10, the one version Gaia supports, serves it. |
| V22 | Nothing: forge 7.10, the one version Gaia supports, serves it. |
| V23 | Nothing: forge 7.10, the one version Gaia supports, serves it. |
| V24 | Nothing: forge 7.10, the one version Gaia supports, serves it. |
| V25 | Nothing: forge 7.10, the one version Gaia supports, serves it. |
| V26 | Nothing: forge 7.10, the one version Gaia supports, serves it. |
| V27 | Nothing: forge 7.10, the one version Gaia supports, serves it. |
| V28 | Nothing: forge 7.10, the one version Gaia supports, serves it. |
| V29 | Nothing: forge 7.10, the one version Gaia supports, serves it. |
| V30 | Nothing: forge 7.10, the one version Gaia supports, serves it. |

## 4. Order for forge

V1 to V5 and V9 shipped together as forge 1.0, with V6 and V8, which forge 2.0 retired with its page.
