# Statistics: the data model, its storage and its API

A design of 23 December 2026 for the facts that [`plan.md`](plan.md) decided to log. Nothing of it is built;
[`README.md`](README.md) gives the order of building. It starts
from Hestia as `hestia-local` has it at `f25d5750e`, which already keeps a `measurement` stream and answers seven
statistics. References such as D7 name the plan's decisions. What User decided about this design is in section 7, and
how it meets the dashboards and D20 to D27 in section 8.

## 1. The design in short

| Part | Design |
| --- | --- |
| What is stored | **Measurements**: one immutable record for each thing that ended, of twelve types. The engine writes it in the transaction that ends the thing; Hestia writes the two about engines |
| What is never stored | A cost at User's prices, a duration that two timestamps give, a total, an average, a working day. A **figure** computes them when it is asked for |
| Beside the measurements | Two small collections. **Run configurations**: the instructions and settings that launches ran under, each distinct set kept once. **Model prices**: what a model costs in the forge's currency, from when until when |
| On disk | One append-only stream per type, as JSON lines. Each full segment gets a small column file, which can always be rebuilt from the lines |
| API | Every endpoint starts with `statistics/`: `measurements` for the facts, `figures` for the answers, `run-configurations` for what the agents ran under, `model-prices` for the prices |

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
| `about` and `numbers`, on every kind | `data`, with only the fields of its type | Section 3.1 |
| `about.engine` | gone | D25 |
| – | `phase`, `hook-run`, `wait`, `ticket-hold`, `engine-connection`, `return`, `conflict`, `delivery` | D7, D2, D21, D5, D12, D13 |

## 3. The models

### 3.1 The envelope: a type and its data

Every measurement has the same small envelope. `type` says what ended, and `data` holds only what matters for that type.

```ts
type Instant = string;                         // '2026-12-23T14:05:09.123Z'

interface MeasurementOf<Type extends string, Data> {
  readonly position:  number;                  // its place in its type's stream, given by Hestia
  readonly sequence:  number;                  // the transaction that wrote it, which orders all types
  readonly type:      Type;
  readonly startedAt: Instant;                 // equal to endedAt for something with no length
  readonly endedAt:   Instant;
  readonly data:      Data;
}

type Measurement =
  | MeasurementOf<'phase', PhaseData>
  | MeasurementOf<'launch', LaunchData>
  | MeasurementOf<'step-run', StepRunData>
  | MeasurementOf<'hook-run', HookRunData>
  | MeasurementOf<'wait', WaitData>
  | MeasurementOf<'ticket-hold', TicketHoldData>
  | MeasurementOf<'engine-hold', EngineHoldData>
  | MeasurementOf<'engine-connection', EngineConnectionData>
  | MeasurementOf<'return', ReturnData>
  | MeasurementOf<'review', ReviewData>
  | MeasurementOf<'conflict', ConflictData>
  | MeasurementOf<'delivery', DeliveryData>;
```

**Every date is an ISO 8601 string in UTC**, with milliseconds and `Z`, as `toISOString` writes it. That is Hestia's
rule for every model already. It holds for the JSON lines, the column files, what an engine sends and what the API
answers. A time in another form, such as an offset or a vendor's own reset time, is converted before it is written.

The API also returns an `id`, `<type>-<position>`. It is not stored, since the two fields give it.

Two sets of fields come back in the data of several types. The engine types have neither:

```ts
interface AboutTickets {
  readonly ticketIds: readonly TicketId[];
  readonly epicKeys:  readonly string[];       // copied when written, so a figure per epic survives a clear
  readonly phase:     PhaseReference | null;   // the ticket phase it happened in; null for several tickets
}

interface PhaseReference {
  readonly id:        string;
  readonly type:      'ticketing' | 'building' | 'reviewing' | 'merging';   // a hook point has the type of the phase it is in
  readonly hookPoint: HookPointName | null;    // null outside a hook point
}

interface AboutJob extends AboutTickets {
  readonly jobId:        string | null;        // null when no job ran it, such as a hook that a script does
  readonly launchNumber: number | null;        // the launch it belongs to, from 1 within its job; null when none did
}
```

**The job and the launch number together name one launch.** A job has several launches, and each can run under other
instructions. Through this pair a gate run, a return or a review leads to its launch, and from there to the exact
instructions and the transcript, which is named by the same pair. A gate run or return belongs to the launch whose work
was checked.

The phase's type stands beside its id on purpose. A `phase` measurement is written when the phase ends, so tokens spent
in a phase that still runs would otherwise belong to no phase.

A phase id is the ticket and the place in its append-only list of phases: `T12/3`. A hook point inside that phase is
`T12/3/1`. Ticket ids are never handed out twice, so a phase id stays unique after a clear.

The pipeline's version is on `phase` and `delivery` only. The other types find it through their phase once it
ended, and a launch also through its run configuration.

### 3.2 The twelve types

| Type | One record per | Answers |
| --- | --- | --- |
| `phase` | pass of a ticket through a phase, hook points included | Where does a ticket's time go? |
| `launch` | launch of an agent | What did the work cost? |
| `step-run` | run of one gate or prepare step | How long do gates take, and what do they wait for? |
| `hook-run` | run of one hook | Which hooks say no? |
| `wait` | step that a person had to take | Does a role have enough people? |
| `ticket-hold` | cause that kept a ticket from every engine | Why could this ticket not start? |
| `engine-hold` | cause that kept an engine from launching, for one of the forge's agent services or for all | Why did nothing start? |
| `engine-connection` | time an engine was connected | Was there an engine at all? |
| `return` | time an agent is brought back by a red | How much back and forth? |
| `review` | reviewer pass | What do reviewers find? |
| `conflict` | landing attempt that conflicted | Was the split clean? |
| `delivery` | ticket that landed | Velocity, by size |

