# Statistics: the data model, its storage and its API

A design of 23 December 2026 for the facts that [`plan.md`](plan.md) decided to log. Nothing of it is built. It starts
from Hestia as `hestia-local` has it at `f25d5750e`, which already keeps a `measurement` stream and answers seven
statistics. References such as D7 name the plan's decisions. What User decided about this design is in section 7, and
how it meets the dashboards and D20 to D25 in section 8.

## 1. The design in short

| Part | Design |
| --- | --- |
| What is stored | **Measurements**: one immutable record for each thing that ended, in twelve kinds. The engine writes it in the transaction that ends the thing; Hestia writes the two about engines |
| What is never stored | A duration that two timestamps give, a total, an average, a working day. A **figure** computes them when it is asked for |
| Beside the measurements | One small collection, **run configurations**: the instructions and settings that launches ran under, each distinct set kept once |
| On disk | One append-only stream per kind, as JSON lines. Each full segment gets a small column file, which can always be rebuilt from the lines |
| API | Every endpoint starts with `statistics/`: `measurements` for the facts, `figures` for the answers, `run-configurations` for what the agents ran under |

**An open thing is state, an ended thing is a measurement.** A wait that is still going on is on the ticket or the
decision, with its start. When it ends, the engine reads that start and writes one measurement with both timestamps.
Nothing has to pair start and end records, so statistics read measurements only. This is the answer to D22. It also
survives a lost engine, since the start is in Hestia.

**No measurement holds a person** (D25): no name, and no engine or machine, since a laptop points to its owner. A step
of a person is counted for the role it needs.

## 2. What changes from today's measurements

Today every kind has the same `about` and `numbers` objects, mostly `null`, in one mixed stream.

| Today | Becomes | Why |
| --- | --- | --- |
| `agent-run` and `job-run` | `launch` | They hold the same tokens twice. A job's total is the sum of its launches (D6) |
| `step-run`, `gate-run`, `gate-profile-run` | `step-run` | One record per gate item (D14); a profile is a `place`, a cache report a field |
| `review` | `review`, with its findings | D10 |
| `usage-limit-met` | `engine-hold` | It says from when until when. The launch that was hit ends with `usage-limit` as its result |
| `about.engine`, on every kind | gone | D25 |
| – | `phase`, `hook-run`, `wait`, `ticket-hold`, `engine-connection`, `return`, `conflict`, `delivery` | D7, D2, D21, D5, D12, D13 |

## 3. The models

### 3.1 What every measurement has

```ts
interface MeasurementBase {
  readonly id:              string;             // '<kind>-<position>', given by Hestia
  readonly position:        number;             // its place in its kind's stream, given by Hestia
  readonly sequence:        number;             // the transaction that wrote it, which orders all kinds
  readonly startedAt:       Instant;            // equal to endedAt for something with no length
  readonly endedAt:         Instant;
  readonly ticketIds:       readonly TicketId[];
  readonly epicKeys:        readonly string[];  // copied when written, so a figure per epic needs no join
  readonly phaseId:         string | null;      // the ticket phase it happened in
  readonly jobId:           string | null;
  readonly pipelineVersion: number | null;
}
```

A `phaseId` is the ticket and the place in its append-only list of phases: `T12/3`. A hook point inside that phase is
`T12/3/1`. Ticket ids are never handed out twice, so a phase id stays unique after a clear.

### 3.2 The twelve kinds

| Kind | One record per | Answers |
| --- | --- | --- |
| `phase` | pass of a ticket through a phase, hook points included | Where does a ticket's time go? |
| `launch` | launch of an agent | What did the work cost? |
| `step-run` | run of one gate or prepare step | How long do gates take, and what do they wait for? |
| `hook-run` | run of one hook | Which hooks say no? |
| `wait` | step that a person had to take | Does a role have enough people? |
| `ticket-hold` | cause that kept a ticket from every engine | Why could this ticket not start? |
| `engine-hold` | cause that kept an engine from launching anything | Why did nothing start? |
| `engine-connection` | time an engine was connected | Was there an engine at all? |
| `return` | time an agent is brought back by a red | How much back and forth? |
| `review` | reviewer pass | What do reviewers find? |
| `conflict` | landing attempt that conflicted | Was the split clean? |
| `delivery` | ticket that landed | Velocity, by size |

