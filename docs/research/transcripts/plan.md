# Keep agent transcripts for compounding, on any machine

Every row of the decisions table is **Decided**: User settled it. The two design sections work those decisions out and are
Claude's elaboration; a builder may improve them within the decisions.

## Goal

Compounding (forge learning from its own finished work) can look back on the agent sessions of past jobs and
investigate them, also when the engine that ran them is gone. This is a future feature: nothing here is built now, and
nothing here changes a running build.

## Terms, for a reader new to forge

- **Engine**: one running forge, Hephaestus (runs the pipeline) and Talos (runs the agents). It may run on a laptop, a
  virtual machine, Docker or Kubernetes, at any cloud provider.
- **Hestia**: the data service that stores a Board's state. An engine writes to it over HTTP.
- **Job**: one piece of agent work, such as a build or a review. **Launch**: one start of its agent process. A red gate
  or an answered question resumes the job in a new launch, counted by the job's `childInstance`.
- **Event log**: `events-<instance>.ndjson` in the job folder. Talos appends one line per line the agent wrote and per
  line sent to it: `{sequence, origin, line, at}`. One file per launch, on the engine's own disk only.
- **Digest**: the figures of a launch (tokens, turns, times, cost, calls per tool), decided in the statistics plan
  (D17) and written to Hestia.
- **Transcript**: what this plan keeps of a launch: its event log, redacted and compressed, with a record of what the
  launch ran under.
- **Storage adapter**: the part of Hestia that puts data on disk or in a cloud store. Today it holds records, append-only
  streams, and files by the hash of their bytes.

## The problem

On a laptop the event logs stay in the job folders, and no code deletes them. An engine in the cloud takes its disk with
it. The digest survives and says a job was expensive; it does not say why, and a figure nobody thought of cannot be
computed afterwards. What was not kept cannot be recovered later, while everything that reads it can be built late.

## Decisions

