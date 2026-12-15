# Contracts

Every versioned contract Gaia reads, writes, sends or serves. Forge and Gaia are released apart and may run at any two versions, so
they meet only through the model below. The one version Gaia knows of each contract lives once: in `CONTRACT_VERSIONS`
(`src/shared/constants/ContractVersions.ts`) for the forge's contracts and Gaia's stored files, a Hephaestus's from the `forge-contracts`
package (`packages/forge-contracts/`), which forge produces; and in `PAGE_CONTRACT_VERSIONS` (`src/shared/constants/PageContractVersions.ts`)
for what Gaia's server serves its page and launcher, which the page reads and which imports nothing. The tables below name each with that
version, and `src/shared/constants/ContractVersions.reference.spec.ts` fails
`bun run verify` when a table and its constant disagree. A shape is defined once, in the module the table names; this file does not repeat
its keys.

## The version model

- **Forge never knows Gaia.** Gaia sits on top of forge. Nothing forge serves, and nothing in a package forge depends on
  (`forge-contracts`, `brand`, the design system), names Gaia; forge speaks of a client or a host (`docs/forge-requirements.md`).
- **A system version per system.** Forge and Gaia each have one system version, major.minor, by interoperability, never their package
  version: a minor change only adds, and every client of that major keeps working; a major change may break a client of an older major.
  Gaia's is `GAIA_SYSTEM_VERSION` (`src/shared/constants/GaiaSystemVersions.ts`); forge's is forge's own,
  `forge-contracts/ForgeSystemVersions`.
- **`GET /api/versions`, unversioned and never removed.** A server answers its `current` system version and its `minimumSupported`, the
  oldest version of its own system a client may have been built for and still be served (`system-versions/VersionsDocument`). The server
  alone decides the minimum, whoever calls it. Gaia's own server answers it for its page and its launcher
  (`src/features/page-server/routes/VersionsRoute.ts`), and Gaia asks it of every forge first.
- **Endpoints versioned by path.** A route is served at `/api/v<n>/<endpoint>`, and an endpoint's breaking change is served side by side
  at the next `n` until the minimum is raised (`src/lib/api-paths/ApiPathUtil.ts`). A REST answer carries no per-endpoint version: each
  client version knows which endpoint versions it calls.
- **Message protocols carry the system version.** The fleet stream opens on a `handshake` event and carries Gaia's `systemVersion` in every
  `fleet` event. A page that hears a handshake of another system major is a stale page and reloads once.
- **A compatibility registry per server.** Each server keeps one entry per thing it serves for clients of its older versions: every
  versioned endpoint, and every compatibility path that is no endpoint (an unversioned alias, a payload migration, an older message
  form), each with the version that introduced it and the last version whose clients still need it. The logic is the `system-versions`
  package's (`system-versions/CompatibilityRegistryUtil`), which names no server. Forge's is `forge-contracts/ForgeCompatibilityRegistry`;
  Gaia's own, toward its page and launcher, is `GAIA_COMPATIBILITY_REGISTRY` (`src/shared/constants/GaiaCompatibilityRegistry.ts`). Since
  Gaia 2.0 and forge 2.0 neither registry holds a compatibility path: only routes; Gaia's minimum is 4.23 and forge's 7.10. `bun run
  versions:raise-minimum <major.minor>`, in `apps/gaia` for Gaia's and in `packages/forge-contracts` for forge's, is the dry run of a raise
  of the minimum: it lists what becomes removable and what must stay. The raise is then the one-line change of the minimum, after which the
  registry's spec fails until each listed entry, and what it keeps, is removed or its entry corrected.
- **Gaia supports exactly one forge version**, `SUPPORTED_FORGE_VERSION` (`src/shared/constants/SupportedForgeVersions.ts`), and
  keeps nothing for any other: no migration of an older forge document, no fallback to forge's unversioned paths, no recording of an older
  forge read. The version of each forge endpoint Gaia calls is the one forge's registry serves `SUPPORTED_FORGE_VERSION`
  (`forgeEndpointVersionOf` in `src/lib/forge-client/ForgeClient.ts`), never a list of Gaia's own. In the monorepo Gaia strives for forge's
  latest: `bun run verify` warns, and does not fail, while `SUPPORTED_FORGE_VERSION` is behind forge's current version in
  `forge-contracts` (`src/testing/CheckSupportedForgeVersion.ts`).
- **The keys documents have always carried stay, as whole versions.** `monitorVersion`, `identityVersion`, `contracts`, `fleetVersion`,
  `answerVersion` and the like keep their integer, and Gaia reads exactly one number of each: the one the forge version it supports serves,
  or Gaia's own. A known number reads with its unknown keys passed over; another, older or newer, never reaches a mapper.
  `src/shared/utils/ContractVersionUtil.ts` holds the reading rule once. Forge's integer keys are its current contract, no
  compatibility path: forge 4.0 serves them with its minimum at 4.0, and its API reference says so.
- **Stored files keep their own format version**, major.minor: the integer `version` (or `recordingVersion`) is the major, an optional
  `minor` the minor, absent read as 0. A newer minor of a known major is read, and a file Gaia would rewrite at a newer minor is kept as
  it is (`kept-newer-version`), since the rewrite would drop the keys it adds.

## The verdict on a forge