```ts
interface PhaseMeasurement extends MeasurementBase {               // D7
  readonly kind:          'phase';
  readonly result:        PhaseOutcome;                            // built, approved, returned, merged, passed, …
  readonly phaseType:     'ticketing' | 'building' | 'reviewing' | 'merging' | 'hook-point';
  readonly partOfPhaseId: string | null;                           // a hook point's phase; null for the other four
  readonly hookPoint:     HookPointName | null;
}

interface LaunchMeasurement extends MeasurementBase {              // D6, D9, D17
  readonly kind:               'launch';
  readonly result:             JobOutcome | InterruptionCause;
  readonly jobKind:            JobKind;
  readonly role:               JobRole;
  readonly launchNumber:       number;                             // from 1 within its job
  readonly runConfigurationId: string;
  readonly sessionId:          string | null;
  readonly subagentSessionIds: readonly string[];
  readonly startedByReturn:    { readonly cause: 'gate' | 'customs' | 'hook'; readonly redName: string } | null;   // D24
  readonly session:            SessionFigures | null;              // null: could not be read, which is not zero
}

interface SessionFigures {
  readonly models:                    readonly ModelUse[];         // the totals are their sum
  readonly tools:                     readonly { readonly toolName: string; readonly calls: number; readonly milliseconds: number }[];
  readonly turns:                     number;
  readonly apiCalls:                  number;
  readonly peakContextTokens:         number;
  readonly apiMilliseconds:           number | null;
  readonly held:                      readonly { readonly for: 'answer' | 'gate'; readonly startedAt: Instant; readonly endedAt: Instant }[];
}

interface ModelUse {
  readonly modelId: string;                                        // the real id, not the tier
  readonly tokens:  {
    readonly input:         number;
    readonly cacheRead:     number;
    readonly cacheCreation: number;
    readonly output:        number;
    readonly thinking:      number | null;                         // part of output; null where the vendor does not tell it apart
  };
  readonly costUsd: number | null;
}

interface StepRunMeasurement extends MeasurementBase {             // D14
  readonly kind:                 'step-run';
  readonly result:               'passed' | 'failed' | 'cannot-run' | 'time-bound';
  readonly stepKind:             'prepare' | 'gate';
  readonly stepKey:              string;                           // the id, so a renamed gate keeps its runs
  readonly stepName:             string;
  readonly gatePhase:            'build' | 'review' | 'merge' | null;
  readonly place:                'handoff' | 'review-catch-up' | 'before-accept' | 'merged-tree' | 'profile' | null;
  readonly gateProfileId:        string | null;
  readonly handoffNumber:        number | null;
  readonly tree:                 string | null;
  readonly awakeMilliseconds:    number;                           // measured: a machine's sleep is left out
  readonly queuedAt:             Instant | null;                   // when it asked for a gate slot; it got one at startedAt
  readonly exitCode:             number | null;
  readonly cacheReport:          'hit' | 'partial' | 'miss' | null;
  readonly outputTail:           string | null;                    // a red's last 4 KB
}

interface HookRunMeasurement extends MeasurementBase {             // D7
  readonly kind:       'hook-run';
  readonly result:     'said-yes' | 'said-no' | 'could-not-run' | 'passed-by-hand';
  readonly hookId:     string;
  readonly hookPoint:  HookPointName;
  readonly doneBy:     'agent' | 'script' | 'user';
  readonly isBlocking: boolean;
}

interface WaitMeasurement extends MeasurementBase {                // D2, D3, D25
  readonly kind:         'wait';
  readonly result:       'settled' | 'changes-asked' | 'passed-by-hand' | 'reset';
  readonly waitKind:     'spec-approval' | 'plan-approval' | 'draft-readying' | 'code-approval' | 'merge-acceptance' | 'decision' | 'hook-sign-off';
  readonly role:         string;                                   // the role the step needs (D25)
  readonly peopleInRole: number;                                   // when the step became available
  readonly takes:        readonly { readonly takenAt: Instant; readonly putBackAt: Instant | null }[];   // empty with one person in the role
  readonly subject:
    | { readonly kind: 'document'; readonly name: string; readonly versionNumber: number }
    | { readonly kind: 'code'; readonly commit: string }
    | { readonly kind: 'decision'; readonly decisionId: string }
    | { readonly kind: 'hook'; readonly hookId: string }
    | { readonly kind: 'ticket' };
}

interface TicketHoldMeasurement extends MeasurementBase {          // D21
  readonly kind:     'ticket-hold';
  readonly result:   'lifted' | 'withdrawn';
  readonly cause:    'decision' | 'incident' | 'dependency' | 'documents' | 'landing-queue';
  readonly causeIds: readonly string[];                            // the decisions, incidents or tickets; else empty
}

interface EngineHoldMeasurement extends MeasurementBase {          // D21; about no ticket
  readonly kind:         'engine-hold';
  readonly result:       'lifted' | 'connection-ended';
  readonly cause:        'no-slot' | 'usage-limit' | 'paused';
  readonly connectionId: string;                                   // made afresh at each connection, so it points to no machine
  readonly limit:        { readonly window: string; readonly resetsAt: Instant } | null;   // never the share used (D20)
}

interface EngineConnectionMeasurement extends MeasurementBase {    // D21; about no ticket
  readonly kind:         'engine-connection';
  readonly result:       'closed' | 'lost';
  readonly connectionId: string;
}

interface ReturnMeasurement extends MeasurementBase {              // D5
  readonly kind:        'return';
  readonly result:      'gate' | 'customs' | 'hook';               // what was red
  readonly redName:     string;                                    // the gate's, the Customs check's or the hook's id
  readonly exitCode:    number | null;
  readonly resumeCount: number;
}

interface ReviewMeasurement extends MeasurementBase {              // D10
  readonly kind:                    'review';
  readonly result:                  ReviewVerdict;
  readonly round:                   number;
  readonly findings:                readonly { readonly severity: FindingSeverity; readonly class: FindingClass; readonly outcome: FindingOutcome }[];
  readonly fixReworkedCodeLines:    number;
  readonly rebaseReworkedCodeLines: number;
  readonly builderChange:           ChangeSize;
}

interface ConflictMeasurement extends MeasurementBase {            // D12
  readonly kind:             'conflict';
  readonly result:           'resolved' | 'cannot-resolve' | 'stopped';
  readonly target:           string;
  readonly baseCommit:       string;
  readonly targetCommit:     string;
  readonly conflictingFiles: readonly string[];
  readonly otherTickets:     readonly { readonly ticketId: TicketId; readonly files: readonly string[] }[];
}

interface DeliveryMeasurement extends MeasurementBase {            // D11, D13, D15; from filed to landed
  readonly kind:            'delivery';
  readonly result:          'merged' | 'delivered-by-hand';
  readonly ticketType:      TicketType;
  readonly size:            TicketSize | null;                     // null only for a ticket readied before size was required
  readonly baseCommit:      string;
  readonly deliveredCommit: string;
  readonly change:          ChangeSize;
  readonly commitsByPeople: readonly { readonly role: string; readonly place: 'approve-the-code' | 'hook'; readonly fromCommit: string; readonly toCommit: string; readonly change: ChangeSize }[];
}

interface ChangeSize {
  readonly files:      number;
  readonly insertions: number;
  readonly deletions:  number;
}
```