```ts
interface PhaseData extends AboutTickets {                         // D7
  readonly result:          PhaseOutcome;                          // readied, built, approved, returned, merged, abandoned, …
  readonly pipelineVersion: number | null;
}

interface LaunchData extends AboutJob {                            // D6, D9, D17
  readonly result:             JobOutcome | InterruptionCause | 'engine-lost';
  readonly jobKind:            JobKind;
  readonly role:               JobRole;
  readonly launchNumber:       number;                             // never null here
  readonly reviewRound:        number | null;                      // null for a launch that reviews nothing
  readonly queuedAt:           Instant | null;                     // when only an engine was missing; it got one at startedAt
  readonly runConfigurationId: string;
  readonly startCommit:        string | null;                      // where its worktree stood; null without a repository
  readonly ticketContentHashes: readonly string[];                 // one per ticketIds, in that order
  readonly sessionId:          string | null;
  readonly repairs:            { readonly cause: 'gate' | 'customs' | 'hook'; readonly redId: string } | null;   // D24: the red it repairs, also after an interruption
  readonly session:            SessionFigures | null;              // null: could not be read, which is not zero
}

interface SessionFigures {
  readonly models:                    readonly ModelUse[];         // the whole launch, its subagents included; the totals are their sum
  readonly subagents:                 readonly SubagentUse[];      // each a part of models, never added to it
  readonly tools:                     readonly { readonly toolName: string; readonly calls: number; readonly milliseconds: number }[];
  readonly turns:                     number;
  readonly apiCalls:                  number;
  readonly peakContextTokens:         number;
  readonly apiMilliseconds:           number | null;
  readonly held:                      readonly { readonly for: 'answer' | 'gate'; readonly startedAt: Instant; readonly endedAt: Instant }[];
}

interface SubagentUse {
  readonly sessionId: string;                                      // the vendor's id of the subagent
  readonly models:    readonly ModelUse[];
}

interface ModelUse {
  readonly modelId:         string;                                // the real id, not the tier
  readonly tokens:          readonly TokenUse[];                   // one per prompt length that occurred
  readonly webSearches:     number;                                // counted, not priced (section 6)
  readonly reportedCostUsd: number | null;                         // the vendor's own figure; kept, never shown (section 3.5)
}

interface TokenUse {
  readonly promptsUpTo:     100_000 | 200_000 | 272_000 | null;    // the prompt length of these requests; null: longer than all
  readonly input:           number;                                // without what was read from or written to the cache
  readonly shortCacheWrite: number;                                // Claude: kept 5 minutes; OpenAI: 30 minutes
  readonly longCacheWrite:  number;                                // Claude: kept 1 hour; OpenAI: 12 hours
  readonly cacheRead:       number;
  readonly output:          number;
  readonly thinking:        number | null;                         // part of output; null where the vendor does not tell it apart
}

interface StepRunData extends AboutJob {                           // D14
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
  readonly outputTail:           string | null;                    // a red's last 4 KB, redacted (section 3.4)
}

interface HookRunData extends AboutJob {                           // D7
  readonly result:     'said-yes' | 'said-no' | 'could-not-run' | 'passed-by-hand';
  readonly hookId:     string;
  readonly doneBy:     'agent' | 'script' | 'user';
  readonly isBlocking: boolean;
}

interface WaitData extends AboutTickets {                          // D2, D3, D25
  readonly result:       'settled' | 'changes-asked' | 'passed-by-hand' | 'reset';
  readonly waitKind:     'spec-approval' | 'plan-approval' | 'draft-readying' | 'code-approval' | 'merge-acceptance' | 'decision' | 'hook-sign-off';
  readonly role:         string;                                   // the role the step needs (D25)
  readonly peopleInRole: number;                                   // when the step became available
  readonly takes:        readonly { readonly takenAt: Instant; readonly putBackAt: Instant | null }[];   // empty with one person in the role
  readonly subject:
    | { readonly kind: 'document'; readonly name: string; readonly versionNumber: number }
    | { readonly kind: 'code'; readonly commit: string }
    | { readonly kind: 'decision'; readonly decisionId: string; readonly decisionKind: DecisionKind }   // a question, a refused merge, a spent budget, …
    | { readonly kind: 'hook'; readonly hookId: string }
    | { readonly kind: 'ticket' };
}

interface TicketHoldData extends AboutTickets {                    // D21
  readonly result:   'lifted' | 'withdrawn';
  readonly cause:    'decision' | 'incident' | 'dependency' | 'documents' | 'landing-queue' | 'held-by-user';   // D21
  readonly causeIds: readonly string[];                            // the decisions, incidents or tickets; else empty
}

interface EngineHoldData {                                         // D21; about no ticket
  readonly result:       'lifted' | 'connection-ended';
  readonly cause:        'no-slot' | 'usage-limit' | 'paused' | 'not-signed-in';   // the last: this machine lacks the agent service's sign-in or key
  readonly connectionId: string;                                   // the engine's connection to Hestia, made afresh each time, so it points to no machine
  readonly agentServiceKey: string | null;                      // the only one of the forge's agent services it holds (section 5.2); null for all
  readonly limit:        { readonly window: string; readonly resetsAt: Instant } | null;   // never the share used (D20)
}

interface EngineConnectionData {                                   // D21; about no ticket
  readonly result:       'closed' | 'lost';
  readonly connectionId: string;
}

interface ReturnData extends AboutJob {                            // D5
  readonly result:      'gate' | 'customs' | 'hook';               // what was red
  readonly redId:       string;                                    // the gate's stepKey, or the Customs check's or hook's id
  readonly resumeCount: number;
}

interface ReviewData extends AboutJob {                            // D10
  readonly result:                  ReviewVerdict;
  readonly round:                   number;
  readonly findings:                readonly { readonly severity: FindingSeverity; readonly class: FindingClass; readonly outcome: FindingOutcome }[];
  readonly fixReworkedCodeLines:    number;
  readonly rebaseReworkedCodeLines: number;
  readonly changeAtStart:           ChangeSize | null;             // from the Target to the review's start; null: could not be read
}

interface ConflictData extends AboutJob {                          // D12
  readonly result:           'resolved' | 'cannot-resolve' | 'stopped';
  readonly target:           string;
  readonly baseCommit:       string;
  readonly targetCommit:     string;
  readonly conflictingFiles: readonly string[];
  readonly otherTickets:     readonly { readonly ticketId: TicketId; readonly files: readonly string[] }[];
}

interface DeliveryData extends AboutTickets {                      // D11, D13, D15; from filed to landed
  readonly result:          'merged' | 'delivered-by-hand';
  readonly ticketType:      TicketType;
  readonly size:            TicketSize | null;                     // null only for a ticket readied before size was required
  readonly baseCommit:      string;
  readonly deliveredCommit: string;
  readonly pipelineVersion: number | null;
  readonly introducedBy:    TicketId | null;                       // for a bug: the ticket that caused it, where known
  readonly change:          ChangeSize;
  readonly commitsByPeople: readonly { readonly role: string; readonly place: 'approve-the-code' | 'hook'; readonly fromCommit: string; readonly toCommit: string; readonly change: ChangeSize }[];
}

interface ChangeSize {
  readonly files:      number;
  readonly insertions: number;
  readonly deletions:  number;
}
```

