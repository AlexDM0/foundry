/**
 * The whole command reference, which `cli/HelpText.spec.ts` holds against `COMMAND_NAMES` and the skills under `skills/`.
 * The layout is load-bearing: an entry begins at column 2 and every continuation line is indented past it.
 */
import type { ShellLineGrammar }   from '../src/lib/shell-line/ShellLine.ts';
import { BOARD_CONSTITUTION_PATH } from '../src/shared/constants/BoardDocuments.ts';
import { PRODUCT_NAMES }           from '../src/shared/constants/ProductNames.ts';
import { ROOT_OVERRIDE_VARIABLE }  from '../src/shared/constants/RootOverrideVariable.ts';
import { LINE_GRAMMAR_WORDING }    from './LineGrammarWording.ts';

/** `lineGrammar` is the shell line port's, so `gate add` names the grammar a line runs in on this machine. */
export function helpText(lineGrammar: ShellLineGrammar): string {
  return `${PRODUCT_NAMES.PROGRAM} — tasks, tickets and a Gantt dashboard for one repository

Usage: ${PRODUCT_NAMES.PROGRAM} <command> [options]

The tracker lives in \`${PRODUCT_NAMES.DATA_FOLDER}/\` at the repository root and is shared by every worktree of
it. Every mutating command takes the lock and writes the progress file atomically; the live
Hephaestus serves the board over its API. \`<when>\` is an ISO 8601 timestamp, \`now\`,
or an offset from now: \`-5m\`, \`-2h\`, \`-1d\`, \`+30m\`. \`<n>\` on --tokens is a whole number or a
decimal with a \`k\`/\`m\`/\`b\` suffix: \`12000\`, \`12k\`, \`12.3k\`, \`1.2m\`, \`1.20b\`.

\`--help\` works after a command word as well as on its own, and \`-h\` on its own or straight after
the command word; a \`-h\` further on is refused at exit 1, since it may be text (put text behind a
bare \`--\`). An option taking a value, given twice, is refused at exit 1.
${ROOT_OVERRIDE_VARIABLE} names the repository to use instead of walking up from the current directory. --json, accepted by every
command but hook and help, prints one JSON document on standard output
in place of the human output. The answers of start, stop, init, update, version and
machine carry \`answerVersion\` 3, and under --json their refusal is the document
{answerVersion, refusal, text} at exit 1: the refusal's code and the sentence printed on
standard error.

\`status\`, \`ticket add\`, every ticket or task move (\`task add --start\` among them), \`ticket
depends\`, \`priority\`, \`agent\`, \`hold\` and \`unhold\` end their
output with one line read from the board after the change: \`Next: 1 of 2 slots free; ready: #003, #005\`, \`Next: no slot
free (2 agents in flight); ready: #003\` or \`Next: 2 of 2 slots free; nothing ready\` — at most five
ready ids, then \`and N more\`; a held ready ticket is left out and named apart, \`; held: #002\` —
followed, while Hephaestus is paused, by \`; hephaestus paused: wait for the user's go\`. --json output
never carries it.

  init                        Create the tracker here: \`${PRODUCT_NAMES.DATA_FOLDER}/\` with an empty progress
      [--project <name>]      file and log and a \`tickets/\` folder, and \`.gitignore\` entries for it
      [--root <path>]         and for \`${PRODUCT_NAMES.WORKTREES_FOLDER}/\`, before any worktree can exist. Beside the
      [--namespace <name>]    tracker go \`session-instructions.md\` (written first, its presence marking
      [--no-hooks] [--json]   the install), \`reference.md\` (the ticket format, the moves and the exit
                              codes) and \`assistant-brief.md\`, the role prompt Hephaestus fills for
                              its Assistant; \`hook session-start\` goes into the agent's
                              session-start entry, in the settings the agent adapter writes, and two
                              skills into the folder the agent loads instruction bundles from:
                              ${PRODUCT_NAMES.PRODUCT_OWNER_SKILL}, which a session asked to file a ticket loads, and
                              ${PRODUCT_NAMES.PIPELINE_SETUP_SKILL}, which the pipeline agent runs as its first line. It
                              never writes the agent's instruction file. Refused when an
                              ancestor already holds a tracker, when a tracker the repository's
                              tracker list names sits above or below the directory, when --root is not
                              an existing directory, and inside a bare repository, which has no
                              working tree to track. Re-running only refreshes what \`update\`
                              refreshes, and \`update\` is the command to reach for there. --project
                              names the project shown on the page, and --no-hooks touches no settings
                              file. Without --root it tracks the root of the repository's main
                              checkout and, run from elsewhere, says it chose that; --root tracks that
                              directory instead. A tracker in a folder of its repository needs
                              --namespace, which sets its branch namespace as \`namespace\` does and
                              is refused when another tracker of the repository lists it or a branch
                              leaves it no room; such a tracker, and any with a namespace, is written
                              into the repository's tracker list in the git directory, so a later
                              \`init\` above or below it is refused. --json prints
                              {answerVersion, outcome, trackerId, project, root}, the outcome
                              \`created\` or, for a tracker that was there, \`refreshed\`.

  update [--no-hooks] [--json]
                              Refresh what the tool wrote into a repository it already tracks: the
                              three files beside the tracker, guidance shipped with the tool rather
                              than files a project edits, the session-start entry, the two skills and
                              the worktrees folder's \`.gitignore\` entry. The tracker itself is left
                              alone: a tracker an earlier ${PRODUCT_NAMES.PROGRAM} wrote in a format this one no
                              longer reads is refused at exit 2 by every command that reads it,
                              saying to run \`update\` with a release that still reads it. It creates
                              no tracker, so it takes no --project and no --root, and it is refused
                              with exit 1 where there is none — \`${PRODUCT_NAMES.PROGRAM} init\` makes one.
                              Each line says whether that file changed, so a session that read the
                              instructions at its start learns that its copy is now stale.
                              --json prints {answerVersion, outcome, installVersion, restart,
                              restartStep}, restart \`done\`, \`not-needed\`, or \`failed\` with
                              restartStep restart-not-taken when the live Hephaestus did not take
                              the restart; a refused restart is the refusal restart-failed, whose
                              answer adds restart \`failed\` and its restartStep.
                              Every command but init, update, help, status, version, stop,
                              talos-restart and machine refuses, with exit 1, while the
                              files installed here are of another install version than this
                              ${PRODUCT_NAMES.PROGRAM} (the hooks run regardless);
                              update rewrites them, and it and \`init\` refuse files a newer
                              ${PRODUCT_NAMES.PROGRAM} installed.

  status [--json] [--full]    First Hephaestus: the Hephaestus lock, the URL, the runtime state, paused or
                              not, and the code version on disk against the live Hephaestus's, with
                              presence: down, it says when it stays down after a crash and names
                              the crash log; live, the last start's kind, the heartbeat, the
                              supervision and the abandoned passes. Then the board:
                              the project, the counts, the rows that are not delivered or
                              abandoned, and the last five log entries newest first. --json prints the
                              same working view for an agent: the unsettled rows and tickets, the
                              last 10 log entries and counts of what was left out. --full lists
                              everything, and with --json prints the whole progress file plus
                              every ticket's frontmatter. Both --json documents carry
                              \`concurrency\`: the limit, the agents in flight, the free slots and
                              the ids of the ready tickets — committed, every dependency settled —
                              high priority first, then normal, then low, each in the order they
                              were readied, then lowest id first. Priority only orders them: it
                              never keeps a ticket from being ready. Beside it, \`readyTickets\` lists the same
                              tickets in the same order as {id, priority, model, effort}, the
                              defaults resolved, plus an optional track and held: true on a held
                              one, so a reader derives none of them itself.
                              Both carry \`epics\`, every epic with its roll-up as \`epic list
                              --json\` prints it, and each ticket's \`epics\`, empty when it has none,
                              and \`hephaestus\`, Hephaestus's facts with {presence}. Read-only, no lock.
      [--tickets-only]        --tickets-only leaves out the free-standing task rows, those that are
                              no ticket's own row and no review bar; tickets and the log stay.
                              The token total is also given per owner, grouped case-insensitively
                              on the trimmed owner under its most common spelling, rows without an
                              owner apart; --json carries it as \`tokensByOwner\`, and then
                              \`ticketCountByStatus\`, every ticket counted per status.
                              With Hephaestus down after a crash, one line on standard error
                              says to read crash-log and to start it again; the JSON is unchanged.

  task add "<name>"           Add a Gantt row. --start marks it in-progress at --at (default
      [--owner <who>]         now), --ticket links it to a ticket that has no row of its own, --note
      [--note <text>]         is the detail shown beside the bar, and --tokens records what the work
      [--ticket <id>]         cost. --force moves --ticket's link off the row that holds it.
      [--review-of <id>]      --review-of marks the row as a review pass of that ticket: the page
      [--start]               draws it directly above the ticket's own row, latest round first. A
      [--tokens <n>]          ticket that does not exist is refused at exit 1.
      [--at <when>] [--force]

  task start|pause|finish|approve|rereview|deliver <id> [--owner <who>] [--note <text>]
      [--tokens <n>] [--at <when>] [--force]
                              Move one row and stamp it: \`start\` sets its start and resumes a
                              paused row, \`pause\` records that the work is waiting without closing
                              the bar, \`finish\` and \`approve\` set its end, \`rereview\` sends a row
                              whose review found too much into its next review pass — round 2, then
                              3 — without reopening the bar, and \`deliver\` records that the work
                              reached its destination. A stamp already recorded is kept, so --at
                              backfills a row nobody registered at the time. A row a ticket owns is
                              refused, except a pause and its resume, naming the \`ticket\` verb that
                              moves both; --force moves only the row.

  task update <id>            Change a row without moving its clock: --name, --owner, --note,
      [--name <text>]         --tokens, or --status for a correction the transitions cannot
      [--owner <who>]         express. At least one of them is required, and --status on a row a
      [--note <text>]         ticket owns is refused unless --force, except a pause and its resume.
      [--status <status>]
      [--tokens <n>] [--force]

  task remove <id>            Delete a row. A ticket pointing at it is unlinked rather than
                              deleted. The id is never given to another row.

  log "<text>" [--at <when>]  Append one line to the log. --at backfills it.

  hook session-start          Print \`session-instructions.md\` for the session the agent is
                              starting: \`init\` and \`update\` wire it as the agent's session-start
                              entry, in the settings the agent adapter writes, which a job's
                              sessions never load. It prints nothing under a job or where no
                              tracker governs (the root of a repository whose trackers sit in
                              folders of it), skips the install version check, and exits 0 whatever
                              happens, printing nothing on failure.

  hook bash-domains           Keep a job's network inside its ticket's \`network\` line: the
      --allow <domains>       network guard a Hephaestus renders into a job's launch, run before each
                              shell command and web fetch. It denies, through the line it prints on
                              standard output, a shell command that asks for a domain, or a web
                              fetch whose URL host names a domain, outside the comma-separated list
                              (\`*.example.com\` admits its subdomains). Any other call passes
                              silently and is granted nothing; a tool it does not know is denied.
                              It skips the install-version check, runs under a job, and exits 0
                              whatever happens, answering deny on any failure.

  usage [--since <when>]      What this project's subagents cost, read out of the transcripts the
      [--transcripts <folder>]
      [--json]                agent wrote for them, a workflow's agents included: one row per
                              agent, oldest
                              first, with its start, its API calls, its end context, its input and
                              output, its browser calls, the characters the harness injected into
                              it and the first line of its brief; then the cohort summary — median
                              calls and end context, mean input and output, and the mean of each
                              figure below. Three of the columns are there to catch a brief being
                              breached: "over 200k" is the share of an agent's input that was sent
                              at a context past 200,000 tokens, "bash edits" counts the edits it
                              made through a shell command instead of the editing tools, and
                              "checks" counts the full test, type-check and lint runs it made per
                              edit instead of per batch. --since splits the cohort on an
                              instant and summarises both sides, which is how a change in the way
                              agents are briefed is measured. --transcripts reads a folder other
                              than the one this repository's path resolves to. It writes nothing,
                              takes no lock and regenerates no page, and a repository with no
                              transcripts is one sentence at exit 0.

  review-stats [--json]       What the recorded reviews catch, miss and cost: every ticket with a
                              review-recorded line, summed over all of them and split by ticket
                              type, by the builder's change size (insertions plus deletions its
                              first recorded pass measured: up to 50, 200, 750, or above) and by
                              its resolved model and effort. Per group: tickets, passes, rounds per
                              ticket, verdicts, findings by class and severity, serious findings
                              (would-ship-a-bug or acceptance-fails) per ticket, review and builder
                              tokens per ticket, review tokens per serious finding, escaped bugs
                              (bugs whose introducedBy names the ticket) per delivered ticket split
                              by whether its last pass had a serious finding, tickets filed from
                              its reviews (foundInReview), and fix and rebase lines per ticket;
                              docs/cli.md defines
                              each. Tickets with no recorded review are counted on one line. It
                              takes no lock and writes and renders nothing, as \`status\` does.

  ticket add "<title>"        File a ticket: its state in the board store, with
      --type ticket|bug|research
      [--priority low|normal|high]
      [--size XS|S|M|L|XL|XXL]
      [--model <m>]
      [--effort <e>]
      [--track <key>]         its fields, as a draft ticket with no Gantt row until
      [--new-track <key>]     \`ticket ready\` readies it. Its request, what the filer wrote,
      [--track-title "<title>"]
      [--track-kind normal|proto]
      [--track-reason <text>]
      [--depends-on <ids>]    comes from the template, from --body, or from --body-file (\`-\`
      [--epic <keys>]         reads standard input); an empty body falls back to the template, and
      [--network <domains>]
      [--introduced-by <id>]  the request is kept byte for byte and changed only by
      [--found-in-review <id>]
      [--body <markdown>]     \`ticket edit\`, while it is a draft. --depends-on files it already waiting
      [--body-file <path|->]  on other tickets (\`3,4\`), as \`ticket depends\` does; --epic files it
      [--at <when>]           in existing epics (\`checkout-redesign,loyalty-programme\`, the first
                              its primary one), as \`ticket epic\` does. --introduced-by names the
                              delivered ticket whose change introduced a bug, as
                              \`ticket introduced-by\` does; --found-in-review names the ticket
                              whose review found this one, a ticket that must exist. --network
                              sets its network line, as \`ticket network\` does. --track files it
                              on an existing track, its primary epic;
                              --new-track proposes a new track with --track-title, --track-kind
                              (normal, the default, or proto) and a one-sentence --track-reason,
                              made only when the ticket is readied, as \`ticket track --new\` does.
                              A worker's relayed low finding waits on the worker's ticket and joins
                              its track when every finder is on that one track and it is not
                              merging to main, and is submitted at once, as \`ticket submit\` does. --priority
                              defaults to normal and only orders the ready tickets, low last.
                              --model (haiku, sonnet, opus, fable)
                              and --effort (low, medium, high, xhigh, max) name what the agents
                              building and reviewing it run on; left off, they are opus and
                              medium. --size, in capitals, is the expected change in code lines
                              (XS ≤ 20, S ≤ 100, M ≤ 300, L ≤ 750, XL ≤ 1500, XXL beyond); left
                              off, the ticket has no size. Anything else is refused at exit 1, and
                              so are --body and --body-file together.

  ticket list [--status <s>]  The tickets with their status, priority, type and row id, and the
                              model and effort after the title where the ticket names them. --status
      [--priority <p>]        and --priority narrow the listing. --json carries no bodies; use
      [--json]                \`ticket show\` for one ticket's prose.

  ticket show <id> [--json]   One ticket: its state, its priority, its model and effort where it
                              names them, the moves by hand the Board takes now with their
                              commands, and its request, what the filer wrote (--json: the key
                              request). A ticket changes only through its verbs: \`ticket edit\`
                              for its title and request, \`artifact edit\` for one of its files.

  ticket edit <id>            Rename a ticket with --title, or replace its request, what the filer
      [--title "<title>"]     wrote, with --request or --request-file (\`-\` reads standard
      [--request <markdown>]  input); a title and a request change go in one write. The text is
      [--request-file <path|->]
      [--at <when>] [--json]  written in the line ending the request already uses. A new title
                              renames the ticket's own row and a first request line still reading
                              as generated, never a review row, and is logged; a request change is
                              not, and \`updated\` is not stamped. Nothing to change writes nothing
                              and exits 0; an empty request or title, none of --title, --request
                              and --request-file, or both request options are refused at exit 1.
                              Only a draft or a ticket ready for review is edited: a committed
                              ticket's content is fixed, so from committed onward the edit is
                              refused at exit 1 and nothing is written; \`ticket unready\` puts a
                              committed ticket back into draft.

  artifact edit <ticket> <file name> (--file <path|-> | --text <text>) [--json]
                              Store User's new text of one of a ticket's files as its next version,
                              stamped as User's at the step that delivers it: from --file (\`-\`
                              reads standard input) or --text. Only a file at its step changes:
                              before or past it, the edit is refused artifact-not-at-its-step at
                              exit 1, and so is a file the ticket's pipeline names nowhere; a
                              ticket whose record cannot be used is refused ticket-record-unusable.
                              The text of the current version stores nothing and exits 0. Never
                              relayed from a job.

  artifact hand-over          Run only by a builder or reviewer session under its job: hand over
                              every file its job folder holds, the folder its first message names.
                              Hephaestus reads and hashes the folder, stores each file that matches
                              the step's Delivers as a new version, withdraws a file the step
                              delivered before and no longer hands over, and leaves a file that
                              matches nothing as a working file. The answer names what is stored,
                              missing, empty, too large (over 64 MiB) or ignored, so the session can
                              still repair it; when the run ends, an expected file still missing or
                              too large fails the pass. Outside a job it is refused
                              hand-over-without-job.

  ticket agent <id> [--model <m>] [--effort <e>] [--at <when>]
                              Change the model or the effort a ticket's agents run on, or both,
                              with one log line. Refused at exit 1 on a delivered or abandoned
                              ticket, with neither option, with a value outside the lists under
                              \`ticket add\`, and when nothing would change.

  ticket hold <id> [--reason <text>] [--at <when>]
                              Pause a ticket between steps without stopping the run:
                              Hephaestus starts no builder or reviewer for it while it is held, and
                              a claim refuses it. One log line; \`status --json\` lists it in
                              \`heldTicketIds\`. An agent already running is never interrupted, so
                              a hold set after a builder's final status read is too late for the
                              reviewer it starts. Refused at exit 1 on a delivered or abandoned
                              ticket and on one already held.

  ticket unhold <id> [--at <when>]
                              Lift the hold, with one log line: the step it held starts at
                              Hephaestus's next pass. On a ticket in progress whose row is paused, a
                              last line says to resume it with \`task start <row>\`, since
                              Hephaestus never takes a paused row over. Refused at exit 1 on a
                              delivered or abandoned ticket and on one not held.

  ticket priority <id> low|normal|high [--at <when>]
                              Change a ticket's priority, with one log line. Lowering to low is
                              refused unless the ticket is a draft ticket or committed, and keeps
                              its row: priority only orders the ready tickets. A draft ticket has
                              none at any priority; raising a low ticket that has no row gives it
                              one at once. A low ticket with no row gets
                              its row when its build starts, and keeps
                              it; abandoning a low ticket that has none creates none.

  ticket size <id> XS|S|M|L|XL|XXL [--at <when>]
                              Change a ticket's size, in any status, with one log line. Refused at
                              exit 1 on a value outside the list under \`ticket add\` and when
                              nothing would change.

  ticket network <id> <domain>... | --clear [--at <when>] [--json]
                              Set the public domains a ticket's agents may reach, comma or space
                              separated and stored lower case as \`network\`; --clear removes the
                              line. One log line. Refused at exit 1, writing nothing, unless the
                              ticket is a draft ticket or committed, on a loopback name, a .local
                              name or a loopback or private IP address (network-domain-not-public),
                              and when nothing would change.

  ticket track <id> [<id>...] --main-line | --on <key> | --new <key> --title "<title>"
      [--kind normal|proto] [--reason <text>] [--at <when>] [--json]
                              Set where tickets no agent has picked up land: --main-line takes
                              them off their track, --on puts them on an existing track, its epic
                              first, and --new proposes a new track, made when each is readied.
                              All or nothing, with the log lines of each. Refused at exit 1,
                              writing nothing, on a started ticket, a track-merge ticket, a track
                              merging to main, and a key that is no track for --on or one already
                              a track for --new.

  ticket ready <id> [<id>...] [--at <when>] [--json]
                              Ready draft tickets to build, all or nothing: each becomes committed
                              with a committed row at any priority, one log line each. Refused at
                              exit 1 with nothing written when a ticket named is not a draft
                              ticket, or is incomplete: \`acceptance-unnumbered\` with no numbered
                              Acceptance item, \`brief-missing\` with no \`## Brief\` holding a
                              non-blank line, each ticket named. A ticket with a spec and a plan
                              is judged by them: \`acceptance-unnumbered\` read from the spec,
                              then \`spec-unapproved\` or \`plan-unapproved\`, and no
                              \`brief-missing\`. \`ticket add\` files every ticket
                              as a draft ticket, with no row; only \`ticket unready\` returns a
                              committed one there.
                              It also readies a ticket in ready-for-review; only User does that.
  ticket unready <id> [--at <when>] [--json]
                              Put a committed ticket back into draft to edit it there: its row and
                              its kept content go, everything else stays, one log line
                              (ticket-unreadied). It is committed again as any draft is, by
                              \`ticket ready\` or a filer's \`ticket submit\`. Refused at exit 1
                              with nothing written on a ticket that is not committed, and while
                              a job of the ticket is on the board: stop the job first.
  ticket submit <id> [<id>...] [--at <when>] [--json]
                              The filer's close of its draft tickets. With ticket review off, each
                              complete draft becomes committed with its row (ticket-committed); with
                              it on, each becomes ready-for-review with no row
                              (ticket-submitted-for-review) and waits for User's ticket ready.
                              An incomplete draft stays a draft and is named with its gaps.
                              Refused at exit 1 when a ticket named is not a draft ticket.
  ticket park <id> [--incident <I>] -- <reason> [--at <when>] [--json]
                              Hold the ticket parked:<incident kind> (parked:user with none) and
                              open a parked decision to User; under a question incident it stops
                              the waiting job (outcome stopped) and carries the agent's questions.

  ticket sign-off <id> [<file>...] [--code] | --all [--at <when>] [--json]
                              Sign off files, or the code, at the approval or the hook done by
                              User the ticket waits at, each at its current version (sign-off).
                              --all signs every file not yet signed off. The ticket goes on once
                              every file is signed off at its current version; a file changed
                              after its sign-off is asked again. Refused at exit 1 at a ticket
                              that waits at no approval and for a file the approval does not ask.

  ticket rerun-hook|move-past-hook|accept-red <id> <hook-id> --reason <text> [--at <when>] [--json]
                              Act on a hook a ticket waits on at its hook point. rerun-hook asks a
                              hook whose run could not run, or whose no halts for User, to run
                              again; move-past-hook passes the ticket past a hook that is due,
                              could not run or is done by User; accept-red lets the flow go on past
                              a hook's no. The log keeps who and why (hook-run-again-asked,
                              hook-moved-past, hook-red-accepted with the run whose no was
                              accepted). Refused at exit 1 without a reason and at a ticket that
                              does not wait on that hook.

  ticket move-past-approval <id> --reason <text> [--at <when>] [--json]
                              Move a ticket by hand past the approval it waits at: ticket review,
                              Approve the spec or the plan, Approve the code or a hook done by
                              User. The log keeps who and why (approval-moved-past, with the
                              branch's commit at Approve the code); at a spec or a plan the move
                              approves that document at its version.
                              A ticket moved past Approve the code merges in the order of its move,
                              taken at its branch's commit when the Airlock claims it, and its
                              code is never asked again. Refused at exit 1 without a reason, at a
                              ticket that waits at no approval, and while a bring-up works on the
                              branch.

  ticket abandon <id> [--branch <b>] [--commit <sha>]
      [--reason <text>] [--tokens <n>] [--at <when>]
  ticket reopen <id> [--branch <b>] [--reason <text>] [--tokens <n>]
      [--at <when>]
                              Move a ticket and its Gantt row together, stamping both: abandon
                              from anything not already delivered or abandoned, reopen from
                              anything but a draft ticket or committed. Hephaestus makes every other
                              lifecycle move. A draft ticket moves only through \`ticket ready\` or
                              \`abandon\`.
                              Moving a ticket to the status it already has is refused and logs
                              nothing — \`ticket rereview\` below is the one exception. Every
                              move out of in-review finishes and delivers the ticket's in-progress
                              review bar, with one log line each. A move to in-progress warns on
                              standard error, and still moves it, when the ticket is held.
                              \`abandon\` requires --reason; \`reopen\` clears the stamps and returns
                              the row to committed. --branch records where the work landed, and
                              --tokens what it cost; --tokens on a ticket with no row (a low one
                              never started) is refused at exit 1. An abandon's --commit goes in
                              the ticket's record; one the repository does not hold is refused at
                              exit 1 (commit-does-not-resolve).

  ticket deliver <id> --by-hand [--branch <b>] [--commit <sha>] [--at <when>]
                              Record as delivered a ticket finished and landed outside
                              Hephaestus, from any status but draft, in one hold: it merges, lands
                              and spawns nothing, and logs \`ticket-delivered\` with byHand true.
                              Refused at exit 1 while a Hephaestus's Hephaestus lock is live
                              (hephaestus-owns-the-lifecycle) and while a job of the ticket is live
                              (ticket-has-live-job).

  ticket rereview <id> --start-review [--owner <who>] [--note <text>] [--at <when>]
                              The next review round and the reviewer's in-progress bar
                              (\`Review <N> #<id> — <title>\`, its \`reviewOf\` the ticket, N the
                              round the log gives, this re-review counting one) in one lock hold,
                              closing any bar of the round before. A bundle's bar carries its claim's agent key while
                              other rows of the bundle still run.
                              --owner and --note name the bar, and are refused without the flag.

  ticket rereview <id>        Send a ticket already in review round again, for a fresh reviewer: the
      [--at <when>]           ticket stays in-review and only its \`updated\` moves, while its row
                              goes one review round up, from 2, and the log says which round it is.
                              It is the one verb that may be run on the status the ticket already
                              has, and it is refused from every other status. It takes no --tokens:
                              the row's figure is the builder's, and a review pass has its own row.

  ticket status <id> <status>
                              The same move, naming the target status directly: committed,
                              in-progress, in-review, reviewed, delivered or abandoned. It takes
                              reopen's options and is the documented way to make a move the verbs above refuse.

  ticket link <ticketId> <taskId> [--force]
                              Point a ticket at an existing row instead of the one it filed.
                              Refused when that row already belongs to another ticket, unless
                              --force, which unlinks it there first.

  ticket depends <id> [<id>...] | --add <ids> | --remove <ids> [--json]
                              Set the tickets this one waits on. Bare ids replace its list, and no
                              ids clears it; the output names every id that dropped, and says
                              which of those are still open, since the ticket may now start before
                              them. --add 3,4 appends to the list (an id already there is kept),
                              --remove 3,4 takes ids out; either beside bare ids is refused as
                              ambiguous, and so are the two together. --json carries the ticket
                              with \`added\` and \`dropped\`. Refused for a ticket that does not exist
                              and for a list that would make tickets wait on each other in a
                              circle. Until every one of them is reviewed or delivered, the
                              ticket's row, table entry and card read "waiting on #003", \`ticket list\`
                              says so too, and a move to in-progress warns on standard error but
                              still moves it.

  ticket epic <id> [<key>...] | --add <keys> | --remove <keys> [--at <when>] [--json]
                              Set the epics a ticket belongs to, the first its primary epic. Bare
                              keys replace its list, and no keys clears it; --add appends (a key
                              already there keeps its place), --remove takes keys out, and the two
                              are refused beside bare keys or together, as for \`ticket depends\`.
                              An epic that does not exist is refused at exit 1 with nothing
                              written. One log line; \`updated\` is not stamped. --json carries the
                              ticket with \`added\` and \`dropped\`. A track epic decides where the
                              ticket lands; every other epic only labels it.

  ticket introduced-by <id> [<cause id>] [--at <when>] [--json]
                              Name the delivered ticket whose change introduced a bug, stored as
                              its \`introducedBy\`; no cause, or an empty one, clears it. Refused at
                              exit 1 with nothing written when the ticket is not a bug, or the
                              cause does not exist, is the ticket itself or is not delivered. One
                              log line; \`updated\` is not stamped.

  epic add <key> "<title>"    Add an epic, a larger feature tickets are grouped under:
      [--body <markdown>]     \`${PRODUCT_NAMES.DATA_FOLDER}/epics/<key>.md\` holding its key, title and colour
      [--body-file <path|->]  slot, then the description from --body or --body-file (\`-\` reads
      [--at <when>] [--json]  standard input), kept byte for byte. The key is lower-case letters
                              and digits in words joined by single hyphens (\`checkout-redesign\`);
                              a malformed key or one already taken is refused at exit 1 with
                              nothing written, and so are --body and --body-file together. The
                              slot, 1 to 6, is the one the fewest epics use, the lowest on a tie,
                              and is never reassigned.
  epic edit <key>             Change an epic's title, or replace its description, or with
      [--title "<title>"]     --append add to its end. Nothing to change writes nothing and exits 0;
      [--append]              an empty replacement or title, none of --title, --body and
                              --body-file, or both body options, are refused at exit 1.
      [--body <markdown>]
      [--body-file <path|->]
      [--at <when>] [--json]
  epic list [--json]          Every epic with its roll-up: its ticket ids, a count per ticket
                              status, the tokens of each ticket's own row and review rows, and its
                              span from the first start to the last end (open while a row runs,
                              null before any starts). An epic has no status of its own.
  epic show <key> [--json]    One epic: its roll-up and its description.
  epic remove <key> [--at <when>] [--json]
                              Delete an epic's file. Refused at exit 1 while any ticket names it,
                              and for a track, which merges to main first.

  track list [--json]         Every track: its key, title, kind (both run the board's gates),
                              branch, state and the tickets it still waits on. --json prints {tracks}, each with the track's facts.
  track show <key> [--json]   One track: its kind, branch, waiting kind switch, tickets, unsettled
                              tickets, when main last came in, and the tickets whose dependency on
                              another line reached main after that.
  track merge <key> [--at <when>] [--json]
                              Merge to main: file the track's merge-to-main ticket, committed at
                              once, and print its id (--json {ticketId}). It brings main in,
                              runs the board's gates and a review, and lands on the main line;
                              then every ticket of the track is delivered and the epic is a plain
                              epic again. While it is open the track is frozen: nothing joins,
                              reopens or lands on it. Refused at exit 1 on an epic that is no
                              track, a frozen track, a track with unsettled tickets and one
                              where nothing landed yet.
  track bring-main-in <key> [--at <when>] [--json]
                              Bring main in: file a ticket, committed at once, that merges the
                              main line into the track and lands on the track; it prints its id.
                              Refused at exit 1 on a frozen track and while one is open.
  track kind <key> normal|proto [--after <id>] [--at <when>] [--json]
                              Switch a track's kind now, or with --after inside the landing of
                              that ticket on the track. A proto-track runs the board's gates.
                              Refused at exit 1 on a frozen track, the kind it has, a track that
                              is landing now (no --after), and a ticket off the track or settled.
  track cancel-switch <key> [--at <when>] [--json]
                              Drop the waiting kind switch; refused at exit 1 when none waits.

  draft open "<title>"        Open a filing draft, the working record a filing session builds tickets
      --owner <who>           from: \`${PRODUCT_NAMES.DATA_FOLDER}/filing-cabinet/D<n>.json\` holding its title,
      [--request <text>]      the request from --request or --request-file (\`-\` reads standard
      [--request-file <path|->]
      [--json]                input) kept byte for byte, and the claim held by <who>. Prints the
                              new id, \`D1\`, \`D2\`, …, never reused; --json prints the draft.
  draft claim D<n> --owner <who> [--force] [--json]
                              Take a draft's claim. Refused at exit 1 with nothing written while
                              another owner holds it, unless --force, which logs the takeover; how
                              long ago it was claimed is never judged. Only this command checks
                              the claim.
  draft release D<n> [--json] Drop a draft's claim, as a session ending with work left does.
  draft note D<n> "<text>" [--assumption] [--json]
                              Add a research fact, its paths written in the text, or with
                              --assumption an assumption, as the next note N1, N2, ….
  draft ask D<n> "<question>" --context <text> --option <text> --option <text> [--option …]
      --recommended <letters> [--multiple] [--under Q<k>] [--json]
                              Add the next question Q1, Q2, …, its two to four options lettered
                              a to d in the order given. --multiple makes it multi-select, whose
                              --recommended may name several letters (a,c); --under makes it a
                              follow-up of Q<k>. A wrong option count, a letter outside the
                              options or a missing Q<k> is refused at exit 1.
  draft answer D<n> Q<k> "<answer>" [--json]
                              Record an answer, overwriting any earlier one: option letters (a or
                              a,c, several only on a multi-select question) or else free text. The
                              log keeps every answer. Needs no claim.
  draft drop D<n> N<k>|Q<k> [--json]
                              Remove a note or a question made moot, a question with its follow-ups.
                              Numbers are never reused.
  draft close D<n> --tickets <ids> [--json]
                              End a draft once its tickets are filed: removes its file and logs the
                              ticket ids it became. A ticket that does not exist, or any question
                              still open, is refused at exit 1 with nothing written.
  draft abandon D<n> --reason <text> [--json]
                              Remove a draft, logging the reason; without --reason it is refused
                              at exit 1.
  draft show D<n> [--json]    One draft: its title, claim, state, request, notes and question
                              tree. The state is waiting while a question is open, else
                              researching while claimed and resumable once released. --json prints
                              the whole stored draft, so a rebooted session resumes from it alone.
  draft list [--json]         Every open draft; a malformed draft file is reported on standard
                              error and skipped.

  concurrency [<n>] [--json]  Print the concurrency limit: how many agents may be in flight at once.
                              A slot is a build or review job, in any state; merge, merge-agent,
                              session and pipeline agent jobs take none, and no row takes one.
                              With <n>, store a new one for every worktree, a whole number from 1
                              to 10: any other is refused at exit 1 with nothing written, and one
                              above 10 an older tracker stored reads as 10. A tracker that never
                              set one reads 2; a limit below the agents already in flight is
                              accepted and simply leaves no free slot. \`status --json\` carries it
                              beside \`agentsInFlight\`, the free slots and the ready tickets.

  machine limit [<n>] [--json]
                              Print the machine agent limit: how many build and review jobs may run
                              at once across every board on this machine, at most its CPU count,
                              which it is when none was set. With <n>, store a new one in the
                              monitor folder, read by every Hephaestus at its next launch; one above
                              the CPU count is refused machine-agent-limit-above-cpus at exit 1
                              with nothing written, and lowering it stops no job in flight. --json
                              prints {answerVersion, limit, ceiling, agentsInFlight}, or after a set
                              {answerVersion, outcome, limit, ceiling}.
  machine agent [<path>] [--json]
                              Print this machine's program of the agent, which every board that
                              follows the machine starts, and the places its installers use. With
                              <path>, run that program once with its version arguments and store
                              it in the monitor folder's config.json, kept as the path names it;
                              one that does not run is refused at exit 1 with nothing written.

  gate list [--json]          The board's gate pipeline, the applied version of
                              <data>/pipeline-versions/, never tracked. Read-only, no lock. --json prints
                              {pipelineIsSet, contentHash, phaseHashes, prepare, gates}, and
                              version, phases, review, airlock, constitution, agents, approvals and
                              reach when stored; with no pipeline pipelineIsSet is false, both hashes
                              null and both lists empty. A malformed or older file is refused at
                              exit 1.

  gate prepare <name> [--in <folder>] [--json] -- <command>
                              Set the prepare step <name>, run before a gate in a fresh worktree;
                              a step of the same name is replaced where it stands. --in runs it in
                              a folder, as a gate's --in names one. One log line.
  gate add <name> [--fix "<command>"] [--in <folder>] [--defined-by <pattern>]
           [--network <domain>] [--writes <path>] [--forge-only] [--phases <phase>,…]
           [--json] -- <command>
                              Add the gate <name>, run last, or replace one of the same name where
                              it stands; --defined-by, --network and --writes repeat. --phases
                              (build, review, merge) sets the phases it runs in: a new gate runs in
                              every phase without it, a replaced one keeps its phases.
                              --in runs it in a folder of the project in the worktree, or of the
                              repository when the folder starts with /; --defined-by
                              names the files that define it (git pathspec-style patterns), which
                              a job may change only when its ticket body names them; --writes a
                              folder it may write besides the worktree and temp. One log line.
                              On this machine a line is written in ${LINE_GRAMMAR_WORDING[lineGrammar]}.
  gate order build|review|merge <name>… [--json]
                              Set the run order of the gates the phase runs: name each once.
  gate none [--json]          Store an empty gate list on purpose: the board counts it as set, so
                              no checks-not-set decision opens, and a landing runs no gate.
  gate remove <name> [--json] Remove the gate <name>; an unknown one is refused at exit 1.
                              Every write takes the lock, edits the pipeline's one draft and
                              applies it as the next version, with any other change the draft
                              holds, is accepted with tickets in flight, and refuses a malformed
                              or older pipeline at exit 1 rather than build on it; a name more
                              than one gate holds is refused (names-more-than-one-gate). Each row records its gate phase and that phase's hash
                              at its next gate run. --json prints {pipeline, contentHash,
                              phaseHashes}.
  gate approval tickets|merge|spec|plan on|off [--json]
                              Switch ticket review, stored as approvals.tickets. On, as with no
                              key, a filer's closed draft waits in ready-for-review for User's
                              ticket ready; off, it becomes committed at once. One log line.
                              Refused at exit 1 while no pipeline is stored: set the gates first.
                              Merge approval, approvals.merge, is off without the key; on, a
                              reviewed ticket waits at Approve the code until User's code
                              approve. Spec
                              and plan review, approvals.spec and approvals.plan, are on
                              without the key; off, the pipeline approves that document at its
                              agent's ready.
  gate assistant on|off [--json]
                              Switch the board's Assistant, stored as assistant, off without
                              the key. On, a pass boots one; off, a live one finishes its turn
                              and ends, and every open incident takes its default. One log line.
                              Refused at exit 1 while no pipeline is stored: set the gates first.
  gate reach <path>…|none [--json]
                              Set the repository paths besides the project that a ticket may
                              change, stored as reach: each starts with /, as /bun.lock or
                              /packages/shared; none clears them. One log line. Refused at exit 1
                              while no pipeline is stored: set the gates first.
  gate agent machine|<path> [--billing subscription|api] [--max-budget-usd <n>]
             [--json]
                              Set the board's agent, stored as agent: the machine's program, or
                              the program at <path> for this board alone. The program runs once
                              with its version arguments first; one that does not run is refused
                              at exit 1. --billing stores one of the agent's ways to bill with
                              it; a stored billing the agent does not bill by is refused at exit
                              1 without it. An open setup record follows it. Every job that
                              stood not launched launches again.
  gate tools <name>[=<path>]…|pipeline [--json]
                              Set the programs whose folders an agent's search path holds, stored
                              as tools: a name alone is found in the places installers use;
                              pipeline removes the list, so the tools follow the pipeline's
                              programs. git is always one. Refused while no pipeline is stored.
  gate look-again [--json]    Launch again every job that stood not launched because its agent's
                              program did not run.

  range --from <when>         The stored default axis of the chart; a bound may also be \`start\`, the
                              earliest visible row. A relative bound is stored as
        --to <when>           written, so \`--from -2h\` keeps meaning "the last two hours" on every
        [--tick <15m|1h|1d>]  refresh. A pair that is not in order is refused at exit 1 when both
                              are timestamps or both are relative to now; a pair naming \`start\`
                              or mixing the two is not judged. One log line per stored range.
                              The page's own range menu overrides this per browser.
  range --auto                Reset the axis to the automatic span; it takes no --from, --to or
                              --tick, and any of them beside it is refused at exit 1.

  namespace [<name>] [--json] Print the board's branch namespace. With <name>, store it as
                              branchNamespace: the board's ticket branches become
                              ${PRODUCT_NAMES.PROGRAM}/<name>/ticket-<id> and its track branches
                              ${PRODUCT_NAMES.PROGRAM}/<name>/track-<key>, so boards that share a repository
                              never name the same branch. Lower-case letters, digits and inner
                              dashes. Refused at exit 1 with nothing written while a Hephaestus
                              serves the board, a job that works on a branch is on it (the
                              Assistant and the product owner work on none), a branch is left
                              under its current names, a branch blocks the new names, or the
                              namespace holds another board's branches or another tracker of the
                              repository lists it. The board's entry in the repository's tracker
                              list follows the name. One log line. --json prints
                              {branchNamespace}, null for bare names.

  crash-log [<number>] [--json]
                              Print the crash log of that number, or the newest: the component,
                              the start's classification and its evidence, the error, the jobs,
                              then the log tail. Reads files only, with Hephaestus up or down.
                              Refused no-crash-log at exit 1 when there is none.

  hephaestus-log [--follow] [--json]
                              Print hephaestus.log, each record as its time and its sentence;
                              a line that is no record is skipped and named on standard error.
                              --follow keeps printing what is appended until stopped; --json
                              prints {logFilePath, records}, one {lineNumber, at, kind, details}
                              per record, or with --follow one such JSON line per record.
                              Reads files only, with Hephaestus up or down.

  version [--json]            Print the code version on disk and the install version:
                              {answerVersion, codeVersion, installVersion, contracts,
                              talosProtocolVersion, monitorFolder}, \`contracts\` Hephaestus
                              API's contracts this program serves, as \`GET /api/identity\`
                              names them, and the Talos protocol version it starts. Read-only.

  start [--repository <path>] [--port <n>] [--started-by user] [--json]
                              Start the board's one Hephaestus detached; with one live, start
                              nothing. It returns only once Hephaestus's API answers. --json
                              prints {answerVersion, started, url, generation, trackerId,
                              codeVersion, installVersion, contracts}. Hephaestus serves on
                              127.0.0.1 and logs to \`hephaestus.log\`: it creates the Hephaestus lock
                              \`hephaestus/lock-<n>.json\` and writes the API token to the owner-only
                              folder under the monitor folder in the user's home. The port derives
                              from the tracker id, moving upward past one in use; --port binds the
                              one given, 0 any free one. --repository starts Hephaestus of that
                              repository, not of the working directory. --started-by names who
                              started it, user when absent: after a crash only a start by the user
                              serves, and any other is refused forge-off-after-crash at exit 1.
  start --foreground [--repository <path>] [--port <n>] [--started-by user]
                              The serving process itself, which the detached start runs: it logs
                              to standard error too, prints its URL and serves until stopped. A
                              live Hephaestus refuses it (hephaestus-already-running, with its URL)
                              at exit 1, as does a starter that lost the race
                              (hephaestus-contended); a Hephaestus whose Hephaestus lock a newer one
                              overtook stops hephaestus-lock-taken at exit 2.
  start --successor-of <generation> [--port <n>]
                              The start a restarting Hephaestus makes once it let go of the
                              board; nobody else runs it.
  start --preflight           The code on disk proving itself to a Hephaestus about to restart:
                              it reads what a start reads, prints its report and serves nothing.

  stop [--now] [--json]       Stop the live Hephaestus through its API, else end the process its
                              Hephaestus lock names, by force where the platform cannot ask, and record the
                              stop after a forced end; Talos and its children are never touched.
                              --now also stops line children, through the API only. --json prints
                              {answerVersion, outcome}, with \`ending\` when Hephaestus ended
                              before it finished its stop.

  restart [--now] [--json]    Hand the board to the code on disk: that code proves itself in a
                              preflight, then the old Hephaestus lets go and its successor starts
                              and regroups around Talos; no agent is touched. A failed preflight
                              leaves the old Hephaestus driving with a warning and exits 1
                              (restart-failed).

  talos-restart [--json]      Ask the live Hephaestus to restart Talos cleanly: each agent stops at
                              the end of its turn, the right Talos starts, and the paused agents
                              resume by themselves. {outcome}: done, nothing-to-do (no Talos took
                              it) or not-taken (no live Hephaestus took it). Refused under a job.

  pause [--json]              Store \`hephaestusState\` \`paused\`: no new jobs while paused. Works
                              with Hephaestus up or down.

  unpause [--json]            Undo a pause: store \`hephaestusState\` \`running\`. \`resume\` is
                              another verb, which resumes interrupted work.

  merges [--json]             The merge queue: each held slot {target, jobId, ticketIds, phase,
                              targetTip, branchTip}, then each queued ticket {ticketId, target,
                              priority, queuedAt} by priority, then queue order. Read-only,
                              no lock.
  code approve <id> [--notes <text> | --notes-file <path>]
      [--confirm uncommitted-changes|not-descending]... [--json]
                              Approve the code of a ticket at Approve the code whose review
                              started: the commit of the ticket's branch in the repository is
                              signed off (sign-off) with each file of Approve the code's list
                              still open, the notes are kept exactly as given as
                              code-approval-notes-N.md (empty without notes), and the ticket
                              enters the hook point after Approve the code. Neither a stale
                              green nor a predicted conflict refuses it. Uncommitted changes in
                              the ticket's worktree and a commit that does not descend from the
                              review's start each ask one --confirm. Refused at exit 1
                              code-approval-off, code-review-not-started,
                              code-branch-unreadable, code-approval-needs-a-confirm or, at a held
                              ticket, ticket-record-unusable.
  code review-as-it-is <id> [--json]
                              While User chooses (the branch behind its target): start the review
                              of the code on the branch as it is (code-review-started). Refused at
                              a held ticket (ticket-record-unusable).
  code bring-up <id> [--json] While User chooses, or at a stalled bring-up: bring the branch up to
                              date first. The next pass resumes the ticket's last worker in a
                              bring-up job, which merges the target's tip, then its gates run
                              (code-bring-up-asked). Refused at exit 1 with uncommitted changes
                              in the ticket's worktree (code-bring-up-with-uncommitted-changes),
                              code-bring-up-not-offered, and at a held ticket
                              (ticket-record-unusable).
  code bring-up-abandon <id> [--confirm drops-uncommitted-changes] [--json]
                              At a stalled bring-up: review the code as it was before. The
                              bring-up is abandoned and the branch goes back to where it started,
                              the commits taken off kept (code-bring-up-abandoned). Uncommitted
                              changes ask the confirm (code-bring-up-abandon-needs-a-confirm).
                              Refused at a held ticket (ticket-record-unusable).

  worktree repair <id> --step <step> [--incident <I>] [--json]
                              Repair the ticket's worktree in the hold (worktree-repaired), the
                              step one of prune, reinstall, recreate, unlock: git worktree prune;
                              reinstall on the next launch; recreate from the branch
                              after saving its changes to <data>/jobs/<J>/recreate-<n>.patch
                              (worktree-has-uncommitted-work when they cannot be saved); remove a
                              stale index.lock. recreate and unlock are refused worktree-in-use
                              while a job is on the ticket.
  gate retry <J> [--incident <I>] [--json]
                              Settle J's gate-cannot-run or sandbox-unavailable incident, so the
                              merged tree is gated again or the ticket's next attempt launches;
                              nothing to do without one.
                              Without --incident, worktree repair and gate retry take the one open
                              incident that allows them, or apply as a plain control.

  decisions [--json]          The open decisions for User, in opening order: each {id, kind,
                              ticketIds, jobId, askedBy, requestId, questions, context, openedAt},
                              its options lettered a, b, c as decide takes them. Read-only, no lock.

  decide <decision> <letters>... | -- <text> [--json]
                              Answer an open decision, with Hephaestus up or down: one choice of
                              option letters per question (b; ac for a multi-select), or free text
                              after -- for a one-question decision (decision-has-several-questions
                              otherwise). The first answer wins (decision-already-answered); it is
                              stored as {question: answer}, logged decision-answered, and
                              Hephaestus delivers it to the asking session.
  question options <J> -- <json> [--json]
                              Notes for the options of the question job <J> asks next, as JSON
                              {question, options: [{label, touches, tradeOff, acceptanceEffect}]}:
                              the paths an option changes, what User gets and loses, and its
                              effect on the Acceptance. Kept on the job; the decision the question
                              opens takes them by question text and label, and a later note for
                              the same question replaces it (question-options-malformed for a
                              note that is not well formed). Under the asking job it names no job.
  document propose [-- <json>] [--json]
  document ready [--json]
  document ask [-- <json>] [--json]
                              A spec or plan agent's moves on the document its job writes, run
                              only in its own session: an edit {baseVersion, edits, summary,
                              answers} on the version it read (JSON after -- or on standard
                              input), the head complete, or a question to User {version,
                              lines, question, options} on lines of a version, two to four
                              options, which opens an agent-question decision. Applied at the end of the agent's turn once its
                              snapshot checks clean; refused document-agent-not-live for a job
                              that is not the document's live agent.

  incidents [--json]          The open incidents for the Assistant, in opening order,
                              each with its facts, the moves its kind allows and its default.
                              Read-only, no lock.
  incident answer <I> -- <text> [--json]
                              Answer a system-question or malformed-ticket: its waiting session
                              takes the answer (incident-handled, incident-answered); an answer no
                              job waits on stays in the log and reaches the next agent of the ticket.
  incident note <I> -- <text> [--json]
                              Record a finding (incident-noted); the incident stays open.
  incident escalate <I> [--json]
                              Put the agent's own questions to User unchanged, as an
                              agent-question decision (incident-escalated).
                              Every move naming an incident, here or with --incident, is refused
                              unless the incident is open and its kind allows the move; it marks
                              the incident handled in the same hold (incident-handled).

  jobs [--json]               The live jobs, one line each (id, kind and role, state, tickets,
                              attempt, child instance, a stop asked), then Hephaestus, paused or not,
                              agents against the limit, open decisions and incidents, and each
                              incident that took its default since Hephaestus started, a warning.
                              Read-only.
  job show <J> [--json]       The job's record, or what the log holds of a finished one.
  job attach <J> [--json]     Replay every child instance's event log, then follow the newest while
                              the job is on the board (--json replays only). Both read-only.
  job message <J> [--incident <I>] -- <text> [--json]
                              A chat turn Hephaestus writes to the session (job-messaged); a closed
                              product owner is reopened, resuming its session (job-reopened), and
                              any other finished job is refused job-finished. Under an
                              incident, refused job-awaits-user-answer for a job waiting on User or
                              whose ticket has an open agent-question, and job-is-product-owner.
  job fresh <J> [--incident <I>] [--json]
  job wind-down|stop <J> [--json]
                              Logged job-stop-requested with the mode. stop and wind-down hold the
                              ticket "stopped by User (J<n>)" or "wound down by User (J<n>)" in the
                              same hold, with Hephaestus up or down; a stopped product owner is
                              finished and its open decisions withdrawn; a bring-up with no session
                              is abandoned and holds no ticket. fresh stops the job so the
                              next attempt starts on its worktree (job-has-no-ticket otherwise).
  job stop --all [--wind-down] [--json]
                              pause, then stop or wind down every build, review and
                              product-owner job.

  resume <J>|<T> [--json]     Resume interrupted work: User's instruction for the job, or for the
                              ticket's interrupted job and its interrupted: hold, which is lifted
                              with no fresh attempt (ticket-interrupted-hold-lifted). Recorded with
                              Hephaestus up or down; the next pass resumes the job under every
                              hold a resume obeys, and an instruction gives the job its automatic
                              restarts back. Refused job-not-interrupted, ticket-not-interrupted.
  resume --all [--json]       Resume every job that waits for an instruction and lift every
                              interrupted: hold. Nothing waiting is nothing to do, exit 0.
  resume --network-outage [--json]
                              Resume every job that ended on a network outage. Nothing waiting is
                              nothing to do, exit 0.

  intake -- <text> [--json]   Record a product-owner job (no ticket, no build slot) Hephaestus
                              launches in <worktrees>/sessions/<J>/ with /${PRODUCT_NAMES.PRODUCT_OWNER_SKILL} <text>;
                              several may run at once, and job message chats with one.
  intake close <J> [--set <id,id>]... [--json]
                              Close its input (job-not-intake for another kind of job) and submit
                              the drafts its intake filed, as ticket submit does; Hephaestus
                              ends the job once its session ends. --set is stored on the job and
                              decides nothing. Under the product owner's own job it names no job.
                              In the spec-then-plan route a draft with its \`## Report\` and
                              \`## Wanted\` stays a draft and opens its spec and plan instead.
  intake title <J> -- <title> [--json]
                              Logged intake-titled: a short title for the intake, kept on the job;
                              a later title replaces it (job-not-intake for another kind of job).
                              Under the product owner's own job it names no job.

  pipeline setup [--agent machine|<path>] [--billing subscription|api] [--max-budget-usd <n>]
                 [--replace-unreadable] [--json]
  pipeline billing <S> subscription|api [--max-budget-usd <n>] [--json]
  pipeline agent <S> machine|<path> [--json]
  pipeline continue <S> <step> [--json]
  pipeline open <S> <step> [--json]
  pipeline answer <S> <Q> <letters>... | -- <text> [--json]
  pipeline check <S> [--json]
  pipeline start-over <S> [--json]
  pipeline resume <S> [--json]
  pipeline apply <S> --revision <n> [--resume] [--json]
  pipeline apply-cancel <S> [--json]
                              The pipeline setup record, <data>/pipeline-setup.json, one open at a
                              time (setup-in-progress), and its draft, the one draft of purpose
                              setup, which opens on ${PRODUCT_NAMES.PROGRAM}'s default: setup opens one with the
                              agent's program, a path, or the machine's, which it finds when
                              --agent is left out (none found opens with no agent, chosen with
                              agent), run once first, at the billing step, or with --billing past
                              it with its pipeline agent started (--replace-unreadable lets its
                              Apply write over unreadable versions). The steps are billing,
                              research, constitution, pipeline and apply. billing chooses one of
                              the ways the record's agent bills; agent changes the program, and
                              asks the billing again when the new agent does not bill that way;
                              continue completes the current step, refused setup-continue-held
                              while the agent has not finished the step, a question of it is
                              open, or billing lacks an agent, a billing, a valid cap or its API
                              key; the billing step's continue starts the pipeline agent; open
                              shows a step already reached, as Back does; answer answers a setup
                              question; check has Hephaestus run the gates the draft changes or
                              adds two times in a fresh worktree of main, with no writes folder
                              granted, and send the result to the agent; start-over removes the
                              record and its draft and stops its agent; resume opens the agent
                              again, and when main moved it moves the snapshot to main's tip and
                              sends research to a recheck. A stale --revision is refused at exit
                              1. An answer, check or continue, and an edit or write of the draft,
                              also messages the pipeline agent, and opens it again when a stop
                              closed it. apply stores the draft as the first version once main
                              holds its constitution as ${BOARD_CONSTITUTION_PATH} (--resume also
                              resumes the board), and closes the record and the draft; until then
                              the request waits for the constitution commit, and apply-cancel
                              clears it.
  pipeline versions [--json]
  pipeline edit --revision <n> (-- <json> | --file <path>|-) [--json]
  pipeline update [--json]
  pipeline discard [--json]
  pipeline rollback <version> [--json]
  pipeline write constitution|<step>|<hook id> (-- <text> | --file <path>|-) [--json]
                              The pipeline's versions, <data>/pipeline-versions/<n>.json, each
                              written once, the highest applied, and its one draft,
                              <data>/pipeline-draft.json. versions lists them, read-only; edit
                              makes one change of the draft at the revision read, opening it on
                              the applied version when none is open, its edits one JSON object or
                              a list, each a kind with its closed shape (set-ticket-route,
                              set-review-phase, set-code-approver, set-step-switch,
                              save-agent-step, save-gate-step, save-approval-step, define-gate,
                              save-gate, remove-gate, add-prepare-step, save-prepare-step,
                              remove-prepare-step, order-prepare-steps, write-board-document,
                              copy-instructions, return-instructions-to-default);
                              copy-instructions puts a copy of the default instructions of one of
                              the six step agents and its origin in the draft, and
                              return-instructions-to-default takes the copy out again;
                              write puts the whole text of the constitution, of a step's copy
                              (spec, ticket, plan, builder, reviewer, re-review) or of an agent
                              hook's instructions in the draft, a document's first save its one
                              change;
                              update applies the draft as the next version, recorded as applied
                              from the command line, and removes it, and where the draft's board
                              documents differ from main it waits for the Airlock to commit them
                              first; discard drops it; rollback applies an earlier version's
                              pipeline as the next version, drops an open draft and changes no
                              board document. During a setup, edit and write change the setup's
                              draft, and update, discard and rollback are refused. A stale
                              revision, a draft made on another version and one that changes
                              nothing are refused at exit 1.
  pipeline document-agent constitution|<step>|<hook id> [--writes ask-first|auto-apply] [--json]
  pipeline document-agent-message -- <text> [--json]
  pipeline document-agent-writes ask-first|auto-apply [--json]
  pipeline document-agent-proposal apply|discard [--json]
                              The pipeline agent beside one board document of the edit draft:
                              document-agent starts it with that document's text, one at a time
                              and never beside the default instructions or during a setup;
                              under ask-first, the default, each write of its document waits as
                              one proposed edit, which document-agent-proposal applies to the
                              draft or discards; under auto-apply it lands at once.
                              document-agent-message sends it a chat turn, and
                              document-agent-writes switches how its writes land.
  pipeline profile <gate> build|review|merge [<S>|--draft] [--json]
  pipeline profile-stop <P> [--json]
                              Profile one gate in one phase, once, from the pipeline's one draft
                              with <S> or --draft, else from the applied pipeline: Hephaestus
                              runs the prepare steps and
                              the gate in a fresh worktree of main, with no writes folder granted,
                              and records the time in <data>/gate-profiles.json. It only informs:
                              no green, no gate-ran. gate-profile-running while that gate and
                              phase have a run not ended. profile-stop ends the run, no result.

  await [--json] [--after <n>]
                              Wait until the log holds a decision-opened or incident-escalated
                              record past position <n> (the log's length when absent), then print
                              them with their positions, and the position to wait after next.

  clear [--all] [--yes]       Throw away every task row and the log and restart the clock, keeping
                              the tickets: each surviving ticket is given a fresh row seeded from
                              its own frontmatter, except a low one with no row. Row ids are not reused. --all deletes the
                              tickets, every epic and every stored picture too and restarts the ticket ids at 001. --yes skips the
                              confirmation, and is required when standard input is not a terminal.

  help                        This command reference.
`;
}