Three choices need a reason:

- **`ChangeSize` departs from the plan's P1**, which has sizes computed later. Hestia holds no git, so without the
  counts it could not answer velocity by size. The commits stay beside them, so any other measure can still be taken.
- **`findings` repeats part of the ticket's review**, without its text. A clear removes the ticket; the counts remain.

- **The two engine kinds are written by Hestia**, not by the engine, since a lost engine writes nothing. Hestia keeps
  one small record per open connection, with its open holds. When the connection ends, it closes both. If Hestia itself
  stopped without warning, it closes them at its next start, at the time of its last commit.

### 3.3 Run configurations (D16)

```ts
interface RunConfiguration {
  readonly id:               string;                               // the SHA-256 of the fields below
  readonly instructionFiles: readonly { readonly path: string; readonly role: 'constitution' | 'instructions'; readonly file: FileReference }[];
  readonly pipelineVersion:  number | null;                        // that version's record already keeps the content
  readonly agentProgram:     { readonly vendor: string; readonly version: string };
  readonly modelTier:        AgentModel;
  readonly effort:           AgentEffort;
}
```

This is a collection and not a stream, because only a record's file reference keeps bytes from removal. A hundred
launches under one Constitution share one record and one file.

## 4. Storage in the files adapter

### 4.1 What is wrong with today's way