Eight choices need a reason:

- **Tokens never stand without the model that used them,** for the agent and for each subagent. Costs need it, and so
  does the question which model did what. Today forge adds up a subagent's tokens to one number without a model or
  kind (`SubagentFacts.tokens`), so its reader of subagent transcripts has to keep the model of each call. Where a
  vendor's totals leave out the subagents, the engine adds them to `models`.
- **`ChangeSize` departs from the plan's P1**, which has sizes computed later. Hestia holds no git, so without the
  counts it could not answer velocity by size. The commits stay beside them, so any other measure can still be taken.
- **`findings` repeats part of the ticket's review**, without its text. A clear removes the ticket; the counts remain.
- **`queuedAt` on a launch** is a moment, like a gate's. Without it, the wait for a slot has to be rebuilt from the
  holds and connections of every engine, for every launch. The holds now only explain that wait.
- **`repairs` is carried over an interruption.** A launch that goes on after a usage limit repairs the same red as the
  one before it, until the next handoff. Otherwise a gate's reds look cheaper than they were.
- **`introducedBy` is copied when the bug's fix lands.** By then the cause is usually known, and the copy survives a
  clear of either ticket. It tells which reviews let a bug through.
- **`changeAtStart` counts the whole change again at each review**, earlier reviewers' fixes included. Only the first
  review's is the builders' own, so a figure never adds them up.
- **The two engine types are written by Hestia**, not by the engine, since a lost engine writes nothing. Hestia keeps
  one small record per open connection, with its open holds. When the connection ends, it closes both. If Hestia itself
  stopped without warning, it closes them at its next start, at the time of its last commit.

### 3.3 Run configurations (D16)

```ts
interface RunConfiguration {
  readonly id:               string;                               // the SHA-256 of the fields below
  readonly instructionFiles: readonly { readonly path: string; readonly role: 'constitution' | 'instructions'; readonly file: FileReference }[];
  readonly pipelineVersion:  number | null;                        // that version's record already keeps the content
  readonly agentProgram:     { readonly vendor: string; readonly version: string };
  readonly pipelineAgent:    string;                               // which agent of the Pipeline it ran as
  readonly agentServiceKey: string;                             // which of the forge's agent services it ran on (section 5.2)
  readonly paidBy:           'subscription' | 'per-token';
  readonly modelTier:        AgentModel;                           // what the Pipeline asked for; a launch's ModelUse says what ran
  readonly effort:           AgentEffort;
}
```

This is a collection and not a stream, because only a record's file reference keeps bytes from removal. A hundred
launches under one Constitution share one record and one file.

**Which model runs in which task is known twice.** The Pipeline defines the model of each of its agents, and the run
configuration copies that with the agent's name and how it is paid. Each launch then records the models it really used,
with the tokens of each, since "opus" can mean another version next month, and an agent can start subagents on another
model.

### 3.4 Several engines, and engines that disappear

- **A lost engine's launches are still counted.** The engine that takes over the work writes a `launch` for each one
  that was running, with `engine-lost` as its result, `session: null`, and the last moment Hestia heard from the lost
  engine as its end. The ticket's phase stays open, since the next engine goes on with it. Figures say how many
  launches had no readable session, so missing tokens are never shown as zero.
- **An engine that comes back may still write its launch.** Its change to the work is refused, but its tokens were
  spent, so Hestia accepts the measurement by itself. That launch then has two records. Figures count a job and launch
  number once, and take the record that has a session. `measurements` returns both, so a page that lists launches
  applies the same rule.
- **All dates follow Hestia's clock.** An engine compares its clock with Hestia's when it connects, and corrects what it
  writes. Otherwise a phase that starts on one engine and ends on another could get a wrong or negative length.
- **`queuedAt` of a launch comes from Hestia,** which keeps with the work since when only an engine was missing. The
  engine that launches it copies the date. A date in an engine's memory would go with that engine.
