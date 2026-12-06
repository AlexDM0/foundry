# {{program}} — the file formats and the states

**The command reference is `{{program}} help`** — every command, every flag, printed by the tool
itself and therefore never out of step with it. Run it when you need a flag you do not remember;
nothing here repeats it.

What is here is what the tool does not print: the ticket's fields and the Brief it carries, what each
move does to the Gantt row, the jobs, decisions and incidents Hephaestus keeps, how a finding travels, what a session
under a job may run, where a review bar is drawn, how a row's tokens are credited, what counts against the limit,
the time axis and the exit codes. `{{program}} init` and `update` install it as `{{dataFolder}}/reference.md` and
rewrite it on every run, so a hand edit is undone; read it when a skill or a prompt sends you here, not before.

## A ticket

The ticket is known by its number. The board writes the required keys first, in a fixed order, and each optional key
only once it is set:

```json
{
  "formatVersion": 1,
  "ticketNumber": "003",
  "title": "Double-click a role to edit it",
  "request": "# 003 — Double-click a role to edit it\n\n## Report\n…\n",
  "type": "ticket",
  "status": "in-progress",
  "filed": "2026-09-18T20:11:03+02:00",
  "updated": "2026-09-18T20:40:00+02:00",
  "started": "2026-09-18T20:40:00+02:00",
  "finished": null,
  "delivered": null,
  "abandonedAt": null,
  "task": 17,
  "pipelineVersion": 2,
  "priority": "high",
  "epics": ["loyalty-programme", "checkout-redesign"]
}
```

| key | written | value |
|---|---|---|
| `formatVersion`, `ticketNumber`, `title`, `request`, `type`, `status`, `filed`, `updated`, `started`, `finished`, `delivered`, `abandonedAt`, `task`, `pipelineVersion` | always; required, in this order | `ticketNumber` is the file's number; `request` is what the filer wrote, handed to the first step's agent, and edited only while the ticket is a draft or ready for review. `type`: ticket, bug, research. `status`: draft, ready-for-review, committed, in-progress, in-review, reviewed, delivered, abandoned. `task` is the row's id or `null`; `pipelineVersion` the version applied when the ticket was filed, or `null` when none was. |
| `priority`, `size`, `model`, `effort`, `hold`, `trackProposal`, `trackMerge`, `branch`, `reason`, `dependsOn`, `epics`, `network`, `introducedBy`, `foundInReview`, `filedByJob` | only once set, in this order after the required keys | the values the ticket's verbs set: `dependsOn`, `epics` and `network` as lists of text; `trackProposal` as `{ epicKey, title, kind, reason? }`. A `hold` holds the reason, empty without one. `filedByJob` is stamped by Hephaestus from the Hatch folder's job, never from the request. |

A key the board does not know, a value outside its vocabulary, a number that is not the file's, or a `formatVersion`
other than 1 makes the state unreadable: it is listed with its problem and its file, never read half. A stored `commit`,
a key no board writes any more, is read past: a ticket's commits are in its record, `meta.json`. A board that still
holds a ticket file of the format before the states (`<data>/tickets/<id>-<slug>.md`) or a kept content
(`<data>/committed-content/<hash>.json`) is refused whole, with the advice to set it up again.

**The request is kept byte for byte.** It comes from the ticket template (Report, Wanted, Acceptance and Brief),
`--body` or `--body-file` at filing; an empty body falls back to the template. `ticket edit --request` replaces it and
`ticket edit --title` renames the ticket and a first request line still reading `# <id> — <old title>`. A committed
ticket's title and request are not edited: from `committed` onward `ticket edit` is refused. Nothing is ever appended
to a ticket: no step writes into it after its own.

**A ticket's files.** The ticket's own document is the first file its route's first step delivers (`ticket.md` or
`spec.md`); each other file is delivered by the step whose Delivers names it. A file changes only at its step: by its
step's hand-over (`{{program}} artifact hand-over` under the job) or by User's `{{program}} artifact edit`. A file a
later hand-over no longer holds is withdrawn, and its versions stay readable.