Claude measured the adapter on `hestia-local` with synthetic measurements on User's Mac. The prototype keeps the
declared index values as columns, on data of the same shape.

| 200,000 measurements | Today | Prototype |
| --- | --- | --- |
| Open the store | 855 ms | 35 ms |
| Memory held | 596 MB | about 17 MB (calculated from the column widths) |
| Typical time per gate | 9.3 s | 3 ms |
| JSON lines on disk | 147 MB | 90 MB, plus 14 MB of column files |

At 10,000 measurements today's adapter is fine: it opens in 48 ms and answers in 143 ms. Claude estimates about 70
measurements per ticket, most of them step runs, so 200,000 is near 3,000 tickets.

Three causes, none of them the JSON lines themselves:

1. A figure opens the segment file once for every measurement it reads.
2. Every page of 1,000 filters the whole stream again.
3. Memory holds a map of small lists per measurement, about 3 KB each.

### 4.2 The layout

```
store/
  records/run-configuration/<sha256>.json
  streams/
    measurement-launch/
      000000000001.jsonl            the measurements, the only truth
      000000000001.columns.json     derived, for a full segment only
      000000010001.jsonl            the open segment, no column file yet
    measurement-step-run/ …         one folder per kind
  files/<first two hex digits>/<sha256>
```

- **One stream per kind.** Each kind declares only its own columns, and a figure over launches never passes the step
  runs, which are most of the data. All kinds of one transaction still land in its one atomic commit.
- **Columns.** Text is stored as numbers into a list of distinct values, times and numbers as they are. A list field,
  such as a launch's models, keeps one value per element, so two columns of one list stay aligned.
- **The column file is a cache.** It carries the segment's byte count and a hash of the declared columns. When it is
  missing or either differs, the adapter rebuilds it from the lines. A figure that needs a new column therefore covers
  the past.
- **It is written when a segment fills**, after the commit. Building one took 11 ms in the prototype.
- **Nothing is dropped.** The streams have no retention.

**What it costs:** an open no longer reads the lines of full segments. A damaged old line is then found when it is
read, not at the open. The open still compares each segment's size with its column file.

### 4.3 The change to the storage port

One new read, which a database adapter answers with a plain projection:

```ts
queryColumns(query: {
  readonly stream:     string;
  readonly conditions: readonly Condition[];
  readonly columns:    readonly string[];
}): Promise<{ readonly columns: Readonly<Record<string, readonly ColumnValue[]>>; readonly sequence: number }>;
```

Figures are computed from this alone and never open a line. `queryEntries` keeps its contract, but reads the lines of a
page with one read per segment. The activity and change streams gain from both without a change of their own.

### 4.4 Why not SQLite

It would give columns and indexes for free. But a measurement must land in the same atomic commit as the state it
describes, and a database beside the record files would be a second commit. Moving the whole store to SQLite is a
possible later step; it would replace this section and leave the models and the API as they are.

## 5. The API

All reads, for the engine and the portal token. An engine writes measurements through the existing `append`
operation of a transaction, so a fact and the change it describes land together. Hestia writes the two engine kinds.

| Endpoint | Answers |
| --- | --- |
| `GET /api/statistics/measurements/v1` | Measurements, newest first, in pages. `kind` takes one or several; several are merged by sequence number |
| `GET /api/statistics/measurements/v1/{id}` | One measurement |
| `GET /api/statistics/measurements/counts/v1?by=` | How many, by `kind` or `result` |
| `GET /api/statistics/figures/v1` | The catalogue: each figure's name, values with their unit, groupings and filters |
| `GET /api/statistics/figures/v1/{name}` | One figure |
| `GET /api/statistics/run-configurations/v1/{id}` | One run configuration |
| `GET /api/statistics/run-configurations/v1/{id}/files/{sha256}` | An instruction file's bytes |

**The version stands before the first dynamic part of the path**, or at the end of a path that has none. Everything
before it is fixed text. The number belongs to that one endpoint: `/api/statistics/figures/v2/{name}` can exist while
the catalogue stays at `/api/statistics/figures/v1`. The compatibility registry keeps one entry per endpoint.

