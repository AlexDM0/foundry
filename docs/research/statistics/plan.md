# Statistics and velocity: what forge logs

The result of the brainstorm of 17 December 2026. Each point is marked **Decided** (User settled it), **Proposed**
(Claude's, not confirmed) or **Open**. Points marked *(inferred)* were read from a short "agreed" or from an example,
not stated in words.

## Goal

Forge logs enough facts, at the moment they happen, to answer later questions about insights, team composition and
compounding: tokens, turns and time per agentic task, waits on people, review findings, back and forth, conflicts,
gate timings and velocity. This plan designs **what is logged**. Statistics, calendars and the compounding process
are analysis over that log and come later.

The design must work in the target of remote-state v4 (`docs/research/remote-state/remote-state-v4.html`): Hestia
owns the data and holds no git, engines are transient, and code travels only through git.

## Principles

| # | Principle | Status |
| --- | --- | --- |
| P1 | Log facts with their timestamps when they happen. Durations, working days, sizes and attributions are computed by the analysis, never stored. | Decided |
| P2 | Log only from forge's own records and its Report contract (the structured result Customs checks). Never depend on what an agent's instructions ask it to write: the instructions belong to the Board's Pipeline. | Decided |
| P3 | What must outlive an engine goes to Hestia or to git when it happens (remote-state v4). Code and commits go to git, never into Hestia. | Decided |
| P4 | Hephaestus writes the facts, Hestia answers statistics as named queries, Gaia shows them (`docs/monorepo/hestia/plan-of-attack.md`, section 3.6). | Decided (existing design) |

## Decisions

### People and capacity

**D1. Team composition means human review capacity.** Decided. The question is whether a Board has enough people
for the reviews its agents produce. A long time from "needs review" to "merged" is a signal, but only the part spent
waiting on a person says anything about staffing.

**D2. A wait figure per kind of wait.** Decided *(inferred)*. Spec approval, Plan approval, readying a Draft ticket,
Approve the code, Decisions and hook sign-offs are separate kinds, so the analysis can show where the queue builds
up. The derived figures (time to approval, wait per version, number of revisions) are analysis.

**D3. Waits on a person are computed after the fact.** Decided. Logging guarantees an explicit start and end of
every wait, sharing the same subject. The start of a Spec or Plan review is the start of its hook-point phase (D7).
A wait passed by hand or cleared by a reset ends with its cause.

**D4. Working days are analysis.** Decided. Logging stores wall-clock timestamps only; a working calendar is applied
when a statistic is queried.

### Phases and agentic tasks

**D7. Phases.** Decided.

- They are called **Phases**, not stages. The Hestia contract plan's `stages` (ticketing, building, reviewing,
  merging) take this name.
- A **hook point is a phase of its own**. Every phase logs its start, end and outcome; a phase with an agentic part
  also logs tokens and turns.
- One phase per hook point, not per hook: the ticket waits until all its hooks settle. Each hook run is a timed
  record inside it. Decided *(inferred)*.
- A phase entry carries the phase it belongs to, so a Ticket phase cut by hook points still adds up to one pass;
  pass counts (review rounds, loops) look only at the four phase types. Decided *(inferred)*.

**D8. The breakdown inside a phase is separate timed records** (Jobs, launches, gate runs, waits) that point at the
phase. They are not called phases. Decided *(inferred)*.

**D6. Tokens and turns per agentic task.** Decided. The agentic task is a **Job** (an Intake, a Spec or Plan agent, a
build, a review, an agent hook). Figures are recorded **per launch**, so the cost of a Red handoff's rework stays
visible; the Job total is their sum. The Assistant never ends, so its figures need a cut-off (per Incident or per
day). Proposed.

