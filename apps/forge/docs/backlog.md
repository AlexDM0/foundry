# Backlog: agreed, not started

> **Question:** What is agreed and not started, and why does it wait?  
> **Time:** 2 minutes.  
> **Read first:** [forge's rules](../../../.claude/rules/forge.md).

## In one screen

Four items are open: four internal moves around `src/services/tracker/TicketStore.ts` and
`src/services/tracker/TrackerPipeline.ts` that put [ticket](glossary.md#ticket) reading and writing on the
[Board](glossary.md#board), which wait for the next change that touches them; two steps of an
[incident](glossary.md#incident)'s trail that the log records nowhere, which wait for a log record of their own;
and a pipeline gap the setup work left open, which waits for the next change to the `gate` writes.

A lib package's specs lean on forge's test support, which waits for the day a package really leaves `src/lib/`.

Seven [track](glossary.md#track) items wait for a need or a decision beyond the first tracks change: listed under
[What tracks leave open](#what-tracks-leave-open).

Two things stay out of the `code-lifecycle` [epic](glossary.md#epic), a Copilot worker adapter and a cross-project
overview, and return only as a new decision of the owner's.

## The TicketStore moves step 7 left

These four moves change no behaviour, so none earns a change of its own: each waits for the next change to the code it
touches. The conventions refactor, a finished restructuring of the codebase, left them undone when it closed its
seventh step.

| Move | Must keep | Waits for |
| --- | --- | --- |
| `createTicket`'s initial frontmatter moves to a util in `src/domain/tracker-model/utils/` or a Board method. | Nothing beyond its behaviour. | The next change to ticket filing |
| `forge ticket show` (`cli/tickets/TicketReadingSubcommands.ts`) reads through `board.ticketByReference` in place of `readTicket`. | The command reads with no lock and no Board, so it works on an unreadable `progress.json` or [log](glossary.md#log). Reaching a Board goes through `requireTracker` (`src/services/tracker/TrackerReader.ts`), which refuses both. The move keeps that behaviour or drops it on purpose. | The next change to `ticket show` |
| `nextTicketId` takes the ticket ids that [rows](glossary.md#row) name from the Board, replacing `ticketIdsNamedByTaskRows`, which reads `progress.json` a second time. | Nothing beyond its behaviour. | The next change to ticket filing |
| A Board query replaces `BoardTransaction.deleteAllTicketFilesAfterwards` in `src/services/tracker/BoardTransaction.ts`. | Reaching unreadable ticket and epic files, which `listTickets` and `listEpics` keep out of the Board, and the deleted-ticket count `forge clear` prints. | The next change to `forge clear --all` |

## Incident trail steps with no log record

A client draws an incident's trail from the board and the log alone. Two
steps the board designs drew have no record to read, so the trail leaves them out.

| Step | Why it has no source | Waits for |
| --- | --- | --- |
| The delivery of a settled incident: delivered to the Assistant J1 in chat 14 | The open incident carries `deliveredInTurn`, but no log record notes the delivery, so it goes with the incident once settled. | A delivery record in the log, such as `incident-delivered` with the job and the chat |
| The fresh agent a `job-fresh` default started: fresh builder J2 took #001 | `job-fresh` logs `job-stop-requested` under the old job; the new job is launched later and names no incident. | The launch of a replacing job naming the incident it answers |

## A pipeline gap the setup work left open

The pipeline setup plan meant to close this gap; its items did not change this code path.

| Gap | Change | Waits for |
| --- | --- | --- |
| The `checks-not-set` decision stays open | The `gate` writes that make the board's pipeline set (`gate none`, `gate add`, `gate prepare`) withdraw an open `checks-not-set` decision, as Apply does. | The next change to the `gate` writes in `src/domain/tracker-model/TrackerChanges.ts` |

## Out of the code-owned lifecycle epic

The `code-lifecycle` epic, built on the branch `group-code-lifecycle`, moved a ticket's lifecycle into code, the
[Hephaestus](glossary.md#hephaestus). It deliberately leaves out two things. Neither is deferred work waiting its turn
here: each returns only as a new decision of the owner's.

- **The Copilot worker adapter**, with an `forge workers --vendor` command and a `workerVendor` board key; neither
  exists. Hephaestus launches Claude Code and nothing else: `AgentAdapter` in `src/lib/agent-launch/AgentAdapter.ts`
  is the launcher port, and `CLAUDE_CODE_ADAPTER` in `src/lib/claude-code/ClaudeCodeAdapter.ts` is its one production
  adapter. Launching and [session](glossary.md#session) streams sit behind that port, so a second vendor adds an adapter
  there.
- **A cross-project overview.** Each repository's Hephaestus serves only its own board. The view across boards stays
  a monitor's, a separate program; its contract with this build is under [The monitor
  contract](reference/hephaestus-api.md#the-monitor-contract). agent-progress keeps no machine-wide process.

## A lib package's specs import forge's test support

`src/lib/` holds building blocks only (`architecture/LibNamesNoCaller.spec.ts`), but 47 of its 72 spec files import
`src/testing/` (the scratch root, the recorded git and process answers, the tool guard), so no lib package could move to
`packages/` unchanged.

| Change | Must keep | Waits for |
| --- | --- | --- |
| The package that leaves takes its own test support, or a shared testing package, so its specs import nothing of forge. | The specs' isolation: the scratch root, the recorded boundaries and the program traps every default spec runs under. | The day a lib package really leaves for `packages/` |

## What tracks leave open

The first tracks change chose these limits on purpose; each waits for the need or the decision it names.

| Item | Why it waits | Waits for |
| --- | --- | --- |
| Proto-tracks on a forge with entities: a gate set per track and entity, the draft field `track:<key>/entity:<entity>/gate:<name>`. | Entity flattening and track resolution never combine today, so a forge with entities runs normal tracks only. | A board with entities that needs a track of its own gates |
| A former track becomes a track again. | An epic with `mergedToMainAt` is refused as a proposal key (`track-proposal-of-a-former-track`), so its history and a new track's never mix. | A rule for which tickets a second track of the key holds |
| Dissolving a track whose tickets are all abandoned. | Merge to main needs a landed ticket (`track-has-nothing-landed`), and nothing else removes a mark. | A command that removes a track with nothing landed |
| A dependent on another line waits for its track to bring the main line in. | A dependency on another line settles at its delivery to main, though the dependent's track holds that code only after Bring main in; the track page lists each such pair (`dependenciesNotBroughtIn`). | A decision that a track ticket's start may wait on User's Bring main in |
| The figures of `docs/operations/running-a-board.md` and `docs/concepts/ticket-lifecycle.md` that show groups and release tickets: the group figure was removed, and the lane and variants figures still show a release. | A board screen re-renders only from a live mount. | A live mount that renders a track panel |
| Whether the E26 crossing track files its Merge to main by itself. | User merges a crossing track as any other, and Merge to main runs the board's gates over the dependents the package build left out. | A decision of the owner's |
| The window of a board-level Apply between a merged-tree pass and its landing. | The hold that settles a merged-tree pass requeues it when a track's set changed while it ran (`gate-set-changed`), and an Apply that edits a track's set is refused while that track lands; a change of the board's own gates has neither guard. | The next change to the Airlock's landing hold |
