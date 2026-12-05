# Refusals

> **Question:** This was refused: what does it mean, was anything written, and what do I do?
> **Time:** 2 minutes for the rules, then a search for the sentence.
> **Read first:** nothing; come here with the line that was printed.
> **Next:** [exit codes](../cli.md#exit-codes), [runbook](../operations/runbook.md).

## In one screen

Search this page for the words that were printed. A person sees the sentence, not its code, so the first column of
every table holds the sentence's fixed words, with `<ticket>`, `<status>` and the like for what changes. A printed
backtick ends a fragment, so a fragment never spans one. The `Code` column is the name to grep for in `src/`.

In the tables a command is written without its `forge` prefix: `jobs` means `forge jobs`.

A [refusal](../glossary.md#refusal) is the tool declining to do something, on purpose. Five rules cover nearly all of
them:

1. **A refusal writes nothing.** The change is dropped before any stored [tracker](../glossary.md#tracker) file is
   touched. The exceptions are named under [When something was written](#when-something-was-written).
2. **`refused` exits 1 and `unrepaired` exits 2.** The rule is in [cli.md](../cli.md#exit-codes). Every row here is exit
   1 unless it says exit 2.
3. **`--json` does not change a refusal, with six exceptions.** A refused command prints its sentence on standard
   error and nothing on standard output, with or without `--json`. Under `--json`, `start`, `stop`, `init`, `update`,
   `version` and `machine` also print `{answerVersion, refusal, text}` on standard output: the code and the API
   sentence (rule 4), since a monitor shows it. A refusal worded from the arguments has the code
   `arguments-refused`.
4. **A client of the API shows the API sentence,** beside the control that was used.
   It holds the same facts as the terminal's sentence, so the words in the first column match both. Where the terminal
   names a command or a flag, the API sentence names a neutral action instead, or ends at the
   facts: User runs no command. "Run `ticket hold <ticket>` to keep it" reads "Hold it to keep it", and "Run `update`"
   reads "Update the board".
   From forge 1.21 a refused command (`POST /api/commands`, 409) and a refused picture (413, 415) carry the
   terminal's sentence instead, with the code and the facts as `fields`: forge's refusal document (decision 45 of the
   design). A client shows that sentence as it is.
5. **A [session](../glossary.md#session) under a [job](../glossary.md#job) sees the same sentence too,** worded by its
   own command from the [Hatch](../glossary.md#hatch) reply.

So three doors, a terminal command, a command through the API and a session under a job, reach the same rules. A rule
refuses with a code and facts and one wording util turns that into one sentence, which lands on standard error at exit 1
or 2, in a 409 answer a client shows beside its control, or, through a Hatch reply carrying the code, on the standard
error of the session's own command. Words live in one place, so a sentence here is the sentence at every door; the API
sentence names no command.

## The rules in full

**Few sentences show a code.** Only an incomplete-ticket reason such as `brief-missing` and a role refusal print a
code, both in parentheses. A Hatch reply file carries the code as data, in `detail`.

**Exit codes follow the status,** so check the exit code in a script, never the wording. A relayed refusal keeps its
status through the reply, so a session exits as a direct run would.

**The API has four answers of its own.** All four come from the same route, and a client shows them as sent.

| Answer | Shown as | Cause | What to do |
| --- | --- | --- | --- |
| 409 | The sentence, beside the client's control | Any refusal in this page, `refused` or `unrepaired`. | As the row says. |
| 423 | `The install version changed, so launches are held until the board is updated.` in a banner | Launches are held for an install change. | Update the board: run `update`. |
| 413 | `The command body is larger than Hephaestus reads, so nothing was done.` | From forge 4.2, a command body past `COMMAND_BODY_BOUND_BYTES` (1 MiB). Its code is `body-too-large`. | A client defect: a whole document's save stays within it. |
| 400 | `The command body is not a control command this Hephaestus knows` | The body is not a known control command, or a field of a [control contract](hephaestus-api.md#control-contract-3) kind, `chart-range-set`, `tracker-clear` or `ticket-deliver-by-hand` has the wrong type. Its code is `malformed-body`. | A client defect. Other route tokens are in [the Hephaestus API](hephaestus-api.md). |

## When something was written

"Nothing was written" means no stored tracker file changed: a refused command leaves `progress.json`, `log.jsonl` and
the tickets as they were. Taking the lock still writes its own files under
`.lock`; these carry no board data. These cases go further.

| Case | What stands | Why |
| --- | --- | --- |
| A relayed command is refused | One `hatch-applied` log record, always. Anything the command changed before it refused stays too. | [Hephaestus](../glossary.md#hephaestus) commits the whole [lock hold](../glossary.md#lock-hold), even when one request in it was refused. |
| `restart-failed` from `update` or `restart` | Everything `update` installed, and, for a failed preflight, Hephaestus's `restart-failed` log record. | The install finished before the [restart](../glossary.md#restart), and the old Hephaestus records a failed preflight before it answers. A successor that could not serve writes the presence `crashed` to the registry and one line to the Hephaestus log. |
| `lock-taken-over` | Whatever the [hold journal](../glossary.md#hold-journal) had committed. | The next command finishes it. |
| `worktree-repair-failed`, `worktree-has-uncommitted-work` | The tracker is unchanged, though the sentence reads "Nothing was written". A `recreate` may have saved its patch, and git may have done part of the step. | The git step runs inside the [lock hold](../glossary.md#lock-hold), before the board is written. |
| `malformed-hatch-reply` | Unknown. | The reply that would say is unreadable. |

## Lines that are not refusals

These lines come from a session's relayed command or from a hook, and each exits 0.

| Printed line | Exit | Meaning |
| --- | --- | --- |
| `queued <request>` | 0 | Hephaestus did not answer in time, and the request still waits in the Hatch. |
| `nothing-to-do <request>` | 0 | Hephaestus read the request, and the change was already made. |
| `done <request>` | 0 | Hephaestus applied the request. |
| A deny in the JSON of `hook bash-domains` | 0 | The guard on a ticket's `network` line denied a tool call. A hook that errored would let the call through, so every failure answers deny. |

## Every printed refusal

- [Tickets and rows](#tickets-and-rows) (68)
- [Jobs and worktrees](#jobs-and-worktrees) (32)
- [Sign-offs](#sign-offs) (3)
- [Ticket documents](#ticket-documents) (26)
- [Epics](#epics) (5)
- [Tracks](#tracks) (11)
- [Filing drafts](#filing-drafts) (10)
- [Decisions and incidents](#decisions-and-incidents) (13)
- [Gates and pipeline](#gates-and-pipeline) (14)
- [Pipeline setup](#pipeline-setup) (66)
- [Airlocks and landing](#airlocks-and-landing) (14)
- [Hephaestus and Hephaestus lock](#hephaestus-and-hephaestus-lock) (23)
- [Machine limit](#machine-limit) (5)
- [Hatch and roles](#hatch-and-roles) (12)
- [Install and version](#install-and-version) (5)
- [Tracker, lock and journal](#tracker-lock-and-journal) (11)
- [Stored files](#stored-files) (5)
- [Refusals with no code](#refusals-with-no-code) (8)

A browser's find works on the page as it stands: every family is open.

Sentences that start "Ticket #`<ticket>` is `<status>`" are listed by the words after that opening, since the opening
is shared. Search for the later part of the line. "Never printed" marks a sentence the code can word and no path
reaches; it is listed so a grep of a code ends here.

### Tickets and rows

Words here: [ticket](../glossary.md#ticket), [task](../glossary.md#task), [row](../glossary.md#row),
[draft ticket](../glossary.md#draft-ticket), [ticket hold](../glossary.md#ticket-hold),
[review bar](../glossary.md#review-bar), [track](../glossary.md#track), [Customs](../glossary.md#customs).

<details open>
<summary>68 sentences</summary>

| Printed words | Code | Cause | What to do | Home |
| --- | --- | --- | --- | --- |
| `There is no task #<task>` | `unknown-task` | The row id names no row. | Read the ids with `status`. | |
| `Task #<task> belongs to ticket #<ticket>, so moving it here` | `ticket-owned-row` | A `task` verb tried to move a row a ticket owns. | Run the `ticket` verb the sentence names, or `--force` to move the row alone. | |
| `Ticket #<ticket> already has task #<task>` | `ticket-already-has-row` | `task add --ticket` named a ticket that has a row. | Add `--force` to move the ticket to the added row, or drop `--ticket`. | |
| `There is no ticket <reference>.` | `task-ticket-missing` | `task add --ticket` named no ticket the board can read. | Run `ticket list`. | |
| `--review-of names ticket <reference>, and there is none` | `task-ticket-missing` | `task add --review-of` named no ticket the board can read. | Run `ticket list`. | |
| `is already on the board, so a second ticket cannot take its id` | `ticket-id-already-filed` | Two filings in one hold were given one id. | File the ticket again. | |
| `Task #<task> already belongs to ticket #<ticket>` | `task-belongs-to-another-ticket` | `ticket link` named a row another ticket owns. | Add `--force` to move it. | |
| `Ticket #<ticket> is already <status>, so nothing was changed` | `ticket-already-in-status` | The move targets the status the ticket holds. | Nothing. Exit 1 still, so a script sees the move did not happen. | |
| `and a move to <status> takes a ticket that is` | `illegal-ticket-move` | The legality table has no such move. | Use the sources the sentence lists, or `ticket status` to set it directly. | |
| `does not move a ticket into draft` | `move-to-draft` | `ticket status` targeted `draft`. Filing and `ticket unready` are the only ways in. | Run `ticket unready` for a committed ticket, or `ticket hold` to keep it from being built. | [cli.md](../cli.md#ticket-unready) |
| `not committed, so it was not put back into draft` | `unready-of-a-ticket-not-committed` | `ticket unready` named a ticket that is not `committed`. | A draft or a ticket ready for review is edited as it is; past committed, stop its work (`job stop`), `ticket reopen` it, then unready it. | [cli.md](../cli.md#ticket-unready) |
| `is starting on it, so it stays committed` | `unready-of-a-ticket-with-a-job` | `ticket unready` named a committed ticket while the board holds a job of it, as a build job still `launching`. | Run `job stop` on the job the sentence names, then unready it. | [cli.md](../cli.md#ticket-unready) |
| `is a draft ticket, so it was not moved` | `move-of-a-draft` | A move other than abandon named a draft ticket. | Run `ticket ready` first. | |
| `not a draft ticket, so nothing was readied` | `ready-of-a-ticket-not-in-draft` | `ticket ready` named a ticket past `draft`. | Nothing. A ticket past `draft` needs no readying; an abandoned one is settled. | |
| `Nothing was readied: ticket #<ticket> is incomplete` | `incomplete-tickets` | The body lacks a numbered Acceptance or a `## Brief`. The sentence names `acceptance-unnumbered` or `brief-missing`. | Number items `A1.`, write the Brief, ready again. | [cli.md](../cli.md) |
| `was not moved: abandon needs --reason` | `abandon-without-reason` | `ticket abandon` had no reason, or a blank one. | Pass `--reason`. | |
| `has no row, so --tokens has nowhere to be recorded` | `tokens-without-a-row` | `--tokens` on a move of a ticket with no row, as a draft ticket being abandoned. | Drop `--tokens`. | |
| `and another review pass needs a ticket that is in-review` | `rereview-outside-review` | `ticket rereview` outside `in-review`. | Follow the sentence when it offers `ticket status`, otherwise leave it. | |
| `has no in-progress review bar, so there is no review pass` | `review-record-without-a-review-bar` | Never printed: only Hephaestus records a review, after opening the bar itself. | Nothing to do. | |
| `stores no round, so the pass cannot be recorded` | `review-bar-without-a-round` | Never printed: only Hephaestus records a review, after opening the bar itself. | Nothing to do. | |
| `is not an in-progress review bar, so the review of ticket` | `review-record-on-a-row-that-is-not-a-review-bar` | Never printed: no caller names a bundle bar. | Nothing to do. | |
| `which was not claimed with ticket #<ticket>` | `review-record-on-a-bar-outside-the-bundle` | Never printed: no caller names a bundle bar. | Nothing to do. | |
| `and a claim takes a ticket that is` | `unclaimable-status` | Never printed: `Board.claimTickets` has no caller. | Nothing to do. | |
| `which must be reviewed or delivered before it is claimed` | `claim-waits-on-dependencies` | Never printed: `Board.claimTickets` has no caller. | Nothing to do. | |
| `is held, so it is not claimed` | `claim-of-a-held-ticket` | Never printed: `Board.claimTickets` has no caller. | Nothing to do. | |
| `is under review: its review row #<task> is in progress` | `claim-under-review` | Never printed: `Board.claimTickets` has no caller. | Nothing to do. | |
| `and --after names a predecessor that is in-review` | `claim-after-a-ticket-not-in-review` | Never printed: `Board.claimTickets` has no caller. | Nothing to do. | |
| `it does not wait on #<ticket>` | `claim-after-a-ticket-it-does-not-wait-on` | Never printed: `Board.claimTickets` has no caller. | Nothing to do. | |
| `and the concurrency limit is <n>` | `concurrency-limit-reached` | Never printed: `Board.claimTickets` has no caller. | Nothing to do. | |
| `There is no ticket #<ticket>. Run` | `unknown-dependency` | A dependency names no ticket. | Read the ids with `ticket list`. | |
| `There is no ticket #<ticket>. Nothing was written.` | `unknown-linked-ticket` | `--introduced-by` or `--found-in-review` names no ticket. | Read the ids with `ticket list`. | |
| `That would make tickets wait on each other in a circle` | `dependency-loop` | The dependency closes a loop, printed as a path. | Remove one link of the path. | |
| `and only a bug names the ticket that introduced it` | `introduced-by-on-a-non-bug` | `introduced-by` on a `ticket` or `research`. | Set it on the bug. | |
| `cannot be introduced by itself` | `introduced-by-itself` | A bug named itself as the cause. | Name the cause. | |
| `and only a delivered ticket's change lets a bug escape` | `introduced-by-an-undelivered-ticket` | The named cause is not delivered. | Name a delivered ticket. | |
| `and its priority was not changed: it is already` | `priority-unchanged` | The ticket has that priority. | Nothing. | |
| `and its size was not changed: it is already` | `size-unchanged` | The ticket has that size. | Nothing. | |
| `only a draft or committed ticket can be lowered to low` | `lowering-a-ticket-that-is-not-committed` | `priority low` past `committed`. | Leave the priority. | |
| `and its title and request were not edited: a committed ticket's content is fixed` | `content-of-a-committed-ticket` | `ticket edit` of a ticket in `committed` or past it. Agents build from the request it holds. | Run `ticket unready` for a committed ticket and edit it in draft; past committed, stop its work and `ticket reopen` it first. | [cli.md](../cli.md#ticket-edit) |
| `and its network line was not changed: it is set only while` | `network-of-a-ticket-past-committed` | `ticket network` past `committed`. | Abandon and refile, or leave it. | |
| `is not a public domain` | `network-domain-not-public` | A loopback name, a `.local` name or a private address. The plural reads `are not public domains`. | Name a public domain. | |
| `network line was not changed: it already reads` | `network-unchanged` | The line holds those domains. | Nothing. | |
| `and its agents were not changed: no agent will work it again` | `agents-of-a-settled-ticket` | `ticket agent` on a `delivered` or `abandoned` ticket. | Nothing. | |
| `and its agents were not changed: they already run on` | `agents-unchanged` | The ticket has that model and effort. | Nothing. | |
| `so there is nothing to <hold or unhold>` | `hold-of-a-settled-ticket` | `ticket hold` or `unhold` on a `delivered` or `abandoned` ticket. | Nothing. | |
| `Ticket #<ticket> is already held.` | `ticket-already-held` | The ticket has a hold. | Run `ticket show` for its reason. | |
| `Ticket #<ticket> is not held.` | `ticket-not-held` | `ticket unhold` on a ticket with no hold. | Nothing. | |
| `has no interrupted job and no hold an interruption put on` | `ticket-not-interrupted` | `resume <ticket>` on a ticket whose job is not `interrupted` and whose hold, if any, does not start with `interrupted:`. | Run `ticket show` for its hold; a hold of User's is lifted with `ticket unhold`. | [cli.md](../cli.md#resume) |
| `would be on two tracks` | `ticket-on-two-tracks` | A filing, a `ticket epic`, a `ticket track` or an epic's track mark would leave a ticket naming two track epics, or a track epic beside a proposal of another key. | Keep one track on the ticket. | [cli.md](../cli.md#tracks) |
| `its line is fixed once an agent picks it up` | `track-of-a-started-ticket` | `ticket track`, or a `ticket epic` that adds or removes a track epic, named a ticket past `committed`, or a `committed` one a build was launched for before. | Leave its line; abandon it and file a new ticket on the other line if the work must move. | [cli.md](../cli.md#ticket-track) |
| `merges its track: its line cannot change` | `track-merge-ticket-line-fixed` | A move of the line of a track's merge-to-main or bring-main-in ticket. | Nothing. Abandon it to cancel the merge. | [cli.md](../cli.md#tracks) |
| `merged its track and is <status>` | `track-merge-ticket-closed` | `ticket reopen` or `ticket status` of an abandoned or delivered track-merge ticket. | Run `track merge` or `track bring-main-in` again: the press checks the track afresh. | [cli.md](../cli.md#tracks) |
| `has landed on track <epic>: it is delivered when the track merges to main` | `track-ticket-awaits-its-merge` | `ticket deliver --by-hand`, `ticket status`, `ticket reopen` or `ticket abandon` of a track ticket that is `reviewed`. | Merge the track to main with `track merge`. | [cli.md](../cli.md#tracks) |
| `merges its track: only its Airlock lands it` | `track-merge-ticket-by-hand` | A by-hand move of a track-merge ticket to `reviewed` or `delivered`. | Let Hephaestus land it, or abandon it. | [cli.md](../cli.md#tracks) |
| `is a track already: put the ticket on it` | `track-proposal-names-a-track` | A proposal (`--new-track`, `ticket track --new`) named the key of a track. | Use `--track <key>` or `ticket track --on <key>`. | [cli.md](../cli.md#tracks) |
| `was a track and merged to main; it cannot be a track again yet` | `track-proposal-of-a-former-track` | A proposal named an epic with `mergedToMainAt`. | Propose a new key. | [cli.md](../cli.md#tracks) |
| `it becomes a track only while its tickets are drafts or wait for review` | `track-mark-over-open-tickets` | A proposal's ticket moved to `committed` on a plain epic whose other tickets are committed, in progress, in review or reviewed. | Propose a new key, or move those tickets off the epic first. | [cli.md](../cli.md#tracks) |
| `are not on one track, so one agent cannot work them in a row` | `claim-after-a-ticket-off-its-track` | Never printed: `Board.claimTickets` has no caller. | Nothing to do. | |
| `and no move takes a ticket to ready for review` | `move-to-ready-for-review` | `ticket status <ticket> ready-for-review`, or another move to that status. | Close the draft with `ticket submit` or `intake close`. | |
| `waits at its hook point <hook point>, so …: it moves on once its hooks have passed` | `ticket-at-a-hook-point` | A move, a launch, a run, a queue, a claim, a document's approval or `merge update` reached a ticket that waits at a hook point; the words after "so" name the move. From User: `merge update`, `ticket ready` or `ticket rereview` of a waiting ticket, or the approval of its spec or plan on the board page. From Hephaestus never: each path checks the state first, and a refusal there is a path that missed its check. | Wait until the ticket leaves its hook point, or take it back out of the flow by hand (`ticket abandon`, `ticket reopen`, `ticket unready`, `ticket status`). | [cli.md](../cli.md#a-ticket-at-a-hook-point) |
| `does not wait on hook <hook-id>`, `waits at no hook point` | `hook-not-waiting` | `ticket rerun-hook` of a hook whose run is not ended with no yes, `ticket move-past-hook` of a hook that runs, passed or said no, or `ticket accept-red` of a hook whose newest run did not say no or whose no returns the work by itself; or a hook not of the ticket's wait, or a ticket at no hook point. | Read the ticket's wait in what waits on User, and name the hook it waits on; accept a no with `ticket accept-red`. | [cli.md](../cli.md#a-tickets-hooks) |
| `the log keeps why, and no reason was given` | `hook-move-without-reason` | `ticket rerun-hook`, `ticket move-past-hook` or `ticket accept-red` without a reason. | Pass `--reason` with why. | [cli.md](../cli.md#a-tickets-hooks) |
| `the log keeps who moved it and why, and no reason was given` | `approval-move-without-reason` | `ticket move-past-approval` without a reason. | Pass `--reason` with why. | [cli.md](../cli.md#a-tickets-hooks) |
| `which holds no version to move past` | `approval-move-not-offered` | Never printed: every approval a ticket waits at takes `ticket move-past-approval`, the approval of a spec or a plan only once its document holds a version. | None. | [cli.md](../cli.md#a-tickets-hooks) |
| `still works on its branch, so the ticket was not moved past Approve the code` | `code-bring-up-running` | `ticket move-past-approval` while a bring-up of the ticket runs. | Wait for the bring-up, or stop it, then move the ticket. | [cli.md](../cli.md#a-tickets-hooks) |
| `is ready for review, so it was not moved` | `move-of-a-ticket-ready-for-review` | A move of a `ready-for-review` ticket other than `ticket abandon`. | User reviews it and runs `ticket ready <ticket>`. | |
| `is held, and nothing of it was changed: its record meta.json` | `ticket-record-unusable` | A change to a ticket's files, a sign-off or a document's ready while its record is missing from its storage, was changed outside the program, cannot be reached, or is of an older format: a record of format 1, before the entry of a move by hand past the approval of a spec or a plan, is older. | Undo the change in the ticket's folder, or bring its storage back; an older record is set up again with the ticket. | [cli.md](../cli.md#artifacts) |
| `There is no readable ticket <reference>` | `no-readable-ticket` | No ticket has that id. A file that does not parse shows in `ticket list`. | Read the ids with `ticket list`. | [cli.md](../cli.md) |

</details>

### Jobs and worktrees

Words here: [job](../glossary.md#job), [worktree](../glossary.md#worktree),
[product owner](../glossary.md#product-owner), [decision](../glossary.md#decision), [incident](../glossary.md#incident).

<details open>
<summary>32 sentences</summary>

| Printed words | Code | Cause | What to do | Home |
| --- | --- | --- | --- | --- |
| `There is no job <job>. Nothing was written.` | `unknown-job` | The id names no live job, and no ended job the move can reach. | Run `jobs` to list them. | |
| `is finished, and a finished job is never continued` | `job-finished` | A move named an ended job. `intake close` and `job message` also print this for a job still `stopping`. | Start a fresh ticket or intake. A closed product owner reopens through `job message`. | |
| `is not interrupted, so there is nothing of it to resume` | `job-not-interrupted` | A resume named a job that is not `interrupted`: only interrupted work waits for User's resume. | Run `jobs` to see its state. A running job needs no resume. | |
| `works no ticket, so no fresh agent can take its work over` | `job-has-no-ticket` | `job fresh` on a job with no ticket. | Use `job stop`. | |
| `so it has no intake to close or title` | `job-not-intake` | `intake close` or `intake title` named a job of another kind. | Name the product-owner job. | |
| `is blank: write a short title after --` | `intake-title-empty` | `intake title` with a title of only spaces, sent through the API or a Hatch. The terminal refuses earlier with a usage line. | Send a title. | [cli.md](../cli.md#intake-title) |
| `The option notes for job … are malformed` | `question-options-malformed` | `question options` notes that are not well formed: an unknown key, a blank text, an empty list or a label that repeats. The message names the field, such as `options[1].touches`. The terminal reads the notes as the Board does, so it refuses before it relays. | Fix the named field. | [cli.md](../cli.md#question-options) |
| `so it cannot move to <state>` | `job-move-illegal` | A job move outside the table, raised inside Hephaestus or by a control command. | A defect in forge: file a bug with the printed line. `job stop` is the way out. | |
| `waits on a question for the user; a chat turn would answer it` | `job-awaits-user-answer` | `job message --incident` while the job or its ticket waits on an `agent-question`. | Answer the decision. | |
| `is the user's product-owner session; only the user chats with it` | `job-is-product-owner` | `job message --incident` at a product-owner job. | Send it without `--incident`, as User. | |
| `it takes messages and stops through that document only` | `job-is-document-agent` | `job message`, `job wind-down` or `job stop` at a spec or plan agent. | Comment on the document, or stop its turn there. | [cli.md](../cli.md#job-message) |
| `it takes messages and stops through that file's session only` | `job-is-file-agent` | `job message`, `job wind-down` or `job stop` at the agent of another file of a ticket: the Ticket step's agent or the editing agent of a hook's file. | Comment on the file, or stop its turn there. | [cli.md](../cli.md#job-message) |
| `Name the product-owner job whose intake to close` | `intake-close-without-job` | A control command with no `jobId`. The terminal refuses earlier with a usage line, so an API caller sees this. | Send `jobId`. | |
| `Name the product-owner job whose intake to title` | `intake-title-without-job` | An `intake-title` control command with no `jobId`. The terminal refuses earlier with a usage line, so an API caller sees this. | Send `jobId`. | [cli.md](../cli.md#intake-title) |
| `Name the job whose question the option notes are for` | `question-options-without-job` | A `question-options` control command with no `jobId`. The terminal refuses earlier with a usage line, so an API caller sees this. | Send `jobId`. | [cli.md](../cli.md#question-options) |
| `Only a session under a job hands its job folder over` | `hand-over-without-job` | `artifact hand-over` run outside a job, or an `artifact-hand-over` command whose job folder Hephaestus did not read. | Run it from the session of a build or review job. | [cli.md](../cli.md#artifact-hand-over) |
| `The intake request is blank and carries no picture` | `intake-empty` | An `intake-start` control command whose text is only spaces and that names no picture, sent through the API. The terminal refuses earlier with a usage line. | Write the request, or attach a picture. | [hephaestus-api.md](hephaestus-api.md#commands) |
| `and only a product-owner intake takes pictures` | `pictures-not-taken` | A `job-message` naming pictures to a job that is not a product owner, the Assistant included. | Send the message as text. | [hephaestus-api.md](hephaestus-api.md#commands) |
| `is stored on this board: upload it again before you send it` | `picture-unknown` | A `job-message` or `intake-start` names a picture `<data>/pictures/` does not hold: never uploaded, or swept at a Hephaestus start before its command came. | Upload the picture again. | [hephaestus-api.md](hephaestus-api.md#commands) |
| `pictures, and one message carries at most` | `too-many-pictures` | A `job-message` or `intake-start` names more than `PICTURES_PER_MESSAGE_LIMIT` pictures. | Send them over more messages. | [hephaestus-api.md](hephaestus-api.md#commands) |
| `bytes, so it was not stored` | `picture-too-large` | `POST /api/pictures` with more than `PICTURE_SIZE_LIMIT_BYTES`, answered 413. | Send a smaller picture. | [hephaestus-api.md](hephaestus-api.md#routes) |
| `By its first bytes the picture is none of` | `picture-type-unsupported` | `POST /api/pictures` with bytes that are no PNG, JPEG, WebP or GIF, whatever its name or `Content-Type`, answered 415. | Send a picture of one of those types. | [hephaestus-api.md](hephaestus-api.md#routes) |
| `so it cannot be recorded delivered by hand` | `ticket-has-live-job` | `ticket deliver --by-hand` while a job works the ticket. | Run `job stop` first. | [cli.md](../cli.md) |
| `so it cannot go in the record of` | `commit-does-not-resolve` | `ticket abandon --commit` or `ticket deliver --by-hand --commit` naming a commit the repository does not hold. | Name a commit the repository holds. | [cli.md](../cli.md) |
| `could not be read as a time, so it is not a range bound` | `chart-range-bound-unreadable` | `range`, or the `chart-range-set` command, with a bound that is no time. | Write an ISO 8601 timestamp, `start`, `now` or a signed offset. | [cli.md](../cli.md#the-boards-lifetime) |
| `a kind this forge no longer runs` | `job-of-a-retired-kind` | A move that reopens an ended job named a job the log records as the retired kind `refresh`. | Nothing: a refresh never comes back. | |
| `is not before --to` | `chart-range-backwards` | Two timestamps, or two bounds relative to now, out of order. | Swap them, or widen the window. | [cli.md](../cli.md#the-boards-lifetime) |
| `is not a whole number of minutes above zero` | `chart-range-tick-unreadable` | A `chart-range-set` whose `tickMinutes` is not a whole number above zero. | Send a whole number of minutes, or `null`. | [hephaestus-api.md](hephaestus-api.md#commands) |
| `so the board cannot be cleared under them` | `tracker-has-live-jobs` | `clear`, or the `tracker-clear` command, while a job other than the Assistant is live. | Stop the jobs, or wait until they end. | [cli.md](../cli.md#clear) |
| `still runs on the worktree of #<ticket>; stop it first` | `worktree-in-use` | `worktree repair` `recreate` or `unlock` with a job on the ticket. | Run `job stop`, then repair. | |
| `holds uncommitted work that could not be saved to a patch` | `worktree-has-uncommitted-work` | `recreate` found changes it could not read or save, or no job ever ran on the ticket, so there is no job folder to name for the patch. | Save the work by hand, then repair. | [runbook](../operations/runbook.md) |
| `Git refused the <step> repair of the worktree` | `worktree-repair-failed` | Git failed the repair step. The sentence ends with git's reason. | Fix what git names. A `recreate` patch may already be saved in the job folder. | [runbook](../operations/runbook.md) |

</details>

### Sign-offs

A person's `ticket sign-off` of files at the approval or the hook done by User a ticket waits at.

<details>
<summary>3 sentences</summary>

| Printed words | Code | Cause | What to do | Home |
| --- | --- | --- | --- | --- |
| `waits at no approval and at no hook done by User` | `no-approval-waits` | A sign-off of a ticket that waits at no approval and at no hook done by User. | Sign off when the ticket waits at its approval. | [cli.md](../cli.md) |
| `is not asked for at` | `not-a-file-to-sign-off` | A sign-off of a file, or the code, that the approval's "You must sign off" does not name or the ticket does not hold. | Sign off a file the approval asks for. | [cli.md](../cli.md) |
| `read it again before you sign it off` | `sign-off-of-an-older-version` | A sign-off named a version of the file that is no longer its current one. | Read the file again and sign off its current version. | [cli.md](../cli.md) |

</details>

### Ticket documents

Words here: [ticket documents](../glossary.md#ticket-documents), [spec agent, plan agent](../glossary.md#spec-agent-plan-agent).
A client sends these as board commands and reads them in a 409, or in the documents endpoint's 404; a spec or plan agent
reads its own through the Hatch.

<details open>
<summary>26 sentences</summary>

| Printed words | Code | Cause | What to do | Home |
| --- | --- | --- | --- | --- |
| `has no spec or plan: only a ticket written as a spec, then a plan, has them` | `ticket-has-no-documents` | A document command, or the documents endpoint, on a ticket with no edit session record: outside the spec-then-plan route, or a draft whose documents never opened. | Set the route, then write or comment on the draft's spec. | [cli.md](../cli.md#ticket-documents) |
| `cannot be changed: the ticket is` | `document-not-editable` | A save, comment, Apply or Discard once an agent picked the ticket up, or a save, Apply or Discard on a document whose review is off. | Talk to the agent; with the review off it writes the document. | [cli.md](../cli.md#ticket-documents) |
| `read it again first` | `document-version-moved` | A save or approval named a version that is no longer the head or that the document never held, or a comment's lines that its version does not hold. | Read the document again and act on its head. | [cli.md](../cli.md#ticket-documents) |
| `overlaps a later change` | `document-merge-conflict` | A save made on an older version changed lines another save of User changed since. | Read it again and make the change there. | [cli.md](../cli.md#ticket-documents) |
| `characters, more than the` | `document-too-long` | A save or an agent's proposal past `TICKET_DOCUMENT_CHARACTER_LIMIT` characters. | Shorten the document. | |
| `has no message` | `document-unknown-message` | A withdraw named a message the document does not hold. | Read the document again. | |
| `so it can no longer be withdrawn` | `document-message-not-queued` | A withdraw of a message Hephaestus already wrote to the agent. | Nothing: the agent has it. | |
| `so it cannot be withdrawn` | `document-answer-not-withdrawn` | A withdraw of User's answer to the agent's question, which closed when User answered it. | Nothing: the agent gets the answer. | |
| `has no proposal` | `document-unknown-proposal` | An Apply or Discard named a proposal the document does not hold. | Read the document again. | |
| `not open` | `document-proposal-not-open` | An Apply or Discard of a proposal already applied, discarded or conflicted. | Read the document again. | |
| `so its agent approves it when it is ready` | `document-review-is-off` | User's approval of a document whose review is off. | Nothing: the pipeline approves it at its agent's ready. | [cli.md](../cli.md#ticket-documents) |
| `waits until its spec is approved` | `plan-before-approved-spec` | A save, comment or approval of the plan before its spec was ever approved. | Approve the spec first. | |
| `so it cannot be approved yet` | `document-has-open-questions` | An approval, or an agent's ready with the review off, of a spec or plan while a question its agent asked on it is open. | Answer the question first; the agent then changes the document. | |
| `so it cannot be approved` | `spec-acceptance-unnumbered` | An approval, or an agent's ready with the review off, of a spec whose head has no numbered `## Acceptance` item. | Number the Acceptance items `A1.`, `A2.`, … | |
| `is not the live agent of the` | `document-agent-not-live` | A `document` verb from a job that is not the one agent of that ticket document, or one Hephaestus did not stamp. | Never printed to User: a defect or a stale agent. | [cli.md](../cli.md#document-verbs) |
| `changed its read-only snapshot` | `document-snapshot-touched` | A spec or plan agent's turn changed its snapshot, so Customs refused every request of that turn and ended the job. | Comment again: a fresh agent starts on a clean snapshot. | [cli.md](../cli.md#document-verbs) |
| `is not the live agent of` … `of #` | `file-agent-not-live` | A `document` verb from a job that is not the one agent of that ticket's file, which is no spec or plan, or one Hephaestus did not stamp. | Never printed to User: a defect or a stale agent. | [cli.md](../cli.md#document-verbs) |
| `The agent of` … `changed its read-only snapshot` | `file-snapshot-touched` | The turn of the agent of a ticket's file that is no spec or plan changed its snapshot, so Customs refused every request of that turn and ended the job. | Comment again: a fresh agent starts on a clean snapshot. | [cli.md](../cli.md#document-verbs) |
| `called it ready without the files its step expects` | `document-run-short-of-files` | A spec or plan agent sent `document ready` while a file its step delivers beside its document was missing or too large, so Customs V21 refused the ready and ended the job as a failed run. | Comment again: a fresh agent starts, hands its files over and calls the document ready again. | [cli.md](../cli.md#document-verbs) |
| `has no edit session: only a markdown file has one` | `artifact-not-markdown` | An `artifact-session-*` move on a file whose name does not end in `.md`. | Edit the file with `artifact edit`. | [cli.md](../cli.md#artifacts) |
| `Read it again and repeat the change` | `artifact-version-moved` | A save or an anchored comment on a file that is no spec or plan, made on another version than its current one; its agent's question on a version the board holds no text of. | Read the file again and repeat the change. | [cli.md](../cli.md#artifacts) |
| `The session of` … `has no message` | `artifact-session-unknown-message` | A withdraw named a message the file's session does not hold. | Read the session again. | |
| `so it can no longer be withdrawn` | `artifact-session-message-not-queued` | A withdraw of a message already sent. | Nothing: it was sent. | |
| `The session of` … `has no proposal` | `artifact-session-unknown-proposal` | An Apply or Discard named a proposal the file's session does not hold. | Read the session again. | |
| `so it can no longer be applied or discarded` | `artifact-session-proposal-not-open` | An Apply or Discard of a proposal already settled. | Read the session again. | |
| `findings go only to the agent of a ticket's document that makes it` | `findings-without-their-agent` | Findings on a file that a hook, a script, forge or a worker of the code makes; a person's version of a hook's file is the hook's. | Edit the file, or ask the hook to run again. | [cli.md](../cli.md#artifacts) |

</details>

### Epics

Words here: [epic](../glossary.md#epic).

<details open>
<summary>5 sentences</summary>

| Printed words | Code | Cause | What to do | Home |
| --- | --- | --- | --- | --- |
| `is not a usable epic key` | `malformed-epic-key` | The key is not lower-case words joined by hyphens. | Use a key as the sentence shows. | |
| `There is already an epic <epic>` | `epic-already-exists` | The key is taken. | Run `epic edit`. | |
| `There is no epic <epic>` | `unknown-epic` | A key names no epic. | Run `epic list`. | |
| `was not removed: #<ticket> still names it` | `epic-still-named` | Tickets name the epic. Plural `still name it`. | Run `ticket epic <id> --remove <epic>` on each. | |
| `is a track: merge it to main before removing it` | `epic-is-a-track` | `epic remove` of a track. | Run `track merge`, or move its tickets off and wait for its merge. | [cli.md](../cli.md#tracks) |

</details>

### Tracks

Words here: [track](../glossary.md#track), [proto-track](../glossary.md#proto-track),
[pending kind switch](../glossary.md#pending-kind-switch), [frozen track](../glossary.md#frozen-track),
[Merge to main](../glossary.md#merge-to-main), [Bring main in](../glossary.md#bring-main-in).

<details open>
<summary>11 sentences</summary>

| Printed words | Code | Cause | What to do | Home |
| --- | --- | --- | --- | --- |
| `is not a track` | `not-a-track` | A track verb, `ticket add --track` or `ticket track --on` named a plain epic. | Run `track list`. | [cli.md](../cli.md#tracks) |
| `is merging to main with #<ticket>: nothing joins, reopens or lands on it until that ends` | `track-is-merging-to-main` | The track is frozen: its merge-to-main ticket is open. | Wait for the merge, or abandon the merge ticket. | [cli.md](../cli.md#tracks) |
| `Waits on #<ticket>` | `track-has-unsettled-tickets` | `track merge` while a ticket of the track is neither reviewed, delivered nor abandoned. The list ends `and #<ticket>`. | Let those tickets land, or move them off the track. | [cli.md](../cli.md#tracks) |
| `No ticket has landed on track <epic> yet` | `track-has-nothing-landed` | `track merge` on a track with no ticket `reviewed` or `delivered`. | Land a ticket on it first. | [cli.md](../cli.md#tracks) |
| `already brings main in with #<ticket>` | `bring-main-in-already-open` | `track bring-main-in` while its bring-main-in ticket is open. | Wait for that ticket to land. | [cli.md](../cli.md#tracks) |
| `is a <normal track or proto-track> already` | `track-already-of-that-kind` | `track kind` named the kind the track has. | Nothing. Run `track cancel-switch` to drop a waiting switch. | [cli.md](../cli.md#tracks) |
| `A proto-track runs the board's gates, and this board has no pipeline yet` | `proto-track-without-a-pipeline` | A proto-track was asked for on a board with no pipeline. | Set the pipeline up first. | [cli.md](../cli.md#tracks) |
| `is not on track <epic>` | `switch-after-a-ticket-off-the-track` | `track kind --after` named a ticket on another line. | Name a ticket of the track. | [cli.md](../cli.md#tracks) |
| `it lands on the track no more` | `switch-after-a-settled-ticket` | `track kind --after` named a ticket that is reviewed, delivered or abandoned. | Switch now, or name an unsettled ticket. | [cli.md](../cli.md#tracks) |
| `has no switch waiting` | `no-pending-track-kind-switch` | `track cancel-switch` with no waiting switch. | Nothing. | [cli.md](../cli.md#tracks) |
| `is landing #<ticket> now; try again once it has landed` | `track-is-landing` | `track kind` with no `--after`, or an Apply that edits the track's set, while the track's Airlock lands a ticket. | Try again after the landing, or switch with `--after`. | [cli.md](../cli.md#tracks) |

</details>

### Filing drafts

Words here: [filing draft](../glossary.md#filing-draft).

<details open>
<summary>10 sentences</summary>

| Printed words | Code | Cause | What to do | Home |
| --- | --- | --- | --- | --- |
| `There is no open draft <draft>` | `unknown-draft` | The id names no open filing draft. | Run `draft list`. | |
| `was not claimed: <owner> holds it` | `draft-claimed-by-another-owner` | Another owner claimed the filing draft. | Add `--force`, or wait for `draft release`. | |
| `was not closed: there is no ticket` | `draft-closed-into-unknown-tickets` | `--tickets` names no ticket. | File the tickets first. | |
| `was not closed: <question> is still open` | `draft-has-open-questions` | Questions are unanswered. Plural `are still open`. | Run `draft answer` or `draft drop` on them. | |
| `has no question <question>` | `unknown-draft-question` | The question id is not in the filing draft. | Run `draft show`. | |
| `has no note or question <item>` | `unknown-draft-item` | `draft drop` named an item it does not hold. | Run `draft show`. | |
| `A question takes <n> to <n> options` | `draft-question-option-count` | Option count outside the bounds. | Give that many options. | [cli.md](../cli.md) |
| `A question needs --recommended <letter>` | `draft-question-without-recommendation` | A control command with no recommendation. The terminal refuses earlier with a usage line, so an API caller sees this. | Send the recommendation. | [cli.md](../cli.md) |
| `There is no option <letter>: the options are` | `unknown-draft-option-letters` | A letter outside the question's options. | Use a listed letter. | [cli.md](../cli.md) |
| `names several options, and the question takes one` | `several-letters-on-single-select-question` | Several letters on a single-select question. | Give one, or ask with `--multiple`. | [cli.md](../cli.md) |

</details>

### Decisions and incidents

Words here: [decision](../glossary.md#decision), [incident](../glossary.md#incident), [Airlock](../glossary.md#airlock),
[Assistant](../glossary.md#assistant).

<details open>
<summary>13 sentences</summary>

| Printed words | Code | Cause | What to do | Home |
| --- | --- | --- | --- | --- |
| `There is no decision <decision>` | `unknown-decision` | The id names no decision. | Run `decisions`. | |
| `is already settled, and the first answer wins` | `decision-already-answered` | Another answer came first. | Nothing. | |
| `so it takes one answer for each, not <n>` | `decision-answer-count` | Answer count differs from the question count. | Give one choice per question. | |
| `A decision asks at least one question` | `decision-without-questions` | A decision would open with none, as an escalated incident that carries no question. | Answer the incident instead. | |
| `so no two of its questions may read` | `decision-questions-repeat` | Two questions share their text, and answers key on it. | Reword one. | |
| `so it takes one choice of letters for each` | `decision-has-several-questions` | Free text on a decision of several questions. | Use letters, or answer each question through the API. | |
| `does not name them by letter` | `decision-option-unknown` | A letter outside the options, or a repeated one. Most Hephaestus decisions have no options, so any letter prints this. | Use the option letters, or answer with `decide <E> -- <text>`. | |
| `takes one option, not` | `decision-single-choice` | Several letters on a single-select question. | Give one letter. | |
| `There is no incident <incident>` | `unknown-incident` | The id names no incident. | Run `incidents`. | |
| `is already closed` | `incident-closed` | Someone settled it. | Nothing. | |
| `which carries no agent's question to answer or escalate` | `incident-not-a-question` | Never printed: `requireIncidentAllows` refuses first, on the same two kinds. See `incident-move-not-allowed`. | Nothing to do. | |
| `has no open incident that allows <move>` | `no-open-incident` | An Airlock move needs an incident, and none allows this one. | Run `incidents`, then the move it allows. | |
| `name one with --incident` | `several-open-incidents` | Several open incidents allow the move. | Pass `--incident`. | |

</details>

### Gates and pipeline

Words here: [gate](../glossary.md#gate), [pipeline](../glossary.md#pipeline).

<details open>
<summary>14 sentences</summary>

| Printed words | Code | Cause | What to do | Home |
| --- | --- | --- | --- | --- |
| `There is no gate <gate>` | `unknown-gate` | `gate remove` or `gate order` named no gate. The tail reads `none is stored` or lists the gates. | Run `gate list`. | |
| `phase was not reordered` | `phase-order-not-a-reorder` | `gate order` did not name each gate the phase runs once, or named another gate. | Name each gate of the phase once; use `gate add <name> --phases` to change the phases a gate runs in. | |
| `must run in at least one phase` | `gate-without-phase` | A `pipeline-gate-add` command sent an empty `phases` list. `gate add --phases` refuses that as usage first. | Name at least one phase. | |
| `There is no phase <phase>` | `unknown-gate-phase` | A gate command named a phase other than `build`, `review` or `merge`. | Name one of the three phases. | |
| `cannot be read as a pipeline` | `malformed-pipeline` | The applied version file, or the board settings, is damaged; the sentence names the file and its problem (among them `has no name`, `has no command`, `is under one`, `reaches the network and names no domain`, `is not an identifier of the form gate-<number>`, `holds the identifier … twice`, `a number not issued yet`, `is not a board settings key`). Every `gate` verb but `gate retry` refuses, so nothing builds on it. | A version is written once: set the pipeline up again over it with `pipeline setup --replace-unreadable`, whose Apply replaces every version file. | |
| `written by an earlier forge, in a pipeline format this one does not read` | `older-pipeline` | A `pipeline.json` is stored, or a version or the board settings is of a lower format, such as a definition of format 9 where this build reads 10: an earlier release wrote it, and no release converts it. `gate list` and every `gate` write refuse it, so none overwrites it. | Set the pipeline up again with `pipeline setup --replace-unreadable`, and Apply over the older files. | |
| `gates are named` | `names-more-than-one-gate` | A `gate` verb named a gate by a name more than one gate holds, which names that may repeat allow; the sentence lists their ids. | Rename one first, or edit the draft by id with `pipeline edit`. | [Concurrency and gates](../cli.md#concurrency-and-gates) |
| `prepare steps are named` | `names-more-than-one-prepare-step` | `gate prepare` named a prepare step by a name more than one holds. | Edit the draft by id with `pipeline edit`. | [Concurrency and gates](../cli.md#concurrency-and-gates) |
| `cannot be read as a pipeline version, so nothing is built on the versions` | `pipeline-versions-unreadable` | A move of the draft over versions of an earlier format or damaged; the commands refuse `older-pipeline` or `malformed-pipeline` before it, so it is printed only from a move the store did not guard. | Set the pipeline up again over them. | [pipeline-versions](../cli.md#datapipeline-versionsnjson) |
| `No gate pipeline is stored, so approval <approval> was not set` | `approval-without-pipeline` | `gate approval` on a board with no version applied: a version holding only the switch would read as no gates on purpose. | Set the gates first with `gate add` or `gate none`. | [Concurrency and gates](../cli.md#concurrency-and-gates) |
| `No gate pipeline is stored, so the Assistant was not switched` | `assistant-without-pipeline` | Raised by nothing: the board settings take this setting with no version applied too. The code stays until the retired refusals go. | None. | [Concurrency and gates](../cli.md#concurrency-and-gates) |
| `No gate pipeline is stored and no pipeline setup is open, so the agent was not set` | `agent-without-pipeline` | Raised by nothing: the board settings take this setting with no version applied too. The code stays until the retired refusals go. | None. | [Concurrency and gates](../cli.md#concurrency-and-gates) |
| `No gate pipeline is stored, so the tools were not set` | `tools-without-pipeline` | Raised by nothing: the board settings take this setting with no version applied too. The code stays until the retired refusals go. | None. | [Concurrency and gates](../cli.md#concurrency-and-gates) |
| `No gate pipeline is stored, so the reach was not set` | `reach-without-pipeline` | Raised by nothing: the board settings take this setting with no version applied too. The code stays until the retired refusals go. | None. | [Concurrency and gates](../cli.md#concurrency-and-gates) |

</details>

### Pipeline setup

<details open>
<summary>66 sentences</summary>

| Printed words | Code | Cause | What to do | Home |
| --- | --- | --- | --- | --- |
| `Pipeline setup <id> is open, and only one setup is open at a time` | `setup-in-progress` | A second setup opened beside the open record. | Resume the open setup, or start it over. | [pipeline-setup.json](../cli.md#datapipeline-setupjson) |
| `Pipeline setup <id> is not open` | `no-setup-open` | A setup move named a record that is not the open one, or none is open. | Read the open record's id again. | [pipeline-setup.json](../cli.md#datapipeline-setupjson) |
| `The pipeline setup record cannot be read` | `pipeline-setup-unreadable` | `pipeline-setup.json` is malformed, such as a record of an earlier format; nothing writes over it but a start over, which a new `pipeline setup` runs first. | Start the setup over (`pipeline-setup-start-over`, any setup id), which removes the record and stops every pipeline agent; or repair the file. | [pipeline-setup.json](../cli.md#datapipeline-setupjson) |
| `waits for its Apply to land` | `pipeline-apply-pending` | A setup move, a `gate` write, or an Apply of another revision while the record's Apply request is `committing` or `held`. | Cancel the Apply first. | [pipeline-setup.json](../cli.md#datapipeline-setupjson) |
| `has no Apply to cancel or settle` | `no-apply-pending` | `pipeline apply-cancel` with no Apply request. | Nothing to do. | [Apply](../cli.md#apply) |
| `has a check not ended yet` | `pipeline-check-running` | `pipeline check` while the record's check is `queued` or `running`. | Wait for its result. | [Pipeline checks](../cli.md#pipeline-checks) |
| `changes or adds no gate, so there is nothing to check` | `no-gate-to-check` | `pipeline check` on a draft that changes or adds no gate against the base pipeline. | Change or add a gate first. | [Pipeline checks](../cli.md#pipeline-checks) |
| `still asks <ids>: answer every question before the Apply` | `setup-question-open` | An Apply while a setup question has no answer. | Answer each question named. | [Apply](../cli.md#apply) |
| `needs a recheck of <steps>` | `setup-step-needs-recheck` | An Apply while a step before Apply needs a recheck. | Continue each step named. | [Apply](../cli.md#apply) |
| `changed its snapshot, so its findings cannot be trusted` | `setup-snapshot-touched` | An Apply after a turn end of the pipeline agent found its snapshot changed. | Resume the setup, then apply. | [Apply](../cli.md#apply) |
| `of the pipeline was applied since pipeline setup <id> opened` | `pipeline-moved` | An Apply after a version was applied, by `pipeline update`, a rollback or a `gate` verb, since the setup's draft was made on another. | Start the setup over, or change the pipeline in edit mode. | [Apply](../cli.md#apply) |
| `Pipeline setup <id> was not applied: <path> already exists on the main line` (or `changed on the main line since the setup read it`, or `was removed from the main line`) | `board-document-on-main` | An Apply of a board document main holds as another file than the one the setup's draft started from, or no longer holds, to a text other than the draft's. | Move or remove the file on the main line, then apply again; for a removed one, restore it or start the setup over. | [Apply](../cli.md#apply) |
| `The constitution forge/constitution.md on the main line changed since pipeline setup <id> opened` | `constitution-moved` | Nothing raises it any more: `board-document-on-main` took its place. | Start the setup over. | [Apply](../cli.md#apply) |
| `The constitution forge/constitution.md on the main line could not be read` | `main-constitution-unreadable` | An Apply or `pipeline update` whose read of main's `forge/constitution.md` git could not answer; exit 2. | Check the repository with git, then run it again. | [Apply](../cli.md#apply) |
| `has no agent yet, and the billing is one of the agent's ways to bill` | `setup-billing-before-agent` | `pipeline billing <S>`, or `pipeline setup --billing`, on a record that names no agent: none was named and the machine's program was not found. | Choose the agent first. | [pipeline-setup.json](../cli.md#datapipeline-setupjson) |
| `has no billing yet, so its pipeline agent was not resumed` | `setup-resume-before-billing` | `pipeline resume <S>` on a first setup whose billing is `null`, which no pipeline agent starts under. | Choose one of the agent's ways to bill with `pipeline billing`, then `pipeline continue <S> billing`, which starts the pipeline agent. | [pipeline-setup.json](../cli.md#datapipeline-setupjson) |
| `does not bill by <mode>: choose one of the ways it bills` | `billing-not-offered` | `pipeline setup --billing` or `pipeline billing <S>` with a way the record's agent's vendor does not bill, as its agent adapter names them; `gate agent` whose `--billing`, else the board settings' `billing`, is a way the new agent's vendor does not bill. | Choose one of the ways the agent bills; with `gate agent`, name it with `--billing`. | [pipeline-setup.json](../cli.md#datapipeline-setupjson) |
| `The program was not kept:` | `agent-program-does-not-run` | A chosen agent program (`machine agent`, `gate agent`, `pipeline agent`, `pipeline setup` with an agent, or the same commands from a client) did not run once with its version arguments: the tail names the program and why, such as `is not there`, `did not answer in time` or `did not answer as` the agent. | Choose a program that runs. | [Pipeline setup](../cli.md#pipeline-setup) |
| `No program <name> is in` | `tool-not-found` | A tool named alone (`gate tools`, `pipeline-tools-set`, or a draft's `tools` edit) that none of the places installers use holds. | Name the tool with its path, `<name>=<path>`. | [Concurrency and gates](../cli.md#concurrency-and-gates) |
| `The tool <name> was not kept:` | `tool-refused` | A tool named with its path (`gate tools <name>=<path>`, `pipeline-tools-set`, or a draft's `tools` edit) that is no program there, or that lies inside a registered forge's repository or this forge's worktrees, where a job could have written it; the tail is the reason. | Name a program that lies outside every repository. | [Concurrency and gates](../cli.md#concurrency-and-gates) |
| `A budget cap of <n> USD is not above 0` | `billing-cap-not-positive` | A setup's API billing cap is 0 or below. | Give a positive cap, or none. | [pipeline-setup.json](../cli.md#datapipeline-setupjson) |
| `so <step> was not continued` | `setup-step-not-current` | Continue, or the pipeline agent's `pipeline ready`, named a step other than the current one. | Name the current step. | [pipeline-setup.json](../cli.md#datapipeline-setupjson) |
| `did not continue the <step> step:` | `setup-continue-held` | User's Continue of a step that is not finished: at billing the record has no agent, no billing, a cap of 0 or below, or the API key's variable is not set; at research, constitution and pipeline a question of the step is open, or the pipeline agent has not said the step is done, has not started or ended. The tail names the hold. | Do what the tail names: choose the agent or the billing, set the key, answer the questions, or wait for the agent. | [Pipeline setup](../cli.md#pipeline-setup) |
| `is retired: change an applied pipeline in edit mode` | `setup-mode-retired` | An update or advise record, `advise`, or the setup record's own constitution and draft edits, Undo and discard: each is retired. | Change an applied pipeline with `pipeline edit`, `pipeline write` and `pipeline update`, and a setup through its one draft. | [Pipeline setup](../cli.md#pipeline-setup) |
| `has not reached the <step> step` | `setup-step-not-reached` | `pipeline open <S> <step>`, Back or a step's link named a step the walk has not reached; an edit reopens only an earlier step. | Go back only to a step at or before the current one. | [pipeline-setup.json](../cli.md#datapipeline-setupjson) |
| `ends with an Apply, not a Continue` | `setup-step-not-continued` | Continue named the `apply` step. | Apply instead. | [pipeline-setup.json](../cli.md#datapipeline-setupjson) |
| `has no question <id>` | `unknown-setup-question` | An answer named a question the record does not hold. | Read the record's questions again. | [pipeline-setup.json](../cli.md#datapipeline-setupjson) |
| `names no option and holds no text` | `empty-setup-answer` | An answer with no letter, or with blank text. | Name a letter, or write the answer. | [pipeline-setup.json](../cli.md#datapipeline-setupjson) |
| `A setup question takes 2 to 4 options` | `setup-question-option-count` | A setup question with too few or too many options. | Give two to four options. | [pipeline-setup.json](../cli.md#datapipeline-setupjson) |
| `needs the option the agent recommends` | `setup-question-without-recommendation` | A setup question with no recommended option. | Name the recommended option. | [pipeline-setup.json](../cli.md#datapipeline-setupjson) |
| `There is no option <letter>` | `unknown-setup-option-letters` | A recommendation or answer named a letter the question does not have. | Name one of its letters. | [pipeline-setup.json](../cli.md#datapipeline-setupjson) |
| `the setup question takes one` | `several-letters-on-single-select-setup-question` | Several letters on a question that takes one. | Name one letter. | [pipeline-setup.json](../cli.md#datapipeline-setupjson) |
| `The constitution has no text` | `constitution-empty` | The agent sent an empty constitution, or an Apply of a draft with no constitution text while main holds a `forge/constitution.md`. | Send the whole document. | [pipeline-setup.json](../cli.md#datapipeline-setupjson) |
| `may hold at most <n>` | `constitution-too-long` | The constitution is longer than the limit. | Shorten it. | [pipeline-setup.json](../cli.md#datapipeline-setupjson) |
| `The draft pipeline of pipeline setup <id> is at revision` | `pipeline-draft-stale` | A draft edit carried an older revision. | Read it again, then edit. | [pipeline-setup.json](../cli.md#datapipeline-setupjson) |
| `The draft holds no gate` | `unknown-gate-identifier` | A draft edit named a gate id the draft does not hold. | Read the draft with `pipeline versions` and `gate list`, and name a gate it holds. | [pipeline-draft.json](../cli.md#datapipeline-draftjson) |
| `The draft holds no prepare step` | `unknown-prepare-step-identifier` | A draft edit named a prepare step id the draft does not hold. | Name a prepare step it holds. | [pipeline-draft.json](../cli.md#datapipeline-draftjson) |
| `The prepare steps were not reordered` | `prepare-step-order-not-a-reorder` | `order-prepare-steps` did not name each prepare step id once. | Name each once, and no other. | [pipeline-draft.json](../cli.md#datapipeline-draftjson) |
| `which that step does not take that way` | `draft-edit-field-not-of-its-step` | A saved step's dialog sent a field another step owns: a model or effort on the Ticket step, none on another agent step, a threshold off Re-review or Airlock merge, the turns until the first delivery off Spec, Ticket and Plan, the way the plan is made off Plan, a bound in turns off Builder, Reviewer and Re-review, or whether it reads the code off Reviewer and Re-review. | Send the step's own fields. | [pipeline-draft.json](../cli.md#datapipeline-draftjson) |
| `The pipeline's draft is at revision` | `pipeline-draft-revision-stale` | `pipeline edit` named a revision other than the draft's: it changed since it was read. | Read it again with `pipeline versions`, then edit. | [pipeline-draft.json](../cli.md#datapipeline-draftjson) |
| `The pipeline has no draft` | `no-pipeline-draft` | `pipeline update` or `pipeline discard` with no draft open. | Nothing to do. | [pipeline-draft.json](../cli.md#datapipeline-draftjson) |
| `cannot be read as the pipeline's draft` | `pipeline-draft-unreadable` | The stored draft is damaged or of another format, so it is not edited or applied. | `pipeline discard` drops it. | [pipeline-draft.json](../cli.md#datapipeline-draftjson) |
| `The pipeline's draft is the setup's` | `pipeline-draft-of-a-setup` | Never printed in this release: no move stores a setup's draft in `pipeline-draft.json` yet. | | |
| `and a board has one draft` | `pipeline-draft-open` | A setup or an update record opened, or `pipeline rollback` ran, while the one draft has changes; a board has one draft, and a rollback drops none unwarned. | `pipeline update` or `pipeline discard` first. | [pipeline-draft.json](../cli.md#datapipeline-draftjson) |
| `changes nothing against the version it was made on` | `pipeline-draft-unchanged` | `pipeline update` of a draft equal to its base. | Nothing to apply; `pipeline discard` drops it. | [pipeline-draft.json](../cli.md#datapipeline-draftjson) |
| `The pipeline's draft was made on` | `pipeline-draft-base-stale` | `pipeline update`, or a `gate` verb, on a draft made on another version than the applied one. | Discard the draft and edit again. | [pipeline-draft.json](../cli.md#datapipeline-draftjson) |
| `would not be a pipeline the board can run` | `pipeline-draft-refused` | A draft edit would leave a definition the store refuses; the tail is its problem, naming the field. A hook's problems name its field `definition.hookPoints.<hook point>[<n>]`: `secret-to-an-agent-hook`, `secret-beside-code`, `not-a-variable-name`, `blocks-after-the-merge`, `returns-the-work-after-the-ticket`, `changes-code-at-this-hook-point`, `reads-the-code-before-it-exists`, `reads-what-nothing-earlier-delivers`, `returns-what-its-phase-cannot-change`, `moved-after-its-sign-off`, `names-no-hook` (at `hookId`), `has-no-instructions` and `instructions-unreadable`; the last five are refused by `pipeline update` or a move only, the rest also by a dialog's check. An edit that takes away the one deliverer of a file a step, an approval or a hook still reads is `delivery-still-read`, naming the reader and the file. | Send the edits that belong together in one command, or fix the field. | [pipeline-draft.json](../cli.md#datapipeline-draftjson) |
| `are forge's default, which is read only` | `instructions-of-forge-default` | `write-board-document` or `pipeline write` of a step agent's instructions the draft and the main line hold no copy of, or `return-instructions-to-default` of a step on forge's default already. | Copy the instructions into the draft first. | [pipeline-draft.json](../cli.md#datapipeline-draftjson) |
| `works beside the <document> already, and one works beside a document at a time` | `pipeline-agent-already-beside-a-document` | `pipeline document-agent` while the agent started beside a document is still on the board. | Stop it with `job stop`, then start one again. | [Pipeline setup](../cli.md#pipeline-setup) |
| `No pipeline agent works beside a board document` | `no-pipeline-agent-beside-a-document` | A chat turn, a switch of its writes or a word on its proposal while the edit draft holds no agent beside a document. | Start one with `pipeline document-agent`. | [Pipeline setup](../cli.md#pipeline-setup) |
| `holds no proposed edit` | `no-proposed-document-edit` | `pipeline document-agent-proposal` while the agent holds no write under "Ask first". | Nothing to do. | [Pipeline setup](../cli.md#pipeline-setup) |
| `holds a copy of the instructions of` | `instructions-already-copied` | `copy-instructions` of a step the draft or the main line holds a copy of already, which a second copy would drop. | Change that copy, or take it back to forge's default first. | [pipeline-draft.json](../cli.md#datapipeline-draftjson) |
| `installed default of the instructions of` | `default-instructions-unread` | `copy-instructions` of a step whose default under `<data>/agents/` is not installed, so the copy would have no text and no origin. | `forge update` installs it. | [pipeline-draft.json](../cli.md#datapipeline-draftjson) |
| `is no agent hook of the pipeline's draft` | `board-document-of-no-agent-hook` | A write of a hook's own instructions for an id the draft holds as no agent hook, and no left "Add a hook" reserved. | Add the hook first, or name an agent hook's id. | [pipeline-draft.json](../cli.md#datapipeline-draftjson) |
| `text of the … was not read` | `board-document-unread-on-the-main-line` | A write of a board document, or an Apply of a setup's draft that changes one, where git could not read the main line's file, or the context reads none, so its change would have no base. | Fix what git says of the main line, then write or apply again. | [Board documents](../cli.md#board-documents) |
| `the draft takes no change until it lands` | `pipeline-update-waiting` | An edit, a write, another `pipeline update`, a dialog left or a `gate` verb while the draft's update waits for, or is held from, its board documents' commit. | Wait for the commit, clean the main checkout where it is held, or `pipeline discard`. | [The constitution commit](../cli.md#the-constitution-commit) |
| `which reach the main line only with "Update pipeline"` | `pipeline-draft-holds-board-documents` | A `gate` verb over a draft that changes a board document. | `pipeline update` first. | [pipeline-draft.json](../cli.md#datapipeline-draftjson) |
| `No update of the pipeline waits` | `no-pipeline-update-waiting` | Never printed: only the Airlock lands a waiting update, and it finds one first. | | |
| `is no hook id the draft reserved` | `hook-identifier-not-reserved` | `add-hook`, or "Add a hook" left again, named a `reservedHookId` no left "Add a hook" of the draft was given, such as a removed hook's id, or one a hook holds already. | Leave "Add a hook" first, or add the hook with no id. | [pipeline-draft.json](../cli.md#datapipeline-draftjson) |
| `There is no pipeline version` | `unknown-pipeline-version` | `pipeline rollback` named a version no file holds. | Run `pipeline versions`. | [pipeline-versions](../cli.md#datapipeline-versionsnjson) |
| `is no version of` | `unknown-board-document-version` | A client asked a board document's text at a commit that changed no such file on the main line (`GET /api/v1/pipeline/board-documents/<document>/versions/<commit>`, 404). | Read the document's versions first. | [The board's documents](hephaestus-api.md#the-boards-documents) |
| `is the applied pipeline already` | `rollback-to-the-applied-version` | `pipeline rollback` named the applied version. | Nothing to do. | [pipeline-versions](../cli.md#datapipeline-versionsnjson) |
| `command's <field> is missing or is not of its shape` | `malformed-setup-command` | A setup command sent to the API, or relayed, lacks a field or holds one of the wrong shape, such as `edits[0].value`. The `pipeline` verbs refuse most of these as usage first; the pipeline agent's verbs read their payload through the same closed schema before they relay, so a field outside it, or an option offering "Other", is refused here. | Send the field as `docs/cli.md` gives it. | [Pipeline setup](../cli.md#pipeline-setup) |
| `The gate profile runs cannot be read` | `gate-profiles-unreadable` | `gate-profiles.json` is malformed; nothing writes over it. | Repair or remove the file. | [gate-profiles.json](../cli.md#datagate-profilesjson) |
| `has profile <id> in the <phase> phase not ended yet` | `gate-profile-running` | A second profile press on a gate and phase whose run is `queued` or `running`. | Wait for the run, or stop it. | [Gate profiles](../cli.md#gate-profiles) |
| `There is no gate profile <id>` | `unknown-profile-run` | A Stop named a run `gate-profiles.json` does not hold. | Read the runs again. | [gate-profiles.json](../cli.md#datagate-profilesjson) |
| `draft a pipeline that cannot be stored` | `pipeline-draft-invalid` | Raised by nothing: the pipeline agent's proposal edits the one draft and is refused `pipeline-draft-refused` as User's edit is. The code stays until the retired refusals go. | None. | [Pipeline setup](../cli.md#pipeline-setup) |

</details>

### Airlocks and landing

Words here: [Airlock](../glossary.md#airlock), [Pass](../glossary.md#pass), [sweep](../glossary.md#sweep),
[target](../glossary.md#target), [track](../glossary.md#track), [incident](../glossary.md#incident).

<details open>
<summary>14 sentences</summary>

| Printed words | Code | Cause | What to do | Home |
| --- | --- | --- | --- | --- |
| `so it was not queued to merge` | `merge-queue-of-a-ticket-not-in-review` | Never printed: only a Hephaestus step queues a ticket, right after a passing review. | Nothing to do. | |
| `was not queued to merge: Hephaestus's last green gate run was not on its HEAD tree` | `merge-queue-without-a-current-green` | Never printed: only a Hephaestus step queues a ticket, and each one checks first that the ticket's green is current on its tree and phase. | Nothing to do. | [Concurrency and gates](../cli.md#concurrency-and-gates) |
| `is not at Approve the code` | `code-approval-off` | A move of Approve the code where merge approval is off, the ticket does not land on the main line, or it is not queued to merge. | Nothing: the ticket needs no approval of its code. | [cli.md](../cli.md#merge-approval) |
| `has not started, so its code was not approved` | `code-review-not-started` | `code approve` before the review of the code started. | Choose `code review-as-it-is` or `code bring-up` first, or wait for the bring-up. | [cli.md](../cli.md#merge-approval) |
| `is signed off last: sign off` | `code-approval-files-not-signed-off` | `code approve` while a file of Approve the code's "You must sign off" is not signed off at its current version. | Sign the files off with `ticket sign-off`, then approve the code. | [cli.md](../cli.md#merge-approval) |
| `at Approve the code, where` | `code-bring-up-not-offered` | A choice of Approve the code at a stage that does not offer it. | Use the moves the ticket's stage offers. | [cli.md](../cli.md#merge-approval) |
| `Git cannot read the commit of the branch` | `code-branch-unreadable` | A move of Approve the code where git cannot read the ticket's branch. | Repair the branch, then try again. | |
| `was not approved:` | `code-approval-needs-a-confirm` | `code approve` with uncommitted changes in the ticket's worktree, or a commit that does not descend from the review's start, not confirmed. | Confirm each fact with `--confirm`, or commit the changes first. | [cli.md](../cli.md#merge-approval) |
| `so it was not brought up to date` | `code-bring-up-with-uncommitted-changes` | `code bring-up` with uncommitted changes in the ticket's worktree. | Commit or drop them, then ask again. | [cli.md](../cli.md#merge-approval) |
| `which going back drops` | `code-bring-up-abandon-needs-a-confirm` | `code bring-up-abandon` with uncommitted changes in the worktree, not confirmed. | Confirm with `--confirm drops-uncommitted-changes`. | [cli.md](../cli.md#merge-approval) |
| `is gone:` | `command-replaced` | A client's `merge-accept` or `merge-update`, whose commands are gone. | Use the verb the sentence names: `code approve` or `code bring-up`. | |
| `holds the <target> Airlock, and a target merges one ticket at a time` | `airlock-held` | Never printed: the Airlock sweep in a Pass tries this claim, drops a refusal, and derives the claim again later in the sweep or in the next Pass. | Nothing to do. | |
| `is not queued to merge into <target>` | `merge-candidate-not-queued` | Never printed: the Airlock sweep in a Pass tries this claim, drops a refusal, and derives the claim again later in the sweep or in the next Pass. | Nothing to do. | |
| `queued to merge first` | `higher-priority-queued` | Never printed: the Airlock sweep in a Pass tries this claim, drops a refusal, and derives the claim again later in the sweep or in the next Pass. | Nothing to do. | |

</details>

### Hephaestus and Hephaestus lock

Words here: [Hephaestus](../glossary.md#hephaestus), [Hephaestus lock](../glossary.md#hephaestus-lock),
[restart](../glossary.md#restart), [Talos](../glossary.md#talos). Recipe:
[Starting Hephaestus is refused](../operations/runbook.md#starting-hephaestus-is-refused).

<details open>
<summary>23 sentences</summary>

| Printed words | Code | Cause | What to do | Home |
| --- | --- | --- | --- | --- |
| `is live, but its API did not answer, so nothing was started beside it` | `hephaestus-not-answering` | `start` found a live Hephaestus, or started one, whose API did not answer within the start's tries. | Run `stop`, then `start` again. | [cli.md](../cli.md#hephaestus) |
| `must be a positive whole number of milliseconds` | `malformed-hephaestus-poll-interval` | The test setting `FORGE_HEPHAESTUS_POLL_INTERVAL_MILLISECONDS` holds another value. | Unset it or correct it. | |
| `must be two versions, the current and the minimum supported` | `malformed-versions-answer` | The test setting `FORGE_VERSIONS_ANSWER` holds another value. | Unset it or correct it. | [cli.md](../cli.md) |
| `Gates and install lines cannot run confined here, so Hephaestus did not start` | `gate-confinement-unavailable` | `start` where the gate sandbox cannot start; the tail is the reason. | Install or enable the sandbox the reason names, then run it again. | |
| `needs git <version> or newer` | `git-below-floor` | `init` or `start` found a git below 2.38, or none on the `PATH`, before writing anything. | Install git 2.38 or newer. | [Adopting a repository](../cli.md#adopting-a-repository) |
| `cannot be created whole` | `hephaestus-lock-not-created-whole` | The Hephaestus lock claim needs a hard link, and the filesystem refused it. | Move the data folder to a filesystem that allows hard links. | |
| `A Hephaestus already serves this board` | `hephaestus-already-running` | A live Hephaestus lock names another Hephaestus. | Use it, or run `stop`. | |
| `No Hephaestus serves this board` | `hephaestus-down` | The Hephaestus that `start` started was gone again before `start` read its Hephaestus lock. | Run `start` again, or run `forge hephaestus-log`. | |
| `at the same moment and holds the newer Hephaestus lock` | `hephaestus-contended` | Two starts raced and this one lost. | Nothing. The other one serves. | |
| `took this board over from the Hephaestus lock` | `hephaestus-lock-taken` | A newer generation took over. **Exit 2.** | Nothing. The newer Hephaestus drives. | |
| `is in use, so Hephaestus did not start` | `hephaestus-port-in-use` | The candidate ports are taken. The range form reads `Every port from`. | Pass a free `--port`. | |
| `so it cannot hold a Hephaestus` | `hephaestus-identity-unreadable` | The start and boot of the process cannot be read. **Exit 2.** | A defect in forge: file a bug with the printed line. | |
| `before it answered` | `hephaestus-did-not-start` | The detached child exited or never answered. The log may not hold why. | Read the log it names, or run `start --foreground`. | |
| `is still live after being asked to stop` | `hephaestus-still-live` | The Hephaestus lock stayed live through `HEPHAESTUS_STOP_TRIES` tries. | Run `status`, then stop it again. | |
| `The restart to code <code version> failed at <step>` | `restart-failed` | `update` or `restart` sent a restart whose preflight failed: at one of its steps (`read-board`, `read-jobs`, `read-child-records`, `install-version`), at `spawn` when it could not be started, or at `preflight` when it left no report within `RESTART_PREFLIGHT_TIMEOUT_MILLISECONDS`. The old Hephaestus keeps driving (`keeps driving at <url>`). At step `serve` of code `unknown` either the old Hephaestus had let go and no successor served (`no Hephaestus is on the board`), or it never let go (`still holds the board at <url>`). | Run `status` and read the Hephaestus log; fix the step and run `restart` again. If no Hephaestus is on the board, run `start`. What `update` installed stands. | [cli.md](../cli.md#restart) |
| `is sent to the live Hephaestus, never applied to the board` | `hephaestus-control-is-runtime-only` | Never printed: the API route, `stop` and the Bouncer each stop `hephaestus-stop` and `hephaestus-restart` earlier, and the API route and the command line `talos-restart`. | Nothing to do. | |
| `effect readings are gone` | `effect-readings-gone` | A client's `ticket-document-effect-read`: nothing reads what a version names in the main line any more. | Nothing: read the files the version names. | |
| `so only it delivers tickets` | `hephaestus-owns-the-lifecycle` | `ticket deliver --by-hand` with a live Hephaestus. | Send `ticket-deliver-by-hand` through the API, as a client's control does, or run `stop` first. | [cli.md](../cli.md) |
| `speaks protocol version <answered>, and this Hephaestus speaks <required>` | `talos-protocol-differs` | The Talos Hephaestus started from the program on disk answered another protocol version, so no Talos starts again while this Hephaestus lives. **Exit 2.** | Update the program checkout, then start Hephaestus again. | |
| `so Hephaestus did not start and no agent runs` | `talos-unavailable` | The Talos Hephaestus started never served: its endpoint does not fit this platform, it refused its start, or it did not serve within its start wait. **Exit 2.** | For the endpoint, move the home folder to a shorter path; otherwise read the board's Talos log, then start Hephaestus again. | |
| `and stays off; its crash log` | `forge-crashed` | The serving Hephaestus crashed: an uncaught error, or its Talos lost while the machine stayed up. It wrote the crash log it names (or says it could not) and its presence ending `crashed`, stopped renewing Talos's lease so the agents wait, and kept its Hephaestus lock and registry entry. **Exit 2.** | Read the crash log, then start the forge yourself. | |
| `is off after a crash of` | `forge-off-after-crash` | A successor found a crash of the generation before it (`of a Hephaestus lock nothing names` when its presence record is unreadable and no Hephaestus lock is left), or a crash suspected before the machine restarted (`, suspected before the machine restarted`). It wrote the crash log once, wrote the registry's presence `crashed`, and took no Hephaestus lock, bound no port and started no Talos. | Read the crash log with `crash-log`, then run `start` yourself. | [cli.md](../cli.md#hephaestus) |
| `This board has no crash log` | `no-crash-log` | `crash-log` found no crash log on the board, or none of the number it was given (` <n>; ` and the advice to ask for the newest). It wrote nothing. | Run `crash-log` with no number for the newest, or `status` to see whether the forge is off after a crash. | [cli.md](../cli.md#after-a-crash) |

</details>

### Machine limit

Words here: [Hephaestus](../glossary.md#hephaestus), [job](../glossary.md#job).

<details open>
<summary>5 sentences</summary>

| Printed words | Code | Cause | What to do | Home |
| --- | --- | --- | --- | --- |
| `CPUs this machine has, so nothing was written` | `machine-agent-limit-above-cpus` | `machine limit <n>` or `machine-agent-limit-set` with a limit above the CPU count the runtime reports. | Set a limit from 1 to the CPU count. | [cli.md](../cli.md#concurrency-and-gates) |
| `is not a whole number of at least 1, so nothing was written` | `machine-agent-limit-not-whole` | `machine-agent-limit-set` with a limit that is not a whole number of at least 1. | Send a whole number. | [hephaestus-api.md](hephaestus-api.md#commands) |
| `This machine's config <path> was not written over` | `machine-config-unwritable` | `machine agent <path>` or `machine-agent-program-set` on a `<monitor>/config.json` that is newer than this program reads, or malformed. | Update this program, or repair the file. | [cli.md](../cli.md#concurrency-and-gates) |
| `newer than this program knows, so it was not written over` | `machine-limits-newer-version` | `<monitor>/machine-limits.json` holds a newer version. | Update this program. | [cli.md](../cli.md#concurrency-and-gates) |
| `is not a whole number of agents from 1 to` | `concurrency-limit-out-of-range` | `concurrency-set` posted to the API, or relayed, with a limit outside 1 to 10. The `concurrency` verb refuses the same value with its own words. | Send a whole number from 1 to 10. | [hephaestus-api.md](hephaestus-api.md#control-contract-3) |

</details>

### Hatch and roles

Words here: [Hatch](../glossary.md#hatch), [Bouncer](../glossary.md#bouncer), [role](../glossary.md#role),
[Assistant](../glossary.md#assistant), [product owner](../glossary.md#product-owner), [finding](../glossary.md#finding),
[draft ticket](../glossary.md#draft-ticket), [incident](../glossary.md#incident), [builder](../glossary.md#builder),
[reviewer](../glossary.md#reviewer), [Handoff](../glossary.md#handoff).

<details open>
<summary>12 sentences</summary>

| Printed words | Code | Cause | What to do | Home |
| --- | --- | --- | --- | --- |
| `this job's role may not run it` | `command-not-allowed-for-role` | The Bouncer has no row for this command and role. | An agent stops and reports it. User runs it from a terminal. | |
| `a worker files only a low finding` | `worker-filing-flag` | A worker's filing with flags a finding may not take. | A worker files with `--priority low` and the allowed flags; Hephaestus adds the finder dependency and the track. | |
| `this job has already filed as many findings as one job may` | `worker-filing-limit` | `WORKER_FILINGS_PER_JOB` (10) reached. | Put the rest in the Handoff. | |
| `it changes only a draft ticket this job filed` | `not-own-draft` | A product owner reached for a ticket it did not file, or one past `draft`. | Touch only its own draft tickets. | |
| `this job is the agent of no open pipeline setup record` | `job-serves-no-setup` | A pipeline agent relayed a setup move while no open record names its job as the agent. | Nothing to do from the job: the record was started over or applied. | |
| `only User sets the tools agents run` | `tools-set-by-user-only` | Raised by nothing: the tools are board settings, which no proposal of the pipeline agent edits. The reason stays until the retired refusals go. | Nothing to do from the job: forge finds each program the pipeline runs by itself, and User keeps the list. | [cli.md](../cli.md#the-pipeline-agents-verbs) |
| `it is legal only as a move the named delivered incident allows` | `incident-move-not-allowed` | The incident was not delivered to this Assistant, or does not allow the move. A terminal move under `--incident` prints it too, and so do `incident answer`, `incident note` and `incident escalate` on a kind that does not list them, with no `--incident` flag involved. Some listed moves cannot succeed. | Use a move the incident allows. | |
| `a request may not name a job, a role or an admission` | `hatch-identity-mismatch` | A pipeline agent's request names a `setupId`; Hephaestus stamps the record the agent serves. A `jobId`, `role` or `admission` never gets here: the Hatch format check below catches these fields first. | Send the verb with no setup id under the job. | |
| `names a job or role of its own` | `hatch-identity-mismatch` | A request carries `jobId`, `role` or `admission`, or a body id unlike its file name. The Assistant's job-targeting moves fall here. | The verb cannot be sent from a session. An Assistant settles the incident by another allowed move such as `ticket park <id> --incident <I> -- <reason>`, or leaves it for its default move; User can run the job move at a terminal with `--incident <I>`. A builder or reviewer reports it in the Handoff. | |
| `cannot run under job <job>: it is neither read-only nor` | `verb-not-relayable` | The verb has no control command and is not read-only. | Do it outside the job, or leave it for User. | |
| `The relayed request <request> is not a request Hephaestus reads` | `malformed-hatch-request` | The request file does not parse, or lacks a numeric format version, a request id or a command kind, or its body field is unusable. A request naming another numeric version is not refused: it waits for a Hephaestus that reads it, and the verb prints `queued`. | Send it through the verb, never by hand. | |
| `cannot be read, so whether the request was applied is unknown` | `malformed-hatch-reply` | The reply file is broken. **Exit 2.** The request may have been applied. | Run `status`, then decide. | |

</details>

### Install and version

<details open>
<summary>5 sentences</summary>

| Printed words | Code | Cause | What to do | Home |
| --- | --- | --- | --- | --- |
| `from an older forge` | `install-version-mismatch` `older` | The installed files are older. | Run `update`. | |
| `from a newer forge` | `install-version-mismatch` `newer` | The installed files are newer. `init` and `update` refuse too. | Update the program, then run `update`. | |
| `carry no install version` | `install-version-mismatch` `unversioned` | `version.json` is missing beside installed files. | Run `update`. | |
| `gives no install version` | `install-version-mismatch` `unreadable` | `version.json` does not parse or holds no whole number. | Run `update`. | |
| `is a directory where forge keeps its install version file` | `install-version-mismatch` `manifest-is-a-directory` | A directory sits at the path. `init` and `update` refuse too. | Remove it, then run `update`. | |

</details>

### Tracker, lock and journal

Words here: [tracker](../glossary.md#tracker), [lock hold](../glossary.md#lock-hold),
[hold journal](../glossary.md#hold-journal). Recipe: [Lock refusals](../operations/runbook.md#lock-refusals).

<details open>
<summary>11 sentences</summary>

| Printed words | Code | Cause | What to do | Home |
| --- | --- | --- | --- | --- |
| `job(s) on it, which run under its current branch names` | `namespace-board-has-jobs` | `namespace <name>` while a job other than the Assistant or the product owner is on the board. | Let the jobs end first. | [cli.md](../cli.md#the-boards-lifetime) |
| `git did not list the branches` | `namespace-branch-list-failed` | `namespace <name>`, and git refused `for-each-ref`. The sentence ends with git's reason. | Fix what git names. | [cli.md](../cli.md#the-boards-lifetime) |
| `leaves git no room for branches named` | `namespace-not-free` | `namespace <name>` while a branch is named as the namespace's folder would be. | Rename that branch, or choose another name. | [cli.md](../cli.md#the-boards-lifetime) |
| `already holds the branches <branches>, so it is another board's` | `namespace-not-free` | `namespace <name>` naming a namespace whose branches exist. | Choose another name. | [cli.md](../cli.md#the-boards-lifetime) |
| `are under its current names; land or remove them first` | `namespace-not-free` | `namespace <name>` while the board's branches stand under its current names. | Land or remove them first. | [cli.md](../cli.md#the-boards-lifetime) |
| `tracker was found in <directory> or any directory above it` | `no-tracker-found` | No tracker up the tree. | Run `init` in the repository. | |
| `which FORGE_ROOT names` | `no-tracker-at-override` | The variable names a directory with no tracker. | Run `init` there, or unset it. | |
| `is holding <path> and did not release it` | `tracker-lock-held` | The lock stayed held through `LIMITS.LOCK_RETRY_COUNT` tries. **Exit 2.** | If nothing runs, remove that path and retry. | |
| `command's process as gone and took <path> over` | `lock-taken-over` | Another command misjudged this one's process as gone. **Exit 2.** | Run it again. The next command finishes what was committed. | |
| `holds an unfinished write that cannot be read` | `malformed-hold-journal` | `hold-journal.json` is broken. **Exit 2.** | Repair it, or remove it and leave that write unfinished. | |
| `could not be removed` | `hold-journal-unremovable` | The write finished, but something holds `hold-journal.json`. **Exit 2.** | Close what holds it and run a command; that command finishes it. | |

</details>

### Stored files

<details open>
<summary>5 sentences</summary>

| Printed words | Code | Cause | What to do | Home |
| --- | --- | --- | --- | --- |
| `cannot be read: it is not there` | `unreadable-tracker` `absent` | `progress.json` went between discovery and the read. **Exit 2.** | Run again. Without the file the next run finds no tracker. | |
| `cannot be read: <reason>` | `unreadable-tracker` `progress-file` | `progress.json` is malformed, or of an older format. **Exit 2.** | Repair it. The reason may carry `OLDER_FORMAT_ADVICE`. | |
| `The log cannot be read:` | `unreadable-tracker` `log-file` | `log.jsonl` has a bad line. **Exit 2.** | Repair the line it names. | |
| `Ticket file ignored:` | `malformed-ticket-file` | A command named a ticket whose file does not parse. **Exit 2.** | Repair the line it names. | [cli.md](../cli.md) |
| `already exists but cannot be read as <an epic or a draft>` | `unreadable-file-in-the-way` | A malformed file sits at the path the record would take. | Repair or delete it. | |

</details>

### Refusals with no code

These sentences come from `cli/` as text and carry no code.

<details open>
<summary>8 entries</summary>

| Printed words | Exit | Cause | What to do |
| --- | --- | --- | --- |
| `A tracker already governs this directory` | 1 | `init` below another tracker's root. | Run `update` at the root it names. |
| `is inside a bare git repository` | 1 | `init` in a bare repository. | Run in a checkout, or pass `--root`. |
| `would create the tracker in` | 1 | `FORGE_ROOT` names another directory. | Unset it, or pass that directory as `--root`. |
| `The skill folder <path> could not be read` | 2 | The program checkout lacks a skill folder. | Reinstall or restore the program checkout. |
| `No text was generated for the installed file` | 2 | The install table and the program checkout disagree. Three more sentences share this cause: `An installed part lists no file.`, `No files were read for the installed skill`, `The install lists no briefs.` | Reinstall or restore the program checkout. |
| `There is no job <job>.` | 1 | `job show` or `job attach`, with a usage line. | Run `jobs`. |
| `clear needs --yes when standard input is not a terminal` | 1 | `clear` with nobody to confirm. | Pass `--yes`, knowing what `clear` removes. |
| `- reads standard input, and standard input is a terminal` | 1 | `--body-file -`, `--request-file -` or `--file -` typed with nothing piped in. | Pipe the text in, or name a file. |

</details>

## What is not here

| Refused by | Where |
| --- | --- |
| [Customs](../glossary.md#customs): a report refused, routed to a resume or an incident, `main-not-merged-in` among them (a track-merge ticket's build whose HEAD lacks the main tip its [line merge](../glossary.md#line-merge) recorded), `board-document-changed` (a branch that changes a path under the tracker's `forge/`, which forge alone writes), `expected-artifact-missing` (V21: a run that ends with an entry of its step's Delivers short of its files, or with a matching file too large to store), and `gate-unclaimed` (V15: a gate of the next gate step that the report neither claims on HEAD nor names as not run in `gatesNotRun`) | `src/services/lifecycle/Customs.ts`, `src/services/lifecycle/CustomsHistoryChecks.ts`, `src/services/lifecycle/CustomsBoardDocumentsCheck.ts`, `src/services/lifecycle/CustomsDeliveriesCheck.ts`, `src/services/lifecycle/CustomsReportChecks.ts` |
| The Airlock's `merge-refused` causes, `merge-behind-track` among them (a merge-to-main ticket's branch lacks its track's tip) | `src/services/hephaestus/constants/AirlockCauses.ts` |
| Landing: `target-moved`, `dirty-checkout`, `acceptance-waived` and the rest, with the action each leads to | `src/services/hephaestus/AirlockLandings.ts` |
| The Hatch ladder: which check refuses a relayed command, in order | `src/services/control/Bouncer.ts` |
| HTTP guards: `forbidden`, `unauthorized`, `not-ready`, `not-found` | [Hephaestus API](hephaestus-api.md) |
| Argument errors: a missing id, an unknown option, an unknown command | `cli/`. Each prints its own remedy, most with a `Usage:` line, at exit 1. |

## Sentences that mislead

These rows print as listed above, and the sentence is not the whole truth.

| Code | What the sentence implies | What holds |
| --- | --- | --- |
| `tokens-without-a-row`, `lowering-a-ticket-that-is-not-committed` | A low ticket has no row until it is started. | `ticket ready` gives a row at any priority. |
| `worktree-repair-failed`, `worktree-has-uncommitted-work` | Nothing was written at all. | Only the tracker is untouched. See [When something was written](#when-something-was-written). |
| `job-finished` from `intake close` or `job message` | The job has ended. | It is `stopping`: it is ending, and takes no close or message. |
| `restart-failed` at step `serve` of code `unknown` | No Hephaestus is on the board. | No successor served within the wait of `update` or `restart`; a slow one may still serve. `status` shows which. |
| `incident-move-not-allowed`, `worker-filing-flag` from a terminal or the API | A relay through Hephaestus. | The same rule ran directly in this command, and no Hephaestus was involved. |
| `hatch-identity-mismatch` on an Assistant's `job message` or `job fresh` | The session forged an identity. | The Assistant used a move its incident allows; the format check refuses any `jobId`. |

## Coverage

At commit e408bd50 a one-off script, not kept in the repository, matched every `case` in
`src/adapters/utils/OperationRefusalWordingUtil.ts`, every `reason` in `src/domain/tracker-model/BoardRefusal.ts` and every
key of `RoleCommandRefusalReason` to a `Code` cell here, and every code here to the source. No spec keeps this page in
step; rerun the comparison after changing a wording.
The counts below were taken again by hand when the agents of any file of a ticket got their moves: the code's from the
types, the page's from its tables. The comparison of each code to a row has not run since e408bd50.

| Measure | Count |
| --- | --- |
| `reason` values in `BoardRefusalDetail` | 230 |
| `case` labels in the wording util: Board reasons, detail kinds, install mismatches | 324 (230, 89, 5) |
| `RoleCommandRefusalReason` values | 9 |
| Sentences with a code, in the families above | 323 |
| Of those, marked "Never printed" | 24 |
| Sentences with no code, under [Refusals with no code](#refusals-with-no-code) | 8 |

`board-refusal` is the wrapper around every Board reason, so it has no row of its own. `role-command-refused` has one
row per reason.

## In the code

| Concept | Path | Symbol | Spec that holds it |
| --- | --- | --- | --- |
| The refusal and its status | `src/shared/OperationRefusal.ts` | `OperationRefusal`, `OperationRefusalDetail` | `src/shared/OperationRefusal.spec.ts` |
| A Board rule's refusal | `src/domain/tracker-model/BoardRefusal.ts` | `BoardRefusalDetail` | `src/domain/tracker-model/BoardRefusal.spec.ts` |
| All wording | `src/adapters/utils/OperationRefusalWordingUtil.ts` | `messageOf`, `boardRefusalMessageOf` | `src/adapters/utils/OperationRefusalWordingUtil.spec.ts` |
| The API sentence | `src/adapters/utils/OperationRefusalWordingUtil.ts` | `apiMessageOf` | `src/adapters/utils/OperationRefusalWordingUtil.apiChannel.spec.ts` |
| Exit codes | `cli/Main.ts` | `runCommandLine` | `cli/Main.spec.ts` |
| The API's answer | `cli/hephaestus/routes/CommandRoute.ts` | `answerControlCommand` | `cli/hephaestus/routes/CommandRoute.spec.ts` |
| A relayed refusal | `src/services/hephaestus/HatchInbox.ts`, `cli/HatchUnderJob.ts` | `replyOf`, `hatchWhenUnderJob` | `cli/HatchUnderJob.spec.ts` |
| Role reasons | `src/shared/@types/RoleCommandRefusalReason.ts`, `src/services/control/Bouncer.ts` | `verdictOf` | `src/services/control/Bouncer.spec.ts` |
| Older files | `src/adapters/constants/OlderFormatAdvice.ts` | `OLDER_FORMAT_ADVICE` | `cli/OlderTrackerRefusal.spec.ts` |