**The Acceptance is numbered.** Each item of `## Acceptance` starts a line with `A1.`, `A2.`, …, its
continuation lines beneath it up to a blank line or the next item; an item is never renumbered and its
number never reused. A landing reads the claims of the ticket's newest `review-recorded` record, one per item named by
its label: an item is accounted for when the ticket's record holds a granted waiver of it, or when that record claims
it `holds` or `waived` and not `does-not-hold`. Nothing in the request is a review: a `## Review` section accounts for
nothing.

**The Brief is the builder's brief.** A ticket's `## Brief` is what its builder reads as its scope and contract,
beside the Report, Wanted and Acceptance. `ticket ready` refuses a draft whose `## Acceptance` holds no numbered
item (`acceptance-unnumbered`) or that has no `## Brief` holding a non-blank line (`brief-missing`), so every
ticket that builds carries both.

**A ticket with a spec and a plan.** Where the pipeline writes a ticket as a spec, then a plan (`ticketWriting`
`spec-then-plan`), the product owner's request holds only `## Report` and `## Wanted`, and the ticket's spec and plan
take the rest: the spec's approved version holds the numbered Acceptance, and the plan's approved version takes the
place of the Brief. Such a ticket is readied by the approval that leaves both documents approved, and `ticket ready`
judges `acceptance-unnumbered` from the spec, never `brief-missing`, and refuses a ticket whose spec is not approved
(`spec-unapproved`) or whose plan is not approved (`plan-unapproved`). A ticket with documents is judged by them ever
after; one whose documents cannot be read is never ready, and its build is held.

## The Brief template

What only the filer knows goes into the `## Brief`, at the end of the ticket body when it is filed: where the work
belongs, the facts its builder would otherwise go and discover, and the claims its reviewer is to test. Hephaestus
builds other tickets beside it, so `Out of bounds` names what this ticket must not touch, and two tickets that
rewrite one file are ordered with `--depends-on` rather than fenced here. A Brief never states a worktree, a branch,
a claim or a merge step: Hephaestus's prompts name them.

```
## Brief
Work belongs in: <the files you expect it to touch>.
Out of bounds regardless: <the files this ticket must not touch>.
Facts you do not need to look up:
1. <fact the agent would otherwise search for>
2. <fact, contract or file location>
Open exactly these, in one message: <path>:<lines>, <path>:<lines>.
Fails review if false: <two or three claims, each with the measurement behind it>.
```

**Brief the invariant, not the instances you happen to know.** When a ticket fixes one instance of a defect, state
the rule it is an instance of and make the search an Acceptance item, with the count of sites examined reported.

## What each move does to the Gantt row

The **from** column is the matrix the named verbs enforce and Hephaestus's moves keep; `ticket status <id> <status>`
skips it. **its row** is the status stored; **pill** is what that row then reads on the chart.