- **Text is made safe before it is sent.** The engine replaces known secrets and token shapes in `outputTail`, by the
  same rule as for transcripts, and the path of the home folder. Every path in a field is relative to the repository.

**What an open thing keeps in Hestia,** so that any engine can write its measurement later:

| Open | Keeps |
| --- | --- |
| Launch | its number, start, `queuedAt`, run configuration, start commit, ticket content hashes, the red it repairs |
| Phase | its start and pipeline version |
| Wait | its start, role, how many people held that role, and when it was taken and put back, without names |
| Hold of a ticket or an engine | its start and cause |

### 3.5 Model prices

```ts
interface ModelPrice {
  readonly id:         string;
  readonly modelId:    string;                                     // the real id, as in ModelUse
  readonly validFrom:  Instant;
  readonly validTo:    Instant | null;                             // the first moment it no longer holds; null for the present price
  readonly prices:     TokenPrices;
  readonly longPrompt: { readonly above: 100_000 | 200_000 | 272_000; readonly prices: TokenPrices } | null;
}

interface TokenPrices {                                            // per million tokens, in the forge's currency
  readonly input:           number;
  readonly shortCacheWrite: number | null;                         // null: charged as input
  readonly longCacheWrite:  number | null;
  readonly cacheRead:       number;
  readonly output:          number;
}
```

**The five prices are the vendors' own fields,** looked up on 23 December 2026:

| Field | Claude | OpenAI |
| --- | --- | --- |
| `input` | Base input tokens | Input |
| `shortCacheWrite` | 5m cache writes, 1.25 times input | 30m write, 1.25 times input from GPT-5.6; older models charge it as input |
| `longCacheWrite` | 1h cache writes, twice the input | 12h write, 2.5 times input from GPT-5.6 |
| `cacheRead` | Cache hits and refreshes | Cached input |
| `output` | Output tokens, thinking included | Output |
| `longPrompt` | Haiku 5.5 above 100,000 tokens: five times as much | Some models above 272,000 tokens |

**The prompt's length is recorded because the price can depend on it.** A vendor charges a whole request at the higher
price, so the length has to be known per request and cannot be found in a launch's totals. The engine puts each
request in the shortest `promptsUpTo` it fits. A vendor that uses another limit adds a value to that list; older
measurements do not know it.

**A cost is calculated when it is asked for, and stored nowhere.** A figure adds up the tokens per model, kind, prompt
length and price period, and multiplies each sum by its price. No line, column file or total holds a cost. Changing,
adding or removing a price writes that price's own record and nothing else, and the next request uses it.

- **A launch uses the price that held at its `startedAt`.** A new price therefore leaves past costs alone. Correcting
  an old price, or its dates, changes the costs of that period at once.
- **A price ends where the next one of that model starts.** Entering a new price sets the `validTo` of the present one
  to the new `validFrom`, and that moment itself counts as the new price. User never types that end. When the start of
  a price is corrected, the end of the one before it moves along if the two touched. Removing a price leaves its
  period without one.
- **The periods of one model never overlap.** A gap exists only where User ends or removes a price on purpose.
- **Tokens without a price** count as tokens. The cost names the models that had none, and is marked incomplete with a
  "+". An amount that has no price at all reads "No price", never zero.
- **The statistics decide which models need a price, not the Pipeline** (User, 23 December 2026). The optional Prices
  tab lists every exact model that has tokens in the forge's statistics, a subagent's too. A model selected in the
  Pipeline appears after its first launch, so nobody has to know in advance which version "opus" means. Before the
  first launch the tab says "Models appear here once an agent has used them".
- **An older model stays in the list** as long as the statistics hold its tokens. Its row says when it was last used,
  and its price has no end: after a move from Opus 5.5 to Opus 5.6, past costs need the price of the first and new
  costs that of the second.
- **Every model has a price of its own.** A price is never copied, suggested or assumed from another version of the
  model. Without its own price, a model has none.
- **A first price is offered from the model's first launch,** in the form and in the pipeline agent's proposal, or its
  earlier tokens would stay without a price. User can pick another date.
- **"Change" offers two things:** a new price from a date, or a correction of this one. A price that ended folds away
  under "Prices that ended", with the same button; its form also has the end date.
- **A date in a form is the start of that day where User is.** The page sends it as an `Instant`.
- **Statistics link to the prices.** Where a cost leaves out a model, the page names the model and links to the Prices
  tab of the forge that used it. In Gaia that is one link per forge.
- **A forge shows its costs in one currency,** `'USD'` or `'EUR'`, a setting of the forge that User picks before the
  first price. A price does not repeat it, and nothing is ever converted. Changing it later removes the forge's
  prices, after a confirmation, since the same numbers would mean something else.
- **Gaia never adds two currencies.** Forges with another currency get a total each, and the cost chart shows one
  currency at a time.
- **Prices are kept beside the Pipeline, not in a version of it.** Otherwise a new price makes a new pipeline version,
  and a comparison of versions compares two identical Pipelines.
- **They are ordinary state in Hestia,** a collection per forge, written through the engine like its other settings.
  Gaia keeps no prices and adds up the costs of the forges.
- **User can ask the pipeline agent to fill them in.** It reads the vendors' price lists and proposes a price per
  model, with its source. Nothing counts until User saves it, so a misread page never changes a cost. Today that agent
  has no web access (`webNetworkDomains: 'none'`), so it gets the domains of the vendors' price lists and no others.
  The lists are in dollars, so for a forge that shows euros it fills in nothing and says: "The price lists are in
  dollars. Type this forge's prices in euros yourself." A model that is on no list stays without a price, and is named.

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
  records/model-price/<id>.json
  streams/
    measurement-launch/
      000000000001.jsonl            the measurements, the only truth
      000000000001.columns.json     derived, for a full segment only
      000000010001.jsonl            the open segment, no column file yet
    measurement-step-run/ …         one folder per type
  files/<first two hex digits>/<sha256>