One verdict per forge, from its `/api/versions` and `SUPPORTED_FORGE_VERSION` (`src/shared/utils/ForgeVersionsUtil.ts`), carried in the
internal model (`ForgeReading.versions`) and the page contract (`FleetDocumentForge.versions`: the verdict and the forge's `current` and
`minimumSupported`; Gaia's own system version and the forge version it supports in `FleetDocumentGaia.versions`). A forge read without its
`/api/versions`, dormant or unreachable, carries no verdict.

| Verdict | When | What Gaia does |
| --- | --- | --- |
| `current` | The forge's `current` is `SUPPORTED_FORGE_VERSION` | Reads it in full at the versioned paths. |
| `ahead` | The forge's `minimumSupported` is at or below `SUPPORTED_FORGE_VERSION`, and its `current` above it | Reads it in full at the versioned paths, with what this Gaia knows; full use of the forge needs a newer Gaia. Quiet: explains only. |
| `newer` | `SUPPORTED_FORGE_VERSION` is below the forge's `minimumSupported`: they cannot talk | Asks nothing more; reads the forge at fidelity `newer-contract`. Gaia needs an update: it explains only, offers no update of itself and names no command, and offers Open in new tab. |
| `older` | The forge's `current` is below `SUPPORTED_FORGE_VERSION`, or the forge serves no `/api/versions` (it refuses the path as any unknown one): every forge from before system versions | Asks nothing more; reads the forge at fidelity `older-contract`. The forge needs an update: Update forge, which Gaia runs through the forge program, with its pending, done and refused states. |

A `/api/versions` answer that is no versions document, as another program on the port gives, is a failed try, as no answer is.

## Gaia's endpoints

Each route of Gaia's server at its endpoint version, from `GAIA_ENDPOINT_VERSIONS` (`src/shared/constants/GaiaSystemVersions.ts`), with its
lifetime in `GAIA_COMPATIBILITY_REGISTRY`, served at `/api/v<n>/<endpoint>` alone, behind the Host, Origin, CSP and session guards
(`src/features/page-server/PageServer.ts`). Gaia answers no route at `/api/<endpoint>` since 2.0: only a page or a launcher of Gaia 1
called those paths, and no caller in this repository does. Its minimum supported is 4.23: the page of 4.22 was the last to send `fleet-look-again`, the page of
4.20 the last to send the retired command kinds and to read the old pipeline facts, and the page of 4.15 the last to read a ticket's spec and plan from a route of their
own, which Gaia no longer serves. A version above 1 names the breaking changes the endpoint already
had.

| Key in `GAIA_ENDPOINT_VERSIONS` | Version | Path | Breaking changes |
| --- | --- | --- | --- |
| `health` | 1 | `GET /api/v1/health` | none |
| `sessionCodes` | 1 | `POST /api/v1/session-codes` | none |
| `session` | 1 | `POST /api/v1/session` | none |
| `fleet` | 12 | `GET /api/v12/fleet` | monitor contract 2's warning kinds (2); a part since removed (3); a forge too old to talk to, fidelity `older-contract` (4); board routes in place of the fragments of the forge's own page (5); each forge's presence, crash, crash logs and waiting work, and the forge alerts in what waits (6); each forge's outage endings, their total, and the fleet's alert `agents-ended-on-outage`, an attention item of no one forge (7); each forge's `runningVersions`, the running and the newest Hephaestus and Talos (8); no forge's `embed` contract in `contracts` and `knownContracts` (9); in Gaia 2.0, no Flint's brain on a forge, no brain row among its agents, and no `kind` or `tokens` on an activity entry (10); in Gaia 3.0, a forge's serving process named Hephaestus in its keys, `hephaestusStartedAt`, `hephaestusRunning` and `hephaestusNewest`, and the component `hephaestus` (11); in Gaia 4.0, a restarting forge's condition `restarting` and the look of a failed restart `restart-failed` (12); in Gaia 4.9, under 12, the attention kind `ticket-held`; in Gaia 4.11, under 12, the attention kind `hook-wait`; in Gaia 4.14, under 12, the attention kind `sign-off` and the stamp word `waiting since` |
| `events` | 12 | `GET /api/v12/events` | as `fleet`, whose document each `fleet` event carries |
| `commands` | 6 | `POST /api/v6/commands` | Gaia's own sentences for forge refusals (2); commands since removed (3); `forge-unpause` in place of `forge-resume`, and `forge-interrupted-work-resume` (4); `forge-talos-restart`, sent as the forge's `talos-restart` (a kind it only adds); no `forge-open-in-browser`, since no forge command opens a board (5); in Gaia 2.0, no command that starts or stops a brain of Flint (6) |
| `forgeBoard` | 1 | `GET /api/v1/forges/<trackerId>/board` | none |
| `forgeBoardEvents` | 1 | `GET /api/v1/forges/<trackerId>/board/events` | none |
| `forgeJobStream` | 1 | `GET /api/v1/forges/<trackerId>/jobs/<jobId>/stream?after=<cursor>` | none |
| `forgePictureUpload` | 1 | `POST /api/v1/forges/<trackerId>/pictures`, raw bytes to `BOARD_PICTURE_UPLOAD_LIMIT_BYTES` | none |
| `forgePicture` | 1 | `GET /api/v1/forges/<trackerId>/pictures/<pictureId>` | none |
| `forgeCommands` | 1 | `POST /api/v1/forges/<trackerId>/commands` | none |
| `forgeCrashLog` | 1 | `GET /api/v1/forges/<trackerId>/crash-logs/<number>` | none |
| `forgePipelineVersions` | 1 | `GET /api/v1/forges/<trackerId>/pipeline/versions` | none |
| `forgePipelineVersion` | 1 | `GET /api/v1/forges/<trackerId>/pipeline/versions/<versionNumber>` | none |
| `forgePipelineDraft` | 1 | `GET /api/v1/forges/<trackerId>/pipeline/draft` | none |
| `forgeTicketArtifacts` | 1 | `GET /api/v1/forges/<trackerId>/tickets/<ticketId>/artifacts` | none |
| `forgeTicketArtifactFile` | 1 | `GET /api/v1/forges/<trackerId>/tickets/<ticketId>/artifacts/<fileName>?version=<version>` | none |
| `forgeArtifactStorages` | 1 | `GET /api/v1/forges/<trackerId>/artifact-storages` | none |
| `forgeBoardDocuments` | 1 | `GET /api/v1/forges/<trackerId>/pipeline/board-documents` | none |
| `forgeBoardDocumentVersions` | 1 | `GET /api/v1/forges/<trackerId>/pipeline/board-documents/<boardDocument>/versions` | none |
| `forgeBoardDocumentVersion` | 1 | `GET /api/v1/forges/<trackerId>/pipeline/board-documents/<boardDocument>/versions/<commit>` | none |
| `forgeTicketCodeChange` | 1 | `GET /api/v1/forges/<trackerId>/tickets/<ticketId>/code-change` | none |
| `forgeTicketFolderOpening` | 1 | `POST /api/v1/forges/<trackerId>/tickets/<ticketId>/folder-opening`, no body; 204 once the Finder opened the folder the forge names for the ticket | none |

`GET /api/versions` is the one route served at an unversioned path. The seven `forge*` routes, Gaia's relay of one forge's board,
came with Gaia 1.2, and `forgeCrashLog`, one crash log of a forge that serves again, with Gaia 1.3; Gaia 2.0 took Flint's brain out of the
fleet document and the commands and dates `commands` at 2.0; Gaia 3.0 named a forge's serving process Hephaestus in the fleet document;
Gaia 4.0 names a restarting forge's condition and the look of a failed restart in it, dates `fleet` and `events` at 4.0, and raised its
minimum supported to 4.0; Gaia 4.1 only adds the forge's agent to the board (its keys `agent` and a job's `notLaunched`, the setup step
`agent`, the record's `agent` and `tools`) and the agent's board commands; Gaia 4.2 only adds a ticket's documents, their route
(no longer served), the board's spec-then-plan route and the pipeline defaults the forge serves in the board's `limits`; Gaia 4.3
takes the agent before the billing in the board's page contracts, which page and server ship together: a setup starts with its agent,
the record's billing may be `null`, and each vendor names how it bills; every route reads a body of at most 65,536 bytes, the picture
upload one of at
most `BOARD_PICTURE_UPLOAD_LIMIT_BYTES` and the board commands route one of at most `TICKET_DOCUMENT_COMMAND_BODY_BOUND_BYTES`, which only a
ticket document's save, an edited proposal and a comment's quote may pass 65,536 bytes for (`src/lib/local-http-guards/BoundedBody.ts`),
since Bun's own bound is one for the whole server; Gaia 4.4 only adds a spec or plan agent's question to the board (a decision's
`document`, `anchor` and `placement`, an option's `letter`), each ticket's `draft`, the `note` of a `decision-answer`'s letters and a
document message's `decisionId` and `answer`; Gaia 4.6 reads forge 5.0's tracks and changes only the board's page contracts, which page
and server ship together: a ticket's `group` and `releasesGroup` go, and a ticket's `track`, `trackMerge`, `trackProposal` and
`settlesADependencyOnAnotherLine`, an epic's `track` and `mergedToMainAt`, the forecast step `await-merge-with-main`, the pipeline's
`tracks` and `trackLevels`, the record's `openedAtTrack` and `tracks`, the draft edit `within-track` and the five track commands come;
Gaia 4.7 reads forge 6.0, one pipeline per board, and changes only the board's page contracts, which page and server ship together: every
entity, crossing stage and proto-track gate set goes from the board, the setup step `entities` goes, and the board commands lose
`entity`, `track`, `isACopy` and `wholeBatch`; Gaia 4.8 only adds the pipeline's record: the board's `pipeline.record` (the
applied version with its definition and where the one draft stands), the routes `forgePipelineVersions`, `forgePipelineVersion` and
`forgePipelineDraft`, the five commands of the draft (`pipeline-edit`, `pipeline-edit-check`, `pipeline-update`, `pipeline-discard`,
`pipeline-rollback`), and a command answer's `pipelineRecordResult` and `draftRefusalPlace`; Gaia 4.9 reads forge 6.1 and only adds a
ticket's artifacts: the routes `forgeTicketArtifacts`, `forgeTicketArtifactFile` (a file's bytes, passed on unchanged) and
`forgeArtifactStorages`, each agent step's `delivers` and the definition's `ticketArtifactStorage` in the pipeline record, the draft edit
`set-ticket-artifact-storage` and a `save-agent-step`'s `delivers`, and what waits on User's kind `ticket-held`. That kind gains a value
in the fleet's closed list of attention kinds, which would raise `fleet`; it stays 12, since its one reader is Gaia's own page, which
the same Gaia serves: a page of Gaia 4.8 or older that stays open across the update shows a held ticket's entry without its kind's word
until it is loaded again, and its text, forge's `metaText`, as sent. Gaia 4.10 reads forge 6.2 and only adds the record's hooks: each
hook point's hooks in a definition, a change's hook rows, the draft edits `add-hook`, `save-hook`, `move-hook` and `remove-hook`, a
refused edit's place at a hook's row, and the board's `pipeline.record.hookRules`, a new hook's fields and what each hook point offers;
no route and no page contract version changes. Gaia 4.11 reads forge 6.3 and only adds a ticket's hook runs: a waiting ticket's
`hookPoint` (each hook of its wait with where it stands, its runs with their outcomes, User's moves with who and why, and the two moves
forge takes now), the forecast steps `at-hook-point` and `hook-run`, the board commands `ticket-hook-run-again` and
`ticket-hook-move-past` (`{ticketId, hookId, reason}`, refused `hook-not-waiting` or `hook-move-without-reason` with the forge's
sentence), and what waits on User's kind `hook-wait`, which opens the ticket's artifacts as `ticket-held` does; `fleet` stays 12 for the
reason 4.9 gives, and no route and no page contract version changes. Gaia 4.12 reads forge 6.4 and only adds the approvals' lists: on
each approval of a definition "You must sign off" (`mustSignOff`), "You also see" (`alsoSee`) and `showMe`, and on Approve the code
`askedAgainAfterMergeThresholdLines`; a hook done by User (`workDoneBy: 'you'`, with an approval's lists, which may name the code); a
file the forge keeps (`kept-by-forge`, `meta.json` or `code-approval-notes`) in a hook's Context or Reads; a `save-approval-step`'s
lists, "Show me" and threshold, each `null` to keep the stored value; and in `pipeline.record.hookRules` the new hook done by User and,
at each hook point, `doneByYou`, `signsOffTheCode` and `keptByForgeFiles`. No route and no page contract version changes. Gaia 4.13
reads forge 7.0, which serves no ticket's documents route: the page's documents route reads a ticket's artifacts, each markdown file with
its edit session, and the spec's and plan's current text, and the page's ticket artifacts carry each version's `number` and a markdown
file's `session` (keys they only add). The board commands of a ticket's documents become the edit session's, by the file's name
(`artifact-session-save`, `-comment`, `-comment-withdraw`, `-proposal-apply`, `-proposal-discard`, `-mode-set`, `-turn-stop`, `-compact`,
`-clear` and `artifact-findings-send`), `ticket-document-approve` stays, and no kind asks for an effect reading, so `gaiaBoardCommand` is
5; the page's documents carry each document's `fileName` and no `constitutionCommit` or `constitutionNumber`, so `gaiaTicketDocuments` is
2; no effect reading and no plan out of date reach the page. Gaia 4.14 reads forge 7.1 and only adds: a ticket's `approval` (the
approval or hook done by User it waits at, since when, and each file it asks for with its current and signed-off versions and its
standing), its `waivers` and its `answeredQuestions`; what waits on User's kind `sign-off`, worded "Sign off", with the stamp word
`waiting since`, counted on Tickets and opening the ticket; and the board command `ticket-sign-off` (`{ticketId, signOffs}`, `signOffs`
each `{file, version}`, `null` for the code or for the version shown, or `null` for every open file), sent as the forge's
`ticket-sign-off`. Forge 7.1 serves no `commit` on a ticket, so the page's `commit` reads `null` until the page drops it. No route and no
page contract version changes. Gaia 4.15 reads forge 7.2 and only adds: a ticket's `codeApproval` at Approve the code (its stage, the
review's number, the review under way, an ask again with the agent's change at the merge, an abandoned or stalled bring-up, the gates the
code last passed, the summary git read of its branch, the notes of earlier reviews and the moves the forge takes), its `movesByHand`, an
approval's `movePastOffered`, a hook's `redsAccepted` and its offer `ticket-hook-red-accept`; what waits on User's kinds
`code-asked-again` ("Asked again") and `bring-up-stalled` ("Stalled"), counted on Tickets and opening the ticket; and the board commands
`code-approve` (`{ticketId, notes, confirmed}`), `code-bring-up`, `code-review-as-it-is`, `code-bring-up-abandon` (`{ticketId,
confirmed}`), `ticket-approval-move-past` (`{ticketId, reason}`) and `ticket-hook-red-accept` (`{ticketId, hookId, reason}`), each sent as
the forge's kind. Forge 7.2 takes no `merge-accept` or `merge-update`: the page's two kinds of those names, which only views that predate
the approval of the code send, go to the forge as `code-approve` with no notes and nothing confirmed and as `code-bring-up`. No route and
no page contract version changes. Gaia 4.16 reads forge 7.3 and only adds the agent steps' and gate steps' fields: on each agent step of a
definition its Context (`context`, files an earlier row delivers or the constitution), on Spec, Ticket and Plan `turnsUntilFirstDelivery`,
on Plan `howThePlanIsMade`, on Builder, Reviewer and Re-review `boundTurns`, on the reviewers `readsTheCode`, on each gate step
`whenAGateFails` (`returns-the-work` with its count, or `halts-for-you`), on Build gates and Review gates `enabled` and on Airlock merge
`runMergeGates`; a `save-agent-step`'s and a `save-gate-step`'s new fields, each `null` to keep the stored value; and a gate step's key in
`set-step-switch`. A refusal raised inside an edit and a refused `pipeline-update` come with their place, which the page reads as any
place. No route and no page contract version changes. Gaia 4.17 reads forge 7.4 and only adds, in the board's `pipelineRecord`, the gates'
statistics (`gateStatistics`: `runsCountedAtMost` and, for each gate of the applied version, `gateId`, `source` (`runs`, `benchmark` or
`none`), `typicalMilliseconds`, `redCount` and `runsCounted`) and `prepareStepsRun`, and on each profile run its gate's `gateId`. No route
and no page contract version changes. Gaia 4.18 reads forge 7.5 and adds three routes, `forgeBoardDocuments`, `forgeBoardDocumentVersions`
and `forgeBoardDocumentVersion`, each read afresh from the forge's board documents and answered under `gaiaBoardArtifacts`; the draft's
`artifactChanges`, `leftDialogs` and `updateRequest` and a version's `boardDocumentsCommit`; the edits `write-board-document` (`{document,
markdown}`), `copy-instructions` and `return-instructions-to-default` (`{agentStep}`) and an `add-hook`'s `reservedHookId`; the commands
`pipeline-dialog-leave` (`{dialog, unsavedEdit}`, "Add a hook" left the first time with a `null` reserved id) and `pipeline-dialog-drop`
(`{dialog}`); and a `pipeline-update` whose board artifacts wait for their commit answers the draft in place of a version. Gaia 4.19 reads
forge 7.6 and adds one route, `forgeTicketCodeChange`, read afresh from the forge's code change of a ticket and answered under
`gaiaTicketCodeChange`: the change of its branch since it left its line, each commit with who in the ticket's runs made it (`madeBy`, a
step's, a hook's, a bring-up's or the Airlock's job, or the person at a review; `null` for a commit no run made), the files and git's diff,
or `no-branch` or `unreadable`. A ticket's artifacts add, as keys only, `currentStep`, the `pipeline` the ticket runs on (its phases, the
version it was filed under and each hook point's list with its standing, its version and its hooks), each version's `madeFrom` and a
file's `deliveringHookId` beside `deliveringRowId`, which stays `null` for a hook's file; the board's Approve the code adds
`bringUpGates`, each gate with its standing. No other page contract version changes. Gaia 4.20 reads forge 7.7 and only adds: the
setup walks five steps, `billing`, `research`, `constitution`, `pipeline` and `apply`, which Gaia's model and the page's types name alone
(an earlier forge's `agent` reads as Billing, behind which the agent is chosen, and its `design` as Pipeline); the record's `shownStep`,
`leftAt` and `agentNotFound`; beside it `continueHold`, the hold of the current step's Continue that the page words, `billingKey`, the
billing key's variable and whether it is set, and `apply`, the paths Apply commits and the storage the setup's draft names; a draft
change's row of a board artifact (`{kind: 'artifact', artifact}`) and the draft's `artifactAgent`, the pipeline agent beside a board
artifact; in `gateStatistics`, after the applied version's gates, each gate of the setup's draft that the applied version lacks; each
forge's `pipeline` on the fleet document, read from its monitor alone; and the commands `pipeline-setup-start` with no
agent, `pipeline-setup-step` with the move `open` and `pipeline-document-agent-start`, `-message`, `-writes` and `-proposal`, relayed as
the forge's. No route and no page contract version changes. Gaia 4.21 reads forge 7.8, drops what it retired and raises its minimum
supported to 4.21, after the raise to 4.16 that dropped the route of a ticket's spec and plan, whose page contract `gaiaTicketDocuments`
is gone with it. The board leaves the old pipeline document, its flow, history and choices, the setup record's `mode`, `constitution`,
`edits`, `annotations` and `readByRoles`, the job state `merging-main`, the attention kind `merge-accept`, and reads the board's
settings (`boardSettings`: the stored billing and whether the Assistant is on), each job's `boundTurns` in place of `callBudget`, the
Apply's `versionNumber` and a step's ending `cannot-run` (`gaiaBoard` 6; the fleet's `gaiaFleetDocument` 13, with no `merge-accept`
and no setup `mode`); the board commands lose the ticket document kinds, `pipeline-agent-advise`, `pipeline-update-start`, the setup
draft's edit, undo and discard and `pipeline-constitution-edit` (`gaiaBoardCommand` 6); the pipeline's record adds each prepare step's
`prepareStepStatistics` and an Apply's reason `board-document-on-main` (`gaiaPipelineRecord` 2); and a board artifact committed outside
a version names its commit's author and time (`gaiaBoardArtifacts` 2). No route version changes.

Gaia 4.21 supports forge 7.9, whose one change is its answer to a command that changes the applied pipeline or the board settings,
which Gaia does not read: no route, no page contract and no Gaia version changes.

Gaia 4.22 supports forge 7.10, which serves each ticket's recorded commits, passed over since no screen draws them yet, and drops what
Gaia no longer reads: the board's default instruction lists, reading rules and fixed documents (`limits`), the document standing
`out-of-date`, and a draft's changes. The page's board loses the same `limits` keys and the standing; the page and the server ship
together, so no page contract changes for it.

Gaia 4.22 serves no profile stream, `forgeProfileStream`, which no screen read and no page of 4.21 opened, so no client needs it and the
minimum stays 4.21; the board's conversation events lose a profile stream's `line` with it, and `gaiaBoard` stays 6. It adds
`forgeTicketFolderOpening`, which opens a ticket's folder in the Finder at the path the ticket's artifacts name, read from the forge at
each ask, and never at a path the request names; it takes no body and answers no document, so no page contract changes.

Gaia 4.23 drops the command `fleet-look-again` (`gaiaCommand` 6) and raises its minimum supported to 4.23: the forge watch now reads
again by itself what Look again asked for, a dormant forge's folder, a forge it cannot talk to and the installed program's versions, each
on an interval of its own (`docs/architecture.md`, "A reading, from forge to screen").

## Versioned contracts

Each document, program answer and message channel names the version its key carries, a whole number; each stored file its format
version, major.minor.

| Key in `CONTRACT_VERSIONS` or `PAGE_CONTRACT_VERSIONS` | Version | Version key | What and where | Gaia | Defined in | Served by |
| --- | --- | --- | --- | --- | --- | --- |
| `forgeRegistry` | 2.0 | `version`, `minor` | `~/.forge-monitor/projects.json`, the registry every forge of the account writes itself into | reads | `src/adapters/forge-registry/RegistryFile.ts` | the forge; `program` per entry with F9 |
| `forgeIdentity` | 1 | `identityVersion` | a Hephaestus's open `GET /api/v1/identity`; its `contracts` names the version of each contract below that the forge serves | reads | `forge-contracts/IdentityDocument`, `src/adapters/forge-api/IdentityIngestion.ts` | the forge; one without the version key or `contracts` is older than Gaia reads |
| `forgeBoardSummary` | 3 | `summaryVersion` | a Hephaestus's open `GET /api/v3/summary`, polled for a forge whose registry entry names no token file | reads | `forge-contracts/BoardSummaryDocument`, `src/adapters/forge-api/BoardSummaryIngestion.ts` | the forge |
| `forgeMonitor` | 6 | `monitorVersion` | a Hephaestus's `GET /api/v5/monitor` and each `monitor` event of `GET /api/v5/monitor/events`, with the bearer token | reads | `forge-contracts/MonitorSnapshotDocument`, `src/adapters/forge-api/MonitorSnapshotIngestion.ts` | the forge at 2.0: a typed target on each entry, no Flint's brain; at 3.0: the process's facts under `hephaestus`; at 4.0: the state `restarting` and the warning kind `restart-failed` |
| `forgeControl` | 3 | `contracts.control` of the identity | a Hephaestus's `POST /api/v3/commands`, with the bearer token | sends | `forge-contracts/ForgeControlCommand` | the forge at 3.0, which named the four lifecycle kinds for Hephaestus; forge keeps `contracts.control` at 3 while a minor adds kinds, since a client compares it for equality |
| `forgeProgramAnswer` | 3 | `answerVersion` | the forge program's JSON on standard output, for each verb Gaia runs (`start`, `stop`, `init`, `update`, `version`, the machine limit); `version` names the Talos protocol version the program starts from forge 1.23 (2); `update` names its restart in `restart` and `restartStep` from forge 4.0 (3) | reads | `src/adapters/forge-program/@types/ForgeProgramAnswer.ts`, `utils/ForgeAnswerMapUtil.ts` | the forge from F8 |
| `forgeMachineLimits` | 1.0 | `version`, `minor` | `~/.forge-monitor/machine-limits.json`, the machine-wide agent limit | never reads: the limit arrives in the monitor snapshot and is set through the control contract | the forge alone | the forge from F6 |
| `gaiaSettings` | 2.0 | `version`, `minor` | `~/.gaia/settings.json`; at 2.0 the notification kind of the reviews and the approvals of the code is renamed, and a file of 1.0 is refused and set up again | reads and writes | `src/adapters/gaia-files/@types/StoredSettings.ts`, `SettingsFile.ts`, `SettingsWriter.ts` | Gaia |
| `gaiaFleetDocument` | 13 | `fleetVersion` | `GET /api/v12/fleet` and the `fleet` event of `GET /api/v12/events`, which opens on a `handshake` event and carries Gaia's `systemVersion` in every event; in Gaia 4.21, no attention kind `merge-accept` and no setup `mode` on a forge's `pipeline` (13) | serves; the page reads | `page/@types/FleetDocument.ts`, mapped out by `src/adapters/page-api/FleetDocumentMapUtil.ts` | Gaia; each forge's `program`, the one its registry entry names, from Gaia 1.1; from Gaia 4.5 Gaia's own `update` under `gaia` (a key it only adds) |
| `gaiaCommand` | 6 | `commandVersion` | the body of `POST /api/v6/commands`; from Gaia 4.5 the kinds `gaia-update-check`, `gaia-update`, `gaia-restart`, `gaia-reboot` and `gaia-quit`, which it only adds; from Gaia 4.23 no `fleet-look-again`, since the watch reads again by itself what it asked for (6) | the page sends; the server reads | `page/@types/CommandDocument.ts`, read in by `src/adapters/page-api/GaiaCommandIngestion.ts` | Gaia |
| `gaiaCommandAnswer` | 3 | `answerVersion` | the answer of `POST /api/v6/commands`, with one answer per forge for `fleet-outage-resume` in `forges` and the git repository that holds a chosen folder in `repositoryRoot` (keys it only adds) | serves; the page reads | `page/@types/CommandDocument.ts`, mapped out by `src/adapters/page-api/PageAnswerMapUtil.ts` | Gaia |
| `gaiaHealth` | 1 | `healthVersion` | the open `GET /api/v1/health` | serves; the launcher and a second `serve` read | `src/adapters/gaia-server/HealthDocument.ts` | Gaia |
| `gaiaBoard` | 6 | `boardVersion` | one forge's board as the page reads it, with `assistantIsOn` (a key it only adds), from Gaia 4.1 the forge's `agent` (`BoardAgentDocuments.ts`, with `otherForgesFollowingMachine`, which Gaia counts across its forges, `null` while one of them is not read), a job's `notLaunched`, the setup step `agent` and the record's `agent` and `tools` (keys it only adds), the spec and plan roles, approvals and steps and a ticket's `documents` (2), the agent step before billing, the record's `billing` `null` until chosen, each vendor's `billingOptions` and the not-launched cause `billing-not-offered` (3), from Gaia 4.4 a decision's `document`, `anchor` and `placement`, an option's `letter` and each ticket's `draft` (keys it only adds), a ticket's `track`, `trackMerge`, `trackProposal` and `settlesADependencyOnAnotherLine` in place of `group` and `releasesGroup`, an epic's `track` (`BoardTrackDocument`, each offer's refusal the forge's sentence) and `mergedToMainAt`, the forecast steps' `track` and `await-merge-with-main`, the pipeline's `tracks` and `trackLevels` and the record's `openedAtTrack` and `tracks` (4), from Gaia 4.7 no entity, crossing stage, proto-track gate set or setup step `entities` (5), from Gaia 4.8 the pipeline's `record` (`BoardPipelineRecordDocuments.ts`, a key it only adds), each event of its relayed board stream (a change signal) and each relayed conversation event (a job stream's `history` and `message`, a profile stream's `line` until Gaia 4.22); from Gaia 4.21 no old pipeline document, flow, history or choices, no setup `mode`, `constitution`, `edits`, `annotations` or `readByRoles`, no job state `merging-main` or attention kind `merge-accept`, a job's `boundTurns` in place of `callBudget`, the board's `boardSettings`, the Apply's `versionNumber` and the step ending `cannot-run` (6) | serves; the page reads | `page/@types/board/BoardDocument.ts`, `BoardEventDocument.ts`, `ConversationDocument.ts`, mapped out by `src/adapters/page-api/BoardDocumentMapUtil.ts` | Gaia, at `forgeBoard` and in the two relayed streams |
| `gaiaBoardCommand` | 6 | `boardCommandVersion` | the body of a board command the page posts for one forge; each kind keeps the forge's kind name, with Gaia's payload; from Gaia 4.8 the pipeline draft's `pipeline-edit`, `pipeline-edit-check`, `pipeline-update`, `pipeline-discard` and `pipeline-rollback` (kinds it only adds); `pipeline-assistant-set`, and from Gaia 4.1 `agent-look-again`, `pipeline-agent-set`, `pipeline-setup-agent`, `pipeline-tools-set`, the draft edit `tools`, the start's `agent` and the forge's control kind `machine-agent-program-set`, are kinds and keys it only adds; the `ticket-writing` draft edit and the ticket document kinds (2); `pipeline-setup-start` with its `agent` required and no billing, and `pipeline-agent-set`'s optional `billing`, stored with the agent, which the forge's settings send while the pipeline's billing is not a way the agent bills (3); from Gaia 4.4 the `note` beside a `decision-answer`'s letters (a key it only adds); from Gaia 4.6 the kinds `ticket-track-set`, `track-merge-to-main`, `track-bring-main-in`, `track-kind-set` and `track-kind-switch-cancel`, the draft edit `within-track`, and `track` beside `entity` on `pipeline-update-start`, `pipeline-agent-advise` and `gate-profile-start`, which page and server ship together; from Gaia 4.7 no `entity`, `track`, `isACopy`, `wholeBatch` or draft edits `entity`, `within-entity` and `within-track` (4); from Gaia 4.13 the edit session's kinds by a file's name in place of the ticket document kinds but `ticket-document-approve`, and no `ticket-document-effect-read` (5); from Gaia 4.21 no ticket document kind, `pipeline-agent-advise`, `pipeline-update-start`, `pipeline-draft-edit`, `-undo` or `-discard` or `pipeline-constitution-edit` (6) | the page sends; the server reads | `page/@types/board/BoardCommandDocument.ts`, read in by `src/adapters/page-api/BoardCommandIngestion.ts` and sent as the forge's command by `src/adapters/forge-api/utils/BoardCommandMapUtil.ts` | Gaia |
| `gaiaBoardStream` | 2 | `boardStreamVersion` | the `handshake` that opens every relayed board stream, with Gaia's and the forge's system versions, written with no id; the part `documents` (2) | serves; the page reads | `page/@types/board/BoardRelayDocuments.ts`, mapped out by `src/adapters/page-api/BoardRelayAnswerMapUtil.ts` | Gaia, at `forgeBoardEvents` and `forgeJobStream` |
| `gaiaBoardCommandAnswer` | 1 | `boardCommandAnswerVersion` | the answer to a board command: applied, with the job it started and `writtenVersionNumber`, the version a ticket document's save left at the head (a key it only adds), from Gaia 4.8 `pipelineRecordResult`, the draft or version a command of the pipeline's draft left, and `draftRefusalPlace`, the row and field a refused edit of that draft falls at (keys it only adds), refused with the forge's sentence or Gaia's own, held for an install change, unreachable or of unknown outcome | serves; the page reads | `page/@types/board/BoardRelayDocuments.ts`, mapped out by `src/adapters/page-api/BoardRelayAnswerMapUtil.ts` | Gaia, at `forgeCommands` |
| `gaiaPictureUploadAnswer` | 1 | `pictureUploadAnswerVersion` | the answer to a picture the page uploads for one forge | serves; the page reads | `page/@types/board/BoardRelayDocuments.ts`, mapped out by `src/adapters/page-api/BoardRelayAnswerMapUtil.ts` | Gaia, at `forgePictureUpload` |
| `gaiaDiagramFrame` | 1 | `protocolVersion` | each message between the page and a diagram frame, both ways, under the protocol name `gaia-diagram-frame` | the page and the frame send and read | `page/shared/@types/DiagramFrameMessages.ts`, answered by `page/diagram-frame/DiagramFrameScript.ts` | Gaia, in the frame served at `/diagram-frame/` |
| `gaiaArtifactFrame` | 2 | `protocolVersion` | each message between the page and an HTML artifact's frame, both ways, under the protocol name `gaia-artifact-frame`: the frame says it is ready and the page sends the artifact's HTML once; with it a load token drawn for the frame, which the artifact's own load answers with (2) | the page and the frame send and read | `page/shared/@types/ArtifactFrameMessages.ts`, answered by `page/artifact-frame/ArtifactFrameScript.ts` | Gaia, in the frame served at `/artifact-frame/` |
| `gaiaPipelineRecord` | 2 | `pipelineRecordVersion` | the pipeline's record as the page reads it from Gaia 4.8: its versions, one version with its definition, and its one draft with the count of its changes; a forge's refusal, such as a version it holds no file of, answers as the forge's sentence, and one of Gaia's as its code with Gaia's sentence; from Gaia 4.21 each prepare step's `prepareStepStatistics` and the Apply reason `board-document-on-main` (2) | serves; the page reads | `page/@types/board/BoardPipelineRecordDocuments.ts`, mapped out by `src/adapters/page-api/PipelineRecordDocumentMapUtil.ts` | Gaia, at `forgePipelineVersions`, `forgePipelineVersion` and `forgePipelineDraft` |
| `gaiaBoardArtifacts` | 2 | `boardArtifactsVersion` | a forge's board artifacts as the page reads them from Gaia 4.18: the constitution, each step's instructions with the forge's default, the copy and its origin, each agent hook's own, who applied each and the Board artifacts of the applied version and of the draft; a board artifact's versions and its text at one of them; a forge's refusal answers as the forge's sentence; from Gaia 4.21 a board artifact committed outside a version names its commit's author and time (2) | serves; the page reads | `page/@types/board/BoardArtifactsDocuments.ts`, mapped out by `src/adapters/page-api/BoardArtifactsDocumentMapUtil.ts` | Gaia, at `forgeBoardDocuments`, `forgeBoardDocumentVersions` and `forgeBoardDocumentVersion` |
| `gaiaTicketArtifacts` | 1 | `ticketArtifactsVersion` | a ticket's artifacts and the storages installed on a forge's machine as the page reads them from Gaia 4.9: each file with its versions and who delivers it, or the hold on a ticket whose record cannot be used; from Gaia 4.19 the ticket's current step and pipeline, each version's `madeFrom` and a hook as a file's deliverer (keys it only adds); a forge's refusal, such as no ticket, answers as the forge's sentence | serves; the page reads | `page/@types/board/TicketArtifactsDocuments.ts`, mapped out by `src/adapters/page-api/TicketArtifactsDocumentMapUtil.ts` | Gaia, at `forgeTicketArtifacts` and `forgeArtifactStorages` |
| `gaiaTicketCodeChange` | 1 | `ticketCodeChangeVersion` | a ticket's code change as the page reads it from Gaia 4.19 for "Open the diff": its branch and the line it lands on, each commit with who in the ticket's runs made it, the files and git's diff, or no branch or none readable; a forge's refusal, such as no ticket, answers as the forge's sentence | serves; the page reads | `page/@types/board/TicketCodeChangeDocuments.ts`, mapped out by `src/adapters/page-api/TicketCodeChangeDocumentMapUtil.ts` | Gaia, at `forgeTicketCodeChange` |
| `gaiaCrashLog` | 1 | `crashLogVersion` | one crash log of a forge that serves again, read through its API when User opens it, once per start of its Hephaestus | serves; the page reads | `page/@types/CrashLogDocument.ts`, mapped out by `src/adapters/page-api/CrashLogDocumentMapUtil.ts` | Gaia, at `forgeCrashLog` |
| `gaiaProgramAnswer` | 1 | `answerVersion` | `gaia version --json` on standard output | writes | `src/Main.ts` | Gaia |
| `boundaryRecording` | 1.0 | `recordingVersion`, `recordingMinor` | `src/testing/recordings/<os>/<name>.json`, a boundary's recorded answers; test-only | writes in `bun run record`, reads in specs and verify | `src/testing/BoundaryRecordings.ts` | Gaia |

The forge's requirements are in `docs/forge-requirements.md`: forge 1.0 meets V1 to V6, V8 and V9. Every fixture of a forge contract is recorded from a forge
that serves it (`bun run record <name>`), and `bun run verify` fails on a forge recording stamped `authored`. From this repository's
forge 7.10: `hephaestus-fetch-supported-forge`, the forge in each situation, Example Storefront before any setup with no pipeline and no
record, then at work with its jobs the pipeline agent of a setup started with the agent the board offers and the subscription, at its
research step, and the product owner of an intake User started, since a new board's Assistant is off; `hephaestus-fetch-board`, Example Storefront's board as the relay reads it:
the board document (with a draft ticket and a committed one; a pipeline applied with one gate by a first setup through its five steps,
with the Assistant switched on, its agent pinned to the program the board offers; an agent's question with its
recommendation, escalated to User; an open incident and a defaulted one's notice, left in the stopped forge's store as an ended Assistant turn
leaves them, since the fake agent asks nothing; and a second setup at its constitution whose agent's open question holds Continue and
Apply refuses as `setup-question-open`, its draft's new gate profiled before Apply as its benchmark in the gates' statistics), the setup
shown at its research while it stands at its constitution, a `pipeline-update-start` refused `setup-mode-retired`, and refused
another's token; the board's event stream from its start and from its first event's id; a board command applied,
refused with its code, fields and sentence, a sign-off refused at a ticket at no approval, a red's accept and a move by hand refused
there, an approval of the code and a bring-up refused off Approve the code, of an unknown kind, and answered 423 while launches are held for an install change, with the
board's notice in that hold; a picture accepted and read back, refused as too large and as no picture; a product owner job's stream (its handshake
and an empty history, since the fake agent writes no conversation) and a gate profile run's output; the first setup record at its billing
step, started with its agent, with no billing chosen; and an intake's product owner standing not launched once the program its agent was pinned to is gone, with the
look again and the board after it, whose program check does not run; and Example Checkout, a second board whose one gate forge runs alone
and whose code User approves, its two tickets driven by the fake agent that reports past a build and a review to Approve the code, then one
approved and delivered and the other moved past it by hand); and `hephaestus-fetch-versions`, the forge answering older (1.0), one minor ahead (5.1) and newer (6.1) through its
test setting `FORGE_VERSIONS_ANSWER`, and a forge from before system versions, serving no `/api/versions`;
`hephaestus-fetch-pipeline-versions`, Example Catalogue's versions, none before one is applied and three after a `gate` verb, an edit and
Update through the API and a rollback through the API; `hephaestus-fetch-pipeline-version`, the version a `gate` verb applied with its gate
and the prepare step before it, and a number no version file holds; `hephaestus-fetch-pipeline-draft`, its draft, none, opened by an edit
through the API with the board after it, an edit checked, an edit refused at a gate's row with its place, a script hook added after the
build and one refused at its row, Approve the code's lists, "Show me" and threshold saved and an approval with nothing to sign off refused
at its field, a hook done by User added beside the script hook given `meta.json` with the board after it, an agent step's Context and
bounds, the plan's way, a gate step's count and the gate steps' switches saved, a builder bound under one turn refused at its field, a
refusal raised inside an edit placed at the hook whose file a later save no longer delivers, Update refused at the builder's Context entry,
Update, Discard, a rollback refused beside a draft with changes and one that discards it;
`hephaestus-fetch-ticket-artifacts`, Example Atelier's installed storages before and after its first version is applied, a filed ticket's
artifacts (its own document not delivered yet and the `meta.json` forge keeps), that document asked for as bytes and refused, an unknown
ticket, the document then handed over twice by hand (listed delivered with its versions and deliverer, its bytes served now and at the
earlier version, the current ones bytes no text decoding keeps), its code change with no branch, then with a commit on its branch made by
hand, and for an unknown ticket, and the ticket held once its `meta.json` is changed by hand;
`hephaestus-fetch-ticket-documents`, Example Bookshop with a pipeline stored in the spec-then-plan route and two drafts: the edit
session's save of one draft's spec, which opens its documents, with the board's events up to the `documents` event, the ticket's
artifacts, the spec's text and the board read after it; the spec agent's question, the approval it refuses and its answer; the session's
comment, Compact and Clear, and a comment on a file that is no markdown refused; the other draft's artifacts and no ticket's refused.
Every situation is a forge at a
system version. Each answer keeps its content type, and an answer read as bytes, such as a picture, is recorded in base64.

## A forge's board, in Gaia's model

Gaia reads a forge's board into its own model at its boundary (decision 51) and holds the last one read per forge, never written back
(decision 47). The model is `src/shared/@types/board/`, `ForgeBoard` at its root, written in Gaia's own unions; the page's board contract
is a separate document Gaia serves.

- **The board document**, `GET /api/v6/board` (`forge-contracts/ForgeBoardDocument`), carries no version key: its version is the `board`
  endpoint's, derived from forge's registry at `SUPPORTED_FORGE_VERSION`. `src/adapters/forge-api/BoardStateIngestion.ts` checks the keys
  Gaia reads against `constants/BoardDocumentShapes.ts`, each shape typed `satisfies ShapeOf<>` against the contract, and maps through
  `utils/BoardMapUtil.ts` and `utils/PipelineMapUtil.ts`; a missing key or a value outside a value list makes it malformed and is named.
  The forge renders no HTML: a ticket's `bodyMarkdown`, an epic description's `descriptionMarkdown` and the pipeline setup's
  `constitutionMarkdown` arrive as Markdown, and the model holds them as Markdown under the same names.
  The shapes are the inventory of what the board's views read plus the facts forge serves; a key no view reads is named `passed-over`
  (the restart warning, which `warnings` words, confinement, a gate's `definedBy` and
  `forgeOnly`, a draft's `baseBlob`, the setup record's `baseContentHash` and `applyRequest`, the Apply state's
  `commitJobId`, a checked gate's outcomes and durations, an annotation's `lineIndex`, an edge's `edgeId`, an application's `appliedBy`).
- **The Assistant's switch** is the stored pipeline's `assistant` key, which the forge writes only while the switch is on. `BoardMapUtil`
  reads it into the board's `assistantIsOn`, off while the key is absent and while no readable pipeline is stored, and the page reads it
  under the same name. A press in the Assistant tab sends the forge's `pipeline-assistant-set` with `on`, and the switch shows the next
  board the forge serves, never its own guess.
- **What a waiting job follows** (`waitsFor`) is served in the forge's presence, `GET /api/v1/presence`
  (`forge-contracts/ForgePresenceDocument`), not in its board. The forge watch has the one presence reader: it reads once per change of
  a live forge's monitor snapshot, never on a timer, for its supervision, its interrupted work and its crash logs, and the board route,
  only when the board holds an interrupted job or a lost line, asks that reader for a read after now (`presenceReadingAfterNow`), sharing
  the read on its way; a presence that does not ingest, or a forge whose monitor the watch does not follow, leaves every wait `null`.
  `src/adapters/forge-api/PresenceIngestion.ts` is its one ingestion. A crash log is read by its number
  (`GET /api/v1/crash-log?number=<n>`, `CrashLogIngestion.ts`) only when User opens it.
- **A ticket's documents** in the spec-then-plan route, its spec and its plan, are markdown files among the ticket's artifacts, read as
  the next item says: from forge 7.0 each markdown file comes with its edit session (`ArtifactSessionDocuments`), checked
  against `constants/ArtifactSessionShapes.ts` within the artifacts' shapes and mapped through `utils/ArtifactSessionMapUtil.ts`.
  The board carries only each ticket's documents summary, and the board stream's `documents` event, sent when a ticket's sessions
  move, asks the page's editor to read the ticket's artifacts again. The forge fills the old pipeline's `ticketWriting` from the applied
  version's Ticket phase route, `one-ticket` for the single-ticket route; a builder's or reviewer's `documents` read only where the forge
  still serves them, and a version holds none.
- **The pipeline's record**, from forge 6.0, is read twice over. The board's `pipelineRecord` (the applied version with its definition,
  and where the one draft stands: its revision, its count of changes and whether it differs) maps into the board's `pipeline.record`,
  beside the old `applied`, which the forge fills from the same version and its board settings for the old Pipeline tab. The versions,
  one version and the draft with the count of its changes are read afresh on each ask of the page's three routes
  (`GET /api/v1/pipeline/versions`, `.../versions/{versionNumber}`, `.../draft`, `forge-contracts/PipelineRecordDocuments`), never held;
  each answers a union of reading verdicts, which `src/adapters/forge-api/PipelineRecordIngestion.ts` checks by the shape of the verdict it
  names (`constants/PipelineRecordShapes.ts`) and maps through `utils/PipelineRecordMapUtil.ts`; the forge's 404 for a version it holds
  no file of keeps its code, fields and sentence. The draft's five commands are relayed as every board command; an applied one's `result`
  is read into `pipelineRecordResult`, and a refused edit's `fields.place` into `draftRefusalPlace`, `null` where it names none or Gaia
  cannot read it, so the view shows the refusal at the top. An edit naming a gate or prepare step id not of the form the forge issues
  never leaves Gaia.
- **A ticket's artifacts**, from forge 6.1, are read afresh on each ask of the page's three routes (`GET /api/v1/tickets/<ticketId>/artifacts`,
  `.../artifacts/<fileName>?version=<version>`, `GET /api/v1/artifact-storages`, `forge-contracts/TicketArtifactsDocuments`), never held.
  `src/adapters/forge-api/TicketArtifactsIngestion.ts` checks the list and the storages against `constants/TicketArtifactsShapes.ts` and
  maps them through `utils/TicketArtifactsMapUtil.ts`: each file with its group, its delivering row, its Delivers entry, its standing,
  its versions, its sign-offs and its step's standing, or the hold on a ticket whose `meta.json` cannot be used, with the forge's
  sentence; the forge's 404 for no ticket keeps its code, fields and sentence. A file's bytes pass Gaia's server unchanged, as
  `application/octet-stream` under `nosniff`, a `sandbox` policy and `no-store`, and the page decides by the file's name how to show
  them; a file the forge does not serve, and a version that is no SHA-256, are Gaia's `not-found`. The pipeline record carries each agent
  step's `delivers` and the definition's `ticketArtifactStorage`, and the draft edit `set-ticket-artifact-storage` is relayed as every
  edit. A held ticket waits on User as the kind `ticket-held`, worded by the forge, and from forge 6.3 a ticket whose hook could not run,
  or whose hook's no halts for User, as the kind `hook-wait`. An unreadable tracker of the older ticket store reaches
  the page only as the forge's refusal sentence, which Gaia shows as it is.
- **A spec or plan agent's question** (forge 4.4, V15) is an open decision like any other, read with its `document`, its `anchor` (Gaia's
  `BoardCommentAnchor`, mapped by the same mapper as a comment's) and its `placement` on the head, each `null` on a decision no document
  agent asked; every option carries the forge's `letter`. Each ticket being written carries its `draft` (stage, what waits on User, its
  agent, when the wait began), read only where the forge serves it. An answer to such a question is the board's `decision-answer` with an
  optional `note` beside the letters, which the server trims and leaves out when blank; the forge's refusal of a document's approval while
  the question is open, `document-has-open-questions`, reaches the page as the forge's sentence. The answer comes back on the documents as a
  message whose `decisionId` names the decision and whose `answer` holds its parts, which the page shows without reading the message's
  text.
- **The jobs a network outage left waiting** are told from presence alone, by one rule (`src/features/fleet/utils/OutageEndingUtil.ts`):
  a job of the interrupted work whose cause is `network-outage` and which waits for an instruction. Each forge's count and the fleet's
  total are served in the fleet document, and `fleet-outage-resume` sends each forge whose API answers the forge's
  `interrupted-work-resume` with the target `network-outage`, one forge after another.
- **The running and the newest Hephaestus and Talos** (`runningVersions`): the running Hephaestus's code version is its identity's, the
  running Talos's protocol and code versions are its presence's `talos`; the newest are the installed program's `codeVersion` and
  `talosProtocolVersion` from `forge version --json`, run when a registry check follows the forge afresh and when User looks again,
  never on a timer of its own. A newer installed version marks the pair in the forge bar and restarts nothing; Restart Hephaestus sends
  `forge-restart` (the checked restart to the code on disk) and Restart Talos `forge-talos-restart`, the forge's clean quit after which its paused agents resume.
- **A forge's presence in the registry** is the entry's `presence` key (`serving`, `stopped`, `handed-over` or `crashed` with its crash
  summary), read by `src/adapters/forge-registry/utils/RegistryMapUtil.ts`; a state Gaia does not know reads as no presence. The fleet
  tells crashed, stopped, down and hung apart from it, Hephaestus's answer and the served supervision alone
  (`src/features/fleet/utils/ForgePresenceUtil.ts`); a forge at a version Gaia cannot talk to answered its versions, so it is never down.
- **A track** is an epic with a track mark: the epic's `track` holds its kind, branch, pending kind switch, state, merge tickets,
  unsettled tickets, its distance from main, when main last came in, each ticket's gate set, the dependencies it has not brought in, and
  one offer per track command. An offer the forge refuses carries the forge's own sentence, which Gaia keeps byte for byte as the
  offer's `refusalText` and drops its code. A ticket's line is its `track` (`null` on the main line); `settlesADependency` holds for a
  dependent on that line and `settlesADependencyOnAnotherLine` for a dependent on any other.
- **The value lists** map through `utils/VocabularyMapUtil.ts`, one record typed `Record<forge value, Gaia value>` per union, so a value
  forge adds is a compile error there and nowhere else.
- **The board event stream**, `GET /api/v4/events`, carries forge's internal board state in every event, never a contract document. Gaia
  reads only the event's name (`BoardEventIngestion.ts`): `board` asks for the board document anew through `ForgeClient.boardOf`, and each
  part event names its part.
- **The conversation stream and the command answer** have no type in `forge-contracts` yet; their shapes are typed against
  `src/adapters/forge-api/@types/ForgeStreamDocuments.ts`. `ConversationIngestion.ts` reads a job stream's `history` and `message`;
  `CommandAnswerIngestion.ts` reads a command's answer under `forgeControl`: 200 applied, with the job an
  applied command started, 423 held for an install change, any other status a refusal, its code, fields and sentence unchanged.

## The page's board contract

Gaia serves its page a board contract of its own (decision 51), `page/@types/board/`: field for field what the model holds, under Gaia's
names and unions, with the ordered lists the views iterate (`BoardVocabulary.ts`, held to the forge's order by a spec). The page imports
none of the model and no `forge-contracts` type.

- **Out:** `src/adapters/page-api/BoardDocumentMapUtil.ts` and `PipelineDocumentMapUtil.ts` name every key one by one. A forge's refusal
  becomes `{ refusedBy: 'forge', code, fields, text }` with the forge's sentence in `text`, byte for byte, even when it names a command
  (decision 45); a notice or a warning keeps its kind and facts, and its sentence passes through `ForgeSentenceUtil` by kind, a cause
  that names a command dropped. A served target stays `{ subject, id }`. Every event is a change signal, as the model reads it. The
  model's three Markdown fields leave as the page's `bodyHtml`, `descriptionHtml` and `constitutionHtml`, rendered on the server by
  `src/lib/markdown-render/MarkdownRenderer.ts`: `marked` with raw HTML escaped and a link or image kept only with an `http:`, `https:`
  or `mailto:` scheme or none, since an agent wrote the text. The page holds no Markdown parser and still shows each in a sandboxed frame.
- **In:** `src/adapters/page-api/BoardCommandIngestion.ts` checks `boardCommandVersion`, the kind and each key of the kind, and refuses a
  body as `malformed-body` (naming its keys) or `unknown-kind`. `src/adapters/forge-api/utils/BoardCommandMapUtil.ts` maps each kind
  through one table whose type pairs it with the contract's command of the same kind, so Gaia sends only kinds of
  `FORGE_CONTROL_COMMAND_KINDS`, never a kind the forge's command line alone runs. A key Gaia holds as `null` is absent from the forge's
  command. No view applies a command before the forge answers.
- **Relayed:** the `forge*` routes (`src/features/page-server/`) reach a forge through `ForgeAccess.ts`: the registry's entry, the
  watch's reading at the same address, a version verdict of `current` or `ahead`, and the token file read at each request; the token
  reaches no answer and no log line. The board is read afresh for each request, reads of one forge shared: a request that comes while a
  read is on its way waits for the next, so a burst of change signals costs at most two reads. A relayed stream opens with Gaia's
  `handshake` once the forge's own names the version the watch read, then re-emits each forge event under its name and id, mapped once
  per forge for every page stream that follows it (`BoardStreams.ts`); an event that does not ingest is dropped and logged, never
  forwarded raw. The page's `Last-Event-ID` and `after` reach the forge; a forge stream that ends ends the page's, and a page that goes
  stops the forge's. Statuses (`HttpStatusOfAnswer.ts`, the page server's one table): 200 answered, 400 a body that is no command
  Gaia knows, 404 an unregistered forge or an unknown picture, 409 a forge's refusal, 413 a body over its bound, 423 a forge's
  install hold, 501 a forge version Gaia cannot talk to, 502 a forge that does not answer, a document that does not ingest, an
  unreadable token file or a refused token.

## The install version

`GAIA_INSTALL_VERSION` (`src/shared/constants/InstallVersion.ts`) is the contract between Gaia and the `Gaia.app` it installs, kept apart
from `CONTRACT_VERSIONS` because it versions an installed artifact, not a document. `gaia install-app` writes it as `GaiaInstallVersion`
into the bundle's `Contents/Info.plist` (`resources/app-bundle/Info.plist.template`), `src/adapters/app-bundle/AppBundleInfoFile.ts` reads
it back, and the launcher refuses a bundle of another number before it starts anything. The health document and `gaia version --json` carry it as `installVersion`.

## Unversioned on purpose

- `~/.gaia/token`: a secret, written owner-only at every start (`src/features/page-server/ServerToken.ts`) and read by the launcher
  (`src/adapters/gaia-files/ServerTokenFile.ts`).
- The bodies of `POST /api/v1/session-codes` and `POST /api/v1/session`: an opaque one-time code and the session cookie it buys, as a
  Hephaestus's own (`src/features/page-server/routes/SessionRoutes.ts`); the routes themselves are versioned by path.
- `GET /api/versions`: its path and its shape never change, since it is what a client of any version reads first.
- A Hephaestus's token file, named by the registry's `hephaestus.tokenPath` (`src/adapters/forge-api/HephaestusTokenFile.ts`).
