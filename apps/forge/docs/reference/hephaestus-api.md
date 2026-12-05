# The Hephaestus API

> **Question:** What does Hephaestus serve, to whom, and how does a client stay in step?
> **Time:** 15 minutes, or look one route up.
> **Read first:** [Overview](../concepts/overview.md), [Glossary](../glossary.md).

## In one screen

Each [board](../glossary.md#board) has one [Hephaestus](../glossary.md#hephaestus), and it serves one HTTP API on
`127.0.0.1`. Its clients are the CLI and monitors: separate programs that list
boards, read them and send User's commands. forge serves no page. The port is derived from the [tracker](../glossary.md#tracker) id. A client
reads `GET /api/versions` first, and calls each endpoint at the version path its forge version is served.

The User works in a client, which posts commands to the Hephaestus server and receives server-sent events. Most CLI
verbs write the board files themselves and then nudge the server; a few post a command or read the state. A monitor
reads with GET. The server answers by reading board files, job event logs and agent transcripts, and every read path
takes no lock.

The API has one write route, `POST /api/commands`, behind a bearer token, and one upload route, `POST /api/pictures`,
which stores a picture a later command names; most CLI verbs write the tracker themselves and only nudge. A client follows the board on `GET /api/events`, whose `board` event closes
every change and carries the whole internal `BoardState`, and reads the contract's document at `GET /api/board`.

A reconnect either replays what it missed or starts from a fresh `board`, so a client never applies events on top of
an older generation's state. The [generation](../glossary.md#generation) in an event id decides that. The
[code version](../glossary.md#code-version) tells, separately, whether Hephaestus runs other code.

Request guards stop a browser page of another origin. They are not what holds an agent
[session](../glossary.md#session): that is confinement.

## Routes

Every route passes the shared [request guards](#request-guards), so every route can also answer 403
`{refusal: 'forbidden', text}`. **Own guard** is what a route asks beyond them, and **Other statuses** lists only what
the route adds. An answer is JSON unless the row says otherwise. A refusal is `{refusal: <text>}`, a fixed word. A
401, a 403 and the 500 `read-failed` are `{refusal, text}`: the fixed word, and beside it the
sentence a client shows unedited, worded in `cli/hephaestus/routes/HephaestusRoutes.ts`; such a sentence names no command
line or flag, no page and no session: it names what is wrong. From
forge 1.21 a refusal of a command or a picture is forge's refusal document, `ForgeRefusalDocument` in
`packages/forge-contracts`: `{refusal: <code>, fields, text}`, the reason code, the facts the refusal names, and the
sentence the command line prints, which may name a command. A bare verb such as `status` is
`forge status`.

| Route | Own guard | Answer | Other statuses | Called by |
| --- | --- | --- | --- | --- |
| `GET /api/versions` | none | `{current, minimumSupported}`, see [System versions](#system-versions); never versioned and never removed | none, also while Hephaestus starts | every client, first |
| `GET /api/identity` | none | `HephaestusIdentity`: `identityVersion`, `application`, `trackerId`, `project`, `codeVersion`, `installVersion`, `talosProtocolVersion`, `processId`, `contracts`, see [Contracts](#contracts) | 503 `starting` until the folder watch has started | `start`, `status`, a monitor |
| `GET /api/state` | bearer token | `BoardState`, read fresh for this request; internal, at no versioned path | 401 `unauthorized`; 500 `read-failed` when the read throws | `status` |
| `GET /api/board` | bearer token | `ForgeBoardDocument`, read fresh for this request, see [The board document](#the-board-document) | 401 `unauthorized`; 500 `read-failed` when the read throws | a monitor |
| `GET /api/summary` | none | `BoardSummary`, see [The summary contract](#the-summary-contract) | 500 `read-failed` when the read throws | a monitor |
| `GET /api/monitor` | bearer token | `MonitorSnapshot`, read fresh for this request, see [The monitor contract](#the-monitor-contract) | 401 `unauthorized`; 500 `read-failed` when the read throws; 503 `starting` before Hephaestus took its generation | a monitor |
| `GET /api/presence` | bearer token | `ForgePresenceDocument`, read fresh for this request, see [The presence contract](#the-presence-contract) | 401 `unauthorized`; 500 `read-failed` when the read throws; 503 `starting` until this generation's presence record holds its start's classification | a monitor |
| `GET /api/crash-log?number=<n>` | bearer token | `ForgeCrashLogDocument` of crash log `<n>`, the newest without the query, see [The presence contract](#the-presence-contract) | 401 `unauthorized`; 404 `{refusal: 'no-crash-log', fields: {number}, text}`, the refusal's code, its fields and the command line's sentence, for a number with no log, a query that is no whole number from 1, or no log at all; 500 `read-failed` for a log that cannot be read | a monitor |
| `GET /api/monitor/events` | bearer token | Server-sent events, a `handshake` and then one `monitor` event per changed snapshot, see [The monitor stream](#the-monitor-stream) | 401 `unauthorized`; 404 `not-ready` until the first snapshot was published | a monitor |
| `GET /api/events` | bearer token | Server-sent events, see [The event stream](#the-event-stream) | 401 `unauthorized`; 404 `not-ready` until the [event broker](#the-event-stream) exists | a monitor, `cli/testing/CutoverSmoke.ts` |
| `POST /api/commands` | bearer token | `{controlVersion, outcome, result}`, see [Commands](#commands) | 400, 401, 409, 413, 423, 500 | a monitor, `stop`, `restart`, `update` |
| `GET /api/pipeline/versions` | bearer token | `PipelineVersionsDocument`, every applied version without its definition, lowest number first, from forge 6.0, see [The pipeline record](#the-pipeline-record) | 401 `unauthorized`; 500 `read-failed` when the read throws | a monitor |
| `GET /api/pipeline/versions/<n>` | bearer token | `PipelineVersionReadingDocument`: `readable` with version `<n>` and its definition, or `older` or `malformed` for versions forge cannot read, as the two sibling routes answer them, from forge 6.0 | 401 `unauthorized`; 404 `{refusal, fields, text}`, the refusal document of `unknown-pipeline-version` for a number no readable list holds; 404 `not-found` for `<n>` that is no whole number from 1 | a monitor |
| `GET /api/tickets/<ticket>/artifacts` | bearer token | `ForgeTicketArtifactsDocument` of the ticket, read fresh for this request through the storage port, from forge 6.1, see [A ticket's artifacts](#a-tickets-artifacts) | 401 `unauthorized`; 404 `{refusal, fields, text}`, the refusal document of `no-readable-ticket` for a reference that names no ticket; 500 `read-failed` when the read throws | a monitor |
| `GET /api/tickets/<ticket>/artifacts/<name>?version=<v>` | bearer token; `<name>` a file name of letters, digits, `.`, `-` and `_` | The file's bytes at `<v>`, at its current version without one, as `application/octet-stream` with `X-Content-Type-Options: nosniff`, `Content-Security-Policy: sandbox` and `Cache-Control: no-store`, from forge 6.1 | 401 `unauthorized`; 404 `{refusal: 'artifact-not-served', verdict}` for a file not delivered, withdrawn (without a version), damaged, unreachable or of a record that cannot be used; 404 the refusal document of `no-readable-ticket`; 404 `not-found` for a version that is no SHA-256 | a monitor |
| `GET /api/tickets/<ticket>/code-change` | bearer token | `ForgeTicketCodeChangeDocument`: the ticket's branch, the line it lands on, and the change since the branch left it, each commit with who in the ticket's runs made it, the files and git's diff, or `no-branch` or `unreadable`, read from git at the repository root for this request, from forge 7.6, see [A ticket's artifacts](#a-tickets-artifacts) | 401 `unauthorized`; 404 the refusal document of `no-readable-ticket`; 500 `read-failed` when the read throws | a monitor |
| `GET /api/artifact-storages` | bearer token | `ForgeArtifactStoragesDocument`: each storage installed on the machine with its reachability, and the applied version's choice, `null` while none is applied, from forge 6.1 | 401 `unauthorized`; 500 `read-failed` when the read throws | a monitor |
| `GET /api/pipeline/draft` | bearer token | `PipelineDraftReadingDocument`, the one draft with its changes, their count and whether it differs from its base, from forge 6.0 | 401 `unauthorized`; 500 `read-failed` when the read throws | a monitor |
| `GET /api/pipeline/board-documents` | bearer token | `BoardDocumentsReadingDocument`: the board's documents on the main line and in the draft, each step's instructions with forge's default and the copy's origin, and the Board artifacts of the applied version and of the draft, or `main-line-unreadable` with the path git could not answer for, from forge 7.5, see [The board's documents](#the-boards-documents) | 401 `unauthorized`; 500 `read-failed` when the read throws | a monitor |
| `GET /api/pipeline/board-documents/<document>/versions` | bearer token; `<document>` `constitution`, a copyable step's key or a hook's id | `BoardDocumentVersionsReadingDocument`: the commits of the main line that changed the document's file, newest first, from forge 7.5 | 401 `unauthorized`; 404 `not-found` for a segment that names no board document | a monitor |
| `GET /api/pipeline/board-documents/<document>/versions/<commit>` | bearer token; `<commit>` hex digits | `BoardDocumentVersionReadingDocument`: the document's text at that commit, from forge 7.5 | 401 `unauthorized`; 404 `not-found` for a segment that names no board document, or a commit that is none of its versions or removed the file | a monitor |
| `POST /api/pictures` | bearer token; a raw body, the picture's bytes | `{pictureId, bytes, mediaType}`: the picture stored owner-only as `<data>/pictures/<pictureId>.<extension>`, its id the sha256 of its bytes and its type read from its first bytes, never from `Content-Type` | 400 `malformed-body` for an empty body; 401 `unauthorized`; 413 `{refusal: 'picture-too-large', fields, text}` over `PICTURE_SIZE_LIMIT_BYTES`, the largest picture whose base64 fits the vendor's `PICTURE_ENCODED_SIZE_LIMIT_BYTES`, refused unread on a `Content-Length` over it and read no further than past it otherwise; 415 `{refusal: 'picture-type-unsupported', fields, text}` for a type outside `ACCEPTED_PICTURE_MEDIA_TYPES` | a monitor |
| `GET /api/pictures/<id>` | bearer token; `<id>` 64 hex digits | The picture's bytes with its stored type, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: sandbox` and `Cache-Control: no-store` | 401 `unauthorized`; 404 `not-found` | a monitor |
| `POST /api/nudge` | none | `{outcome: 'done'}`; schedules a [Pass](../glossary.md#pass), any body ignored | none | every CLI verb that wrote the tracker |
| `GET /api/jobs/<J>/stream` | bearer token | Server-sent events, see [The transcript stream](#the-transcript-stream) | 401 `unauthorized`; 404 `not-found` | a monitor |
| `GET /api/profiles/<P>/stream` | bearer token | Server-sent events, see [The gate profile stream](#the-gate-profile-stream) | 401 `unauthorized`; 404 `not-found` for a run `gate-profiles.json` does not hold, or a cursor that is no line number | a monitor, for a gate profile's log |
| `GET /api/jobs/<J>/files/<name>` | bearer token; `<name>` in `SERVED_JOB_FILE_NAMES` | The file as `text/plain; charset=utf-8` under `Content-Security-Policy: sandbox` | 401 `unauthorized`; 404 `not-found` | no caller in this repository |
| `/api/v<n>/<endpoint>` | the unversioned route's | The unversioned route's answer, for each endpoint the registry serves at `v<n>`, see [Versioned paths](#versioned-paths) | 404 `not-found` for a version or an endpoint the registry does not serve | a monitor |
| Anything else, every path outside `/api/` included | none | 404 `not-found` | | |

`SERVED_JOB_FILE_NAMES` is exactly `report.json` and `gate.log`, so a [child record](../glossary.md#child-record) or an
event log, which [Talos](../glossary.md#talos) writes, is never served as a file. The file route answers 404 for any
other name before it looks at the job.

A [job](../glossary.md#job) route needs a job id matching `/^J\d+$/` and an existing job folder. A path segment holding
a percent escape matches no route and gets 404, because neither job ids nor served names need decoding.

> **Careful.** A read route that throws, `GET /api/state`, `GET /api/summary` or `GET /api/monitor` on a malformed
> `progress.json` for one, answers 500 `{refusal: 'read-failed', text}`. `POST /api/commands` has no handler above it
> for any throw other than `OperationRefusal` or `TypeError`, so Bun answers a plain-text 500 `Something went wrong!`,
> with no JSON body and no CSP. The event stream behaves differently, see [BoardState](#boardstate).

## Request guards

Three guards run before routing, in this order: Host, Origin and no preflight. The first failure answers 403
`{refusal: 'forbidden'}`. One more sits inside its routes: the bearer token, the only credential. Two CSPs mark the
answers, and the bind is set at the socket. No route trusts a request header a local program can forge, such as
`Sec-Fetch-Site`, as proof of who is asking.

| Guard | Where | Rule | Failure | Attack it stops |
| --- | --- | --- | --- | --- |
| Bind | Socket | `Bun.serve` on `127.0.0.1`, `reusePort: false` | No connection | A request from another machine; a second process sharing the port |
| Host | Before routing | Exactly `127.0.0.1:<port>` or `localhost:<port>` | 403 `forbidden` | DNS rebinding: a foreign name resolved to loopback carries its own name as Host |
| Origin | Before routing | Absent, or `http://127.0.0.1:<port>`, or `http://localhost:<port>`. The text `null` is refused. | 403 `forbidden` | A page elsewhere reading or writing the API, a monitor's page included |
| No preflight | Before routing | `OPTIONS` is always refused | 403 `forbidden` | A cross-origin write that needs permission. No answer anywhere carries a CORS header, so permission cannot be given. |
| Bearer token | In every route but `/api/versions`, `/api/identity`, `/api/summary` and `/api/nudge` | Compared with `timingSafeEqual`, lengths first; a cookie counts for nothing | 401 `unauthorized` | Another user of the machine, or an unconfined process, reading the board over the shared loopback port; a write with no token; guessing a token by timing |
| API CSP | On the answer | `API_CONTENT_SECURITY_POLICY`, `default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`, on every answer that sets no CSP of its own, a guard's 403 included | None, it is a header | An answer opened in a browser loading or posting anything; any page framing an answer |
| File CSP | On the answer | `sandbox` on a served job file and a served picture, which is also `nosniff` | None, it is a header | Agent text or a picture opened in a browser running as the API's origin |

The loopback port is shared by every user of the machine, so the data routes ask who reads: a reader shows the bearer
token from the file the Hephaestus lock names, as `status` and a monitor's server do.
`GET /api/versions`, `GET /api/identity`, `GET /api/summary` and `POST /api/nudge` stay open: the versions, identity and
the summary carry no ticket text, a monitor's server reads them with no token, and a nudge carries no data and only
schedules a Pass.

No route hands out the token, and no answer is readable across origins, so the token never reaches a page. Every
Hephaestus start writes a fresh token to the file the [Hephaestus lock](../glossary.md#hephaestus-lock) names, so a
client that reads 401 reads the file again.

> **Careful.** A process of the same user can read the token file. A session cannot, because its profile denies the
> file and limits its network.

## Commands

`POST /api/commands` takes one `ControlCommand` as JSON, `{kind, ...}`. `CONTROL_COMMAND_KINDS` holds 81 kinds. Three
of them are a client's controls for verbs that once needed a terminal: `chart-range-set` (`range`), `tracker-clear`
(`clear`) and `ticket-deliver-by-hand` (`ticket deliver --by-hand`). They are [board commands](#board-commands) of the
contract from forge 1.21.

The pipeline kinds each name the CLI verb that sends the same command, and the [CLI reference](../cli.md) says what
each does:

| Kinds | CLI verbs |
| --- | --- |
| `pipeline-setup-start`, `pipeline-update-start`, `pipeline-setup-billing`, `pipeline-setup-step`, `pipeline-setup-answer`, `pipeline-constitution-edit`, `pipeline-draft-edit`, `pipeline-draft-undo`, `pipeline-draft-discard`, `pipeline-check`, `pipeline-setup-start-over`, `pipeline-setup-resume`, `pipeline-apply`, `pipeline-apply-cancel` | The `pipeline` verbs of [Pipeline setup](../cli.md#pipeline-setup) |
| `gate-profile-start`, `gate-profile-stop` | `pipeline profile`, `pipeline profile-stop` ([Gate profiles](../cli.md#gate-profiles)) |
| `pipeline-agent-advise` | `advise` |
| `ticket-track-set`, `track-merge-to-main`, `track-bring-main-in`, `track-kind-set`, `track-kind-switch-cancel` | `ticket track`, `track merge`, `track bring-main-in`, `track kind`, `track cancel-switch` ([Tracks](../cli.md#tracks)) |
| `interrupted-work-resume` | `resume` ([Jobs and sessions](../cli.md#resume)) |
| `pipeline-prepare-step-set`, `pipeline-gate-add`, `pipeline-gate-order`, `pipeline-gates-none`, `pipeline-gate-remove`, `pipeline-approval-set` | The `gate` writes of [Concurrency and gates](../cli.md#concurrency-and-gates) |
| `pipeline-finding-record`, `pipeline-question-ask`, `pipeline-constitution-draft`, `pipeline-draft-propose`, `pipeline-step-ready` | The [pipeline agent's verbs](../cli.md#the-pipeline-agents-verbs), relayed through its job's Hatch |

The route reads a board command whole (see [Board commands](#board-commands)); for every other kind it checks only
`kind`. Each setup, profile and pipeline agent applier reads its own fields and refuses a missing or misshapen one
`malformed-setup-command`, naming the field. A pipeline agent's job may relay only its five verbs and
`question options`; `gate-profile-start` and `pipeline-check` come only from User.

![The route checks the token, answering 401, then the JSON and the kind, either failure answering 400. A runtime command leaves here and answers 200, meaning received; a restart whose preflight failed answers 409. Any other command answers 423 during the install hold. Otherwise it is applied in a lock hold of its own: 409 or 400 on failure, or 200 with a Pass woken.](../figures/hephaestus-api/command-route.png)

*Notice that a runtime command answers 200 before anything has happened.*

| Status | Body | Meaning |
| --- | --- | --- |
| 200 | `{controlVersion, outcome, result}` | Applied in a [lock hold](../glossary.md#lock-hold) of its own, and a Pass was woken. `result` is what the control function returned. |
| 400 | `{controlVersion, refusal: 'malformed-body', fields: {}, text}` | Not JSON, not an object, an unknown `kind`, a `now` that is not a boolean, a `limit` of `machine-agent-limit-set` or `concurrency-set` that is not a number, a `mode` of `job-stop-all` that is not `stop` or `wind-down`, a `target` of `interrupted-work-resume` that is neither `all`, `network-outage`, `{jobId}` nor `{ticketReference}` with text, a board command that does not read as its `ForgeBoardCommand`, or a control function reading a field the body lacks. Nothing was written. |
| 401 | `{refusal: 'unauthorized', text}` | No token, a wrong one, or no token written yet. |
| 413 | `{controlVersion, refusal: 'body-too-large', fields: {bytes, boundBytes}, text}` | From forge 4.2, a body larger than `COMMAND_BODY_BOUND_BYTES` (1 MiB), which a ticket document's save of a whole document stays within. The body is read no further and nothing was written. |
| 409 | `{controlVersion, refusal: <code>, fields, text: <sentence>}` | The write was refused. The code is the refusal's reason code, such as `machine-agent-limit-above-cpus`; `fields` are the facts its detail names, without the field the code already says (a board refusal's `reason`, another detail's `kind`); from forge 1.21 the sentence is the one the command line prints (`OperationRefusalWordingUtil.messageOf`), which may name a command, and a client shows it verbatim. [Refusals](refusals.md) lists each sentence. |
| 423 | `{controlVersion, refusal: 'launches-held-by-install-change', fields: {}, text}` | The install hold: the [install version](../glossary.md#install-version) changed, so every command but `hephaestus-stop`, `hephaestus-restart`, `talos-restart` and `machine-agent-limit-set` is refused, a job stop included. A restart lifts the 423 while it runs. |
| 500 | Plain text | Any other throw, as under [Routes](#routes). |

`outcome` is `done`, or `nothing-to-do` when the control function reports `changed: false`, as for an edit to the same
text. It is never a failure: a refusal has its own status.

A command carries no idempotency key, so a resend is applied again. A client that gets a 200 whose body it cannot
read should say that Hephaestus may have applied the command and that its answer was lost, never that Hephaestus could not
be reached, and keep the text it sent, so User checks the board before sending it again.

`hephaestus-stop` and `hephaestus-restart` are the two runtime commands, `{kind, now}`. `now` is the `--now` flag of
`stop` and `restart`. They write nothing to the board and go to the running Hephaestus, so they are taken during the
install hold. `hephaestus-stop` answers 200 `{outcome: 'done', result: {kind}}` before the work happens: a 200 here
means received, and `stop` then waits on the [Hephaestus lock](../glossary.md#hephaestus-lock) files for the result.
`hephaestus-restart` answers once the code on disk reported its preflight ([restart](../glossary.md#restart)): 200
when the preflight passed and the old Hephaestus is about to let go, or 409 `restart-failed`, with the fields
`successorCodeVersion`, `step`, `error` and `url`, when it failed, the old Hephaestus still driving. `restart` and `update`
then wait on the Hephaestus lock files for the successor to serve.

> **As built.** The `now` of a restart goes nowhere, and a stop arriving once a restart let go of the board is answered and dropped; one arriving during the preflight is taken.
> The install hold refuses a job stop too.

`talos-restart` `{kind}`, from forge 1.23, is the third runtime command: the clean restart of the board's
[Talos](../glossary.md#talos), the command of `talos-restart`. The running Hephaestus sends Talos its quit frame
with reason `restart`, and answers 200 `{outcome: 'done', result: {kind}}` once Talos took it, or `nothing-to-do` when
no Talos took it: none is connected, it is quitting already, it did not answer, or a restart runs. Talos then asks
each agent to stop at the end of its turn, for at most 10 seconds, and quits; Hephaestus's next pass starts the right
Talos, and each agent Talos recorded as paused resumes by itself under it, never counted as a crash. It writes nothing
to the board, so it is taken during the install hold, and it is never relayed from a job.

`machine-agent-limit-set` `{kind, limit}` sets the machine agent limit in `<monitor>/machine-limits.json`, the one
`machine limit <n>` sets: it changes no board, so it is applied in no lock hold and is taken during the install hold. A
limit above the CPU count answers 409 `machine-agent-limit-above-cpus` and writes nothing.

### Control contract 3

The control contract is what a monitor may send and what it gets back. It names ten kinds, `CONTROL_CONTRACT_KINDS` in
`src/shared/constants/HephaestusApiContracts.ts`: `hephaestus-pause`, `hephaestus-unpause`, `hephaestus-stop {now}`,
`hephaestus-restart {now}`, `concurrency-set {limit}`, `job-stop-all {mode}`, `machine-agent-limit-set {limit}`, from
forge 1.20, `interrupted-work-resume {target}`, from forge 1.23, `talos-restart`, and, from forge 4.1,
`machine-agent-program-set {vendor, programPath}`: this machine's program of an agent vendor, which every forge that
follows the machine starts, run once with its version arguments before it is stored in `<monitor>/config.json` and
refused 409 `agent-program-does-not-run` when it does not run, as `machine agent <path>` does, in no hold. Each answer carries
`controlVersion` 3. A 200 answers `outcome` `done` or `nothing-to-do`, and `result`, the control function's own record, which is outside the contract; a 400, a 409
and a 423 answer `refusal`, a code, `fields`, its facts (`{}` on a 400 and a 423), and `text`, from forge 1.21 the sentence the
command line prints; a 401 answers `unauthorized`. A `concurrency-set` `limit`
outside 1 to 10 answers 409 `concurrency-limit-out-of-range` and writes nothing.

`interrupted-work-resume` is User's resume of interrupted work, the command of `resume`. Its `target` is `{jobId}`,
`{ticketReference}`, `'all'` (every job that waits for an instruction, and every `interrupted:` hold lifted) or
`'network-outage'` (every job that ended on a network outage). It records an instruction the next Pass carries out under
every hold a resume obeys, and lifts an `interrupted:` hold with `ticket-interrupted-hold-lifted`, never `ticket-unheld`.
A job that is not interrupted answers 409 `job-not-interrupted`, a ticket with no interrupted job and no `interrupted:`
hold 409 `ticket-not-interrupted`, and an unknown ticket 409 as every ticket lookup does. `'all'` and `'network-outage'`
with nothing waiting answer `nothing-to-do`, so a monitor may send them to every forge. `hephaestus-unpause` undoes a pause.
`cli/hephaestus/routes/CommandRoute.controlContract.spec.ts` pins each kind's body and answer. A change to one of them
raises the system version in the same change, its minor when the change only adds; the other kinds may change and keep it.

`contracts.control` on the identity and `controlVersion` are 3 from forge 3.0, which named the four lifecycle kinds
for Hephaestus. They stay 3 while a minor adds kinds: a client compares the number
for equality, so a raise would cut it off every control under a minor. The system version is what announces a kind; a
client sends it only to a forge that new or newer.

### Board commands

From forge 1.21 the contract also names the board's commands, the kinds a view sends: `ForgeBoardCommand` in
`forge-contracts/BoardCommand`, listed as `BOARD_COMMAND_CONTRACT_KINDS` in `src/shared/constants/HephaestusApiContracts.ts`.
They are part of the contract under `controlVersion` 3, with the answers of control contract 3. The 51 kinds are
`agent-look-again` (from forge 4.1: the forge runs its agent's program once again, so the views read whether it runs,
and launches every job that stood not launched, the `gate look-again` verb), `chart-range-set`, from forge 7.2 the moves at Approve the
code `code-approve` (`{ ticketReference, notes, confirmed }`, `confirmed` a list of `uncommitted-changes` and
`not-descending-from-the-review-start`, the `code approve` verb), `code-bring-up`, `code-review-as-it-is` (`{ ticketReference }`, the
`code bring-up` and `code review-as-it-is` verbs) and `code-bring-up-abandon` (`{ ticketReference, confirmed }`, `confirmed` a list of
`drops-uncommitted-changes`, the `code bring-up-abandon` verb), `decision-answer`, `gate-profile-start`, `gate-profile-stop`, `intake-close`, `intake-start`,
`job-fresh`, `job-message`, `job-stop`, `pipeline-agent-advise`, `pipeline-agent-set`
(from forge 4.1, `{ agent }`, the forge's agent, the `gate agent` verb), `pipeline-apply`,
`pipeline-apply-cancel`, `pipeline-assistant-set` (the Assistant's switch, `{ on }`, the `gate assistant` verb),
`pipeline-check`, `pipeline-constitution-edit`, `pipeline-draft-discard`,
`pipeline-draft-edit`, `pipeline-draft-undo`, `pipeline-setup-agent` (from forge 4.1, `{ setupId, agent }`, the
`pipeline agent` verb), `pipeline-setup-answer`, `pipeline-setup-billing`, `pipeline-setup-resume`,
`pipeline-setup-start` (`{ agent, billing?, replacesUnreadablePipeline }`: the agent from forge 4.1, required and the
billing optional from forge 4.3), `pipeline-setup-start-over`, `pipeline-setup-step`,
`pipeline-tools-set` (from forge 4.1, `{ tools }`, each `{ name, path? }` or `null`, the `gate tools` verb),
`pipeline-update-start`, `ticket-approval-move-past` (from forge 7.2, `{ ticketReference, reason }`, the `ticket move-past-approval`
verb), `ticket-deliver-by-hand`, `ticket-hold`, `ticket-hook-run-again` and `ticket-hook-move-past` (from forge
6.3, `{ ticketReference, hookId, reason }`, the `ticket rerun-hook` and `ticket move-past-hook` verbs), `ticket-hook-red-accept` (from
forge 7.2, `{ ticketReference, hookId, reason }`, the `ticket accept-red` verb), `ticket-network`, `ticket-park`, `ticket-priority`,
`ticket-ready`, `ticket-sign-off` (from forge 7.1, `{ ticketReference, signOffs }`, `signOffs` a list of `{ file, version? }`, `file`
a file's name or `null` for the code and `version` the one User saw, or `every-open-file`; the `ticket sign-off` verb), `ticket-track-set` (from forge 5.0, `{ ticketReferences, line }`, `line` the main line
`{ kind: 'main-line' }`, a track `{ kind: 'track', epicKey }` or a new track `{ kind: 'new-track', epicKey, title,
trackKind, reason? }`, the `ticket track` verb), `ticket-unhold`,
`track-bring-main-in` and `track-merge-to-main` (from forge 5.0, `{ epicKey }`, the `track bring-main-in` and `track
merge` verbs), `track-kind-set` (from forge 5.0, `{ epicKey, trackKind, afterTicketReference }`, the `track kind`
verb), `track-kind-switch-cancel` (from forge 5.0, `{ epicKey }`) and `tracker-clear`. From forge 6.0 the list also holds the five commands of
the pipeline's one draft, `ForgePipelineRecordCommand` in `forge-contracts/PipelineRecordDocuments`, see [The pipeline
record](#the-pipeline-record). A kind in neither list may change without raising the system
version.

From forge 4.2 the list also holds `ticket-document-approve` `{ticketReference, document, version}` (`document` `spec` or
`plan`), `ForgeTicketDocumentCommand` in `forge-contracts/BoardCommand`, which from forge 7.1 signs off the document's file as
`ticket-sign-off` would, and stays until a client of `ticket-sign-off` replaces its last sender. From forge 7.0 it holds User's ten moves in the edit
session of a markdown file of a ticket, `ForgeArtifactSessionCommand`, each naming `ticketReference` and `fileName`:
`artifact-session-save` `{baseVersion, markdown}` (`baseVersion` the version the text was made on, `null` for the first),
`artifact-session-comment` `{anchor, text}` (`anchor` a `CommentAnchorDocument`, or `null` for a message on no lines),
`artifact-session-comment-withdraw` `{messageId}`, `artifact-session-proposal-apply` `{proposalId, replacementLines?}`
(one list of lines per edit, when User changed them first), `artifact-session-proposal-discard` `{proposalId}`,
`artifact-session-mode-set` `{mode}` (`ask-first` or `auto-apply`), `artifact-session-turn-stop`, `artifact-session-compact`
and `artifact-session-clear` (the file's agent ends, and the next starts with the conversation so far or with the file
alone), and `artifact-findings-send` `{text}` (to the agent that made the file's current version). Each is refused
`artifact-not-at-its-step` for a file past or before its step. The kinds `ticket-document-save` to `ticket-document-turn-stop`
and `ticket-document-effect-read` of forge 4.2 are no client's from 7.0: nothing asks for an effect reading. No ticket's
`offers` names them: a client reads where a ticket's files stand from [a ticket's artifacts](#a-tickets-artifacts). A key a
comment's anchor, its ranges or its diagram do not name makes the body malformed, and so do a range that ends before it
starts and a line number below 1.

The route reads a body of a board kind field by field into its `ForgeBoardCommand`
(`src/adapters/board-commands/utils/BoardCommandReadingUtil.ts`) and maps it into forge's own command
(`BoardCommandMappingUtil.controlCommandOf`). A missing or misshapen field answers 400 `malformed-body`; a key the kind
does not name is left behind.

An `agent`, `{ vendor, program }`, names its program as `{ follows: 'machine' }` or `{ pinned: <absolute path> }`. A
command that carries one (`pipeline-agent-set`, `pipeline-setup-agent`, `pipeline-setup-start`) runs that program once
with the vendor's version arguments before the hold, bounded by 10 seconds, and answers 409
`agent-program-does-not-run`, writing nothing, when it is not there, cannot run, fails, outlives the bound or answers as
another program. That run searches what a launch searches: the folders of the forge's approved tools, the program's own
folder and the system's; a run that fails names the first line it printed. A tool sent by its name alone, in
`pipeline-tools-set` or a draft's `tools` edit, is found in the places installers put programs before the hold, and one
found nowhere answers 409 `tool-not-found`. One sent with its path that is no program there, or that lies inside a
registered forge's repository or this forge's worktrees, answers 409 `tool-refused`.

`pipeline-draft-edit` carries typed edits, `PipelineDraftEditDocument`, each addressed by its `target`: `gate`
`{name, value}`, `phase-order` `{phase, names}`, `prepare` `{name, value}`, `prepare-order` `{names}`, `review`,
`constitution`, `airlock` and, from forge 4.1, `tools` `{value}`, `role` `{role, value}` and `approval` `{approval, value}`. A
`null` value removes what the edit names. An edit written as a field string, `{field, value}`, is no typed edit: the route
answers 400. Only the pipeline agent's `pipeline-draft-propose` names fields.
`cli/hephaestus/routes/CommandRoute.boardContract.spec.ts` pins the list against the package's union.

### A client and the token

A Hephaestus start rotates the token. A client that reads a 401 reads the token file again and posts once more.

`job-message` and `intake-start` take `pictures: [{pictureId, name}]`, at most `PICTURES_PER_MESSAGE_LIMIT` (4), each
uploaded to `POST /api/pictures` first. The control service refuses `too-many-pictures` and `picture-unknown`, a picture
the store does not hold, before the Board; the Board refuses `pictures-not-taken` for any job but a product owner, and
`intake-empty` for a blank request with no picture. The CLI verbs take no picture. A picture is sent to the session as
an image block of the chat line, read from the store when the line is written: a message's from its `job-messaged`
record, a reopening's from its `job-reopened` record, and a product owner's request with the first message of each of
its sessions, a fresh one after a replacement included.

## The event stream

Each state change becomes an ordered run of events, and `board` closes it. A client that replaces its state on each
`board` and ignores every other event is complete.

![A publish that shows job J12 for the first time past launching sends a synthetic launching job event, the real job event, a decision event and then board. When the decision is answered and leaves, only a board event is sent. When only the page's render stamp moved, nothing is sent.](../figures/hephaestus-api/one-publish.png)

*Notice the middle row: a decision that left the board has no event of its own.*

The event broker, `EventBroker`, is created once Hephaestus holds the Hephaestus lock and lives as long as that
generation, so a successor starts with a new broker. A publish happens after every
Pass, at every [sweep](../glossary.md#sweep), and once at start. Each reads the board without a lock into a
`BoardState` and hands it to `EventBroker.publishState`, which compares it with the last one.

| Event | `data` | Sent when |
| --- | --- | --- |
| `job` | A `BoardState` job, or an `endedJobs` entry with `state: 'ended'` | That job's JSON changed |
| `decision` | The open [decision](../glossary.md#decision) | It appeared or changed |
| `incident` | The open [incident](../glossary.md#incident) | It appeared or changed |
| `hephaestus` | `BoardState.hephaestus` | It changed |
| `usage` | `BoardState.usage` | It changed |
| `profile` | One `profileRuns` entry | That gate profile run appeared or changed |
| `pipeline` | `{pipeline, pipelineSetup, pipelineFlow}` of the `BoardState` | The stored pipeline, the setup record, its draft or the flow changed; always directly before `board`, so the flow can animate its marks |
| `documents` | `{ticketId}` | From forge 4.2: what the ticket's documents serve changed, its record or, beside it, the ticket's status, a document's review switch or its live agent, so a client that shows them reads [the ticket's artifacts](#a-tickets-artifacts) again; a publish that changed only a record sends it and then `board`. |
| `board` | The whole `BoardState` | Anything changed; always last |

On connect, before any other event, the stream sends one `handshake` event, `data: {"systemVersion": …}`, the `current`
of [System versions](#system-versions), from forge 1.22. It carries no `id:` line, so it never moves a client's
`Last-Event-ID` and a reconnect still replays from the last real event. The transcript stream and the gate profile
stream open with the same handshake; the package type is `BoardStreamHandshake`.

The rules of one publish:

- An event id is `<generation>-<n>`, `n` counting from 1 within one broker.
- Slices go in the table's order: jobs, ended jobs, decisions, incidents, `hephaestus`, `usage`, `profile`, `pipeline`, `documents`,
  then `board`. A profile run's output lines are never events: they go only on [its own
  stream](#the-gate-profile-stream).
- The first state of a broker sends only `board`, so a job already past `launching` in it gets no `launching` event.
- A state differing only in `page.payload.generatedAtEpochMilliseconds` sends nothing and spends no id.
- A record that left a list sends no slice event. Only the `board` of that publish removes it.
- After a broker's first state, a job a publish first shows past `launching` is sent as `launching` first, by a
  synthetic event. A client that connects fresh gets a `board` with each job as it stands.
- `endedJobs` lets a job launched and ended between two publishes reach the stream. `launchingJobOf` makes its
  `launching` event. A job that ended outside the `ENDED_JOBS_SHOWN` window of both states gets no event.

![State N shows job J13 in neither list and state N+1 only in endedJobs. publishState sends a synthetic launching job event with zeroed live, then the ended job event, then board.](../figures/hephaestus-api/job-no-publish-saw.png)

*Notice that the first event is synthetic: its `live` counts are zero whatever the job did.*

The stream also carries `: ping` every `SSE_HEARTBEAT_SECONDS` (5), and Bun's idle timeout is switched off for every
streaming route: this one, the transcript stream and the gate profile stream. On stop the server closes every open
stream, then stops gracefully, so the answer to a `hephaestus-stop` still arrives.

> **As built.** Each `board` carries every [ticket](../glossary.md#ticket) body and the whole question history.

## Reconnecting

Two signals travel apart: the generation settles which events a client gets, the code version whether Hephaestus
runs other code than before.

On reconnect the server replays the events after the `Last-Event-ID` when the id is of this generation and still
buffered, and otherwise sends a fresh board. Independently, once the stream is live after being down, a client may read
the identity to learn whether the code version moved. So a restart on the same code gives a fresh board and the same
code version.

The server side is `EventBroker.replayAfter`. The replay buffer holds the last `REPLAY_BUFFER_EVENTS` (256) events and
lives as long as the broker, so a restart empties it. An answer is one of:

| `Last-Event-ID` | Answer |
| --- | --- |
| Absent | Fresh: the newest state as `board`, carrying the newest id. Before the broker's first state a connect stays open and silent, and the first `board` arrives on the subscription. |
| Another generation | Fresh |
| This generation, scrolled out of the buffer | Fresh |
| This generation, buffered | Every event after it; nothing if it was the newest |

Replay or snapshot and the subscription happen in one synchronous step, so no event falls between them.

On the client side, a reconnect that sends `Last-Event-ID` gets the replay, and one without an id starts from a fresh
`board`. A client may drop a malformed event, since the next `board` repairs it. The port survives a restart, so the
URL stays valid.

The code signal is the identity's `codeVersion`: a client that reads `/api/identity` after a reconnect learns whether
Hephaestus runs other code than before. A 503 `starting` means ask again.

## BoardState

`BoardState` is the `status --json --full` document with the live parts laid over it, all from one reading of the board.
`GET /api/state` and the `board` event carry the same shape, and they read it on two roads. It is internal: the
command line reads it at `GET /api/state`, at no versioned path, and no registry entry
names `state`. The contract's document is [the board document](#the-board-document).

![A GET of /api/state or /api/summary calls readBoardState for that request and answers the BoardState, or its summary. A Pass end, a sweep or the start also calls readBoardState, and publishState compares the result with the last state and sends events. Both read the board files with no lock. A malformed file gives a route Bun's plain 500, and leaves the stream logging the failure and keeping its last board.](../figures/hephaestus-api/two-roads-to-board-state.png)

*Notice that the same malformed file gives a 500 on one road and a skipped publish on the other.*

`boardStateOf` in `src/services/hephaestus/BoardState.ts` assembles the document and `readBoardState` in
`cli/hephaestus/routes/BoardStateReader.ts` feeds it.

![Three stacked layers. The status keys read board files. jobs, decisions and incidents replace the status keys of those names and also read event logs, transcripts and Hephaestus memory. page, notices, mergeQueue, hephaestus, usage, questionHistory, endedJobs, ticketForecasts, launchSlots and pictureLimits are added, reading board files, git forecasts and Hephaestus memory.](../figures/hephaestus-api/board-state-layers.png)

*Notice how much one reading mixes: that mix is the cost of a state read.*

| Key | Produced by | Holds |
| --- | --- | --- |
| Status keys | `fullDocumentOf` | Stored progress fields, `tasks`, the worded `log`, `tickets`, `epics`, `drafts`, `concurrency`, `readyTickets`, `reviewWaitingTickets`, `pausedBuilds`, `ticketRows`, `tokensByOwner`, `ticketCountByStatus`. Their meaning is in the [CLI reference](../cli.md). |
| `concurrency` | `ConcurrencyUtil.concurrencyOf`, a status key | `{limit, agentsInFlight, freeSlots}`. `agentsInFlight` counts the live build and review jobs (`LaunchSlotUtil`), the count Hephaestus's launch gate reads; shown against `limit`. |
| `page` | `assemblePagePayload` | `{payload, tickets}`: the rendered ticket bodies and the `boardFacts` the views read |
| `jobs` | `Board.jobs`, `JobLiveFactsReader` | Every stored job plus `launchedAt`, the stamp of its newest `job-launched` record (`null` when the log lost it), `live`, and `lostLine`, `{line, cause}` of its newest `job-line-lost` record while that line waits for a resume, else `null`. A stored job carries `pendingOptionNotes` only while its notes wait for their question. Replaces the status document's `jobs`. |
| `decisions`, `incidents` | The Board | The open ones. Replaces the status document's. An option of an `agent-question` decision carries `touches`, `tradeOff` and `acceptanceEffect` only where the asking agent noted them with `question options`. |
| `notices` | The Pass's own state | The current [notices](../glossary.md#notice), held in memory |
| `mergeQueue` | `mergeQueueOf` | `queuedTicketIds`, `slots`, `targets`, below |
| `hephaestus` | `HephaestusForeground`, the Board | `state`, `url`, `generation`, `codeVersion`, `installVersion`, `restartWarning`, and `paused` from the Board. |
| `usage` | The [usage marker](../glossary.md#usage-marker) and `<monitor>/usage-windows.json` | `{resetsAt, window, windows}`: `resetsAt` and `window` both `null` when no limit was hit; `windows` the newest observation of each window seen (`{window, lengthHours, utilization, resetsAt}`, `utilization` a whole percent), empty before the first observation and under API billing |
| `questionHistory` | `questionHistoryOf` | Every log record naming a decision or incident, every record of an [Assistant](../glossary.md#assistant), [product owner](../glossary.md#product-owner) or pipeline agent job. Unbounded. |
| `endedJobs` | `endedJobsOf` | The newest `ENDED_JOBS_SHOWN` (32) that left, oldest first. A reopened job keeps only its latest ending. |
| `ticketForecasts` | `Board.ticketForecastsOf` | One per `committed`, `in-progress` or `in-review` ticket, none while no pipeline is set: its `steps` to the landing, its `currentStepIndex` and its `dependents`, below. Not in `status --json`. |
| `launchSlots` | `Board.launchSlots` | `{limit, slotJobIds, inProgressTicketIdsWithoutJob}`: the jobs holding a launch slot in launch order, counted through `LaunchSlotUtil` as `concurrency.agentsInFlight` is, so there are always as many; and, in board order, the `in-progress` tickets that no live job names. A view joins on these ids and copies no rule. Not in `status --json`. |
| `pipeline` | `pipelineFactsOf` | The stored pipeline as read: `readingVerdict` `absent`, `older` or `malformed` (with its `reason`), each but `absent` with `fileText`; or `readable` with the `pipeline`, its `contentHash`, its `fileText` and `application`. All of it is read from the applied version and the board settings, unreadable settings making it unreadable; `application` is the applied version's number as `appliedRevision`, its `appliedAt` and `appliedBy`, and `constitutionCommit`, the newest `pipeline-applied` record's only when an Apply wrote that version, else `null`. `application` is `null` only while no version is stored. Not in `status --json`. |
| `pipelineRecord` | `pipelineFactsOf` | What every state carries of the pipeline record: `appliedVersion`, `absent`, `readable` with the `version`, or `older` or `malformed` with its `problem`; and `draft`, `absent`, `readable` with its `summary` (`purpose`, `baseVersionNumber`, `revision`, `changeCount`, `differs`), or `older` or `malformed`; from forge 6.2 its `hookRules`, from forge 7.4 its `gateStatistics` and `prepareStepsRun` ([The pipeline record](#the-pipeline-record)). The version list and the draft's definition and changes are read only at their endpoints. Not in `status --json`. |
| `pipelineSetup` | `pipelineFactsOf` | `null` with no readable setup record; else the `record` and what a client reads off it, below. Not in `status --json`. |
| `pipelineFlow` | `pipelineFactsOf`, `pipelineFlowGraphOf` | The flow the Pipeline view draws: of the record's draft (`toolbarStage` `proposal` in a first setup, `editing` in an update or advise), or of the stored pipeline with no record (`live`); `null` when there is nothing to draw. Below. Not in `status --json`. |
| `profileRuns` | `pipelineFactsOf` | The newest [gate profile](../cli.md#gate-profiles) run of each gate and phase: `profileRunId`, from forge 7.4 `gateId` (the gate it is kept by, of the applied pipeline or the draft), `gateName` (the name the run executed it under), `phase`, `state`, `elapsedMilliseconds`, `cacheReport` (`hit`, `partial`, `miss` or `null`, the gate's [report](../cli.md#gate-reports)). Empty when `gate-profiles.json` holds none or cannot be read. Not in `status --json`. |
| `gateCacheMarks` | `pipelineFactsOf` | `{gateName, phase, cacheReport}`, of each gate in each phase whose newest run, a job's `gate-ran` or a profile run, by log order, reported `hit`, `partial` or `miss`; the gates step's pills mark it. Not in `status --json`. |
| `stepRunTimes` | `pipelineFactsOf` | `{stepKind, stepName, runMilliseconds, ending, at}`, with `phase` only on a step of a gate run: the newest `pipeline-step-ran` record of each step, kept by step kind, step name and phase, in the order each was first recorded, for the pipeline overview. Recorded and shown only. Not in `status --json`. |
| `pipelineHistory` | `pipelineFactsOf` | The newest `PIPELINE_HISTORY_RECORDS_SHOWN` (32) records that change the pipeline or pause and resume the board, newest first, for the live flow's "Earlier" list. A setup's own steps, findings and questions stay out. Not in `status --json`. |
| `pipelineChoices` | `pipelineFactsOf` | `{models, efforts}`: every model and effort in their order, so a client keeps no copy of the vocabulary. Not in `status --json`. |
| `pipelineAgentDefaults` | `pipelineFactsOf`, from `LaunchSettings.defaultAgentPairOf` | `{model, effort}`: the pair a pipeline agent launches on where the pipeline names none, which the setup steps show until the draft names one, so a client keeps no copy. Not in `status --json`. |
| `pictureLimits` | `boardStateOf`, from `HephaestusLimits.ts` | `{perMessage, sizeLimitBytes, mediaTypes}`, the bounds a picture is refused by, so a client refuses one before its upload and keeps no copy; `null` when the agent adapter's `capabilities.pictures` is false. Not in `status --json`. |

`questionHistory` exists because a settled record leaves the board, and the views still show it.

<details>
<summary><code>page.tickets[]</code> field by field</summary>

Each entry is the ticket's frontmatter plus the fields below. None is HTML: forge renders no Markdown. `bodyMarkdown` and the
excerpts are source text an agent wrote, so a reader renders the body with its raw HTML escaped and shows an excerpt
escaped.

| Field | Holds |
| --- | --- |
| `filePath` | The ticket file |
| `bodyMarkdown` | The whole body as stored Markdown, with a blank line put before each `A<n>.` item of `## Acceptance` that follows text, so a Markdown reader shows each item as its own paragraph |
| `sections[]` | Every `##` section in written order: `heading` (the text after `## `) and `markdown` (its source lines, blank lines around them dropped). A heading inside a code fence is a line, not a section. |
| `acceptanceItems[]` | The numbered items of the first `## Acceptance`: `label` (`A1`), `text` (continuation lines joined by a space) and `waived` (the Acceptance marks it `Waived:`). Empty when there is none. |

</details>

<details>
<summary><code>mergeQueue</code> field by field</summary>

| Field | Holds |
| --- | --- |
| `queuedTicketIds` | In-review tickets queued for a merge, in board order |
| `slots[]` | One per job holding an [Airlock](../glossary.md#airlock) slot: `jobId`, `target`, `phase` |
| `targets[]` | Every [target](../glossary.md#target) with an Airlock slot holder or a queued ticket, sorted. Empty when the reading has no forecasting. |
| `targets[].target` | The branch |
| `targets[].holder` | `{jobId, ticketIds, phase}`, or `null` |
| `targets[].order[]` | Waiting candidates in merge order: `ticketId`, `priority`, `againstTarget`, `conflictedFiles`, `conflictsCaused` |
| `order[].againstTarget` | `clean`, `conflicting` or `prediction-failed` |
| `order[].conflictedFiles` | Empty when clean, the files git named when conflicting, `null` when the prediction failed |
| `targets[].pairwiseConflicts` | Pairs, each holding at least one candidate clean against the target, whose mutual merge is not predicted clean: a conflict or a failed prediction |
| `targets[].targetMovedDecisionIds` | Open `target-moved` decisions of this target's tickets; always empty as built |

Forecasts are git work done during a read. `createMergeForecastCache` keeps a target's forecasts while its tip and every
candidate's tip stay put, and never keeps a failed prediction.

> **As built.** No `target-moved` decision opens, and one that did would name no ticket, so `targetMovedDecisionIds`
> matches nothing.

</details>

<details>
<summary><code>pipelineSetup</code> and <code>pipelineFlow</code> field by field</summary>

`pipelineFactsOf` in `src/services/render/PipelineFactsAssembly.ts` builds them. It runs no git: Hephaestus reads the
main line and passes the texts in.

| Field | Holds |
| --- | --- |
| `pipelineSetup.summary` | Counts for the resume summary: `stackItemCount`, `scriptCount`, `answeredResearchQuestionCount` (research questions only), `prepareStepCount`, `gateCountByPhase`, and `userEditsKeptCount`, User's edits that are not undone |
| `pipelineSetup.openQuestionCount` | The questions with no answer |
| `pipelineSetup.agentJobState` | The state of the record's agent job, `null` when no such job is on the board |
| `pipelineSetup.mainMovedByCommits` | Main's commits past the record's `snapshotCommit`, read from git and never stored |
| `pipelineSetup.constitutionMarkdown` | The constitution's Markdown as stored, `null` with no constitution |
| `pipelineSetup.constitutionOutline` | `{sectionCount, ruleCount}`: the `##` lines and the top-level `-` items |
| `pipelineSetup.annotations[]` | Each annotation with `lineIndex`, the zero-based index of the line it anchors to; one that anchors nowhere is left out |
| `pipelineSetup.readByRoles` | The roles whose instruction lists, of the draft or else the stored pipeline, hold the constitution |
| `pipelineSetup.applyState` | `null` with no Apply waiting; else the record's `applyRequest` plus `blockingFiles`, from the newest `pipeline-apply-held` record while `held`, and `ticketIdHoldingMain`, the ticket whose Airlock job holds the main line |
| `pipelineSetup.continueHold` | From forge 7.7: what holds back the current step's Continue now, the hold a press of it is refused `setup-continue-held` with: `agent-not-started`, `agent-reading`, `agent-writing`, `agent-proposing`, `questions-open` with its `count`, `agent-stopped`, or on Billing `no-agent-program`, `billing-not-chosen`, `api-key-not-set` with its `keyVariableName`, `cap-invalid`; `null` when nothing holds it, and on Apply |
| `pipelineSetup.billingKey` | From forge 7.7: `{keyVariableName, isSet}`, the variable the record's billing's key is read from and whether Hephaestus's environment sets it, never its value; `null` with no agent or billing, or a billing that needs no key |
| `pipelineSetup.apply` | From forge 7.7: `committedPaths`, each repository path Apply's one commit writes or removes, the setup draft's `boardDocumentChanges` in their order, and `ticketArtifactStorage`, the storage the setup's draft names (`null` with no draft), which `GET /api/v1/artifact-storages` describes |
| `pipelineFlow.nodes[]` | From `pipelineFlowGraphOf`, each instruction entry with its file name and its text on main cut at `INSTRUCTION_PREVIEW_LIMIT_CHARACTERS` (4000), and `questionIds`: the questions whose subject is the node (by id or kind) or, on a gates node, one of its gates |
| `pipelineFlow.occupants[]` | Live only: `{occupantKind, occupantId, nodeId, jobId, since}`, below |
| `pipelineFlow.changeList[]` | `{field, changeKind, editId}`: each field the draft changes against the stored pipeline, or the minimal one, `editId` the newest edit of that field that is not undone; a constitution whose text main does not hold is a `constitution` row. Empty live. |
| `pipelineFlow.ticketIdsInFlight` | The `in-progress`, `in-review` and `reviewed` tickets, which take a new pipeline at their next gate run |

Where an occupant stands, on the first of its nodes the flow draws:

| Job or ticket | Node |
| --- | --- |
| A build job | `gates-build` while `gating`, else `builder` |
| A review job | `merge-before-review` while `preparing`, when it catches up with main (Q5); `gates-review` while `gating`; `re-review` as a `re-reviewer`; else `review` |
| A bring-up job | `human-code-review`, whose branch it brings up to date, gating or not |
| A merge job in the Airlock | `re-review-in-airlock` (`re-reviewing`), `gates-merge` (`gating`), `fast-forward-main` (`landing`), else `merge-in-airlock` |
| A claimed filing draft, and a draft ticket a live product owner filed | `ticket-creation`, as `draft` and `ticket` occupants |
| A ticket queued for a merge that no job holds | `human-code-review` with merge approval on, else `ready-for-airlock` |

Since forge 7.0 no job enters `merging-main`, and the flow draws none of the nodes `merge-before-human-code-review`,
`re-review-before-human-code-review` and `gates-review-again`; the state stays in the contract's `JOB_STATES` until it
leaves forge's lists, entered by nothing, and so does the node placement `before-human-code-review` in `MergePlacement`,
which forge no longer sends. The job kind `bring-up`, with its outcomes `brought-up-to-date` and `bring-up-abandoned`,
reaches the board document's jobs and the log. A merge agent (its parent job stands for it), a session and the
constitution commit job are no occupant: the
constitution commit shows as `pipelineSetup.applyState`. `since` is the job's newest launch, the draft's claim or the
ticket's newest `merge-queued` record; it is only shown.

**Cost of a state read.** The tracked instruction texts and main's `forge/constitution.md` (one `git show` each) and
`mainMovedByCommits` (a commit count) are git work. `MainLineReads` in `src/services/hephaestus/` keeps the texts by
(main tip, path) and the count by (`snapshotCommit`, main tip) across reads, so a read whose main tip has not moved
runs only the `rev-parse` of the tip. A data-folder file is read from disk.

</details>

<details>
<summary><code>ticketForecasts</code> field by field</summary>

A forecast reads the facts the [Playbook](../glossary.md#playbook) reads and takes its attempt and round from it; it
decides nothing. `src/domain/tracker-model/Playbook.forecast.spec.ts` holds its first step to the step the Playbook takes.

| Field | Holds |
| --- | --- |
| `ticketId` | The ticket |
| `steps[]` | From the step under way, or the next one, to the landing, each with a `kind` below |
| `currentStepIndex` | `0` while a live build, review or merge job works on the ticket; `null` while nothing runs on it |
| `dependents[]` | Each `committed`, `in-progress` or `in-review` ticket whose unsettled dependencies name this one: `ticketId`, and `stillWaitingOnTicketIds`, its other unsettled dependencies |

| Step `kind` | Fields | When |
| --- | --- | --- |
| `at-hook-point` | `hookPoint` | From forge 6.3 in the board document: the ticket waits at a hook point, and nothing else starts on it until it leaves; `currentStepIndex` stays `null` |
| `hook-run` | `hookPoint`, `hookId`, `jobId` | From forge 6.3 in the board document: one per hook of that wait still to pass, in run order; `jobId` names its live run |
| `build` | `attempt`, `jobId` | A build, its attempt as the Playbook's `launch-build` carries it; `jobId` `null` until a builder takes it |
| `customs-and-gates` | `gateNames`, `jobId` | Customs checks the handoff and runs the build gates of the ticket's pipeline; `jobId` names the build job while it is `in-customs` or `gating` |
| `review` | `round`, `jobId` | Only with a review phase set; skipped for a ticket queued to land |
| `merge-approval` | `target` | Only with merge approval on and a target on the main line, until User accepted the ticket |
| `land` | `target` | A ticket on the main line, or a track's merge-to-main ticket, onto the main line |
| `integrate` | `target`, `track` | A ticket of a track, onto its track's branch; `await-merge-with-main` follows it |
| `await-merge-with-main` | `track` | A ticket of a track that has landed on its track: it is delivered when the track merges to main. A `reviewed` track ticket's forecast is this one step, with `currentStepIndex` `null` |

Every `target` is `null` when the reading carries no merge forecasting.

</details>

## Job live facts

`jobs[].live` says what a running job has done so far, read fresh on every state read. Its
[event logs](../glossary.md#event-log) are read through the agent adapter's mapper, and a lost subagent through the
adapter's `sessionSubagentsOf`. A malformed log adds nothing and does not fail the state.

| Field | Meaning | Read from |
| --- | --- | --- |
| `jobId` | The job | The job |
| `calls` | Distinct `messageId`s of the job's own assistant turns, across every [child instance](../glossary.md#child-instance). Cumulative, and shown only. | Event logs |
| `callBudget` | The job's bound in turns, recorded at its first launch, or its step's default where none is recorded, under the name it had as a budget of calls; `null` unless the job kind is `build` or `review` | The job |
| `tokens` | Input, output and both cache figures, counted once per `messageId`, the job's own and its subagents' | Event logs, transcripts |
| `toolCalls` | The job's own `tool-call` events | Event logs |
| `lastToolCall` | `{toolName, startedAt, running}` of the job's newest call; `running` holds until a result names its id | Event logs |
| `subagents[]` | `{parentToolUseId, toolCalls, lastToolCall, tokens, state, description}`, one per parent call. `state` is `running` while the event log holds the parent call with no result, else `ended`, so a rebuilt subagent whose parent call the log lost reads `ended`. `description` is the parent call's `description` input, or for a rebuilt subagent the one its `.meta.json` names; `null` without one. | Event logs, transcripts |
| `toolCallsWithSubagents` | `toolCalls` plus every subagent's | Both |
| `turn` | `mid-turn` while the newest child instance took more chat lines than its session printed results, else `between-turns`: whether a message sent now waits behind a turn. An answer line starts no turn. The Assistant's is its idle rule (`AssistantSession.assistantIsIdle`), the one its deliveries wait on, so a chat decided on the board makes it `mid-turn` before its line is written. `null` for a merge or refresh job and before the first child logged a line. | Event logs, the Assistant's chats |
| `messagesWaiting` | The job's `job-messaged` records its session has not taken yet: those without the `message-<n>` marker `JobControlDelivery` writes once Talos took the line; for the Assistant, those whose chat is not written or not taken (`AssistantSession.unsentMessageCountOf`) | The log, delivery markers |
| `lastLine` | For an Assistant, product-owner or pipeline agent job: `{role, text, at}` of the newest entry with text that the session itself wrote (`assistant`, no subagent's) or that User sent as a chat (`user`), read as [the transcript stream](#the-transcript-stream) reads it. Hephaestus's lines never count. `null` for every other job, and before the session said anything. | Event logs, the log |
| `usageWindow` | `{window, lengthHours, resetsAt, reportedAt}` of the newest `usage-window` event the session printed, of any child instance, whether or not the vendor refused requests in it. `window` is the vendor's name, such as `five_hour`; `lengthHours` its length as the agent adapter knows it, `null` for a window it does not know; `resetsAt` is `null` when the vendor named no usable reset; `reportedAt` is the log entry's stamp, `null` for an entry written before stamps. `null` before the session reported one. | Event logs |
| `silentSweeps` | Quiet sweeps counted by the running Pass, 0 while none runs | Pass memory |

![Three regions: the job's own turns, subagents in the event log grouped by parentToolUseId, and subagents rebuilt from transcripts. calls and toolCalls cover only the first. subagents covers the second and third. toolCallsWithSubagents and tokens cover all three.](../figures/hephaestus-api/live-counter-scopes.png)

*Notice that a rebuilt subagent reaches the totals and never `calls`.*

The count Hephaestus compares with a budget is not `live.calls`. It comes from `BuildJobSessions.sessionReadingOf` and
restarts after a [red handoff](../glossary.md#red-handoff), when the session has `RED_HANDOFF_RESUME_CALL_BUDGET`. So
during a red-handoff resume neither `live.calls` nor `live.callBudget` is the pair compared.

Subagents are grouped by `parentToolUseId`. An event log can lose one after a crash or reboot, so
the adapter rebuilds it from the agent's own transcripts (`src/lib/claude-code/ClaudeSessionSubagents.ts`), see
[The Claude probe](../development/hephaestus-claude-probe.md). A subagent whose `.meta.json` names a parent call the log
already tallied is skipped unread.

The stamps, `startedAt`, `lastLine.at`, `usageWindow.reportedAt`, a job's `launchedAt` and the transcript entry stamp
`at`, are only recorded and shown: no Hephaestus decision reads them. `usageWindow.reportedAt` only picks which job's
report the monitor's `usage` shows.

> **As built.** A subagent with no `.meta.json` cannot be matched, so if the log also holds it, it counts twice in
> `tokens`, `subagents` and `toolCallsWithSubagents`.

> **As built.** A worker profile's `subagents` field is a separate thing, always empty.

## The transcript stream

`GET /api/jobs/<J>/stream` follows one job as entries read from `events-<instance>.ndjson`. Entries are vendor-neutral:
the adapter reads each line, the lines written to the session among them. It reads a finished job and a job whose
child is gone the same way. A client gets the `handshake` of [the event stream](#the-event-stream), with no id, then one
`history` event holding a list of every entry after its [cursor](../glossary.md#cursor), then a `message` event per
later entry, each with the cursor as its id.

![Two event logs, events-1.ndjson and events-2.ndjson, each numbered from 1. A cursor at 1.5, from Last-Event-ID or else the after parameter, gets entries 1.6 to 2.2 in one history event, because they already existed, and 2.3, written later, as a message event.](../figures/hephaestus-api/transcript-cursor.png)

*Notice that the history event crosses from one log into the next.*

- A cursor is `<instance>.<sequence>`, because each child instance numbers its log from 1.
- `Last-Event-ID` beats `?after=`. Neither, or empty text, starts at the beginning.
- A cursor of any other form is 404, even when `?after=` is valid and the header is not.
- Later entries are read on every broker event and every heartbeat, so the delay is at most `SSE_HEARTBEAT_SECONDS`.
- Each read looks for the newest `events-<instance>.ndjson`, so a resumed job's next instance is followed. A malformed
  log is skipped.
- One log line can give several entries, which share its cursor. `entryKey`, `<instance>.<sequence>.<part>`, tells them
  apart: a client drops an entry whose key it already holds.

<details>
<summary><code>TranscriptEntry</code> fields and roles</summary>

| `TranscriptEntry` field | Holds |
| --- | --- |
| `cursor` | The log line's `<instance>.<sequence>` |
| `entryKey` | `<cursor>.<part>`, `part` the entry's index within its log line, from 0 |
| `role` | See below |
| `text` | The role's text |
| `at` | The log entry's stamp, Talos's UTC time; `null` when the entry has none |
| `toolName` | On `tool-call` |
| `toolUseId` | On `tool-call` and `tool-result`: pairs a call with its result |
| `parentToolUseId` | Set inside a subagent |
| `model`, `tokens` | On `assistant`; `tokens` is the output figure only |
| `clientAct` | On a client line: `chat`, `answer`, `interrupt`, `close-input` or `stop` |
| `sentBy` | On a client line: `user`, `hephaestus`, or `assistant` for an answer the Assistant gave under an incident |
| `chatSequence`, `incidentIds` | On the Assistant's chats from Hephaestus: the chat's number, from 1, and the incidents a delivery carried. Chat 1, the first message, carries no `incidentIds`. |
| `pictures` | On a chat that carried pictures only: `pictureId` (the sha256 of the picture's bytes, served at `GET /api/pictures/<pictureId>`), `name` (from the job's `job-launched`, `job-messaged` or `job-reopened` record, `null` when none names it), `mediaType` and `bytes`. The entry never carries the picture's bytes. |

| Role | Comes from | `text` |
| --- | --- | --- |
| `assistant` | An `assistant-turn` event | The turn's text |
| `tool-call` | A `tool-call` event | The input summary |
| `tool-result` | A `tool-result` event | `error`, or empty |
| `turn-end` | A `result` event: the session's turn is over | `error`, or empty |
| `user` | A client line User sent: a `job message` chat, or an answer to an `agent-question` decision | The chat's text, or the answers joined by line breaks |
| `hephaestus` | Every other client line: a first message, a wind-down, a resume line, an answer sent as a chat, an incident delivery, the Assistant's answer under an incident, an interrupt, a closed input, a stop | The chat's text, the answers joined, or empty |
| `talos` | A log line of origin `talos` | The line |

Every other agent event is dropped, and so is a client line the adapter does not read back.

Who sent a client line is derived from records the board already keeps, never stored on the line. For the Assistant,
its k-th chat is chat k, and its `assistant-chats.json` says whether chat k carried User's message or delivered
incidents. For every other job, a chat equal to the job's next unmatched `job-messaged` or `job-reopened` text is User's,
since those are sent verbatim and in log order; any other chat is Hephaestus's. A record marked `byHephaestus`,
Hephaestus's wording of User's setup move for the pipeline agent, is never matched, so its chat is Hephaestus's. An answer is the Assistant's when its
request was answered by `incident-answered`, and User's otherwise. A follower that starts after a cursor counts the client
lines before it first.

</details>

Each open transcript holds one connection, so a client opens one only for a transcript it shows and reads every other
session's last line from the board document.

## Contracts

### System versions

`GET /api/versions` answers `{current, minimumSupported}`, each `{major, minor}`: forge's system version, and the oldest
forge version a client may have been built for and still be served. Both are `FORGE_SYSTEM_VERSIONS` in
`packages/forge-contracts`. The path is never versioned and never removed, it needs no token, and it answers at every
moment the server answers, while Hephaestus starts too. This forge answers `7.7` and `7.0`.

Forge 2.0 is the headless forge: it serves an API and no page. Against forge 1 it has no page, no browser
session and no one-time code for one, no contract for a framed page and no record of framing origins; the monitor and
the commands hold no brain for Flint, and the monitor names what an entry opens by a typed `target`; the board document carries Markdown (`bodyMarkdown`,
`descriptionMarkdown`, `constitutionMarkdown`) where it carried rendered HTML; the Assistant is a switch of the board
(the `pipeline-assistant-set` command, the pipeline's `assistant` key, the incident default cause `assistant-off`); and
a pipeline has one format, whose gate key is `forgeOnly`.

Forge 3.0 names its serving process Hephaestus. Against forge 2, the summary, the monitor and the board document carry
the process's facts under the key `hephaestus`, the board's own switch is `hephaestusState` and its log kind
`hephaestus-set`, and the four lifecycle commands are `hephaestus-pause`, `hephaestus-unpause`, `hephaestus-stop` and
`hephaestus-restart`.

Forge 4.0 restarts Hephaestus after a preflight of the code on disk, with no handshake through a file. Against forge 3,
the process's state while it restarts is `restarting` in the summary, the monitor and the board document, the warning
of a failed restart is `restart-failed`, and the board document carries that failure as `restartWarning`. The minimum is
4.0 too: no client built for forge 3 is served, and the registry keeps nothing for one.

Forge 4.1 adds each forge's agent, only adding: the board document's `agent` (the vendors, the forge's choice, this
machine's program, the places its installers use, whether the program runs and the tools), a job's `notLaunched`, the
pipeline's `agent` and `tools`, the setup step `agent` and the record's `agent` and `tools`, the draft field `tools`,
the board commands `pipeline-setup-agent`, `pipeline-agent-set`, `pipeline-tools-set` and `agent-look-again`, and the
control command `machine-agent-program-set`. No endpoint changes its version. The vendors list the agent forge runs,
which can be chosen, then each vendor forge names before it can run it (Codex, GitHub Copilot), with `supported` false,
for a view to show as coming later; the names come from forge, so a client names no vendor of its own.

Forge 4.2 only adds, for a board whose pipeline writes a ticket as a spec, then a plan: the endpoint of a ticket's
documents (gone in 7.0), User's nine commands on them, the `documents` event, a ticket's `documents` summary on
the board document, the 413 of a command body over its bound, and the new members of the board's unions (job kinds and
roles, the pipeline's route and documents, the readiness gaps). Most new members reach a client only once a board sets
the route; the board's `limits.defaultInstructionsOfRole` names the defaults of the two new roles, `specAgent` and
`planAgent`, on every board, an added key a client that reads the record by its known keys passes over. The board's
`limits` also add what a pipeline means where it says nothing, so a client shows and resets to forge's defaults and keeps
no copy of them: `defaultAgentPairOfRole` (each role's model and effort), `defaultDocumentsOfRole` (the rule by which the
builder and the reviewer read each ticket document), `fixedDocumentsOfRole` (the documents a role reads at its default
rule whatever the pipeline stores: the reviewer's spec), `defaultApprovals` (whether each approval is on) and
`defaultTicketWritingRoute`. The monitor and the summary leave the two new job kinds out, `document-agent` and `effect-reading`, so `monitor`
stays 6 and `summary` 3.

Forge 4.3 puts the agent step before billing, since the agent's vendor decides how it can bill: the setup steps are
`agent`, `billing`, `research`, `constitution`, `design` and `apply`. `pipeline-setup-start` carries the
agent, which starts the setup, and optionally a billing: with the agent alone the record opens at the billing step,
whose Continue launches the pipeline agent. The record's `billing` is `null` until chosen, and again once a change of
agent to a vendor that does not bill that way cleared it. Each of the board document's `agent.vendors` names its
`billingOptions`, `{ mode, keyVariableName, capsEachLaunch }`, its default first and none for a vendor forge cannot run,
so a client draws the billing of the chosen agent without naming a vendor. A billing a vendor does not bill by is
refused `billing-not-offered`, and a job launched under one stands not launched `billing-not-offered`.
`pipeline-agent-set` optionally carries a `billing`, stored with the agent; without one, a stored billing, or an open
update or advise record's, that the new vendor does not bill by is refused `billing-not-offered`, its `setupId` `null`
for the stored one. `pipeline-setup-resume` of a first setup whose `billing` is `null` is refused
`setup-resume-before-billing`, since no pipeline agent starts before a billing is chosen. The owner decided this is a
minor; no endpoint changes its version.

Forge 4.4 lets a spec or plan agent ask User on its document, through the relayed `document ask`
(`ticket-document-agent-ask`): its question is an `agent-question` decision whose `document`, `anchor`
(the lines it changes, at the version the agent read) and `placement` (those lines on the head now, `null` once gone) are
added keys, and every decision option adds its `letter`. A `decision-answer`'s letters may carry a `note`, User's own
words beside the option on a one-question decision. The answer reaches the agent as a document message whose added
`decisionId` names the decision and whose added `answer` holds its parts (`question`, the chosen option's label `choice` and
User's own words `note`), and nobody withdraws it (`document-answer-not-withdrawn`). While that question is open
the document is refused approval (`document-has-open-questions`). Each ticket being written adds its `draft` to the board
document: its `stage` (`spec`, `spec-review`, `plan`, `plan-review`, `ticket-review`), `waitsOnUser` (`answer`,
`proposal`, `approval` or `null`), its `agent` (`jobId`, `role`, `tokens`, `since`) and `waitingSince`, when the wait
that `waitsOnUser` names began, which orders the drafts a view walks. What waits on User, in the board document and the
monitor, leaves out a draft of the spec-then-plan route whose `waitsOnUser` is `null`: its agent is writing it. No
endpoint changes its version.

Forge 4.5 adds the header warning `system-file-unreadable` to the board document's and the monitor's `warnings`: a
board-wide file of forge's own that Hephaestus cannot read, with its `file` and `reason` as facts, until Hephaestus
restarts. It adds the incident kind `system-file-unreadable`: a file that Hephaestus keeps for one job cannot be read,
with its `file` and `reason` as facts. No endpoint changes its version.

Forge 5.0 runs tracks: an epic with a track mark whose tickets build off and land on its own branch, and reach the
main line together through Merge to main ([the CLI reference](../cli.md#tracks)). Against forge 4, a ticket on the
board document no longer carries `group` or `releasesGroup`, and the forecast step `integrate` names its `track` in
place of `group`. It adds the ticket's `track`, `trackMerge` and `trackProposal`; the ticket reading's
`settlesADependencyOnAnotherLine` beside `settlesADependency`, which now settles a dependent on the ticket's own line;
the epic roll-up's `track` (a `BoardTrackDocument`: kind, branch, waiting kind switch, state, merge tickets, unsettled
tickets, commits ahead of and behind main, `mainLastInAt`, each ticket's gate set, the dependencies not brought in, and
the `offers` of the four track commands, each refused one with its reason and sentence) and `mergedToMainAt`; the
forecast step `await-merge-with-main`; the pipeline's `tracks` and the applied pipeline's `trackLevels`; the draft field
`track:<key>/gate:<name>` and `track:<key>/phase-order:<phase>` and the draft edit `within-track`; the setup record's
`openedAtTrack` and `tracks`; the board commands `ticket-track-set`, `track-merge-to-main`, `track-bring-main-in`,
`track-kind-set` and `track-kind-switch-cancel`, and `track` on `pipeline-update-start`, `pipeline-agent-advise` and
`gate-profile-start`; and the refusal codes of tracks ([Refusals](refusals.md#tracks)), while the group and release
refusal codes go. The notice `cleanup-declined` is `{cleanup: 'track-merged', trackBranch, problem}`. The board
endpoint is served at v5 and v4 no more; `commands` stays at v3, since its kinds and fields are only added. The minimum
is 5.0 too: no client built for forge 4 is served.

Forge 6.0 runs one pipeline per board. Against forge 5, the board document loses every entity, crossing stage and
proto-track gate set: the pipeline's `entities` and `tracks`, the applied pipeline's entity and track levels, the setup
record's `entities`, `openedAtEntity`, `openedAtTrack`, `tracks` and entity refusals and the setup step `entities`, the
flow's entity flows, the finding topic `layout`, the draft fields and edits `entity`, `within-entity` and
`within-track`, a profile run's and a gate cache mark's `entity` and `track`, a step run time's `entity`, the
`entityAssignment`, a job's `entity` and `stage`, a page ticket's `entity` and `stage`, a tool use's `entity`, and the
refusal codes of entities and of a proto-track's own set. A proto-track runs the board's gates. The board commands
`pipeline-update-start`, `pipeline-agent-advise`, `gate-profile-start` and `pipeline-constitution-edit` lose their
`entity` and `track`, `pipeline-draft-edit` its `isACopy` and `pipeline-draft-undo` its `wholeBatch`; a client of 6.0
sends none of them, and a sent one is passed over. The monitor no longer serves the entity keys a forge with entities
added. The board endpoint is served at v6 and v5 no more; `commands`, `monitor` and `events` keep their versions, since
what they carry for every board this forge reads is unchanged. The minimum is 6.0 too: no client built for forge 5 is
served. Forge 6.0 also keeps the pipeline as versions and one draft: the board document gains `pipelineRecord`, three
endpoints serve the versions, one version and the draft ([The pipeline record](#the-pipeline-record)), and the board
commands gain `pipeline-edit`, `pipeline-edit-check`, `pipeline-update`, `pipeline-discard` and `pipeline-rollback`. They
only add, and nothing was released between, so they are part of 6.0 and raise no second version. The stored pipeline's
`application` now names the applied version's number and time, read from the stored versions, with the constitution
commit of the Apply that wrote that version, `null` for a version an Update or a rollback wrote, and `application` is
`null` only while no version is stored.

Forge 6.1 keeps a ticket's artifacts in a storage, and only adds: the endpoints of [a ticket's artifacts](#a-tickets-artifacts), a
file's bytes and the installed storages; each agent step's `delivers` and the definition's `ticketArtifactStorage` in the pipeline
record; the draft edit `set-ticket-artifact-storage` and a `save-agent-step`'s `delivers`; a refused edit's place at a Delivers entry,
`delivers[<n>]`, and at the storage, the field `ticketArtifactStorage` with no row; and what waits on User's kind `ticket-held`, with the
stamp word `held since` and the action label `Open`, in the board document and the monitor. No endpoint changes its version, and
`monitor` stays 6. The attention kind, the stamp word and the action label are closed value lists that a client checks, so by the rules
below they would raise `monitor`, the board's path version and the major. They do not, because forge 6 is not released (see "A major
not yet released" below). A client built for 6.0, which was never released either, cannot read the board document or the monitor of a
6.1 forge that holds a ticket.

Forge 6.2 puts hooks in the pipeline record, and only adds: each hook point's hooks in a definition (`hookPoints`), a
change's hook rows and edit kinds, the draft edits `add-hook`, `save-hook`, `move-hook` and `remove-hook`, a refused edit's place at a
hook's row (`{kind: 'hook', hookId}`), and the board document's `pipelineRecord.hookRules`. No endpoint changes its version and no new
one is served, so the registry gains no entry. The hook point names, a hook's kinds of work and its other value lists are closed lists
a client checks, which would raise the major; they do not, for the reason 6.1 gives.

Forge 6.3 shows a ticket's hook runs, and only adds: a ticket waiting at a hook point carries `hookPoint` on the board document
(its hook point, `enteredAt`, `pipelineVersion` and each hook of the list it entered with: the hook as the record holds it, its
`standing` `due`, `running`, `passed`, `said-no` or `could-not-run` with its `cause` and `findings`, its `runs` at this wait with their
outcomes, User's `movesByHand` with who and why, and the `offers` of the two commands below); the forecast steps `at-hook-point` and
`hook-run`; what waits on User's kind `hook-wait`, a ticket whose hook could not run or whose hook's no halts for User, with the stamp
word `held since` and the action label `Open`, in the board document and the monitor; and the board commands `ticket-hook-run-again` and
`ticket-hook-move-past`, refused `hook-not-waiting` or `hook-move-without-reason`. While a ticket waits at a hook point its `draft`
names no `approval`, since forge refuses one there. No endpoint changes its version, no new one is served, and `monitor` stays 6: the
new kind and steps are closed values a client checks, which would raise `monitor`, the board's path version and the major; they do not,
for the reason 6.1 gives.

Forge 6.4 puts the approvals' lists in the pipeline record, and only adds: on every approval of a definition `mustSignOff`, `alsoSee`
and `showMe`, and on Approve the code `askedAgainAfterMergeThresholdLines`; a hook done by User (`workDoneBy: 'you'`, with the
approval's lists, whose entries may also be `{kind: 'the-code'}`); a file forge keeps, `{kind: 'kept-by-forge', file}` with `file`
`meta.json` or `code-approval-notes`, among a hook's `context` or `reads`; a `save-approval-step`'s lists, "Show me" and threshold;
and in `pipelineRecord.hookRules` the new hook done by User (`newSignOffHook`) and, at each hook point, `doneByYou`,
`signsOffTheCode` and `keptByForgeFiles`. No endpoint changes its version and no new one is served, so the registry gains no entry. The
new kind of work and entry kinds are closed values a client checks, which would raise the major; they do not, for the reason 6.1
gives.

Forge 7.0 serves the edit session of any markdown file of a ticket with the ticket's artifacts, and breaks: the endpoint
`tickets/{ticketId}/documents` is gone, and with it an approval's `constitutionCommit`, the effect readings and a plan's
`outOfDate`; each artifact of `GET /api/v1/tickets/<ticket>/artifacts` gains its `session` and each version its `number`, and a
file's `stepStanding` is where the session's moves judge it, a hook's file and one an approval still signs off included; the
commands gain `ForgeArtifactSessionCommand`, and of `ForgeTicketDocumentCommand` only `ticket-document-approve` stays. No client
of forge 6 is served, so the minimum supported is 7.0 and the registry drops the endpoint's entry; every other endpoint keeps its
version.

Forge 7.1 shows a ticket at an approval: a ticket of the board document carries `approval` while it waits at an approval or a hook
done by User for User's sign-offs (the approval's step key or the hook's id, `waitingSince`, and each file it asks for with its current
version, the version signed off and its standing), `waivers` (the granted waivers its `meta.json` keeps) and `answeredQuestions` (each
question answered on it, with the asking job's kind while that job is on the board); what waits on User gains the kind `sign-off` and the
stamp word `waiting since`; the board command `ticket-sign-off` signs off each named file, `null` for the code, or `every-open-file`,
and `ticket-document-approve` signs off its document's file; `GET /api/v1/tickets/<ticket>/artifacts/meta.json` serves the record as
stored. The board document's ticket loses `commit`, which the ticket's record keeps as its `commit-recorded` entries. No endpoint
changes its version and no new one is served, so the registry gains no entry; a closed union gains a value and a key goes, which would
raise the major and `monitor`; they do not, for the reason 6.1 gives, since forge 7 is not released.

Forge 7.2 shows the approval of the code, its halts and the moves made by hand: a ticket at Approve the code carries `codeApproval`
(its stage, the review's number N, the review under way with how and where it started, the ask again that started the pass with the
agent's change at the merge, an abandoned bring-up with the commits taken off and the paths dropped, a stalled bring-up, the gates the
code last passed, what git tells of its branch when the board is read, the notes of earlier reviews and the moves forge takes now), and
every ticket `movesByHand`; an approval's `movePastOffered`; a hook of a ticket's wait its `redsAccepted` and the offer
`ticket-hook-red-accept`; what waits on User gains the kinds `code-asked-again` and `bring-up-stalled`; the board commands gain
`code-approve`, `code-bring-up`, `code-review-as-it-is`, `code-bring-up-abandon`, `ticket-approval-move-past` and
`ticket-hook-red-accept`, and lose `merge-accept` and `merge-update`, which forge's command line still refuses with the verb that
replaced them. Forge 7.2 declares the two attention kinds; the entries that name them are its next minor's. No endpoint changes its
version and no new one is served, so the registry gains no entry; a closed union loses a value, which would raise the major; it does
not, for the reason 6.1 gives.

Forge 7.3 serves the agent steps' and gate steps' fields of the record and takes their edits: each agent step's `context`, Spec's, Ticket's
and Plan's `turnsUntilFirstDelivery`, Plan's `howThePlanIsMade`, Builder's, Reviewer's and Re-review's `boundTurns`, the reviewers'
`readsTheCode`, each gate step's `whenAGateFails`, Build gates' and Review gates' `enabled` and Airlock merge's `runMergeGates`; the
edits `save-agent-step` and `save-gate-step` carry them and `set-step-switch` takes a gate step; a refusal raised inside an edit and a
refused `pipeline-update` carry their place. No endpoint changes its version and no new one is served, so the registry gains no entry;
the definition's required keys grow, which would raise the major; they do not, for the reason 6.1 gives.

Forge 7.4 serves the gates' statistics and when the prepare steps run in the board document's `pipelineRecord` (`gateStatistics`,
`prepareStepsRun`), and names each profile run's gate by its id (`profileRuns[].gateId`), the key `gate-profiles.json` keeps a run by.
No endpoint changes its version and no new one is served, so the registry gains no entry.

Forge 7.5 serves the board's documents: `GET /api/v1/pipeline/board-documents`, a document's versions and one version's text, three
new endpoints with an entry each; the draft's `boardDocumentChanges`, `leftDialogs` and `updateRequest`, a version's
`boardDocumentsCommit`; the edits `write-board-document`, `copy-instructions` and `return-instructions-to-default`, `add-hook`'s
`reservedHookId`, and the commands `pipeline-dialog-leave` and `pipeline-dialog-drop`. A `pipeline-update` whose board documents wait for
their commit answers the draft in place of a version. Every change adds, so the minor rises.

Forge 7.6 serves a ticket's artifacts by its own version and its code change: the artifacts' `currentStep`, `pipeline` (the phases the
ticket's runs read, `filedUnderVersion` and each hook point of its route with its standing, its version and its hooks), a hook's id as a
file's `deliveringRowId` with its files not delivered yet listed, and each version's `madeFrom`; the board's Approve the code
`bringUpGates`; and `GET /api/v1/tickets/{ticketId}/code-change`, a new endpoint with its entry. The monitor's `callBudget` reads the
job's bound in turns recorded at its first launch. Every change adds, so the minor rises.

Forge 7.7 serves a setup of five steps: the step value `pipeline` beside `agent` and `design`, which it no longer names as a step a setup
stands at (its step states keep both keys for older clients: `agent` done once the record holds an agent, `design` the Pipeline step's);
the record's `shownStep`, `leftAt` and `agentNotFound`; beside the record `continueHold`, `billingKey` and `apply` (`committedPaths` and
`ticketArtifactStorage`); the monitor's `pipeline`; a draft change's row of a board document (`DraftChangeRowDocument`) and the draft's
`documentAgent`; `pipeline-setup-start` with no agent, `pipeline-setup-step` with the move `open`, and the commands
`pipeline-document-agent-start`, `-message`, `-writes` and `-proposal`. The retired kinds `pipeline-agent-advise`,
`pipeline-update-start`, `pipeline-constitution-edit`, `pipeline-draft-edit`, `-undo` and `-discard` stay in the contract and are refused
`setup-mode-retired`. No endpoint changes its version and no new one is served, so the registry gains no entry. Every change adds, so the
minor rises.

The system version is set by interoperability, never by a package's version:

- A change that only adds, such as a key, a route, a command kind, a message kind or an event, raises the minor. Every
  client built for that major keeps working.
- Any other change to a route, a document, a command or a message raises the major: a key removed, renamed or retyped, a
  value that now means something else, a route removed. A breaking change to an endpoint is served at its next version,
  beside the old one while a supported client still needs that, each with a registry entry.
- Forge alone decides the minimum supported version, whoever calls. It is raised only to retire what the compatibility
  registry keeps; `bun run versions:raise-minimum <major.minor>` in `packages/forge-contracts` is the dry run that lists
  what a raise makes removable, and `ForgeCompatibilityRegistry.spec.ts` fails after a raise until each listed entry, and
  the code it keeps, is gone.

The test setting `FORGE_VERSIONS_ANSWER` replaces the answer and the system version the monitor stream names, so a
client can record a forge ahead of it or of another major ([the CLI reference](../cli.md)).

### Versioned paths

Every endpoint of `FORGE_COMPATIBILITY_REGISTRY` (`packages/forge-contracts`) answers at `/api/v<n>/<endpoint>`, at each
version an entry serves to a client the server still supports. An endpoint segment `{<name>}` is a template: it matches
one non-empty path segment of `[A-Za-z0-9_.-]`, so `jobs/{jobId}/stream` serves `/api/v1/jobs/J12/stream`, and a
percent escape, an empty segment or an extra one matches nothing. The server turns the path into the unversioned one and
answers it through that route, so the token, the CSP, a stream's held connection and the route's own
id check are the same. An answer carries no endpoint version. A version or an endpoint no entry serves is 404
`not-found`, `/api/v1/versions` and `/api/v1/jobs/<J>/files/<name>` among them.

| Endpoint | Versioned path |
| --- | --- |
| identity | `GET /api/v1/identity` |
| summary | `GET /api/v3/summary`, from 4.0 |
| monitor | `GET /api/v5/monitor`, from 4.0 |
| monitor events | `GET /api/v5/monitor/events`, from 4.0 |
| commands | `POST /api/v3/commands`, from 3.0 |
| presence | `GET /api/v1/presence`, from 1.20 |
| crash log | `GET /api/v1/crash-log?number=<n>`, from 1.20 |
| board | `GET /api/v6/board`, from 6.0 |
| events | `GET /api/v4/events`, from 4.0 |
| jobs/{jobId}/stream | `GET /api/v1/jobs/<J>/stream?after=<cursor>`, from 1.22 |
| profiles/{profileRunId}/stream | `GET /api/v1/profiles/<P>/stream?after=<line>`, from 1.22 |
| pictures | `POST /api/v1/pictures`, from 1.22 |
| pictures/{pictureId} | `GET /api/v1/pictures/<id>`, from 1.22 |
| pipeline/versions | `GET /api/v1/pipeline/versions`, from 6.0 |
| pipeline/versions/{versionNumber} | `GET /api/v1/pipeline/versions/<n>`, from 6.0 |
| pipeline/draft | `GET /api/v1/pipeline/draft`, from 6.0 |
| tickets/{ticketId}/artifacts | `GET /api/v1/tickets/<ticket>/artifacts`, from 6.1 |
| tickets/{ticketId}/artifacts/{fileName} | `GET /api/v1/tickets/<ticket>/artifacts/<name>?version=<v>`, from 6.1 |
| tickets/{ticketId}/code-change | `GET /api/v1/tickets/<ticket>/code-change`, from 7.6 |
| artifact-storages | `GET /api/v1/artifact-storages`, from 6.1 |
| pipeline/board-documents | `GET /api/v1/pipeline/board-documents`, from 7.5 |
| pipeline/board-documents/{boardDocument}/versions | `GET /api/v1/pipeline/board-documents/<document>/versions`, from 7.5 |
| pipeline/board-documents/{boardDocument}/versions/{commit} | `GET /api/v1/pipeline/board-documents/<document>/versions/<commit>`, from 7.5 |

Forge 4.0 serves the summary, the monitor, its stream, the board and the board's event stream, whose `board` event
carries the board's state, at their next version and the older one no more: `/api/v2/summary`, `/api/v4/monitor`,
`/api/v3/board` and `/api/v3/events` are 404. Forge 5.0 serves the board at v5, and `/api/v4/board` is 404; forge 6.0 at v6, and `/api/v5/board` is 404. From forge 7.0 a ticket's documents have no route at any version: `/api/v1/tickets/<ticket>/documents` is 404. The unversioned paths are no compatibility path: they are the routes
themselves, which a versioned path is turned into, and forge's own command line reaches its Hephaestus through them
(`cli/HephaestusRemote.ts`, and the nudge after a write). `GET /api/state` is the command line's own reading and
has no versioned path.

### Contract versions

`GET /api/identity` answers `identityVersion`, the version of its own shape, now 1, and `contracts`, an object of whole
numbers: the version of each contract this program serves. A contract it does not serve has no key. A forge's system
version, not these numbers, says whether a client can talk to it. The numbers are the current contract all the same,
not a compatibility path: a reader checks a document's own key before it maps the document, and reads a version it does
not know as unreadable.

| Contract | Version | What it covers |
| --- | --- | --- |
| `summary` | 3 | `GET /api/summary`, the `BoardSummary` of [the summary contract](#the-summary-contract), which carries the same number as `summaryVersion` |
| `monitor` | 6 | `GET /api/monitor` and `GET /api/monitor/events`, the `MonitorSnapshot` of [the monitor contract](#the-monitor-contract), which carries the same number as `monitorVersion` |
| `control` | 3 | `POST /api/commands` for the nine kinds of [the control contract](#control-contract-3) and the board's kinds, each answer carrying the same number as `controlVersion` |

A change of shape in a contract raises its number in the same change, and the system version with it: a key added,
removed or renamed, a value that changes type or meaning, or a union that gains or loses a value. The numbers are
`HEPHAESTUS_CONTRACT_VERSIONS` in `packages/forge-contracts`, served through `SERVED_CONTRACT_VERSIONS` in
`src/shared/constants/HephaestusApiContracts.ts`; `control` keeps its number while a minor adds commands under the system
version. Forge 4.0 raised `summary` to 3 and `monitor` to 6.

A major not yet released: a raised major whose minimum supported version is that major is read by no released client, since the system
version refuses a client built for an older major before it reads any document. Until that major is released, a change that would raise
a contract number, a path version or the major again raises only the minor, and no client built for an earlier minor of it is kept.
Forge 6 and forge 7 are such majors: forge 5.0 is the newest release. The release fixes the numbers again. Each document forge sends extends the
package's type of it. A client reads a contract only at a number it knows.

## The monitor contract

`GET /api/monitor` answers one `MonitorSnapshot`: what a monitor outside the board needs, and nothing else. It holds no
ticket body, no transcript and no draft text. Every sentence in it is worded by the forge and shown unedited, and none
names a command line: the new-code notice asks to restart Hephaestus, the install notice to update the board.
`monitorVersion` is the version of the shape, `contracts.monitor` on the identity. The snapshot is read fresh for each
request, from the same reading as `BoardState`.

Version 2 renamed the job value `onboarder` to `pipeline-agent`, in `jobs[].kind` and `jobs[].role`; the keys are
those of version 1. Version 3 gave each warning its kind and added the current usage window to `usage`. Version 4,
forge 2.0's, names what an entry opens by a typed `target` where version 3 carried a page `route`, and has no
key for a brain of Flint and no `kind` or `tokens` on an activity entry. Version 5, forge 3.0's, carries the process's
facts under `hephaestus`. Version 6, forge 4.0's, names the state of a restarting Hephaestus `restarting` and the
warning of a failed restart `restart-failed`. `src/services/hephaestus/testing/fixtures/monitor-v1.json`, `monitor-v2.json` and
`monitor-v6.json` hold versions 1, 2 and 6, frozen.

<details>
<summary><code>MonitorSnapshot</code> keys</summary>

| Key | Holds |
| --- | --- |
| `monitorVersion` | 6 |
| `trackerId`, `project`, `root` | The tracker's id, the project name and the repository's root folder |
| `hephaestus` | `{state, paused, url, processId, startedAt, generation, codeVersion, codeVersionOnDisk, installVersion}`. `state` is `serving`, `held-by-install-change` or `restarting`. `codeVersionOnDisk` is the code version the program on disk answered last, the one in memory until it answered. |
| `concurrency` | `{limit, agentsInFlight, machineLimit, machineAgentsInFlight, ticketsWaitingForMachineSlot}`. `limit` and `agentsInFlight` are the board's, as `status --json` counts them. `machineLimit` is the machine agent limit, `machineAgentsInFlight` the live slot files in `<monitor>/agent-slots/` of every board, and `ticketsWaitingForMachineSlot` the tickets this board's last Pass would have launched but for the machine limit. These three completed version 1 as `FORGE_REQUIREMENTS.md` F2 defined it. |
| `ticketCountByStatus` | Every status counted |
| `readyTicketIds` | The ready tickets' ids, in dispatch order |
| `openIncidents` | A count |
| `attention[]` | What waits on User, the board document's Waiting on User list entry for entry: escalated questions first, then every other entry oldest first, a tie in key order. Each is `{key, kind, idText, ticketIds, subject, jobId, askedBy, decisionKind, escalatedFromIncidentId, metaText, stamp, stampWord, actionLabel, target}`; `kind` is `escalated-question`, `question`, `draft-ticket`, `filing-draft`, `review`, `merge-accept`, from forge 6.1 `ticket-held` (a ticket whose `meta.json` cannot be used, its `stampWord` `held since`, its `actionLabel` `Open`) or, from forge 6.3, `hook-wait` (a ticket whose hook could not run or whose hook's no halts for User, keyed `hook-wait:<ticket>`, its `stampWord` `held since`, its `actionLabel` `Open`), or, from forge 7.1, `sign-off` (a ticket at an approval that waits for User's sign-off of its files, its `stampWord` `waiting since`, its `actionLabel` `Open`; forge 7.1 declares it and words a hook done by User as `hook-wait` still), or, from forge 7.2, `code-asked-again` (a ticket whose code is put before User again) and `bring-up-stalled` (a ticket whose bring-up's agent could not run), which forge 7.2 declares and its next minor words; `stamp` is empty when the board does not hold it; `target` is the thing the entry opens, `{subject, id}` with the subject `decision`, `ticket`, `draft`, `job` or `incident`, such as `{subject: 'decision', id: 'E3'}`; a reader routes it to its own place for that subject. |
| `jobs[]` | Each job on the board but a ticket document's agent and a hook's run, which version 6 has no kind for: `{id, kind, role, state, ticketIds, ticketTitle, attempt, startedAt, calls, callBudget, tokens, toolCalls, lastToolCall, runningSubagents, silentSweeps, quiet, turn, messagesWaiting, lastLine, waitingOnDecisionId, target}`. `startedAt` is the newest launch's stamp, empty when the log lost it; `lastToolCall` is the tool's name; `quiet` is true while a `quiet-job` incident is open for the job; `turn` is `between-turns`, `mid-turn` or `null`, as in [Job live facts](#job-live-facts); `lastLine` is an Assistant's or a product owner's newest line; `interruption` is why an `interrupted` job stands interrupted, one of `MONITOR_INTERRUPTION_CAUSES` (`child-lost`, `agent-crashed`, `reboot`, `answer-delivery`, `usage-limit`, `handoff-red`, `forced-stop-refused`, `authentication-failed`, `talos-paused`, `lease-ended`, `network-outage`, `forge-stopped`, `forge-crashed`; the stored `talos-lost` is served as `child-lost`), `null` otherwise, and absent from a forge before 1.19; `lease-ended`, `network-outage`, `forge-stopped` and `forge-crashed` wait for User's resume; `target` is `{subject: 'job', id: <J>}`. |
| `notices[]` | Each open notice as `{kind, text}`, the sentence the board document carries for it, an incident default included |
| `warnings[]` | Each of the header's warnings as `{kind, text}`, the sentence the board document carries for it: `kind` is `restart-failed` for a failed restart, `assistant-down` for an Assistant that cannot come up, or, from forge 4.5, `system-file-unreadable` for a board-wide file of forge's own that Hephaestus cannot read. Versions 1 and 2 held the sentences alone, as strings. |
| `today` | `{deliveredTickets, tokens}`: the tickets delivered on Hephaestus's local date, and the tokens of the rows running or ended on it |
| `usage` | `{resetsAt, window, currentWindow, currentWindowResetsAt}`. `resetsAt` and `window` are the [usage marker](../glossary.md#usage-marker)'s limit, both `null` when no limit was hit. `currentWindow` and `currentWindowResetsAt` are the newest `usageWindow` across the board's `jobs[].live`, as in [Job live facts](#job-live-facts): the window a session is in, also under the limit. The newest is the one whose `reportedAt` names the latest instant; a report with no stamp or an unreadable one counts as the oldest. Both are `null` when no job on the board reported one, so the window of a job that left the board is no longer shown. The reset is passed on as reported, also once it is past. |
| `activity[]` | The newest 50 log entries a person cares about, oldest first: `{logPosition, at, category, text, target}`. `logPosition` is the record's index in the log, from 0; `category` is `needs-user`, `landed`, `agent` or `forge`; `text` is the sentence the board document carries for the entry; `target` is the record's subject, the first of its decision, job, ticket, draft or incident, or `null` for the board's own. |
| `pipeline` | From forge 7.7: `{readingVerdict, setup}`. `readingVerdict` is the board's `pipeline.readingVerdict` (`absent`, `readable`, `older` or `malformed`); `setup` is `null` with no open setup record, else `{mode, currentStep, stepCount}`, the mode `setup`, the step the setup stands at and the number of steps it walks, 5. |

</details>

The board document's Waiting on User list, its notices, its warnings and its today figures come from the same functions
under `src/shared/monitor/`, so the snapshot and the board document agree.

## The monitor stream

`GET /api/monitor/events` is server-sent events, with the same reader guard and the same `: ping` heartbeat as
`GET /api/events`. On connect it sends one `handshake` event, `{systemVersion}`, the `current` of
[System versions](#system-versions). Then it sends one `monitor` event with the whole newest `MonitorSnapshot`, then one
more after each publish that changed the snapshot. A publish that changes no key sends nothing. Every `monitor` event
carries the whole snapshot with its `monitorVersion`, and `systemVersion` beside its keys, so a client never needs the
identity to read one, and learns the version of a Hephaestus that a restart brought. The package types are
`MonitorStreamHandshake` and `MonitorEventDocument`.

The stream has no event ids and no replay: a client that reconnects starts from the next whole snapshot. Hephaestus's
stop and a restart close every open stream, and the successor's stream starts with a
whole snapshot of its own.

## The gate profile stream

`GET /api/profiles/<P>/stream` follows one [gate profile](../cli.md#gate-profiles) run's output, as the run appends it
to `<data>/gate-profile-runs/<P>.ndjson`. Each piece of output is one line of that file, numbered from 1. A client gets
the `handshake` of [the event stream](#the-event-stream), with no id, then a `line` event per line after its cursor,
`data: {"text": …}` and the line number as its id, then a `line` event per line appended later.

- The run must be one that `gate-profiles.json` holds now: an unknown id, a run that a newer run of the same gate and
  phase replaced, and an unreadable file are 404. A queued run with no output yet streams nothing until its first line.
- The cursor is a line number. `Last-Event-ID` beats `?after=`. Neither, or empty text, starts at line 1. Any other
  text is 404.
- The file is read again every `PROFILE_OUTPUT_FOLLOW_MILLISECONDS` (250), from where the last read stopped. An
  unterminated last line waits for its line feed. A line that is not a `{"text": …}` record keeps its number and is not
  sent.
- The stream does not end when the run ends: the run's state is in `gate-profiles.json`, and a client reads it from
  `profileRuns` and the `profile` event, not from this stream. It sends `: ping` every heartbeat, and Bun's idle
  timeout is off for it.
- The output is never on [the event stream](#the-event-stream): Hephaestus publishes no event for an output line, and
  this stream sends no board event.

## The presence contract

`GET /api/presence` answers one `ForgePresenceDocument` (`packages/forge-contracts`), mapped from the board's files by
`src/services/hephaestus/PresenceDocumentAssembly.ts`. It carries no version key: the path carries it.

| Key | Holds |
| --- | --- |
| `generation`, `processId`, `codeVersion`, `startedAt`, `startOrigin` | The serving generation's presence record |
| `lastStart` | `{kind, previousGeneration, crashSuspected, crashLogNumber}`: how this generation's start was classified, and the crash log it wrote or found, `null` after no crash |
| `heartbeat` | `{sequence, at}` of this generation's newest beat, or `null` |
| `supervision` | Talos's lease standing: `supervising`, `stopped` (the lease ended, so Talos stopped the agents), `checking-after-a-gap`, `not-yet-renewed`, or `no-talos` with no live Talos |
| `abandonedPasses` | `{inARow, lastReason, lastAt}` |
| `interruptedWork[]` | `{jobId, kind, ticketIds, cause, waitsFor, crashResumes, automaticRestartsLeft}` for each interrupted job and each job whose lost line waits; `cause` is the monitor's cause union, `waitsFor` is `instruction`, `answer`, `decision`, `nothing` (it resumes by itself) or `never`, and `automaticRestartsLeft` is `null` for a cause that is never counted |
| `heldMerges[]` | `{ticketId, hold}` for each ticket an `interrupted:` hold keeps |
| `crashLogs[]` | `{number, generation, component, recordedAt, suspected}`, oldest first; a log that cannot be read is left out |
| `talos` | From forge 1.23, `{protocolVersion, codeVersion, startNumber}` of the Talos that runs: its protocol version, the code version of the program it started from, and its start number; `null` with no live Talos |

`GET /api/crash-log?number=<n>` answers one `ForgeCrashLogDocument`: `number`, the crashed Hephaestus lock
`generation` (`null` when nothing names it), `component` (`hephaestus`, `talos` or `unknown`), `suspected`, `recordedAt`, `startKind`
(`null` when the crash path wrote the log), `error`, `activeJobs` and `logTail`, each of the last two `null` when it
could not be read at the crash. A crash log's number is its own, never a Hephaestus lock generation.

## The board document

`GET /api/board` answers one `ForgeBoardDocument` (`packages/forge-contracts`, `ForgeBoardDocument` and the part
documents beside it), which is the one description of its fields. It carries no version key: the path carries it.
`BoardDocumentAssembly.boardDocumentOf` in `src/services/hephaestus/BoardDocumentAssembly.ts` builds it from the same
reading as `BoardState`, through the mappers in `src/adapters/board-document/utils/`, which name every field: a field
the model gains reaches no client until a mapper names it. A status reads as the model names it, and a job's
`interruption` and lost line use the monitor's cause names.

The document serves as finished facts what a view would otherwise recompute with forge's rules
(`BoardReadingDocuments`, mapped by `BoardReadingMappingUtil`):

| Fact | Where | Worded by |
| --- | --- | --- |
| What waits on User, each entry with its `target` (`decision`, `ticket`, `draft`, `job` or `incident` and an id), no route | `attention` | forge: `metaText`, `stampWord`, `actionLabel` |
| The open notices, each with its `kind`, its `facts` and its `sentence`; an incident default also its `causeSentence` | `notices` | forge |
| The header's warnings, as the monitor serves them, with the facts each names | `warnings` | forge |
| Today's delivered tickets and tokens, with the `calendarDate` the reading's clock counted them on | `today` | a reader |
| The open decisions in answering order, and the ones an Assistant escalated | `openDecisionIds`, `escalatedDecisionIds` | a reader |
| Each ticket's resolved priority, status classes and repeat-review round | `page.tickets[].facts` | a reader |
| The board command kinds each ticket accepts now, and the priorities it may move to | `page.tickets[].offers` | a reader |
| From forge 4.2, on a ticket with a documents record only: each document's standing, its head's number and its newest approved number, and `buildHeld` while they keep a committed ticket from its build | `page.tickets[].documents` | a reader |
| From forge 4.4, on a draft of the spec-then-plan route and a ticket in `ready-for-review` only: its stage, what of it waits on User, the live agent writing it with its tokens and launch, and when that wait began | `page.tickets[].draft` | a reader |
| From forge 6.3, on a ticket waiting at a hook point only: the hook point, since when, the version it entered with, and each hook of its list with where it stands, its runs at this wait with their outcomes, User's moves with who and why, and the run again and move past it takes now | `page.tickets[].hookPoint` | a reader |
| From forge 7.1, on a ticket at an approval or a hook done by User only: the approval's step key or the hook's id, since when it waits (a hook's since its hook point was entered, any other since the ticket's last change), and each file of "You must sign off" its record holds, or the code, with its current version, the version signed off at this approval in this pass and its standing, `to-sign-off`, `signed-off` or `asked-again`; what changed since is the difference of the two versions' bytes, which a ticket's artifacts serve | `page.tickets[].approval` | a reader |
| From forge 7.1: the waivers of Acceptance items the ticket's `meta.json` keeps, each `{acceptanceItem, reason}` | `page.tickets[].waivers` | a reader |
| From forge 7.1: each question answered on the ticket, `{askedIn, question, answer, askedByJobKind, answeredAt}`, from the log's `decision-answered` and `incident-answered` of an `agent-question` decision or a `system-question` or `malformed-ticket` incident whose opening named the ticket, forge's own decisions left out; the job kind only while the asking job is on the board | `page.tickets[].answeredQuestions` | a reader |
| From forge 7.2, on a ticket at Approve the code only: its `stage` (`choosing`, `bringing-up`, `bring-up-stalled`, `in-review`, `signed-off` or `moved-by-hand`), the review's number `review`, `bringUpJobId` and `stall` while a bring-up runs or stalled, from forge 7.6 `bringUpGates` then (its phase and each gate in run order, `waiting`, `running`, `passed`, `failed` or `cannot-run`, read from the bring-up's job folder), `reviewStart` (`how`, `commit`, `startedAt`) while a review is under way, `askedAgain` (why, the commit signed off, the one put before User, the merge commit, the lines changed against the threshold, and `resolution`, the agent's change: the merge's resolution against git's automatic merge and every commit after it), `abandonedBringUp` (why, `resetTo`, `leftAt`, `commitsTakenOff`, `droppedPaths`), `signedCommit`, `movedByHandAt`, `gates` (the phase of the newest green run and whether it judged the branch's tree as it is), `summary` (the branch, its target, its commit, how far behind, the change since it left the target with its commits and each file's lines, the worktree's uncommitted paths, and whether the commit descends from the review's start), read from git only by `GET /api/v6/board` and `null` where it reads none, `earlierNotes` (each `code-approval-notes-<n>.md` with the sign-off that wrote it) and `offers` | `page.tickets[].codeApproval` | a reader |
| From forge 7.2: every move User made by hand on the ticket, oldest first: `move-past-hook` with its hook, `accept-red` with its hook and the run whose no was accepted, `move-past-approval` with its approval and the branch's commit at Approve the code; each with `by`, `reason` and `at` | `page.tickets[].movesByHand` | a reader |
| From forge 4.4, on a spec or plan agent's question only: the document, the anchor as asked and its lines on the head now | `decisions[].document`, `decisions[].anchor`, `decisions[].placement` | a reader |
| The hold each stop mode leaves, and the stop modes, fresh agent and message each job takes | `jobs[].stopHolds`, `jobs[].offers` | forge (the holds); a reader (the offers) |
| From forge 5.0, each track: its facts, its branch with the commits ahead of and behind main, and the four track commands each offered or refused with the refusal's reason and sentence | `page.epics[].track` | forge (the refusals); a reader |
| The refusal an Apply of the current draft meets now, as `POST /api/v3/commands` would answer it | `pipelineSetup.applyRefusal` | forge |
| The forge's agent: the vendors with whether each can be chosen, the choice, this machine's program, the program a launch starts, where the installers put it (each found or not), whether it ran since Hephaestus started (`runs` with its version, or why not, worded), and the tools with where each was found, whether the forge's list holds it and which prepare step or gate runs it | `agent` | forge (the sentence of a program that does not run) |
| Why a job stands not launched: its cause, the program the forge named and the sentence | `jobs[].notLaunched` | forge |
| The design's tools: each program the draft runs, found now, the draft's own list where it keeps one | `pipelineSetup.record.tools` | a reader |
| The concurrency bounds, the worker model and effort, the rework threshold, the default priority, the first repeat-review round, each role's default instructions and the re-review step; from forge 4.2 each role's default model and effort, the builder's and the reviewer's default document rules and the documents fixed at them, whether each approval is on where the pipeline names none, and the default route a ticket is written by | `limits` | a reader |
| A question option's recommendation, as the agent adapter stored it (`isRecommended` in the store) | `decisions[].questions[].options[].recommended` | a reader |

The offers come from the predicates the Board's moves check (`MoveOffers.ts`), so an offered command is one the Board
accepts in the ticket's or job's state, and a command not offered is one it refuses; a command's content (a body's
readiness, a domain list) is judged only when it comes. A reader words state names, counts and tokens itself.

## The pipeline record

From forge 6.0 the pipeline is kept as versions, each written once, and one draft (`packages/forge-contracts`,
`PipelineRecordDocuments`), mapped by `src/adapters/board-document/utils/PipelineRecordMappingUtil.ts`, which names every
field. A definition holds the four phases with each step by its key, from forge 6.2 each hook point's hooks in run order
(`hookPoints`, every one of the seven hook points, a dormant one's list kept; a hook by its `hookId`, done by an `agent` or
a `script` with the fields of `HookDocument`, and from forge 6.4 by `you`), from forge 6.4 each approval's two lists, "You must sign
off" (`mustSignOff`) and "You also see" (`alsoSee`), and `showMe`, with Approve the code's `askedAgainAfterMergeThresholdLines` (its
fixed rows, the code of the ticket and the notes of earlier reviews, are in neither list), from forge 7.3 each agent step's Context
(`context`, files an earlier row delivers by the exact text of their entry, or the constitution) and bounds (`turnsUntilFirstDelivery` on
Spec, Ticket and Plan, `boundTurns` on Builder, Reviewer and Re-review, a bound over 200 stored as sent), Plan's `howThePlanIsMade`, the
reviewers' `readsTheCode`, each gate step's `whenAGateFails` (`returns-the-work` with `atMostTimes`, or `halts-for-you`), Build gates' and
Review gates' `enabled` and Airlock merge's `runMergeGates`, the gates defined once and placed by id, and
the prepare steps in run order; a version also says when it was applied, by whom, how (`apply-pipeline`, `update-pipeline` or `rollback`, which
names the version it copies) and through which channel (`command-line` or `api`, never a client's name). The applied
version is the highest stored number.

- The board document's `pipelineRecord` holds the applied version with its definition, and the draft's `purpose`,
  `baseVersionNumber`, `revision`, `changeCount` and `differs`, so a view enables Update and Discard and counts
  "Discard N changes?" without a second read. `changeCount` is zero whenever the draft no longer differs from its base.
  From forge 6.2 it also holds `hookRules`, so a hook dialog keeps no copy of forge's rules: `newAgentHook` and `newScriptHook`,
  a new hook's fields but its name; `returnCount`, the count "Returns the work" starts at; and `offersAtHookPoint`, for each hook point
  whether a new hook there may read the code, change it ("May change the code"), return the work or halt for User, judged by
  forge's own placement rules. From forge 6.4 `newSignOffHook` is a new hook done by User, and each hook point's offers add
  `doneByYou` (a hook done by User may stand there: not after the merge), `signsOffTheCode` (it may name the code) and
  `keptByForgeFiles`, the files forge keeps that a hook there may read, in the order a menu ends with them: `meta.json` everywhere,
  the notes of the reviews of the code once the code was approved.
  From forge 7.4 it holds `gateStatistics`: `runsCountedAtMost` (30) and, for each gate of the applied version in its order, `gateId`,
  `source`, `typicalMilliseconds`, `redCount` and `runsCounted`. With `source: 'runs'` the figures are read from the gate's newest
  judged runs of the board's jobs, at most `runsCountedAtMost`, in any phase: `typicalMilliseconds` is their median and `redCount` the
  reds among them; a run that could not run, and a profile run's own step run, count for nothing. Before any such run `source` is
  `benchmark`, the time of the gate's newest profile run that ended by itself, with no red; with neither it is `none` and
  `typicalMilliseconds` is `null`. With no version applied `gates` is empty. Beside it `prepareStepsRun`,
  `once-per-worktree-and-after-each-merge-of-the-main-line`: forge runs each prepare step once in a worktree, and again after each merge
  of the main line into it.
- `GET /api/pipeline/versions` lists every version without its definition, `GET /api/pipeline/versions/<n>` serves one
  with its definition, and `GET /api/pipeline/draft` the draft with its definition and its changes, each change one
  saved dialog or one direct action with its edit kinds and rows.
- A record of an earlier format reads `older`, one forge cannot read `malformed` with forge's sentence as `reason`.

The draft's commands are board commands of control contract 3 (`ForgePipelineRecordCommand`): `pipeline-edit`
`{revision, edits}` (`revision` the draft's as read, `0` while none is open; `edits` one or more `DraftEditDocument`, each a
closed shape by its `kind`), `pipeline-edit-check` with the same body, which stores nothing, `pipeline-update`,
`pipeline-discard` and `pipeline-rollback` `{versionNumber, discardsDraft?}`. Their `result` is
`PipelineRecordCommandResultDocument`: the draft the command left, `null` once discarded, or the version it applied. A
client's command records the channel `api`; the same move from the command line, or relayed from a job, records
`command-line`. An edit whose shape is not its kind's answers 400 `malformed-body`; an edit forge refuses answers 409 with
its refusal. A refusal of the draft's edits (`pipeline-draft-refused`, `draft-edit-field-not-of-its-step`,
`unknown-gate-identifier`, `unknown-prepare-step-identifier`, `names-more-than-one-gate`,
`names-more-than-one-prepare-step`) carries `fields.place`, a `PipelineDraftRefusalPlaceDocument`: the `row` it falls at,
by its step key, hook id, gate id, prepare step id or phase, and the `field` under that row, each `null` where none is named, so a
client shows it at the row or in the dialog. From forge 6.2 the edits `add-hook` `{hookPoint, hook}` (appended under the next
`hook-<n>`), `save-hook` `{hookId, hook}` (the whole hook, `hook` every field but `hookId`; its kind of work may change), `move-hook`
`{hookId, toHookPoint}` (placed last there) and `remove-hook` `{hookId}` (its instructions stay under `forge/agents/`) change the
draft's hooks. An agent hook's shape has no `secrets`, so a secret sent to one is a malformed body. A refusal of a hook is at the
hook's row, with its field (`secrets`, `codeAccess`, `whenItSaysNo`, `boundTurns`, `context[<n>]`, `reads[<n>]`, `delivers[<n>]`, and
from forge 6.4 `workDoneBy`, `mustSignOff[<n>]` and `alsoSee[<n>]`) or none; `names-no-hook` is at the row of the id it names. From
forge 6.4 `save-approval-step` `{stepKey, name, mustSignOff?, alsoSee?, showMe?, askedAgainAfterMergeThresholdLines?}` keeps each
stored value it leaves out, and moves an entry picked into one list out of the other, so a dialog may send both lists as they stand;
the threshold on another approval is refused `draft-edit-field-not-of-its-step` at that field. An approval's refusal is at its step's
row, at `mustSignOff`, `mustSignOff[<n>]`, `alsoSee[<n>]` or `askedAgainAfterMergeThresholdLines`. From forge 7.3 `save-agent-step`
takes `context`, `turnsUntilFirstDelivery`, `howThePlanIsMade`, `boundTurns` and `readsTheCode`, and `save-gate-step` `whenAGateFails` (a
`returns-the-work` with no count returns the work twice), each kept where it is left out and refused `draft-edit-field-not-of-its-step` on a
step that does not hold it; `set-step-switch` also takes `build-gates`, `review-gates` and `airlock-merge`, whose switch is "Run merge
gates". A step's refusal is at its row, at the field or at `context[<n>]`, a gate step's count at `whenAGateFails`. A refusal raised inside
an edit, as `delivery-still-read` when a save takes away the one deliverer of a file a hook reads or a move places that hook before it, is
placed in the definition the edits made up to it, so it falls at the hook's row; a refused `pipeline-update` is placed in the stored draft.
`pipeline-edit-check` is answered on a read: it takes no hold, wakes no pass and is answered while launches are held.

From forge 7.5 the draft names the board documents it changes (`boardDocumentChanges`, each `{document, change}`, the change `write`,
`copy-from-default` or `remove`; the text is served by [the board's documents](#the-boards-documents)), the dialogs left for another
(`leftDialogs`, each its origin and the unsaved values its primary would send), and the update that waits for its board documents'
commit (`updateRequest`: `through`, `state` `waiting`, `held` or `refused`, `reason`, `blockingFiles`, `gitFailure`; `null` otherwise). A
version names the commit of the board documents its update landed (`boardDocumentsCommit`). The edits `write-board-document`
`{document, markdown}` (the constitution, a step's copy or an agent hook's own; only its first save counts as a change),
`copy-instructions` `{agentStep}` ("Copy and change", refused `instructions-already-copied` for a step the board holds a copy of, and
`default-instructions-unread` where the install lacks the default) and `return-instructions-to-default` `{agentStep}` ("Back to forge's
default", refused `instructions-of-forge-default` for a step on the default) change the draft's board documents; a step outside the six is
a malformed body. `add-hook` takes the `reservedHookId` a left "Add a hook" was given. `pipeline-dialog-leave` `{move: {kind: 'leave',
dialog, unsavedEdit}}` keeps a dialog left for another (an "Add a hook" left the first time with no `reservedHookId`, which forge then
issues) and `pipeline-dialog-drop` `{move: {kind: 'drop', dialog}}` forgets it; neither is a change, and each answers the draft. A
`pipeline-update` of a draft whose board documents differ from the main line answers the draft, its `updateRequest` waiting, in place of
the version, which is written once the main line's Airlock lands their commit.

From forge 7.7 a change that writes a board document, copies a step's instructions or returns them to forge's default names the
document as its row, `{kind: 'board-document', document}`, so a change's `rows` are `DraftChangeRowDocument`s; a refusal's place and a
left dialog's row stay a row of the definition. The draft names the pipeline agent beside one of its board documents (`documentAgent`:
`jobId`, `document`, `writes` `ask-first` or `auto-apply`, and `proposedEdit`, the write it holds under "Ask first" as `{markdown, at}`,
or `null`), `null` while none was started. The board commands `pipeline-document-agent-start` `{document, writes}`,
`pipeline-document-agent-message` `{text}`, `pipeline-document-agent-writes` `{writes}` and `pipeline-document-agent-proposal` `{move:
'apply' | 'discard'}` start it, message it, switch how it writes and decide its held write; forge refuses a start beside a document
that cannot change, such as forge's default, `pipeline-agent-already-beside-a-document` beside a second, and
`no-pipeline-agent-beside-a-document` or `no-proposed-document-edit` where there is nothing to move.

## The board's documents

From forge 7.5 (`packages/forge-contracts`, `BoardDocumentsDocuments`, mapped by
`src/adapters/board-document/utils/BoardDocumentsMappingUtil.ts` from `src/services/hephaestus/BoardDocumentsReading.ts`) the board's
documents are read fresh for each request, at the main line's tip and from the install:

- `GET /api/pipeline/board-documents` holds the constitution, each of the six steps' instructions (`stepInstructions`: forge's default
  with its path under the data folder, the board's copy `forge/agents/<name>.md`, the default's text the copy was made from, `origin`,
  the draft's while the draft makes the copy, else `copied-from/<name>.md` on the main line, and `defaultChangedSinceCopied`), and each
  agent hook's own instructions of the applied version and the draft (`hookInstructions`). Each document is a `BoardDocumentStateDocument`:
  its `path`, its text on the main line with who applied it (the version whose update commit last changed the file, else that commit, as a
  pull brings one), and the draft's change with the text it leaves. `applied` and `draft` are the Board artifacts of each definition:
  `constitutionUsedBy`, each step and hook in use whose Context or Reads hold it, in run order, and `instructions`, each agent in run order,
  then the other route's steps, with its name, whether it is in use, its source (`forge-default`, `board-copy`, `hook-own`), the path and
  version of the document it reads, and the file names under its "What you deliver" (`null` with no such section). A main line git cannot
  read answers `main-line-unreadable` with the path, never a document as absent.
- `GET /api/pipeline/board-documents/<document>/versions` lists the commits of the main line that changed the file, newest first, each
  with its text's version (`null` where it removed the file) and who applied it; `.../versions/<commit>` serves its text there, read only.
  `<document>` is `constitution`, a copyable step's key (`builder`) or a hook's id (`hook-3`); `copied-from/` is forge's bookkeeping and
  has no route.

## A ticket's artifacts

From forge 6.1 a ticket's files are kept in the storage its pipeline version names (`packages/forge-contracts`,
`TicketArtifactsDocuments`), read through forge's side of the storage port and mapped by
`src/adapters/board-document/utils/TicketArtifactsMappingUtil.ts`, which names every field; no route names a ticket's path but the
folder a person opens. `TicketArtifactsAssembly` in `src/services/hephaestus/TicketArtifactsAssembly.ts` builds each answer.

- `GET /api/tickets/<ticket>/artifacts` lists the ticket's files in the pipeline's order: its own document, `meta.json`, the files forge
  keeps, then each row's. Each names its `group`, the `deliveringRowId` and the Delivers entry it matched (`null` for a file forge
  keeps), its `standing` (`not-delivered-yet`, `delivered`, `withdrawn` or `damaged`), its current and earlier versions, each with who
  delivered it and when and, from forge 7.0, its `number`, its place among the file's versions, its sign-offs and its step's standing,
  where the edit session's moves judge it: only a file `at-its-step` may change, and one `past-its-step` is read only. From forge 7.0 a
  markdown file the session may take, not one forge keeps nor an entry no file matched, carries its `session`
  (`forge-contracts/ArtifactSessionDocuments`, mapped by `ArtifactSessionMappingUtil.ts`): its `proposalMode`, the version its agent
  called ready, the fresh start a Compact or a Clear left, the live agent's `agentJobId` (the spec's and the plan's), its `messages`
  to the agent and the agent's `proposals`, a hook's `offer` among them. An open proposal's `headLines` are the lines its edits stand
  on at the current version, moved by what changed since its base; an insert is the empty range just before where it goes; `null`
  once that version changed a line it edits, and for a settled proposal. The text is agent-written: a reader renders it with raw HTML
  as text. The `documents` event says when to read a ticket's spec and plan again. A ticket whose `meta.json` cannot be used answers `held` with the
  record's verdict, `damaged` with forge's sentence as `reason`, and its runs are held. The document also names the storage the
  ticket's version names, `storageAdapterId`, and its `folder`, `null` for a storage that offers none.
- `GET /api/tickets/<ticket>/artifacts/<name>` serves a file's bytes as they were stored, checked against the version the record names;
  `?version=<v>` serves an earlier version, a withdrawn file's among them. From forge 7.1 `meta.json` is served as stored, at no version,
  as a run that names it is handed it; asked at a version it is `not-delivered`.
- From forge 7.6 the document also names the ticket's `currentStep`, the row it stands at or the hook point it waits at, and the
  `pipeline` it runs on: the phases its runs read (the Ticket phase from the version it was filed under, `filedUnderVersion`) and each
  hook point of its route in run order, `passed`, `waiting-here` or `ahead`, with the version its list is read from and that version's
  hooks; a hook point passed without waiting lists none. A file a hook delivers names the hook's id as its `deliveringRowId`, under its
  hook point's phase, and a hook's Delivers entries no file matched yet are listed too. Each version a run made carries `madeFrom`, the
  files with their versions the run read and the main line's commit it started from, as its hand-over logged them; `null` for a
  person's and forge's.
- `GET /api/tickets/<ticket>/code-change` (from forge 7.6, `TicketCodeChangeDocuments`, `TicketCodeChangeAssembly`) serves the change of
  the ticket's branch since it left the line it lands on: its commits oldest first, each with `madeBy`, the run of the ticket's record
  whose start and end hold it (a step's, a hook's, a bring-up's or the Airlock's job, or the person at a review of the code), `null` for
  a commit no run made; the files with their counts; and git's `diffText`. A branch git does not hold reads `no-branch`, one git cannot
  read `unreadable`.
- `GET /api/artifact-storages` serves what "Stored in" offers: each installed storage with its name, description and reachability, and
  `boardChoice`, the applied version's storage.

The draft's edit `set-ticket-artifact-storage` `{adapterId}` sets the storage of tickets filed after the version that holds it; a storage
that is not installed is refused `pipeline-draft-refused` with `storage-not-installed`.

## The summary contract

**Finding a board.** Hephaestus adds `hephaestus: {url, processId, startedAt, tokenPath}` to its entry in
[`<monitor>`](../glossary.md#reading-names)`/projects.json` at start and removes that key at stop. The file's format is
in the [CLI reference](../cli.md).

**Reading.** `GET /api/summary` answers the JSON in the table below, with `summaryVersion` the literal 3 that versions
the shape. A monitor's server calls it, since a page of another origin gets 403 like any other Origin.

<details>
<summary><code>BoardSummary</code> keys</summary>

| Key | Holds |
| --- | --- |
| `summaryVersion` | 3 |
| `project` | The project name |
| `hephaestus` | `{state, paused, url}` |
| `ticketCountByStatus` | Every status counted |
| `readyTicketIds` | The ready tickets' ids |
| `jobs[]` | `{id, kind, ticketIds, state, role, tokens}`, a ticket document's agent and a hook's run left out |
| `openDecisions`, `openIncidents` | Counts |
| `usage` | `{resetsAt, window}` |

</details>

## Invariants

1. Every answer from a route that returns carries a CSP.
2. No answer carries a CORS header, and no preflight is answered.
3. No route hands out the token, the bearer token is the only credential, and no route trusts a cookie or
   `Sec-Fetch-Site`.
4. Within a publish, `board` is the last event, and every publish that sends anything sends one.
5. A record that left a list has no slice event.
6. A client replays or starts from a whole `board`, never from a partial state of another generation.
7. Within one broker, after its first state, a job a publish first shows past `launching` is sent as `launching` first.
8. A served job file is only a name in `SERVED_JOB_FILE_NAMES`.
9. A read route takes no lock.
10. A picture is known by the sha256 of its bytes and its type by its first bytes; no transcript entry carries its bytes.
11. A gate profile's output reaches a client only through its profile stream, never through the event stream.
12. A change of shape in a contract raises its number in `contracts`, and the system version, in the same change.
13. A `monitor` event is sent only when the snapshot changed, and every one carries the whole snapshot and the system
    version, after the stream's one `handshake`.
14. `GET /api/versions` answers whenever the server answers, and is never versioned or removed.
15. A versioned path answers exactly as its unversioned route, or 404 `not-found`.

## In the code

| Concept | Path | Symbol | Spec |
| --- | --- | --- | --- |
| Guards, routes, CSP | `src/services/hephaestus/HephaestusServer.ts` | `HephaestusServer.start`, `HephaestusServer.requestHandlerOf`, `routeOf`, `API_CONTENT_SECURITY_POLICY` | `src/services/hephaestus/HephaestusServer.integration.spec.ts`, `src/services/hephaestus/HephaestusServer.monitor.spec.ts` |
| Contract versions | `src/shared/constants/HephaestusApiContracts.ts`, `packages/forge-contracts/constants/HephaestusContractVersions.ts` | `IDENTITY_VERSION`, `SERVED_CONTRACT_VERSIONS`, `HEPHAESTUS_CONTRACT_VERSIONS` | `src/services/hephaestus/HephaestusServer.monitor.spec.ts`, `packages/forge-contracts/constants/HephaestusContractVersions.spec.ts` |
| System versions, versioned paths | `src/services/hephaestus/HephaestusServer.ts`, `packages/forge-contracts/constants/ForgeSystemVersions.ts`, `packages/forge-contracts/constants/ForgeCompatibilityRegistry.ts`, `packages/system-versions/utils/CompatibilityRegistryUtil.ts` | `requestAtUnversionedPath`, `FORGE_SYSTEM_VERSIONS`, `FORGE_COMPATIBILITY_REGISTRY`, `CompatibilityRegistryUtil.endpointEntryForPath` | `src/services/hephaestus/HephaestusServer.spec.ts`, `packages/forge-contracts/constants/ForgeCompatibilityRegistry.spec.ts` |
| The versions test setting | `src/shared/VersionsAnswerOverride.ts` | `versionsAnswerOverride` | `src/shared/VersionsAnswerOverride.integration.spec.ts` |
| Monitor snapshot | `src/services/hephaestus/MonitorSnapshotAssembly.ts` | `MonitorSnapshotAssembly` | `src/services/hephaestus/MonitorSnapshotAssembly.spec.ts` |
| Monitor stream | `src/services/hephaestus/MonitorStream.ts` | `MonitorStream.createMonitorStream` | `src/services/hephaestus/MonitorStream.spec.ts` |
| Waiting on User, notices, today | `src/shared/monitor/` | `attentionEntriesOf`, `NoticeWordingUtil`, `todayFiguresOf` | the `.spec.ts` beside each |
| Route wiring, refusal sentences | `cli/hephaestus/routes/HephaestusRoutes.ts` | `hephaestusRoutesOf`, `SERVER_REFUSAL_TEXT` | `cli/hephaestus/HephaestusApi.integration.spec.ts` |
| Commands | `cli/hephaestus/routes/CommandRoute.ts` | `answerControlCommand` | `cli/hephaestus/routes/CommandRoute.spec.ts` |
| Events and replay | `src/services/hephaestus/EventBroker.ts` | `EventBroker.createEventBroker`, `REPLAY_BUFFER_EVENTS` | `src/services/hephaestus/EventBroker.spec.ts` |
| Board state | `src/services/hephaestus/BoardState.ts` | `BoardStateAssembly` | `src/services/hephaestus/BoardState.spec.ts`, `src/services/hephaestus/BoardState.mergeQueue.spec.ts` |
| The board document | `src/services/hephaestus/BoardDocumentAssembly.ts` | `BoardDocumentAssembly.boardDocumentOf` | `src/services/hephaestus/BoardDocumentAssembly.spec.ts` |
| A ticket's documents' summary and fingerprint | `src/services/hephaestus/TicketDocumentsAssembly.ts` | `TicketDocumentsAssembly.documentsSummaryOf`, `TicketDocumentsAssembly.fingerprintsOf` | its `.spec.ts` |
| A markdown file's edit session | `src/adapters/board-document/utils/ArtifactSessionMappingUtil.ts` | `ArtifactSessionMappingUtil.sessionOf` | its `.spec.ts`, `cli/hephaestus/routes/HephaestusRoutes.ticketArtifacts.spec.ts` |
| The board document's mappers | `src/adapters/board-document/utils/` | `BoardPageMappingUtil`, `BoardJobMappingUtil`, `BoardConversationMappingUtil`, `BoardPipelineMappingUtil`, `BoardMergeQueueMappingUtil`, `BoardReadingMappingUtil`, `BoardEntityRefusalMappingUtil` | the `.spec.ts` beside each, `src/adapters/board-document/BoardVocabulary.parity.spec.ts` |
| Offered moves | `src/domain/tracker-model/MoveOffers.ts` | `Board.ticketOffersOf`, `Board.jobOffersOf` | `src/domain/tracker-model/Board.ticketMoves.spec.ts`, `src/services/hephaestus/BoardOffers.parity.spec.ts` |
| Board commands | `src/adapters/board-commands/utils/`, `src/shared/constants/HephaestusApiContracts.ts` | `BoardCommandReadingUtil`, `BoardCommandMappingUtil.controlCommandOf`, `BOARD_COMMAND_CONTRACT_KINDS` | the `.spec.ts` beside each, `cli/hephaestus/routes/CommandRoute.boardContract.spec.ts` |
| Every kind a client sends | `packages/forge-contracts/constants/ForgeControlCommandKinds.ts` | `FORGE_CONTROL_COMMAND_KINDS`, the control and the board kinds | `src/shared/constants/HephaestusApiContracts.parity.spec.ts`, `cli/hephaestus/routes/CommandRoute.clientKinds.spec.ts` |
| Refusal documents | `src/adapters/utils/RefusalDocumentUtil.ts` | `RefusalDocumentUtil.refusalDocumentOf` | `src/adapters/utils/RefusalDocumentUtil.spec.ts` |
| Pipeline facts | `src/services/render/PipelineFactsAssembly.ts`, `src/services/render/PipelineFlowGraph.ts` | `pipelineFactsOf`, `pipelineFlowGraphOf` | `src/services/render/PipelineFactsAssembly.spec.ts`, `src/services/render/PipelineFlowGraph.spec.ts` |
| Main line reads of a state read | `src/services/hephaestus/MainLineReads.ts` | `MainLineReads`, `BoardStateAssembly.mainLineTextsOf` | `src/services/hephaestus/MainLineReads.spec.ts`, `src/services/hephaestus/BoardState.spec.ts` |
| Ticket forecast | `src/domain/tracker-model/TicketForecasts.ts` | `TicketForecasts`, `Board.ticketForecastsOf` | `src/domain/tracker-model/TicketForecasts.spec.ts`, `src/domain/tracker-model/Playbook.forecast.spec.ts` |
| Reading the board | `cli/hephaestus/routes/BoardStateReader.ts` | `readBoardState`, `createMergeForecastCache` | `cli/hephaestus/routes/BoardStateReader.mergeForecasts.spec.ts` |
| Publishing | `cli/hephaestus/HephaestusForeground.ts` | `publishState` inside `startServing` | `cli/hephaestus/HephaestusApi.integration.spec.ts` |
| Live facts | `src/services/hephaestus/JobLiveFactsReader.ts` | `JobLiveFactsReader` | `src/services/hephaestus/JobLiveFactsReader.spec.ts` |
| The count against a budget | `src/services/hephaestus/BuildJobSessions.ts` | `sessionReadingOf` | |
| Lost subagents | `src/lib/claude-code/ClaudeSessionSubagents.ts` | `ClaudeSessionSubagents.subagentFactsOf` | `src/lib/claude-code/ClaudeSessionSubagents.spec.ts` |
| Transcript | `src/services/hephaestus/JobTranscript.ts` | `JobTranscript` | `src/services/hephaestus/HephaestusServer.integration.spec.ts` |
| Gate profile stream | `src/services/hephaestus/HephaestusServer.ts`, `src/services/hephaestus/GateProfiling.ts` | `profileOutputResponse`, `GateProfiling.outputFollowerOf` | `src/services/hephaestus/HephaestusServer.spec.ts`, `src/services/hephaestus/GateProfiling.outputFollower.spec.ts` |
| Transcript entry | `src/shared/@types/TranscriptEntry.ts` | `TranscriptEntry`, `TranscriptRole`, `TranscriptPicture` | |
| Picture store | `src/services/tracker/PictureStore.ts` | `PictureStore` | `src/services/tracker/PictureStore.spec.ts` |
| Registry key | `src/services/tracker/MonitorRegistration.ts` | `HEPHAESTUS_KEY` | `cli/RegisterWrittenTracker.integration.spec.ts` |