```

- **One stream per type.** Each type declares only its own columns, and a figure over launches never passes the step
  runs, which are most of the data. All types of one transaction still land in its one atomic commit.
- **Columns.** Text is stored as numbers into a list of distinct values, dates as their ISO strings,
  numbers as they are. The adapter turns the dates into numbers once, when it loads a column file, so a figure still
  calculates with numbers. A list field, such as a launch's models, keeps one value per element, so two columns of one
  list stay aligned.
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
operation of a transaction, so a fact and the change it describes land together. Hestia writes the two engine types.

| Endpoint | Answers |
| --- | --- |
| `GET /api/statistics/measurements/v1` | Measurements, newest first, in pages. `type` takes one or several; several are merged by sequence number |
| `GET /api/statistics/measurements/v1/{id}` | One measurement |
| `GET /api/statistics/measurements/counts/v1?by=` | How many, by `type` or `result` |
| `GET /api/statistics/figures/v1` | The catalogue: each figure's name, values with their unit, groupings and filters |
| `GET /api/statistics/figures/v1/{name}` | One figure |
| `GET /api/statistics/model-prices/v1` | The forge's currency, all prices with their periods, and the pipeline agent's proposal while it is not saved |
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

**Filters.** Every type takes `result`, `from`, `to` and `after-sequence`; the last is where a clear starts the count
again. The types about tickets also take `ticket`, `epic`, `phase` and `phase-type`. Those about a job also take
`job`, `run-configuration` and `instruction-file` (the hash of one file); the last two go through the launch. A type
adds its own: `step`, `step-kind`, `gate-phase` and `place` for step runs, `role` and `model` for launches,
`wait-kind` and `role` for waits, `cause` for holds and returns, `agent-service` for launches and for holds of an
engine, `pipeline-version` for phases, launches and deliveries, `size` for deliveries. A filter takes one value or
several, with commas. A filter that a named type or figure does not have is refused with `400`, never ignored.

**Comparing one brief with the next** uses `instruction-file`, on `agent-use`, `review-results`, `returns` and
`step-times`. A brief can change without a new pipeline version, so `pipeline-version` alone would miss it. Figures
per ticket do not take this filter, since one ticket's launches can run under several briefs.

**The time asked for.** `from` and `to` mean one of three things, fixed per figure and named in the catalogue:

- **Ended in it:** counts, tokens and typical times. A launch over midnight counts on the day it ended.
- **Overlaps it:** totals of time and what was in flight. A wait of 14 hours over midnight is split over both days, and
  one that began before `from` counts from `from`.
- **Landed in it:** figures per ticket. They choose the tickets by their `delivery`, then read everything about those
  tickets, however old. Filtering the launches by date would leave out the start of a ticket that took long.

**A launch about several tickets, or none, counts as outside tickets** in every figure, such as an Intake's. By epic
it counts only when its tickets share one epic. Today's `tokens-per-ticket` counts such a launch in full for each
ticket. `measurements?ticket=T58` still returns it, and a page shows it apart from the ticket's total.

**Grouping.** `group-by` takes up to two of the figure's groupings. `per=hour|day|week|month` adds a bucket of
time by the same rule as above, and then requires `time-zone`, an IANA name: Hestia never guesses whose day it is.
A row gives the start of its bucket as a date with `Z`: 23 December in Amsterdam is `2026-12-22T23:00:00.000Z`.
`newest=30` counts only the newest 30 measurements of each group, as the Gates panel does.

```http
GET /api/statistics/figures/v1/waits?group-by=wait-kind&from=2026-12-01T00:00:00.000Z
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

**A cost carries two fields more:** `currency`, and `modelsWithoutPrice`, the ids of models whose tokens it leaves
out. An empty list means that the cost is complete.

**The first figures.** Each is one definition file, as today:

| Figure | Over | Time | Values | Groupings |
| --- | --- | --- | --- | --- |
| `step-times` | `step-run` | ended | typical time, total time, failed runs, slot wait. Without profile runs and runs that gave no verdict | step, step kind, gate phase, place |
| `agent-use` | `launch` | ended | tokens by kind, cost, largest cost of one launch, first and last launch, launches without a readable session, API calls, turns, API time | phase type, ticket, epic, role, pipeline agent, model, agent service, vendor, paid by, red id |
| `launches-in-flight` | `launch` | overlaps | one row for each moment the number changes, with the new number | – |
| `ticket-totals` | `delivery` with its `launch`, `return`, `review`, `step-run` | landed | tokens by kind and cost, in all, of repairs and of later reviews; API calls, returns by cause, reviews, green at the first handoff | ticket, phase type, model, size, pipeline version |
| `time-split` | `delivery` with its `phase`, `launch`, `wait`, `ticket-hold`, `step-run`, `engine-hold`, `engine-connection` | landed | time from written to landed, and its parts | ticket, phase type, part |
| `waits` | `wait` | ended | count, people in the role at the newest; typical, slow and longest time of the whole wait, until taken, and once taken | wait kind, role |
| `waited-time` | the same, without `delivery` | overlaps | total and longest time | part, phase type |
| `holds` | `ticket-hold`, `engine-hold`, `engine-connection` | overlaps | count, longest, total and last time. Two engines held at once count that time once. The times without any connected engine count as the cause `no-engine` | cause, agent service |
| `ticket-flow` | `phase`, `delivery` | ended | tickets readied for the first time, landed, abandoned | – |
| `returns` | `return` | ended | count | cause, red id, ticket |
| `review-results` | `delivery` with its `review` | landed | passes by verdict, findings, rework lines, builders' lines up to the first review | ticket, severity, class |
| `conflicts` | `conflict` | ended | count, files | target, epic, result |
| `velocity` | `delivery` | ended | count, typical time, changed lines | size, ticket type, epic |
| `bugs-past-review` | `delivery` with `introducedBy` | ended | count | the ticket that caused it, epic |