**D9. Wall-clock time per launch.** Decided. Each launch records wall-clock time, the vendor's API time and the time
held (waiting for User's answer, or for a gate in a handoff), so a slow vendor or a slow gate is not blamed on the
agent. Interruptions already end a launch, so their gaps fall outside it.

**D17. The session digest, written when the Job ends.** Decided.

- Written per launch through a new capability of the agent Port, "measurements of a session": only the agent
  Adapter reads the vendor's stream.
- Holds: tokens by kind (input, cache read, cache creation, output, thinking), totals per model, turns, wall-clock
  time, vendor API time, held time, peak context, cost, and per tool the number of calls and their time.
- Per-path detail (reads and writes per file) is not kept. In remote-state v4 an engine's raw logs go with the
  engine, so that detail is lost on remote engines.

**Session id.** Decided. The launch always returns the session id that took effect, read from the agent's first
event, and forge logs it under a vendor-neutral name with the launch's subagent sessions. An Adapter whose vendor
accepts a chosen id (Claude Code, through `--session-id`) still passes the id forge derives from the tracker id and
the owning Job (`claudeSessionIdOf` in `apps/forge/src/lib/claude-code/ClaudeCodeAdapter.ts`), so a session stays
findable after a crash before its id was recorded.

**D16. The configuration of each Job.** The version of the Constitution a Job used is kept. Decided. Each launch
already records the content hash of every instruction file it read, the Constitution's included, but not the content;
keeping the content by that hash closes it. The rest of the fingerprint, the Pipeline's content hash per Job and the
real model id with the vendor's version beside the tier, is Proposed.

### Review, back and forth, and your changes

**D5. Back and forth** is the number of times an existing agent is brought back because a gate is red: a Red handoff,
or the Merge agent on a red Merged tree. Decided. A Re-reviewer is a fresh agent and does not count. Each return
logs its cause (gate, Customs check or a hook's no), the gate name or Customs check id, the exit code and the
resume count. Decided *(inferred)*.

**D10. Findings per reviewer** are a count of the review record's findings list, which holds severity, class and
outcome (fixed or filed). Decided. Counting per severity and class is analysis. A "rule a finding cites" is not
logged: only an instruction could ask for it (P2).

**D11. Your changes before a ticket lands.** Decided. Your own commits on a ticket's branch at Approve the code, or at
a hook done by you, are measured against the agents' work through git. Comparing them to the agents' diff and
charging them to a reviewer is analysis.

**D15. Your diffs stay available for later analysis by agents.** Decided: logging only, compounding reads what is
logged. The ingredients are already recorded and linked by ticket: the start and end commits of each User run and of
each worker's round, the Spec or Plan versions each run read (`madeFrom`), and the review record. On a forge that
pushes to origin, the kept refs of a ticket's recorded commits are pushed with its branch, so they survive a squash
and the engine. Decided *(inferred)*.

### Conflicts and velocity

**D12. Conflicts show whether the ticket split and its dependencies are clean.** Decided. Per Airlock attempt that
conflicts, log the conflicting files and the other ticket or tickets that landed on the Target since the branch's
base and touched them. Proposed. Whether the pair shared an Intake or Epic and was ordered is read from the tickets
later. The analysis tells three causes apart: an unclean split, landing out of dependency order (for example
through User's approval order), and plain parallelism.

**D13. Velocity.** Decided: size measured after the fact from the delivered diff and the tokens spent, time per
ticket, and time per ticket per T-shirt class. A ticket's size (XS to XXL) already exists as an optional field;
it becomes required when a ticket is readied. Decided *(inferred)*.

### Gates

**D14. Each gate item's record** carries its Job, ticket and tree; where it ran (handoff, review catch-up, merge
before User's accept, the Airlock's Merged tree); start and end timestamps beside its awake run time; its exit code,
with "could not run" kept apart from red; its wait for a gate slot; and for a red item, the tail of its output,
capped in size. Decided.

### Later

**D18. An experiment mark** is not added now. When experiments are designed, the mark goes on every record kind in
one go. Decided.

**D19. Full agent sessions** are not kept by the product. A Board may later export them to its own collector,
outside Hestia, through the agent Adapter's launch settings; this is not built now. Early compounding reads the
sessions on the local machine. Decided.

## What forge records today

From a sweep of `apps/forge` on 17 December 2026. The Board's log is `log.jsonl`; its record kinds are in
`apps/forge/src/domain/tracker-model/constants/LogRecordSchema.ts`.

| Fact | Today | Gap for this plan |
| --- | --- | --- |
| Tokens and cost per Job | `agent-stopped`: input (with cache), cache read, output, cost, top-level calls | Per launch; cache creation apart; thinking; totals per model; turns; API time; held time; per-tool figures |
| Turns | Only the bound (`session-bound.json`) | Not recorded |
| Session id | Derived from tracker id and Job id, passed with `--session-id` | Not logged |
| Spec and Plan | `ticket-document-versioned`, `ticket-document-approved` | — |
| Hook points | `hook-point-entered`, `hook-point-left` | The hook point as a phase (D7) |
| Jobs | `job-launched`, `job-ended`, `job-resumed` with cause `handoff-red` | — |
| Red handoff detail | `red-handoff.json`, one per Job, overwritten | Cause, gate or check id, exit code, resume count |
| Review | `review-recorded`: findings with severity, class, outcome; rework lines | — |
| Conflicts | `merge-started` predicted conflict files; Merge agent outcome | Conflicting files and the other ticket per attempt |
| Gate items | `pipeline-step-ran`: step, gate, phase, run time, ending; subject the Board | Job, ticket, tree, place, exit code, timestamps, slot wait, red output |
| Your commits | Start and end commit of each User run in the ticket's `meta.json`, kept under refs | Pushed with the branch on forges that push |
| Configuration | Each instruction file's hash per launch (`instructions-<n>.json`), the Constitution's included; the Constitution's commit on `pipeline-applied` | The content kept by hash; the Pipeline's hash per Job and the real model id (Proposed) |
| Ticket size | Optional `size`, XS to XXL | Required when readied |
| Phases | Planned as `stages` in the Hestia contract plan | Renamed to phases; hook-point phases |
| Gate statistics | Served in the pipeline record as `gateStatistics` since Forge 7.4 | — |

## Out of scope

- Statistic definitions, working calendars, attribution rules and every derived figure (analysis).
- The compounding process itself, and the agents that analyse diffs.
- Gaia's views of statistics.
- Experiments and their mark (D18).
- Exporting full sessions (D19).

## Open risks

- **Claude Code prunes local transcripts.** Its `cleanupPeriodDays` setting removes old sessions, 30 days by default.
  Early compounding on a local machine then sees about a month, unless the machine that runs the forge raises it.
- **Custom refs on a code host.** Whether every code host accepts and keeps the pushed kept refs (D15) is unverified.
- **Kept refs grow without bound.** Only `clear --all` removes a ticket's kept refs, so they are kept for as long as
  compounding needs them, and are never pruned.
- **The Airlock ignores dependencies.** It picks by priority, clean merges first, fewest conflicts caused, readiness
  and ticket id, or by User's accepts under merge approval (`AirlockAllocation.ts`). So the Airlock itself can land a
  dependent before its dependency, and a conflict of D12's second cause is not always User's.
- **Hestia's statistics read only measurements.** Section 3.6 of the Hestia plan defines a statistic as a query over
  measurements. Waits computed from start and end records (D3) need statistics to read those records as well.
  Proposed: only records that come in start and end pairs.
- **Glossary.** "Phase" changes from "one of four stages" to "a timed span of a ticket's progress, of one of five
  kinds, a hook point being one". That is a glossary change for the build, not made now.

## Next steps

- Fold the measurement records into the Hestia plan: the records of D5, D9, D12, D14 and D17, the phase entries of
  D7, and the session id.
- Settle the Proposed points: D6's Assistant cut-off, D12's conflict record, the D16 fingerprint and Hestia's
  statistics over start and end pairs.
- Check whether code hosts keep pushed custom refs before D15 rests on it.

## Sources

- `docs/monorepo/hestia/plan-of-attack.md`, section 3.6: measurements and statistics.
- `.claude/.evidence/hestia-contract-direction/plan.md`, section 6.3: the ticket's stages.
- `docs/research/remote-state/remote-state-v4.html`: transient engines, code in git, Hestia without git.
- `docs/research/compounding/compounding-v2.html` and `apps/forge/docs/research/compounding/data-and-improvements.md`:
  the session digest, the configuration fingerprint, retention, experiments.
- `apps/forge/GLOSSARY.md`: Phase, Job, Red handoff, Hook point, Merge agent.
- `apps/forge/src/domain/tracker-model/constants/LogRecordSchema.ts`: the log's record kinds.
- `apps/forge/src/lib/claude-code/ClaudeCodeAdapter.ts`: the derived session id.
- `apps/forge/skills/forge-po/SKILL.md`: how the Product owner merges and orders drafts.
- `apps/forge/docs/cli.md`: dependencies settle when reviewed; the Merge queue's order.
- Claude Code monitoring docs, https://code.claude.com/docs/en/monitoring-usage: the OpenTelemetry export.
- Claude API data retention, https://platform.claude.com/docs/en/manage-claude/api-and-data-retention: conversation
  content is not retained by default.
- Claude Compliance API, https://platform.claude.com/docs/en/manage-claude/compliance-sessions: serves Claude Code
  transcripts only for Claude Enterprise sign-ins, not for API-key or Microsoft Foundry sessions.
- Claude Code settings, https://code.claude.com/docs/en/settings-reference: `cleanupPeriodDays`, 30 days by default.
- `apps/forge/src/services/hephaestus/AirlockAllocation.ts`: the Airlock's order.
- `apps/forge/docs/reference/hephaestus-api.md`: the gate statistics served since Forge 7.4.