| move | from | ticket status | its row | pill | stamps written | log line |
|---|---|---|---|---|---|---|
| `ticket add` | — | draft | none, at any priority | `Draft` | `filed` | `Ticket #003 filed: <title>` |
| `ticket ready` | draft, for every id named, each with a numbered `## Acceptance`, a `## Brief` holding a non-blank line; ready-for-review too when User runs it without `--incident` | committed | created `committed`, at any priority | `To do` | — | `Ticket #003 committed`, one per ticket |
| `intake close` where the pipeline writes a spec, then a plan | draft, each with its `## Report` and `## Wanted`; one without stays draft with nothing opened | draft, unchanged | none | `Draft` | — | `Ticket #003 opened its spec and plan`, one per ticket |
| the approval, User's or the pipeline's at its agent's ready, that leaves a draft's spec and plan both approved | draft, its spec holding a numbered Acceptance | committed | created `committed`, at any priority | `To do` | — | the approval's line, then `Ticket #003 committed` |
| `ticket submit`, `intake close` with ticket review on | draft, each complete one; an incomplete one stays draft | ready-for-review | none | `Ready for review` | — | `Ticket #003 ready for review`, one per ticket |
| `ticket submit`, `intake close` with ticket review off | draft, each complete one; an incomplete one stays draft | committed | created `committed`, at any priority | `To do` | — | `Ticket #003 committed`, one per ticket |
| a build job prepares its worktree, or a review finds an item that does not hold | committed; in-review | in-progress | `in-progress`; created for a ticket without one | `In progress` | `started` if null; the row's end cleared | `Ticket #003 started` |
| a build job passes its gate | in-progress | in-review | `in-review` | `Awaiting review`; `Reviewing` while a review bar of the ticket is in progress | `finished` if null | `Ticket #003 in review` |
| a review job launches | in-review | in-review, unchanged | `in-review`, plus an in-progress review row for the job's round | `Reviewing` | — | `Review row #18 started: <name>` |
| a ticket on a track: its merge lands on the track branch | in-review | reviewed | `reviewed`, its `reviewed` stamp set if unset | `Awaiting merge with main` | `finished` if null | `Ticket #003 reviewed` |
| a merge lands on the main line | in-review; reviewed for every ticket of a track whose Merge to main lands | reviewed (unless already), then delivered | `delivered`; in-progress review rows delivered | `Done` | `finished` and `delivered` if null; `branch` | the reviewed and delivered lines, and one per review row closed |
| `ticket deliver --by-hand` | anything but draft, while no Hephaestus is live and no job of the ticket is; not a ticket that has landed on its track (`reviewed` there): it is delivered when the track merges to main; a track-merge ticket reaches reviewed or delivered only through its Airlock | delivered | `delivered` | `Done` | `delivered` if null | `Ticket #003 delivered` |
| `ticket abandon` | anything but delivered, abandoned; not a ticket that has landed on its track (`reviewed` there) | abandoned | `abandoned`; none created for a ticket without one | `Abandoned` | `abandonedAt`, always; the row's end if it had started | `Ticket #003 abandoned: <reason>` |
| `ticket reopen` | anything but draft and committed; a ticket on a track while its Merge to main runs is refused, and a closed track-merge ticket never reopens | committed | `committed`, its start, end, `reviewed` and `reviewRound` cleared | `To do` | all four cleared; `reason` dropped | `Ticket #003 reopened` |
| `ticket unready` | committed, while no job of the ticket is on the board | draft | removed | `Draft` | — | `Ticket #003 unreadied` |
| `ticket priority … low` | draft, committed | unchanged | kept | — | — | `Ticket #003 priority normal → low` |
| `ticket priority` from low | any | unchanged | created when it has none and is not a draft: `committed` while the ticket is committed, else seeded from its stamps | per status | — | `Ticket #003 priority low → normal` |

A closing stamp is written only while it is still null, while `abandonedAt` is written every time:
re-entering a status is a correction, abandoning twice is deciding twice. Every move to a status other
than in-review finishes and delivers the ticket's in-progress review bar, with one log line each.

Filing the row is the first entry in its `history`, and each move appends another, so the detail
panel can say when the row reached each state and how long it sat there — the wait
between `To do` and `In progress` being the queue time. `task update --status` is not appended: it
corrects a row rather than moving it.

Moving a ticket to the status it already has is refused and logs nothing; a review round is counted on its review
bar, never as a move. A ticket taken straight to in-review, reviewed or delivered with `ticket status`, having
never started, gets a row whose start is stamped along with its end — an end without a start would draw from the
origin of the chart. There is no `paused` ticket status: `task pause <id>` records a waiting row and the ticket
stays where it was.

## Jobs, decisions and incidents

**A job** is one agent session Hephaestus launched, kept on the board while it lives: a `build` or `review` job on a
ticket, a `merge` job holding a target's Airlock (with a `merge-agent` job: the last worker of the ticket, resumed for a
conflict or a red merged tree, or a conflict re-reviewer of a large resolution), a `product-owner` job running an
intake, and the one `assistant` job, the Assistant. Where Merge is "You approve the code", a `bring-up` job, when User
asks for it before the approval, has the agent that last had the code merge the main line into the branch. `{{program}}
jobs` lists them with their state (`launching`, `preparing`, `running`, `in-customs`, `gating`, `waiting-for-answer`,
`stopping`, …); `job show` and `job attach` read one. A job is verified by code before anything it reports counts: its
report, its commits and the gates run on its tree.