A figure that gives one row per ticket gives sums, and each of its rows also carries the ticket's size, type, pipeline
version and landing date. Grouped by anything else, it also gives the average, the median and the quartiles over the
tickets. Vendor and how it was paid come from the launch's run configuration, a small collection that is in memory. So
are the prices.

"Typical" is the median and "slow" the 90th percentile. `step-times` and `agent-use` replace today's
`gate-typical-time`, `gate-red-count`, `step-run-times` and the three `tokens-…` statistics; `review-results` replaces
`review-figures`.

**`ticket-totals`, `time-split`, `waited-time`, `holds`, `review-results` and `ticket-flow` read several types.**
Today's definitions read one, so these are new work in the statistics layer.

**The parts of a ticket's time** are the same in `time-split` and `waited-time`. Each moment counts once, for the
first part of this list that applies. So an open question that is a wait and a hold at once is counted once:

1. An agent or a gate at work. A launch that is held for an answer or a gate slot counts as that wait instead.
2. A wait on a person, by its kind, and a ticket that User holds. Where the role has more than one person it is two
   parts: until someone takes the step, and once it is taken.
3. A dependency, an incident, documents that are not ready, or the landing queue.
4. A gate slot.
5. A launch slot, a pause, a usage limit, or no engine. The time from `queuedAt` to `startedAt` is split by the holds
   and connections of the engines, for the agent service the launch runs on. It counts as held only while no connected
   engine could launch it.
6. Other, so that the parts always add up. A page may leave a part of under two minutes on average out of its bars.

Without part 5 a laptop that was closed overnight looks like twelve hours of waiting for a slot. An engine's hold is
recorded only while work waits for it.

**Definitions the figures share:**

- **A wait belongs to the phase of its kind.** `code-approval` counts under reviewing, although Hestia keeps it in the
  merging pass. The merging phase counts until the landing, also when hooks run after it.
- **A hook point lies inside its phase.** Sums per phase leave out the records with a `hookPoint`, or that time counts
  twice.
- **A review round counts once,** by its newest record: a rebase or a fix records the round again. Today's
  `review-figures` has the same rule.
- **Green at the first handoff** means that every gate of the ticket's first build handoff passed. Returns by Customs,
  hooks or a merged tree do not count.
- **A pipeline version** on a phase is the one that applied at its start, and on a delivery the one at the landing. A
  ticket whose phases name more than one version is marked as mixed, and a comparison of versions leaves it out.
- **The peak over several forges** is not the sum of their peaks. Gaia adds the rows of `launches-in-flight` by time,
  with the launches that still run, and then takes the highest.

**Totals per ticket are not stored.** They would answer the boards at once, but a new figure would then miss the past.
They are also cheap: finding and adding up all rows of 44 tickets among 210,000 took about 0.6 ms (made-up data, plain
columns in memory, without reading any file).

**What `waits` does not show:** a wait that still goes on, since it is no measurement yet. A page about capacity must
show the open waits from the tickets beside this figure, or the longest wait of all is missing from it.

### 5.1 What the boards ask

| Board | Shows | Asks |
| --- | --- | --- |
| Statistics, per forge | Tokens and cost per day, by model | `agent-use?group-by=model&per=day` |
| | Paid per token | `agent-use?group-by=model,paid-by` |
| | Agents in flight, every three hours | `launches-in-flight`; Gaia adds the forges by time and takes the highest of three hours |
| | Landed, and tokens per landing | `ticket-flow`, with the tokens above |
| Cost | Tokens per day, by phase | `agent-use?group-by=phase-type&per=day` |
| | The dots per size, the ticket list, the average per phase | `ticket-totals?group-by=ticket,phase-type`, one request for all three, in tokens |
| | The cost, and the models without a price | `agent-use`, with `modelsWithoutPrice` |
| | Spend at the API, largest launch | `agent-use?group-by=paid-by` |
| | Tokens per day, by model | `agent-use?group-by=model&per=day` |
| | Launches held by a limit | `holds?cause=usage-limit` |
| Pipeline, Agent services | The list, who uses them, and whether this machine is signed in | The list and the Pipeline; the last from the engine |
| Pipeline, Prices | The currency, the prices, and the models that need one, with who uses them and when they were last used | `model-prices`, and `agent-use?group-by=model,pipeline-agent` over all time. "Used by" names the agents of the newest pipeline version that ran on it; without any, the row says when it was last used |
| Bottlenecks | Time per phase and its parts | `time-split?group-by=phase-type,part` |
| | What holds each wait, with the longest | `time-split` for the average, `waited-time?group-by=part,phase-type` for the longest |
| | Hours waited per day | `waited-time?group-by=part&per=day` |
| | Readied and landed per day | `ticket-flow?per=day` |
| | What waited on a person, or on a role | `waits?group-by=wait-kind`, with `role` where several people share the forge |
| | Why nothing could launch | `waited-time?group-by=part` for the total, `holds?group-by=cause` for how often |
| Quality | Newest 30 runs, in order; typical time | The first 30 of `measurements?type=step-run&step=lint&result=passed,failed,time-bound`, per gate, with every `place` but `profile`; `step-times?group-by=step&step-kind=gate&newest=30` |
| | Time per gate; repairs per gate | `step-times?group-by=step`; `agent-use?group-by=red-id` |
| | Green at the first handoff, reviews per ticket | `ticket-totals?group-by=ticket` |
| | Findings, by class and severity; lines | `review-results?group-by=class,severity`; `review-results` |
| | Bugs that got past a review, once fixed | `bugs-past-review` |
| Changes | Tokens per ticket over time | `ticket-totals?group-by=ticket` |
| | "Worth improving" | Section 5.3 |
| | One version against the one before | `ticket-totals` and `time-split`, both with `pipeline-version=13` and then `14` |
| Ticket cost | Its steps, with repairs and reviews | `measurements?type=launch&ticket=T58`, and `ticket-totals?group-by=size` to compare |