**This rule is for all of Hestia** (User, 23 December 2026), as a change of its own before the statistics are built:

1. `versionedPathOf` takes the endpoint's own version and places it by the rule, in place of the fixed `/api/v1`.
2. What reads a path or its version follows: the compatibility registry's generation, the comparison of releases, the
   routes, and every path written out in code, specs and documents.
3. Hestia's document gets a new major version, and every client is generated again in the same change. Before 1.0 no
   old path is served beside the new one.

An endpoint with fixed words after an id keeps them there: `/api/tickets/v1/{ticketId}/history`, where the number is the
history endpoint's own. `/api/versions` and `/api/openapi.json` keep no version. Not decided: whether the engine's own
API (`/api/v3/commands`) follows the same rule, which Claude recommends.

They replace the endpoints `measurements`, `measurements/counts`, `measurements/{position}` and `statistics/{name}`.

**Filters.** Every kind takes `ticket`, `epic`, `job`, `phase`, `result`, `pipeline-version`, `from`, `to` and
`after-sequence`; the last is where a clear starts the count again. A kind adds its own: `step`, `gate-phase` and
`place` for step runs, `role` and `model` for launches, `wait-kind` and `role` for waits, `cause` for holds, `size` for
deliveries. A filter that a named kind or figure does not have is refused with `400`, never ignored.

**Grouping.** `group-by` takes up to two of the figure's groupings. `per=day|week|month` adds a bucket of time by
`endedAt` and then requires `time-zone`, an IANA name: Hestia never guesses whose day it is. `newest=30` counts only the
newest 30 measurements of each group, as the Gates panel does.

```http
GET /api/statistics/figures/v1/waits?group-by=wait-kind&from=2026-12-01T00:00:00Z
```

```json
{
  "name": "waits",
  "sequence": 48213,
  "rows": [
    {
      "group": { "wait-kind": "code-approval" },
      "values": {
        "count": { "value": 14, "sampleCount": 14 },
        "typical-milliseconds": { "value": 5400000, "sampleCount": 14 },
        "slow-milliseconds": { "value": 61200000, "sampleCount": 14 }
      }
    }
  ],
  "next": null
}
```

One row per group, with its values by name. Today's answer repeats the group for each value and reserves the key
`figure` in it. `sampleCount` stays, so a reader can tell a median of 2 from a median of 200. A `value` over nothing is
`null`, never zero.

**The first figures.** Each is one definition file, as today:

| Figure | Over | Values | Groupings |
| --- | --- | --- | --- |
| `step-times` | `step-run` | typical time, total time, failed runs, slot wait | step, gate phase, place |
| `agent-use` | `launch` | tokens by kind, cost, largest cost of one launch, API calls, turns, API time | phase type, ticket, epic, role, model, red name |
| `ticket-totals` | `delivery` with its `launch`, `return`, `review` | tokens, API calls, time, returns, reviews | ticket, or size, pipeline version (then typical, lower and upper quartile) |
| `time-split` | `phase` with its `launch`, `wait`, holds, `step-run` | average time an agent works, waits for a slot or queue, waits on a person | phase type, step, ticket |
| `waits` | `wait` | count, typical, slow, longest and total time; the same until taken | wait kind, role |
| `holds` | `ticket-hold`, `engine-hold` | count, longest and total time | cause |
| `returns` | `return` | count | cause, red name, ticket |
| `review-results` | `review` | passes by verdict, findings, rework lines | ticket, severity, class |
| `conflicts` | `conflict` | count, files | target, epic, result |
| `velocity` | `delivery` | count, typical time, changed lines | size, ticket type, epic |

"Typical" is the median and "slow" the 90th percentile. `step-times` and `agent-use` replace today's
`gate-typical-time`, `gate-red-count`, `step-run-times` and the three `tokens-…` statistics; `review-results` replaces
`review-figures`.

**`ticket-totals` and `time-split` read several kinds.** Today's definitions read one, so these two are new work in the
statistics layer. `time-split` counts each moment once, or its parts would add up to more than the ticket took. Proposed
order: an agent at work wins over a wait on a person, and that wins over a slot or a queue. A launch that is held counts
as what it is held for.