**A decision** is a question for User, kept on the board until answered: an agent's own question (`agent-question`),
a parked ticket, a proposed waiver, a refused landing or merge, and the other kinds
Hephaestus opens from the facts. `{{program}} decisions` lists the open ones; `decide` answers one with Hephaestus
up or down, the first answer winning. An agent's question carries exactly its words, never anybody's opinion.

**An incident** is operational trouble Hephaestus's code cannot settle alone, never addressed to User: an agent's
`system` or `ticket` question, a failed setup, a job out of calls, a blocked or lost job, a gate that cannot run, a
quiet job, or a delivered ticket's findings. Each kind allows a fixed set of moves (`{{program}} incidents` shows them)
and has a default. While the board's Assistant is on, the incident goes to the Assistant, and takes its default when
the Assistant's turn ends without a move; what only User can settle the Assistant escalates as a decision. While the
Assistant is off, as on a new board, the incident takes its default at once.

**A notice** is a condition shown in the header and in `jobs` while it holds, never stored and never answered: an
install version that changed, a dirty main checkout, an attribution trailer, review rounds that do not converge.

## Findings and the by-hand rule

**A finding** is a low ticket that a builder, reviewer or merge-gate fixer filed with `ticket add --priority low`
through its Hatch. Hephaestus writes the tickets of the filing job (the finders) into its `dependsOn`. When a finder
is on a track, the finding goes on that track, unless the track merges to main. The worker cannot set either.

- When ticket review is off, a complete finding is committed at once. It builds only after its finders are reviewed or
  delivered, so it builds on the code of its finders.
- When ticket review is on, a complete finding goes to ready-for-review and waits for User's `ticket ready`.
- A finding with an incomplete body stays a draft.
- When a finder is abandoned, each finding of it that did not start goes to ready-for-review and loses that
  dependency, in the same write, whatever the ticket review switch says. User decides if it still applies.

A finding is a low ticket, so it launches after the ready normal and high tickets. Priority only sets the order of
the ready tickets: it never stops a ticket from being ready.

**Nothing is moved through the lifecycle by hand.** Hephaestus launches, verifies, merges and delivers; the one
record-only verb is `{{program}} ticket deliver <id> --by-hand`, which records as delivered a ticket User finished and
landed outside Hephaestus. It is refused while a Hephaestus is live (`hephaestus-owns-the-lifecycle`) and while a job of
the ticket is.

## Under a job: the Hatch

A session Hephaestus launched cannot write the data folder. Its read-only commands run directly; a command that
would change the board goes through its job's Hatch folder, the Hatch: the CLI writes the request there and waits for
Hephaestus's reply, printing `done <requestId>` or `nothing-to-do <requestId>` when Hephaestus applied it, the
refusal worded as a direct run words it, or `queued <requestId>` when no reply came in time, which Hephaestus still
applies. Never repeat a `queued` command. Each role may run only what its prompt names; anything else is refused.

A builder or a reviewer writes the files that its step delivers into its job folder, which its first message names.
Then it runs `{{program}} artifact hand-over`. The command takes no file name. Hephaestus reads the folder, keeps each
file that matches the step's Delivers and ignores the other files. The answer names the files that are missing, empty
or too large; repair them and run the command again. A file that the step delivered before and that is not in the
folder now is withdrawn. If the run ends and an expected file is missing or too large, the pass fails.

The pipeline agent changes its setup record and the setup's draft with five relayed commands. These commands are not
in help. Under the job, do not name the setup record: Hephaestus adds it. Write the payload as JSON after `--`, or give
it in a file or on standard input with `--file <path>` or `--file -`.