"Before" is the same request over the period before. The page takes titles from the tickets. "Now" and a launch that
still runs are state, not measurements. "What limits it" on Bottlenecks ("5 slots", "2 gate slots on each engine") comes
from the forge's settings.

**When a figure is shown:**

- **Averages, and the comparison of two versions, start at 8 landed tickets,** for a comparison 8 under each version.
  Below that Bottlenecks shows each ticket by itself, and Changes says how many have landed. A median per size on Cost
  is drawn for any number, with the count beside it.
- **A difference between two versions is named only when their middle halves do not overlap,** the quarter to
  three-quarter range of each. Otherwise it reads "Too close to tell". The average number of reviews follows the same
  rule.
- **A usage limit is shown with the name of its agent service,** since one forge can have two subscriptions of a vendor.
- **A wait on a role of one person is shown whole,** apart from waits that split at the moment someone takes them (D25).

### 5.2 What is written, and how

Hestia's statistics endpoints only read. Every change goes through the engine, as a command like its others; the names
are a proposal:

| Command | Does |
| --- | --- |
| `forge-currency-set` | Sets the forge's currency. With prices present it asks for a confirmation and removes them |
| `agent-service-set` | Adds or changes one of the forge's agent services, also which one new steps get |
| `agent-service-local-set` | Sets the program and the sign-in of an agent service on the engine's own machine. Nothing of it goes to Hestia |
| `agent-service-sign-in` | Opens the vendor's program so that User can sign in there |
| `agent-service-remove` | Removes one. Refused while a step picks it. Its name stays readable for past launches |
| `model-price-set` | Adds a price for a model from a date, and ends the present one there |
| `model-price-correct` | Changes the amounts, dates or long-prompt set of a price that exists, the present one or one that ended. Refused when two periods would overlap |
| `model-price-remove` | Removes a price |
| `model-prices-propose` | Starts the pipeline agent for prices. Its proposal is state until User saves it, which sends `model-price-set`, or discards it |
| `step-take`, `step-put-back` | Someone starts on a step that waits for their role, or lets it go. Only offered where the role has more than one person. Anyone in the role may put a step back for someone else, so it never stays stuck |

**The forge's agent services** (D26). Today the forge has one `PipelineAgent` (vendor and program) and one
`PipelineBilling`. A list of agent services replaces both, and each agent of the Pipeline names one of them by its key:

```ts
interface AgentService {                                        // in Hestia: the same for every engine
  readonly key:           string;                                  // never reused, so past launches keep pointing to it
  readonly name:          string;                                  // 'Claude subscription'; never a person's name (D25)
  readonly vendor:        string;
  readonly paidBy:        PipelineBilling;                         // today's type: a subscription, or per token with an optional cap
  readonly isForNewSteps: boolean;                                 // true for exactly one
  readonly removedAt:     Instant | null;
}

interface LocalAgentService {                                   // on the engine's machine only
  readonly key:     string;
  readonly program: AgentProgramChoice;
  readonly signIn:  'machine' | 'own';                             // 'own': kept apart, for a second subscription of a vendor
}
```

- **A step holds only the key,** beside its model and effort. Which models it offers follows from the agent service's
  vendor. Today's `AgentModel` knows only Claude's four, so it becomes a choice per vendor: `'opus'` at Claude,
  `'gpt-5.3-codex'` at OpenAI. `modelTier` in the run configuration holds the same value.
- **An agent that is no step,** such as an Intake, runs on the agent service for new steps. Proposed.
- **Changing a step's agent service makes a new pipeline version,** like its model does. Changing the agent service
  itself does not.
- **A second subscription of one vendor needs a sign-in of its own,** apart from the machine's. User signs in with the
  vendor's own program; forge never sees a password. To check while building: that each vendor's program can keep two
  sign-ins on one machine.
- **An engine that lacks a sign-in or key** cannot run the steps on that agent service. That is an `engine-hold` with
  the cause `not-signed-in`, so the wait is explained.
- **A usage limit or a missing sign-in holds one agent service,** so steps on the others go on. A full slot or a pause
  holds the whole engine.

**The Forge settings page goes** (User, 23 December 2026). Today it is the last item of "More for this pipeline", and
holds the one agent, its program, the tools, and how it is paid where that does not fit the agent. The agent, its
program and how it is paid move to each agent service. "Where forge looked" and "Look again" move to its form. The
tools stay one list for every agent of the forge, below the agent services on the same tab.

**Who took a step is on the open step only.** The ticket panel shows the name, so that two people do not do the same
work. The `wait` measurement that follows holds the moments and the role, never the name (D25).

**The cap stays in dollars.** `maxBudgetUsd` is a limit that the agent's program enforces itself, so it is shown in
dollars also for a forge that shows euros. It is the one amount that is not in the forge's currency.

### 5.3 "Worth improving" on the Changes board

The page picks these itself, from figures that the other boards show already. Proposed: at most four lines, one of each
kind, and only over eight landed tickets or more.