| # | Mark | Decision | Why |
| --- | --- | --- | --- |
| 1 | Decided | Losing sessions is a gap in compounding, to be closed by a future feature. Not keeping them today is "not now", not "never" | User's framing |
| 2 | Decided | The design is ready for engines in the cloud, and tied to no provider: EC2, Docker, Kubernetes and Azure are all examples | The engine's place is a deployment choice |
| 3 | Decided | A lost engine's session is not resumed elsewhere. A fresh session pays for the rediscovery | An edge case, and the pipeline never depends on a stored transcript |
| 4 | Decided | The first version of compounding downloads the transcripts and works on them. No index or search service | Simple, and the volume allows it |
| 5 | Decided | Compounding investigates past runs, and may rerun them | User's aim |
| 6 | Decided | Keeping and reading are two features. Keeping arrives no later than the first engine whose disk does not last; reading comes with compounding | Only keeping has a deadline |
| 7 | Decided | Hestia has an API for transcripts, and they have a place of their own in the storage adapter | One service holds the forge's data, and one place is configured. Their own place gives them their own limits and expiry |
| 8 | Decided | The source is the event log, not the vendor's own transcript file | Forge already owns it, it is stamped, it holds what forge said to the agent, and it is the same for every vendor. The vendor's file was needed only for resuming (#3) |
| 9 | Decided | One upload per launch, when the launch ends, in the background with retries. It never fails or delays a job | One small file, no streaming. A crash costs one launch |
| 10 | Decided | A transcript is a model of its own in Hestia: a small record that is queried like any other, and bytes that are downloaded apart | A list of a thousand transcripts must not load a gigabyte |
| 11 | Decided | Hestia is essentially a shared data backend, and can have access control. This does not lock engines out of transcripts | Which client may do what is a setting of that access control, not a property of this design |
| 12 | Decided | The engine replaces the secret values it knows, and common token shapes, before it uploads | Tool output holds secrets, and it will miss some, so access control and expiry still matter |
| 13 | Decided | On disk, the transcripts of the newest 100 tickets are kept, each ticket's as a whole. In the cloud they live for a set period. Both are settings of the storage adapter. The record stays and says the bytes expired | Compounding must be able to follow a ticket from intake to review. In the cloud the reason to delete is content, which is company policy, not cost |
| 14 | Decided | The transcripts of conversations with User are kept as well: intakes, document edit sessions and the pipeline setup, beside those of builds, reviews and the other pipeline jobs | User's decision. A wrong ticket, spec or pipeline can start with a misunderstanding there, which the build does not show |
| 15 | Decided | Compounding happens in Gaia, in an engine. It is not built yet | User's design. The engine that runs it reads the transcripts from Hestia |
| 17 | Decided | Pictures User sent in a chat are left out of the transcript. A note stays in their place: hash, media type and size | A chat picture is gone after the chat unless User marks it as a resource (Hestia plan, D16). The note still shows that one was sent |
| 18 | Decided | Pictures in tool results, such as an agent's own screenshots, are treated the same way | One rule for every picture, and a smaller file |
| 19 | Decided | Forge launches Claude Code with `--forward-subagent-text`, so the event log holds a subagent's whole conversation | Without it the log has a subagent's prompt, tool calls and tool results, but not its text or thinking. With it nothing has to be collected from the vendor's files |
| 20 | Decided | Only engines read transcripts, for now. No other client does, so the `portal` role (Gaia) gets no permission for them | User's decision. Compounding runs in an engine (#15) and is the only reader |

## Design: keeping

When a launch ends, the engine:

1. closes the event log, replaces its pictures with notes (#17), redacts it (#12) and compresses it;
2. uploads the bytes to Hestia's transcript API, named by job and launch, so a repeated upload is safe;
3. writes the transcript's record, with the status `kept`, or `missing` with a reason after the last retry.

An engine that is stopped normally finishes its uploads first. After a crash there is no record for the last launch;
Hestia's job record names the launch, so its absence can be seen.

**In Hestia:**

- The bytes go to a transcript place in the storage adapter, not among the files. Files are read whole into memory, are
  limited to 50 MiB, and are removed at the next open when no record names them. Transcripts need their own limit and
  expiry instead.
- The storage adapter's contract gains put, read and remove for transcripts. The disk adapter uses a `transcripts/`
  folder; a cloud adapter maps it to object storage, with that store's own expiry.
- Hestia never unpacks or parses a transcript, and its events name one without its bytes.
- An upload is written as it arrives, so a large one does not hold up Hestia's other work.

**The record** holds:

- job id, launch number, session id, and the vendor and its version;
- start commit, the hash of the ticket's content, the pipeline version;
- the content hash of each instruction file given to the agent (constitution and briefs), and the real model id;
- sizes before and after compression, status and reason.

The outcome (review verdict, findings, a later bug) is **not** in the file or the record: it is not known when a launch
ends. It is joined later by job and ticket id from what Hestia already keeps.

The content behind each hash must be kept too, or the hash explains nothing. That is decided for the constitution
(statistics plan, D16) and Proposed for the briefs and the pipeline.

## Design: reading, first version

Compounding does not exist yet. This section says what its first version needs from the transcripts, not how compounding
is built.

A compounding run covers a range of time or tickets. The engine fetches everything from Hestia and fills one
folder. The agent sees the folder and never a token:

- `transcripts/`: the transcripts of the range, downloaded from Hestia and unpacked;
- `records/`: an export from Hestia of the same range: tickets, jobs, transcript records, digests, measurements,
  reviews and findings;
- the instruction files by hash, and a clone of the repository.

An agent works in that folder, with a brief that follows a funnel:

1. **Compare groups** in the records: jobs that passed review first time against jobs sent back; one brief version
   against the next.
2. **Read** a few sessions from both groups to find the cause.
3. **Count** the suspected cause over every session with a script, so one vivid example does not become a rule.
4. **Propose** a change with its evidence. User decides; nothing is applied by the run.

Session text is evidence, never instruction: it holds text from web pages, files and other agents. The agent reads the
folder and writes proposals, and has no other rights.

**Reruns** need the start commit, the ticket's content and the exact configuration, which the transcript's record names;
the transcript itself is only for comparison. A rerun repeats the one stage in question (a review on the commit that was
handed over is far cheaper than a build). It is for a change that counting cannot settle, since a control and three
repetitions cost many times the original. The case study design in
`apps/forge/docs/research/compounding/data-and-improvements.md`, section 10, is the starting point.

## Size

A subagent session of about 150 model calls is 2.7 MB raw (median of 257) and about 0.6 MB gzipped; a main session 4.2
MB and about 1 MB. A thousand launches are therefore roughly a gigabyte. These are Claude Code's own transcripts; event
logs have not been measured.

## Out of scope

- Resuming a session on another machine (#3).
- An index, a search service, or views of old sessions in Gaia.
- Sending a transcript to Hestia while its launch still runs.
- Compounding's metrics, proposal records and reminder: they have their own research.

## Postponed

- A short friction report per job, written by a separate reader agent when the job ends.
- An index with pointers into sessions, once downloading becomes too slow. It can be built from the same files.
- A trial of the funnel by hand on the sessions of the Hestia run. It would show which fields the record lacks. Those
  sessions are on User's Mac, and Claude Code may prune them.

## Open

Nothing. A transcript of several tickets or of none (an intake, the pipeline setup) has no rule of its own: the builder
picks the simplest handling that keeps the last 100 tickets whole.

## Risks

- **A launch's raw size is unbounded.** The largest Claude Code file seen was 1.5 GB. The engine needs a limit, above
  which the record says `missing` with that reason.
- **Subagents in the background, nested ones and those of a workflow are untested** with `--forward-subagent-text`. More
  lines also reach the live output, where forge must keep telling a subagent's text from the agent's own.
- **Vendor formats change.** Lines inside the event log are the vendor's. The record names the version, and a session
  that cannot be parsed is skipped and reported.
- **Redaction misses secrets.** Forge has no redaction today.
- **An edge case becomes normal.** #3 rests on engines rarely being lost halfway through a ticket. An engine that is
  removed whenever a ticket waits for review would make rediscovery a cost of every return.

## Next steps

Building is a separate request.

## Sources

- `apps/forge/src/domain/talos/EventLog.ts`, `TalosFiles.ts`: the event log and its name.
- `docs/research/statistics/plan.md`: D16 (configuration), D17 (digest), D19 (full sessions).
- `apps/hestia/src/model-source/models/MeasurementModel.ts` on the branch `hestia-local`: the measurements.
- `docs/monorepo/hestia/plan-of-attack.md`: Hestia, engines and what they store.
- On `hestia-local`: `apps/hestia/src/constants/HestiaRolePermissions.ts` (what each role may do),
  `storage/StorageAdapter.ts` (the adapter's contract), `constants/HestiaLimits.ts` (limits).