| Command | Payload |
| --- | --- |
| `{{program}} pipeline finding` | `{topic, label, value?, sourcePaths?, script?: {name, run, meaning, gateCandidate, needs?}}` |
| `{{program}} pipeline ask` | `{step, subject?: {kind, reference}, question, context?, options, recommended, multiple?}` |
| `{{program}} pipeline draft-constitution` | `{markdown}` |
| `{{program}} pipeline propose` | `{edits: [<edit>]}` |
| `{{program}} pipeline ready <step>` | no payload; the step is `research`, `constitution` or `pipeline` |

- A question's `step` is `research`, `constitution` or `pipeline`. A question has two to four options. Recommend
  exactly one option, or one or more when `multiple` is true. Do not give an "Other" option: User can always write a
  free answer. A subject's `kind` is `node`, `gate`, `rule` or `finding`.
- Send the whole constitution each time. It becomes `forge/constitution.md` in the draft. It must not be empty or more
  than 20,000 characters.
- The edits of one proposal are one change of the draft, applied in their order. The draft that the edits make must
  be a pipeline the board can run. Each edit is one of the kinds below. `{{program}} pipeline edit` takes these kinds
  too. A field marked `?` can stay out: the draft keeps its value. Each new gate, prepare step and hook gets the next
  id, `gate-<n>`, `prepare-<n>` or `hook-<n>`, in the order of the edits.
- `pipeline ready` only tells User that the step can continue. It does not move a step.
- The pipeline agent may also run `{{program}} question options` and `{{program}} pipeline write`. It cannot run a
  ticket command, a gate profile or a pipeline check.