**What `waits` does not show:** a wait that still goes on, since it is no measurement yet. A page about capacity must
show the open waits from the tickets beside this figure, or the longest wait of all is missing from it.

## 6. What this leaves out

- Usage limit readings (D20): private to a person, so never in Hestia.
- Working days and calendars. `waits` answers wall-clock time (D4).
- The experiment mark (D18): a later field on every kind.
- A ready-made record per ticket. `measurements?ticket=T12` answers it.
- Compression of old segments. By the estimate above, 3,000 tickets take about 100 MB.

## 7. What User decided

On 23 December 2026:

| Question | Decision |
| --- | --- |
| Where does the version stand in a path? | Before the first dynamic part, in all of Hestia (section 5) |
| How is the Assistant's use measured? | It is not: the Assistant will be removed, and this design treats it as removed |
| Does a `wait` record which person ended it? | No. The plan's D25 says the same for every record kept for statistics |
| Is it recorded why a ready ticket did not launch? | Yes, as holds of a ticket and of an engine (D21) |
| When is this built? | Later, with no date. This stays a plan. The usage limit history (D20) has no hurry either |

When it is built, the stored format changes. Before 1.0 a forge set up earlier is then set up again and loses its
earlier measurements.

Facts that are not logged cannot be recovered, so tickets that run before this is built have no waits, phases or
conflicts in the statistics.

## 8. How this meets D20 to D25 and the dashboards

| Plan | Standing | In this design |
| --- | --- | --- |
| D20, usage limit readings | Private: decided. Where they are kept: proposed | Not in Hestia. The engine's machine keeps them |
| D21, why nothing launched | Decided, details proposed | `ticket-hold`, `engine-hold`, `engine-connection`. How long a ticket waited for an engine is worked out, not stored: the time before its launch when no hold of its own was open and no connected engine was free |
| D22, statistics over start and end pairs | Proposed | Not needed: one record holds both timestamps |
| D23, tokens outside a ticket | Dropped | Nothing special is needed. The Assistant goes and Flint is only code. Any other agent outside a ticket, such as an Intake, has a `launch` with no ticket |
| D24, a return names its launch | Proposed | The other way round: the launch names its return. A return is written before its launch exists, and a measurement never changes |
| D25, roles and never people | Decided, details proposed | `role`, `peopleInRole` and `takes` on `wait`, `role` on people's commits, no engine or machine anywhere |

**What the boards show and this cannot give:**

| Board | Shows | Why not |
| --- | --- | --- |
| Cost | The usage limits and the week's line | The machine's own list (D20) |
| Statistics, Cost, Ticket cost | Tokens of a launch that still runs | A measurement comes at its end; the live figure is the engine's flow |
| Statistics | Agents in flight now | The launches that still run are the engine's flow. Those that ended are counted from `launch` |
| Statistics, Cost | Cost at the typed prices | The prices are only in the browser (D27). Gaia works it out from the tokens per model and kind in `agent-use` |
| Bottlenecks | "Now" | Open waits and holds are state: ask the tickets and the engines |
| Bottlenecks | "All slots in use 62% of the day" | The slots belong to the machine and are shared by its forges. `engine-hold` only says when a full machine kept this forge waiting |
| Quality | "Bugs that got past a review" | A count over tickets (`introducedBy`), which someone may set long after the review. A clear removes it |

**One condition on phases:** the wait before a build belongs to the build on the Bottlenecks board. So a phase has to
start when the one before it ends, and not when its first agent launches.

## Sources

- [`plan.md`](plan.md): the decisions D1 to D27 and the principles P1 to P4.
- The dashboards: https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF
- On `hestia-local`: `apps/hestia/src/model-source/models/MeasurementModel.ts`, `apps/hestia/src/statistics/`,
  `apps/hestia/src/storage/files/`, `docs/monorepo/hestia/0F-data-contract.md` (sections 8 and 10),
  `docs/monorepo/hestia/run-2/plan-of-attack.md` and `run-2/packages/G1.C.md`.
- `apps/forge/docs/research/compounding/data-and-improvements.md`: the gaps G1 to G7.
- The measurements of section 4.1: Bun 1.4.5, 23 December 2026, each size run once. The prototype wrote shorter lines
  (450 bytes against 736) and was a script, not an adapter, so its figures show the order of size, not a promise.
