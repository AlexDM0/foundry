# forge-contracts

What a forge serves and reads, as TypeScript types: its Hephaestus's documents, the commands it takes, its
system versions and its compatibility registry. Forge owns it and decides every version in it; any client builds against it. The package
names no client.

| Export | Holds |
| --- | --- |
| `forge-contracts/ForgeSystemVersions` | `FORGE_SYSTEM_VERSIONS`, what forge answers at `GET /api/versions`: its current system version and its minimum supported |
| `forge-contracts/ForgeCompatibilityRegistry` | `FORGE_COMPATIBILITY_REGISTRY`: every versioned endpoint and every compatibility path forge keeps, each with its lifetime |
| `forge-contracts/IdentityDocument` | `GET /api/v1/identity`, with the `contracts` it names |
| `forge-contracts/BoardSummaryDocument` | `GET /api/v3/summary` |
| `forge-contracts/MonitorSnapshotDocument` | `GET /api/v5/monitor` and each `monitor` event of `GET /api/v5/monitor/events`, at `monitorVersion` 6, from forge 7.7 with the board's `pipeline` (its reading and, while a setup is open, its mode, its step and its number of steps); the stream's `handshake` and `monitor` events, each with the forge's system version |
| `forge-contracts/MonitorInterruptionCauses` | `MONITOR_INTERRUPTION_CAUSES`, every cause a monitor job's `interruption` names, as the wire spells it |
| `forge-contracts/ForgePresenceDocument` | `GET /api/v1/presence` from forge 1.20: the last start, Talos's supervision, the work that waits by cause, the held merges and the crash logs |
| `forge-contracts/ForgeCrashLogDocument` | `GET /api/v1/crash-log?number=<n>` from forge 1.20, the newest log without the query |
| `forge-contracts/ForgeControlCommand` | the bodies of `POST /api/v3/commands` |
| `forge-contracts/ForgeControlCommandKinds` | `FORGE_CONTROL_COMMAND_KINDS`, every kind a client may send to `POST /api/v3/commands`: the control kinds, then the board kinds |
| `forge-contracts/ForgeRefusalDocument` | a refusal as forge serves it from forge 1.21: its reason code, its fields and the sentence its command line prints, as `POST /api/v3/commands` answers it |
| `forge-contracts/ForgeBoardDocument` | the board document, `GET /api/v6/board` from forge 6.0: a board's every fact a view reads, its parts in the seven files below |
| `forge-contracts/BoardPageDocuments` | the board document's `page`: the tickets with their tracks and, from forge 6.3, their wait at a hook point, from forge 7.1 their wait at an approval with each file's sign-off, their waivers and their answered questions, from forge 7.2 their place at Approve the code and the moves made by hand on them, from forge 7.6 a bring-up's gates, the task rows, the worded log, the epics with their tracks, the open filing drafts and the Board's facts of each row and ticket; from forge 7.10 the commits each ticket's `meta.json` records |
| `forge-contracts/BoardJobDocuments` | the board document's jobs with their live facts, the jobs that left the board, and each open ticket's forecast; from forge 6.3 a ticket's wait at a hook point with each hook's runs and their outcomes, from forge 7.2 the reds accepted there; from forge 7.8 a job's `boundTurns` in place of `callBudget`, the asking job's kind of an answered question kept after the job left, and no state `merging-main` |
| `forge-contracts/BoardConversationDocuments` | the board document's open decisions and incidents, the records a settled one leaves, and the picture limits |
| `forge-contracts/BoardPipelineDocuments` | the board document's pipeline facts: the board's settings, the open setup record with its Apply refusal, the gates' runs, from forge 7.4 each profile run's gate by its id, and the pipeline's records; from forge 7.7 the setup's five steps with the step `pipeline`, the step shown and when it was left, why no agent was found, what holds back Continue, the billing key's presence and what Apply commits; from forge 7.8 the version an Apply makes, the step ending `cannot-run` and the Apply reason `board-document-on-main`, and no stored pipeline, flow, history or choices, setup mode, draft or edits; from forge 7.10 no gate cache marks or pipeline agent defaults |
| `forge-contracts/PipelineRecordDocuments` | from forge 6.0, the pipeline record: the definition, `GET /api/v1/pipeline/versions`, `GET /api/v1/pipeline/versions/{versionNumber}` and `GET /api/v1/pipeline/draft` with its count of changes, the board document's `pipelineRecord`, the typed edits and commands of the one draft, and the place a refused edit falls at (`fields.place` of its refusal); from forge 6.2 each hook point's hooks, their edits and the rules of a new hook; from forge 6.4 an approval's lists, a hook done by User and the files forge keeps; from forge 7.3 an agent step's Context and bounds, a gate step's switch and what a red does, their edits, and the place of a refusal raised inside an edit or by `pipeline-update`; from forge 7.4 the gates' statistics over their newest runs or their benchmark, and when the prepare steps run; from forge 7.5 the draft's board documents, its left dialogs and its waiting update, the version's board documents commit, the edits that write a board document, copy a step's instructions and return them to the default, and the commands that keep and drop a left dialog; from forge 7.7 a change's row of a board document, the pipeline agent beside a board document of the draft and, in the gates' statistics, each gate of the setup's draft the applied version lacks; from forge 7.8 each prepare step's statistics and the commit reason `board-document-on-main`; from forge 7.10 no draft's changes, only their count |
| `forge-contracts/BoardDocumentsDocuments` | from forge 7.5, `GET /api/v1/pipeline/board-documents` (the constitution, each step's instructions with forge's default, the board's copy and its origin, each agent hook's own, who applied each, and the Board artifacts of the applied version and of the draft with who uses each), `GET /api/v1/pipeline/board-documents/{boardDocument}/versions` and one version's text at `.../versions/{commit}`; from forge 7.8 the author and time of a commit outside a version |
| `forge-contracts/BoardAgentDocuments` | the board document's `agent` from forge 4.1: the vendors, the forge's choice of agent and program, this machine's program, where its installers put it, whether it runs, and the tools an agent's search path holds |
| `forge-contracts/BoardMergeQueueDocument` | the board document's merge queue, per target |
| `forge-contracts/BoardLimitsDocument` | the board document's `limits`: how a view cuts a stamp and lays out the progress chart, and the bounds and defaults forge's rules apply; from forge 7.10 no role's instruction list or document reading rules |
| `forge-contracts/BoardReadingDocuments` | the board document's finished readings: what waits on the user and what it opens, from forge 7.1 a ticket at an approval among it, from forge 7.2 a ticket whose code is asked again and one whose bring-up stalled, from forge 7.8 no `merge-accept`, worded notices and warnings, today's figures, each ticket's facts, each ticket's and job's offered commands and the hold each stop mode leaves |
| `forge-contracts/TicketArtifactsDocuments` | from forge 6.1, `GET /api/v1/tickets/{ticketId}/artifacts` (a ticket's files with their versions and who delivers each, from forge 7.0 each markdown file's edit session, or the hold on a ticket whose record cannot be used), the bytes of `GET /api/v1/tickets/{ticketId}/artifacts/{fileName}`, from forge 7.1 `meta.json` among them, from forge 7.6 the pipeline the ticket runs on with each hook point's list from its own version, where the ticket stands in it, a hook as a file's deliverer and what each version was made from, and `GET /api/v1/artifact-storages`, the storages installed on the machine with the board's choice |
| `forge-contracts/TicketCodeChangeDocuments` | from forge 7.6, `GET /api/v1/tickets/{ticketId}/code-change`: the change of a ticket's branch since it left its line, each commit with who in the ticket's runs made it, the files and the diff |
| `forge-contracts/ArtifactSessionDocuments` | from forge 7.0, the edit session of a markdown file of a ticket: the messages to its agent with their anchors, the agent's proposals and a hook's offer, the proposal mode |
| `forge-contracts/BoardVocabulary` | the values of the board document's unions a view iterates or compares, each as a list in forge's order and its type, from forge 7.2 those of the approval of the code among them, from forge 7.8 the agent's models, from forge 7.10 no document reading rules or standing `out-of-date` |
| `forge-contracts/BoardCommand` | `ForgeBoardCommand`, the board's command kinds of `POST /api/v3/commands` from forge 1.21, with their payloads (the one draft's commands, `ForgePipelineRecordCommand`, are `PipelineRecordDocuments`'); `ForgeArtifactSessionCommand`, the user's moves in the edit session of a markdown file of a ticket by its file name, with Compact, Clear and findings, from forge 7.0; from forge 6.3 the user's run again and move past of a hook a ticket waits on; from forge 7.1 the user's sign-off of each file, or every open one, of the approval a ticket waits at; from forge 7.2 the user's moves at Approve the code, the accept of a hook's red and the move by hand past an approval, with `merge-accept` and `merge-update` gone; from forge 7.7 a setup start with no agent, a setup step shown with `open`, and the commands that start, message and steer the pipeline agent beside a board document; from forge 7.8 no ticket document kind, `pipeline-agent-advise`, `pipeline-update-start`, setup draft edit, undo or discard, or `pipeline-constitution-edit` |
| `forge-contracts/BoardStreamHandshake` | the first event of `GET /api/v4/events`, `/api/v1/jobs/<jobId>/stream` and `/api/v1/profiles/<profileRunId>/stream` from forge 1.22, with the forge's system version and no id |
| `forge-contracts/HephaestusContractVersions` | the integer version each document carries in its own key, which a reader checks before it maps the document |