| Line | Appears when | From |
| --- | --- | --- |
| The longest wait | It is the largest part of the time that is no agent at work, and longer than in the period before | `time-split` |
| A gate that is often red | At least 5 of its newest 30 runs are red; the one with the most repair tokens | `step-times`, `agent-use` |
| A class of findings | It holds at least a quarter of all findings | `review-results` |
| An expensive ticket | It took more than twice the median of its size; of those, the one with the most tokens above it | `ticket-totals` |

"Start a compounding run" and "Last run" come with compounding, which is not designed here. Leave them out until then.

## 6. What this leaves out

- Usage limit readings (D20): private to a person, so never in Hestia.
- Prices for what forge does not use: fast mode, batches and processing in one region. A web search is charged apart
  ($10 per 1,000 at Claude), so searches are counted but no cost includes them.
- Exchange rates. A forge has one currency, and no amount is converted.
- Working days and calendars. `waits` answers wall-clock time (D4).
- The experiment mark (D18): a later field of the envelope.
- A figure over `hook-run` or `commitsByPeople`. No board asks for one; `measurements` gives the facts.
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
| What shape has a measurement? | A `type` from a union of strings, with a `data` that holds only what that type needs (section 3.1) |
| Do gate runs name the kind of machine? | No. Other work on the same machine delays a gate as well, so gate times are broad averages |
| Which models need a price? | Every exact model in the forge's statistics, older ones too, each with its own. The Pipeline does not decide it (section 3.5) |
| Where do costs come from? | From prices in Hestia, per forge, with a valid-from and valid-to date. User types them in an optional tab of the pipeline designer or asks the pipeline agent for them. Always calculated when asked; editing a price never rewrites statistics (section 3.5) |
| Where are agents and subscriptions set up? | As a list of agent services, in the onboarding and later in a tab. An agent only picks one in a dropdown |
| Where are the agent, its program and its tools set? | On the Agent services tab. The Forge settings page goes (section 5.2) |
| In which currency? | One per forge, dollars or euros, never both |
| When is this built? | As run 3 of the Hestia work, after run 2 ([`README.md`](README.md)). The usage limit history (D20) has no hurry either |

When it is built, the stored format changes. Before 1.0 a forge set up earlier is then set up again and loses its
earlier measurements.

Facts that are not logged cannot be recovered, so tickets that run before this is built have no waits, phases or
conflicts in the statistics.

## 8. How this meets D20 to D27 and the dashboards

| Plan | Standing | In this design |
| --- | --- | --- |
| D20, usage limit readings | Private: decided. Where they are kept: proposed | Not in Hestia. The engine's machine keeps them |
| D21, why nothing launched | Decided, details proposed | `ticket-hold`, `engine-hold`, `engine-connection`. How long a ticket waited for an engine is `queuedAt` to `startedAt` on its launch; the holds and connections say why |
| D22, statistics over start and end pairs | Replaced by this design | Not needed: one record holds both timestamps |
| D23, tokens outside a ticket | Dropped | Nothing special is needed. The Assistant goes and Flint is only code. Any other agent outside a ticket, such as an Intake, has a `launch` with no ticket |
| D24, a return names its launch | Turned around by this design | The other way round: the launch names the red it `repairs`. A return is written before its launch exists, and a measurement never changes |
| D25, roles and never people | Decided, details proposed | `role`, `peopleInRole` and `takes` on `wait`, `role` on people's commits, no engine or machine anywhere |
| D26, several agent services per forge | Decided, details proposed | `AgentService` (section 5.2). The run configuration records the agent service, its vendor and how it was paid, with the agent of the Pipeline |
| D27, a price with a period per model | Decided, details proposed | Section 3.5 |

**What the boards show and this cannot give:**

| Board | Shows | Why not |
| --- | --- | --- |
| Cost | The usage limits and the week's line | The machine's own list (D20) |
| Statistics, Cost, Ticket cost | Tokens of a launch that still runs | A measurement comes at its end; the live figure is the engine's flow |
| Statistics | Agents in flight now | The launches that still run are the engine's flow. Those that ended are counted from `launch` |
| Bottlenecks | "Now" | Open waits and holds are state: ask the tickets and the engines |
| Quality | Bugs that got past a review and are not fixed yet | State: ask the tickets. `bugs-past-review` counts a bug once its fix lands |

**Not decided: the ticket's text for a rerun.** `ticketContentHashes` shows whether a ticket changed, but a clear
removes the text itself. Rerunning a cleared ticket needs that text kept somewhere, which belongs with the transcripts
plan.

**One condition on phases:** the wait before a build belongs to the build on the Bottlenecks board. So a phase has to
start when the one before it ends, and not when its first agent launches. A ticket that is filed ready still gets a
ticketing phase, of no length, or `ticket-flow` would not see it readied.

## Sources

- [`plan.md`](plan.md): the decisions D1 to D27 and the principles P1 to P4.
- [`../transcripts/plan.md`](../transcripts/plan.md): the transcript of each launch.
- The dashboards: https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF
- On `hestia-local`: `apps/hestia/src/model-source/models/MeasurementModel.ts`, `apps/hestia/src/statistics/`,
  `apps/hestia/src/storage/files/`, `docs/monorepo/hestia/0F-data-contract.md` (sections 8 and 10),
  `docs/monorepo/hestia/run-2/plan-of-attack.md` and `run-2/packages/G1.C.md`.
- `apps/forge/docs/research/compounding/data-and-improvements.md`: the gaps G1 to G7.
- Prices: https://platform.claude.com/docs/en/about-claude/pricing and https://developers.openai.com/api/docs/pricing
- The measurements of section 4.1: Bun 1.4.5, 23 December 2026, each size run once. The prototype wrote shorter lines
  (450 bytes against 736) and was a script, not an adapter, so its figures show the order of size, not a promise.