| Edit `kind` | Its other fields |
| --- | --- |
| `set-ticket-route` | `route`: `single-ticket` or `spec-then-plan` |
| `set-review-phase` | `enabled` |
| `set-code-approver` | `codeApprover`: `airlock-only` or `you-approve-the-code` |
| `set-step-switch` | `stepKey` (`approve-the-spec`, `approve-the-plan-and-test-criteria`, `approve-the-ticket`, `build-gates`, `review-gates` or `airlock-merge`), `enabled` |
| `save-agent-step` | `stepKey` (`spec`, `plan`, `ticket`, `builder`, `reviewer` or `re-review`), `name`, `model?`, `effort?`, `thresholdLines?`, `context?`, `delivers?`, `turnsUntilFirstDelivery?`, `howThePlanIsMade?`, `boundTurns?`, `readsTheCode?` |
| `save-gate-step` | `stepKey` (`build-gates`, `review-gates` or `airlock-merge`), `name`, `placedGateIds`, `reReviewAfterConflictThresholdLines?`, `whenAGateFails?` |
| `save-approval-step` | `stepKey` (an approval's), `name`, `mustSignOff?`, `alsoSee?`, `showMe?`, `askedAgainAfterMergeThresholdLines?` |
| `define-gate` | `gate`, `placeInGateStep` (a gate step's key, or `null`) |
| `save-gate` | `gateId`, `gate` |
| `remove-gate` | `gateId` |
| `add-prepare-step` | `prepareStep` |
| `save-prepare-step` | `prepareStepId`, `prepareStep` |
| `remove-prepare-step` | `prepareStepId` |
| `order-prepare-steps` | `prepareStepIds` |
| `add-hook` | `hookPoint`, `hook` |
| `save-hook` | `hookId`, `hook` |
| `move-hook` | `hookId`, `toHookPoint` |
| `remove-hook` | `hookId` |
| `copy-instructions` | `agentStep` (`spec`, `ticket`, `plan`, `builder`, `reviewer` or `re-review`) |
| `return-instructions-to-default` | `agentStep` |
| `write-board-document` | `document`, `markdown` |

- A `gate` is `{name, folder, command, fixCommand, network, writesOutsideWorktree, definedBy}`. `folder` is `null` for
  the project's folder; a folder with a leading `/` is from the repository root. `network` is `{"kind":
  "does-not-reach"}` or `{"kind": "reaches", "domains": [...]}`. A `prepareStep` is `{name, folder, command, network}`.
- A Context entry is `{"kind": "delivered-file", "fileName": "<name>"}` or `{"kind": "constitution"}`. An approval's
  `mustSignOff` and `alsoSee` take the same entries. A Delivers entry is `{fileName, expects}`, with `expects`
  `{"kind": "exactly-one"}`, `{"kind": "at-least-one", "atMost": <n or null>}` or `{"kind": "any-number", "atMost":
  <n or null>}`.
- `whenAGateFails` is `{"kind": "returns-the-work", "atMostTimes": <n>}` or `{"kind": "halts-for-you"}`.
- A `hook` has the fields of a hook in the draft but its `hookId`. A hook's `context` and `reads` also take `{"kind":
  "kept-by-forge", "file": "meta.json"}`, or the same with the `file` `code-approval-notes`. When the `workDoneBy` of a
  hook is `you`, its `mustSignOff` and `alsoSee` also take `{"kind": "the-code"}`. The hook points are
  `after-the-spec-or-ticket-step`, `after-the-plan`, `after-the-ticket`, `after-the-build`, `after-the-review`,
  `after-approve-the-code` and `after-the-merge`.
- A `document` is `{"kind": "constitution"}`, `{"kind": "instructions-copy", "agentStep": "<step>"}` or `{"kind":
  "hook-instructions", "hookId": "<hook id>"}`. `{{program}} pipeline write constitution|<step>|<hook id>` writes the
  same documents with the text after `--`.

## Where a review bar is drawn

A review job's bar stores the ticket it reviews in its `reviewOf` field. On the Progress tab a review pass is drawn
as a segment on that ticket's own row; with **Review passes as rows** pressed in the chart head's Row options menu
each review row sits directly above it instead, indented one level, latest round first, so round 1 is right above
the ticket, with its own bar, pill and times. A review whose ticket has no row on the chart — one hidden as long
done — is drawn where its filing puts it.

## A row's tokens

When a job ends, Hephaestus credits its tokens, every token the session and its subagents processed, to the row it
worked: a build's, a fixer's or a merge job's to its ticket's row, a review's to its review bar. A resumed session is
credited only what it grew by since its last credit. Product-owner and Assistant jobs have no row: their tokens are
kept on the job. `--tokens` on a `task` verb **sets** a row's count.

## Jobs against the limit

**A slot is a build or review job.** The concurrency limit bounds the build and review jobs in flight; merge,
product-owner and Assistant jobs hold no slot. Priority orders the ready tickets, high, normal, then low, then the
order they were readied in; a review or a fixer's rebuild never goes ahead of a ready build of a higher priority.

## The time axis

`{{program}} range` sets the tracker's stored default window, which is served with the board. A
relative bound is stored as you wrote it and resolved on each read, so `--from -2h --to now` always
means the last two hours.

## Exit codes

| code | meaning | examples |
|---|---|---|
| **0** | done, or there was nothing to do | also a command under a job that printed `done`, `nothing-to-do` or `queued` with its request id, `stop` with no live Hephaestus, every `hook session-start` run, and every `hook bash-domains` run, a deny answered through its JSON |
| **1** | a refusal the caller can act on | no tracker here (run `{{program}} init`), no such task or ticket, a missing `--reason`, a move the matrix refuses, readying a ticket that is not a draft or lacks a numbered Acceptance or a Brief (`incomplete-tickets`), lowering a ticket that is not a draft or committed, a `network` domain that is not public, `ticket deliver --by-hand` while a Hephaestus is live (`hephaestus-owns-the-lifecycle`), an answer to a decision already answered, a move its incident does not allow, a command under a job that its role may not run or that Hephaestus refused, a second Hephaestus (`hephaestus-already-running`), installed files of another install version (every command but `init`, `update`, `help`, `status`, `version`, `stop`, `talos-restart` and `machine`; run `{{program}} update`), `init` or `update` over files a newer {{program}} installed, `hook` given a wrong event word, an extra argument or an option, and an unknown command |
| **2** | a state the tool will not repair on its own | an unreadable or malformed progress file, an unreadable or malformed log.jsonl, an unreadable ticket state a command names, a lock it could not take, a Hephaestus whose Hephaestus lock a newer generation took (`hephaestus-lock-taken`), and any error the tool did not expect |

Check the code rather than the wording.