`SystemVersion`, `VersionsDocument` and the registry's logic are the `system-versions` package's, which names no server either.

## What it holds, and what it does not

Types, versions, the registry, and the value lists of the unions its documents carry, only. No ingestion, migration, check or mapping lives here: each client maps the documents into its own
model at its own boundary. A type names the keys a client checks; a key no client checks may be left out. Forge's model, its readings and
its refusal wording stay in forge, which maps its model into these documents and these commands into its model in typed mappers of
its own.

## Versions

- **The system version** is forge's own, `major.minor` by interoperability, never this package's version: a minor change only adds, so
  every client built for that major keeps working; a major change may break one. Forge publishes it, with its **minimum supported**, the
  oldest forge version a client may have been built for and still be served, at `GET /api/versions`, a path never versioned and never
  removed. Forge alone decides the minimum, whoever calls it. Version 0.0 stood for every forge released before system versions, and
  forge 4.0 serves no client of forge 3 either.
- **REST endpoints are versioned by path**, `/api/v<n>/<endpoint>`, side by side; a breaking change to one endpoint is served at the next
  version beside the old. An answer carries no per-endpoint version. The message protocols (the monitor stream and the board's
  streams) carry the system version in their handshake, and the monitor stream in every message.
- **The compatibility registry** has one entry per thing forge keeps for clients of its versions: each versioned endpoint, and each
  compatibility path that is no endpoint (none since forge 2.0; the minimum supported is 7.10). Each names
  the forge version that introduced it and the last whose clients still need it. An entry forge has not shipped yet is marked `authored`.
  A client calls, of each endpoint, the version the registry serves the forge version it is built for.
- **The package version** (`package.json`) is this package's own semantic version. It says which types a build compiles against, never
  what runs: a running forge and a running client meet only on the wire. A forge system minor bump is a package minor bump; a system major
  bump, or a removed or changed type, a package major bump. The package is publishable, and an app depends on it by a version range
  (`workspace:^` in the repository), never `workspace:*`.

## Raising the minimum

```bash
bun run versions:raise-minimum 4.1
```

is a dry run: it lists what becomes removable at that minimum and what must stay, and changes nothing. Raising the minimum is then the
one-line change to `FORGE_SYSTEM_VERSIONS.minimumSupported`, after which `ForgeCompatibilityRegistry.spec.ts` fails until every listed
entry, and the code in forge it stands for, is removed, or its entry corrected.

## Verify

```bash
bun run verify
```

typechecks, lints and runs the specs: the contract versions hold together and the registry agrees with forge's versions; then
the architecture test in `architecture/` (`bun run test:architecture`) holds that no file of the package names a client.
