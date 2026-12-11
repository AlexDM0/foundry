# Architecture tests and testing

> **Question:** Which spec holds which rule, and how is this codebase tested without ever touching live data?
> **Time:** 20 minutes; the catalogue is lookup.
> **Read first:** [forge's rules](../../../../.claude/rules/forge.md) for the rules themselves.
> **Next:** [Changing the code](contributing.md),
> [Hephaestus and Claude probe](hephaestus-claude-probe.md).

## In one screen

Rules here are code. Many rules in [forge's rules](../../../../.claude/rules/forge.md) name a spec or a lint rule that fails the build, and
that spec states the rule in full. If a spec failed, find it in the [catalogue](#catalogue): the last column says
what to change.

![A four-row diagram of architecture/ImportDirection.spec.ts. Three blue rows, the floor, the planted violations and the exact-both-ways check, are bracketed together, and each rules out a false green: green on nothing, a blind finder, a stale exception. Only after all three does the green row, every violation list empty, count as a finding.](../figures/architecture-tests-and-testing/architecture-test-anatomy.png)

*Three parts make an empty list mean something; read any architecture test by finding them.*

An architecture test reads the real tree, so a green result could mean the tree obeys or that the test stopped looking.
Each architecture test rules out the second reading first. All of them share this shape.

Tests follow one law: no spec reaches live data, meaning a real [tracker](../glossary.md#tracker), the real home
folder, a real [board](../glossary.md#board) port or a real `claude` session. Every door to it that a spec helper
controls has a lock, and a bare `claude` on the run's `PATH` is a stub that fails the test. A
[session](../glossary.md#session) under test is a scripted fake agent.

`bun run verify` runs `tsc` and ESLint side by side, then `bun test`, the architecture tests (`bun run
test:architecture`) and the recording stamp check; forge has no page and so no DOM spec. [Changing the code](contributing.md) says when to run what.

## How to read an architecture test

An architecture test has three parts before its real assertion. `architecture/ImportDirection.spec.ts` shows each, and its `describe` titles
are the map.

**The floor proves the scan read the tree.** `describe('the scan itself')` requires at least 1500 repository edges, at
least five files and five imports under each top folder, at least ten command folders and
four `src/lib/` packages. It also fails while any scanned file is `unplaced`, so a folder no rule covers cannot escape
judgement. The floors are round numbers well under the real counts, so an architecture test pointed at the wrong tree fails.

**The planted violation proves the finder still fires.** The block
`describe('the test still names each violation, planted in memory')`
hands `graphWithPlantedFiles` a source text, and no file is written. `plantedFindingsOf` keeps only findings
that touch the planted file, so a real violation elsewhere cannot sway a self-test. Each case asserts the exact
sentence, and most also plant the legal neighbour and expect an empty list.

**Exact both ways proves no exception is stale.** `unusedAllowancesOf` fails when a `TESTING_FOLDER_IMPORTERS` entry
imports nothing, a `FEATURE_REACHES_BY_PATH` entry is unused, a testing folder has no entry, or a `depends on` header
names a package the code does not import. A stale allowance fails as loudly as a missing one.

**Then the real assertion.** `describe('the imports of the tree')` asserts one empty list per violation. A failure
prints a sentence naming the file, the line, the target and the rule, for example:

```text
src/adapters/log/PlantedWording.ts:1 imports src/services/render/BoardFacts.ts: adapters reaches only lib, domain, shared, adapters, workspace-package, not render-service
```

The sentence is the fix: move the code down, pass the value as a parameter, or hoist what two siblings share above both.
`LAYER_REACH` holds the layer table as data.

When any spec fails, read its opening docblock first: [forge's rules](../../../../.claude/rules/forge.md) requires one.

> **Careful.** A file counts as inside a command folder only at `cli/<set>/<command>/<file>`, and the
> `CLI_SET_SHARED_FOLDERS` never count. A file directly in a flat set such as `cli/tickets/` may import its neighbours.

## Catalogue

Find the failing spec by its path; the group tells where it sits, and the last column tells what to change.

### Architecture tests, `architecture/*.spec.ts`

An architecture test holds the structure of the code or the repository, not a behaviour. All of forge's sit in
`architecture/`, and `bun run test:architecture` runs them; `bun run verify` runs them after the default suite, and at
the repository root `bun run test:architecture` runs every workspace's. The default `bun test` leaves the folder out
(`bunfig.toml`), and `test:architecture` leaves out its two `*.integration.spec.ts` files, which run with the
real-system suite. A spec in `architecture/` is the `architecture` layer of `architecture/ImportDirection.spec.ts`: it
imports nothing of the tree but a `testing/` folder. That is why `architecture/ProductNames.spec.ts` and
`architecture/ProductNameLiterals.spec.ts` read the constant from source text.

Two programs can share a machine: the released `agent-progress` and this build, `forge`. Each reads its own
root override variable, which names the repository to use; [cli.md](../cli.md) holds the variables.

| spec | holds | how to fix a failure |
| --- | --- | --- |
| `architecture/ImportDirection.spec.ts` | Layer direction, feature, command and view isolation, the workspace packages' isolation (a package in `packages/` imports nothing of an app, and forge imports a package only by its name and only when `package.json` declares it, never by a file path), the CLI and Talos binaries (`talos.ts` imports only the Talos program in `talos/`, which reaches `src/domain/` and `src/lib/`), `TESTING_FOLDER_IMPORTERS`, `TALOS_PROGRAM_SPEC_IMPORTERS`, the declared dependencies of a `src/lib/` or `src/domain/` package, tracker model isolation, the vendor seam (only `cli/CommandContext.ts` chooses the Claude Code adapter), cycles, barrels. | Follow the printed sentence. For a lib dependency, name the package in the main module's header. |
| `architecture/LibNamesNoCaller.spec.ts` | No shipping file of a `src/lib/` package names Hephaestus, a job, a ticket or a tracker, in code or in a comment; its allowlist is exact and empty. | Name the value by what the building block does, and take forge's value as a parameter; a model of forge's belongs in `src/domain/`. |
| `architecture/LintRules.spec.ts` | Each mechanised `eslint.config.js` rule reports each planted form, and each exact exception passes. | A rule stopped firing or an exception widened: restore it, or change the plant with the rule. |
| `architecture/CommentRuns.spec.ts` | No inline comment outside a docblock runs past `LONGEST_INLINE_COMMENT_LINES`. | Rename until the comment goes, or make it the docblock of a declaration or a `test`, `describe` or `it` call. |
| `architecture/UtilShape.spec.ts` | An exported `*Util` has at least `MINIMUM_UTIL_MEMBER_COUNT` members; an initializer it cannot count fails. | Make it a plain function beside its consumer, or group a second member in. |
| `architecture/TestFileConventions.spec.ts` | No `.test.ts`, `.spec.tsx` or `.dom.tsx`, no test code names `createProcessContext`, no spec starts a [Hephaestus](../glossary.md#hephaestus) without `--port 0`. | Rename the file, use `createCapturedCommandContext` or `runAgentProgress`, add `--port 0`. |
| `architecture/RealSystemSpecs.spec.ts` | No default spec makes a real process, git or socket call; the allowlist and `BOUNDARY_SPECS` are exact; see [The two suites](#the-two-suites). | Rename the spec to `*.integration.spec.ts` and list it under its boundary. |
| `architecture/SpecSleeps.spec.ts` | No spec or test helper sleeps a fixed time or counts tries before an assertion, beyond an exact allowlist, each entry with its reason. | Wait on the state through `src/testing/WaitUntil.ts`, or inject the clock or the event. See the [timing audit](#timing-audit). |
| `architecture/ProseWrap.spec.ts` | Wrapped files stay wrapped; see [What specs require of docs](#what-specs-require-of-docs). | Rewrap the line it names. |
| `architecture/DocumentSpecCitations.spec.ts` | Each repository-rooted `.spec.ts` path that `README.md`, a rule file under `.claude/rules/` or a file under `docs/` (except the untracked `docs/design/`) cites exists, except an exact list of citations that are absent on purpose. | Write the path of the file that holds the case now, in the same change as the rename or split. |
| `architecture/ResearchCodeNames.spec.ts` | Each `<Name>Util.<member>` and `<Name>Util.ts` that a research document under `docs/research/` or the workspace root's `docs/research/` names is a member or file of forge's util of that name. | Write the util's name of today, in the same change as the rename or removal. |
| `architecture/DocumentFigures.spec.ts` | No SVG source under `docs/figures/` and no figure alt text in `README.md` or `docs/` names a retired status or ticket kind, and each SVG source has its PNG beside it at the size `.readme-graphics/render-diagrams.py` renders. | Redraw the figure's SVG, render it with `render-diagrams.py <folder>/<name>`, and correct its alt text. |
| `architecture/ComponentNames.spec.ts` | No tracked file holds a retired name; see [What specs require of docs](#what-specs-require-of-docs). | Write the decided component name. |
| `architecture/ProductNameLiterals.spec.ts` | No string or template literal in shipping code names the program alone. | Build the text from `PRODUCT_NAMES.PROGRAM`. |
| `architecture/ProductNames.spec.ts` | `package.json`'s `name` and sole `bin` key equal the constants; the setup in `setup.ts` and `cli/setup/` imports them itself. | Align the file with `PRODUCT_NAMES`. |
| `architecture/LineEndingPolicy.spec.ts` | The root's `.gitattributes` holds the LF policy, git applies it to every tracked file, and no tracked text file holds a carriage return. | Restore the policy, or rewrite the named file with LF. |
| `architecture/BunVersionPin.spec.ts` | The root's `.bun-version` equals the `@types/bun` version the root's `bun.lock` locks. | Change the pin with the lock. |
| `architecture/SpecSkips.spec.ts` | Every skip goes through `src/testing/ToolGuard.ts`; the specs that skip when the run is root are an exact list. | Skip through `src/testing/ToolGuard.ts`, or list the spec with why root breaks its proof. |
| `architecture/SpecsOpenNoPage.spec.ts` | No spec or spec helper starts a program that opens the default browser. | Write the answer from the system's documentation, naming the source, instead of opening the page. |
| `architecture/PlatformBoundary.spec.ts` | No shipping line outside an adapter reads the platform or names a platform primitive; each Linux, Windows and POSIX adapter has a contract spec. | Move the read into the port's adapter, or add the contract spec. |
| `architecture/AgentBoundary.spec.ts` | No shipping line outside the agent port's adapter, comments included, names the vendor; testing helpers only on their listed lines. | Move the code into `src/lib/claude-code/`, or word it through the port. |
| `architecture/StoreBoundary.spec.ts` | No shipping line outside the store's adapter names where a record is kept. | Reach the record through `BoardStore`. |
| `architecture/ArtifactStorageBoundary.spec.ts` | Only `TicketArtifacts.ts` calls a storage of tickets' artifacts, only the listed files import its port, and only the files storage's layout and the read copies name a folder inside a ticket's; the lists are exact both ways. | Reach a ticket's artifacts through `TicketArtifacts`. |
| `architecture/StoredFileParsing.spec.ts` | No service parses a stored file itself; the JSON parses left in `src/services/` are an exact list. | Hand the location to the format's ingestion class in `src/adapters/`. |
| `architecture/GitRunsAtAToplevel.spec.ts` | Git runs at a toplevel only: no source hands a tracker's folder to a git entry point or to `ceilingOf`, and only listed sources name the project folder in a checkout. | Run git at `repositoryRoot` or `worktreeRoot`, or list the source with its reason. |
| `architecture/ClientNames.spec.ts` | No shipped source or doc of the program names a client. | Speak of a monitor or a host. |
| `architecture/ForgeRunsByName.spec.ts` | No package script and no source of the program starts `forge` by name, since that name is this checkout's source. | Start the program by its path, or not at all. |
| `architecture/TalosClosure.spec.ts` | `talos.ts`'s import closure, its synchronous-calls thread's included, stays in the Talos program in `talos/` and the packages its main module declares, its contract in `src/domain/talos/` among them, with no product or vendor name. | Remove the import or the name. |
| `architecture/TalosMainThread.spec.ts` | No module Talos's main thread loads calls a synchronous primitive, but an exact allowlist. | Use the asynchronous call, or move the work to the synchronous-calls thread. |
| `architecture/PlatformProbes.spec.ts` | `.platform-probes/` holds a script for every unknown and numbered probe, and says how it runs. | Add the script, or the line saying how it runs. |
| `architecture/LintRules.integration.spec.ts` | The line-ending rule, which the shared config picks by platform, resolved in a child that reads as win32. Real-system suite. | Restore the rule's condition in `eslint.config.js`. |
| `architecture/PlatformProbes.integration.spec.ts` | Every script of `.platform-probes/`, run as the folder is run, yields one line of the agreed shape. Real-system suite. | Fix the script the failure names. |

### Surface and behaviour specs, `cli/*.spec.ts`

These specs hold a rule about what the CLI prints and accepts. They test behaviour, so they are no architecture tests
and run in the default suite.

<details>
<summary>The 24 surface and behaviour specs</summary>

| spec | holds | how to fix a failure |
| --- | --- | --- |
| `cli/CommandTable.spec.ts` | Every `COMMAND_TABLE` entry reaches a handler; a word that is no command, an inherited property included, is refused. | Add the entry or its handler. |
| `cli/HelpText.spec.ts` | Help and table agree both ways; skills carry no command table; `FILING_SKILL_LIMIT_CHARACTERS`. | Edit the block in `cli/HelpText.ts`, or cut the skill. |
| `cli/HelpText.flags.spec.ts` | Help and `docs/cli.md` name every flag; see [What specs require of docs](#what-specs-require-of-docs). Every option either text shows with a `<value>` is in `OPTION_NAMES_WITH_VALUES`, so its value is never read as an extra positional. | Add the flag to both texts, or remove it from both; add a value option to `cli/arguments/constants/OptionNamesWithValues.ts`. |
| `cli/ControlContract.spec.ts` | Every `ControlCommand` kind has a verb, every mutating verb is a kind's or on `NOT_RELAYABLE_MUTATING_VERBS`, every verb is placed once. | Place the verb on the list that is true for it. |
| `cli/HatchUnderJob.spec.ts` | Relayed, read-only and refused verbs under a [job](../glossary.md#job) are exact both ways. | Move the verb between the lists in `cli/constants/JobVerbs.ts`. |
| `cli/InstalledSurface.spec.ts` | Commands, flags and status fields the installed files name, against `cli/FrozenInstalledSurface.json`; a version's surface only grows. | Add the listed names under the current version; after an `INSTALL_VERSION` bump, add a key. Never delete a frozen name. |
| `cli/InstalledFiles.spec.ts` | Where installed files live; every path absolute. | Correct `installedFilePathsIn` in `cli/InstalledFiles.ts`. |
| `cli/InstallVersionCheck.spec.ts`, `cli/InstallVersionVerdict.spec.ts` | The [install version](../glossary.md#install-version) manifest verdicts, on real directories and against the decider's contract. | Correct `installVersionVerdictOf` in `cli/InstallVersionVerdict.ts`. |
| `cli/Main.spec.ts` | What a command line does to the exit code, and that the install check runs first. | Restore the mapping or the `requireCurrentInstall` call in `cli/Main.ts`. [cli.md](../cli.md) holds the exit codes. |
| `cli/OlderTrackerRefusal.spec.ts` | A file in an older format is refused and left byte for byte. | Add the refusal with `OLDER_FORMAT_ADVICE`; never add a migration. |
| `cli/RetiredVerbs.spec.ts` | Each retired verb is unknown at exit 1 and writes nothing. | Remove the verb from `COMMAND_TABLE`. |
| `cli/ReferenceCopies.spec.ts` | `resources/templates/Reference.md` holds three `docs/cli.md` sections; see [What specs require of docs](#what-specs-require-of-docs). | Make the same edit on both sides. |
| `cli/SetupScript.integration.spec.ts` | `setup.ts --instruct-only` changes nothing. `cli/setup/Setup.spec.ts` holds the three steps; `cli/setup/BootstrapScripts.spec.ts` holds that the bootstraps `setup.sh` (macOS, Linux) and `setup.ps1` (Windows) only find Bun and start `setup.ts`. | Fix the step in `cli/setup/`; the spec uses a fake `bun` and a scratch `HOME`. |
| `cli/MonitorRegistryIsolation.integration.spec.ts` | No spec reaches the real home's [`<monitor>`](../glossary.md#reading-names) folder; no test code calls `homedir`. | Take the home from the context or `CliProcess`. |
| `cli/ProductNameIsolation.integration.spec.ts` | Each program ignores the other's root override variable and leaves its files byte for byte, proved under each program's names. | Derive the name from `PRODUCT_NAMES`. |
| `cli/UnreadableTrackerWording.spec.ts` | The exact bytes printed for an unreadable tracker. | Update the expected bytes in the spec together with the wording. |
| `cli/OutOfRangeOffsetRefusal.spec.ts` | An offset no stamp can hold is refused at exit 1, files untouched. | Refuse the offset at the reader that accepted it, before it writes. |
| `cli/NextLine.spec.ts` | The [Next line](../glossary.md#next-line) describes the board after the move, and no `--json` carries it. | Build the line from the board read after the move, and keep it out of `--json` output. |
| `cli/BinarySmoke.integration.spec.ts` | The real binary: shebang, argument slice, exit status. | Restore the shebang, the argument slice or the exit call in `agent-progress.ts`. |
| `cli/InitRootOverride.integration.spec.ts` | `init` beside the root override leaves both store files byte for byte. | Restore the refusal in `init`: it must leave `progress.json` and `log.jsonl` alone when the root override names another folder. |
| `cli/HoldJournalCrash.integration.spec.ts` | A holder killed mid-write is finished from the [hold journal](../glossary.md#hold-journal) by the next holder; a malformed journal stops writes at exit 2. | Run `replayHoldJournal` before the next holder reads. |
| `cli/RegisterWrittenTracker.integration.spec.ts` | The monitor registry as commands write it, under a scratch home. | Correct `src/services/tracker/MonitorRegistration.ts`. [cli.md](../cli.md) holds the format. |

</details>

### Specs beside their subject

These specs hold a rule and sit next to the code whose behaviour they hold; they run in the default suite.

<details>
<summary>The specs beside their subject</summary>

| spec | holds | how to fix a failure |
| --- | --- | --- |
| `cli/hephaestus/HephaestusBuildJob.spec.ts` (the root tracker's git) | A tracker at its repository's root, with no gate and with one gate in every phase, asks git from the launch to the landing exactly the distinct calls of `cli/hephaestus/FrozenRootTrackerGitCalls.json`, taken from forge before a tracker could sit in a folder. | Make the root tracker's calls what they were. Retake the table only from the commit before a change meant to move them; see the test's docblock. |
| `cli/hephaestus/HephaestusBuildJob.frozenRoute.spec.ts` (one ticket's route) | A board with the plan off and no hook asks git, moves its ticket and logs, point by point, as `cli/hephaestus/FrozenOneTicketRoute.json` holds, in thirteen variants of the route "one ticket" and the moves off it; an added record or field passes. | Make the route what it was, or add an amendment naming the package and the decision that changes it. The base is never retaken; see the test's docblock. |
| `cli/hephaestus/HephaestusDrivePass.pipelineRecord.spec.ts`, its `*.integration.spec.ts` twin (the pipeline record end to end) | A board's pipeline edited as a draft and updated to version 2, a ticket filed under version 2 driven from committed to delivered through the review that version switches on, and a rollback that applies version 3 with version 1's definition; the twin runs the same on the real Talos up to the reviewer's launch. | Fix the move the failing step names: the draft and its update, the version a ticket keeps, the run on the applied version, or the rollback. |
| `cli/hephaestus/HephaestusDrivePass.ticketArtifacts.spec.ts`, its `*.integration.spec.ts` twin (a ticket's artifacts end to end) | A board whose builder delivers `summary.md`, `risks.md` and `notes-*.md`; User's `ticket.md` at the Ticket step; two hand-overs from the builder's job folder, the first naming `risks.md` missing, the second withdrawing `notes-a.md`; the ticket delivered with its files listed and versioned, and a run that ends short of a file failed by Customs V21. The twin runs the same on the real Talos to delivery, the session running the verb itself. | Fix the step the failure names: the job folder read before the hold, the matching and withdrawal, the answer in the Hatch reply, or V21 at the run's end. |
| `cli/adoption/TrackerRefresh.claudeInstall.spec.ts` | A Claude `init` and the `update` after it write exactly the files and report lines of `cli/adoption/FrozenClaudeInstall.json`, per opt-out flag. | Retake only in a commit meant to change an installed text; see its header. Otherwise restore the text. |
| `src/lib/claude-code/ClaudeStreamFixtures.spec.ts` | Each recorded stream fixture still shows what it was recorded to show. | Re-record per [the probe](hephaestus-claude-probe.md). |
| `src/domain/tracker-model/Playbook.spec.ts` | Every [Playbook](../glossary.md#playbook) rule holds as written and fails under the mutant of its line. | Fix the rule, or update the claim's mutant text. |
| `src/domain/tracker-model/Playbook.interleavings.spec.ts` | No seeded order of events breaks a lifecycle invariant. | The failure lists each `{ seed, violations }`. Reproduce with `new LifecycleWorld(seed + 1).run(TURNS_PER_SEED)`. |
| `src/testing/TrackerIsolation.integration.spec.ts` | Every way out of the scratch root is refused. | Restore the refusal in `trackerIsolationVerdictFor`. A spec tripping that check needs a directory from `src/testing/ScratchWorkspace.ts`. |
| `src/services/hephaestus/CrashMatrix.spec.ts`, `src/services/hephaestus/CrashMatrix.integration.spec.ts` | The crash, reboot and update matrix, one row per scenario: the rows that need no process, and the rows on real processes. | Fix the mechanism the failing row names. |

</details>

## What ESLint holds

A reach is one use of a process-wide API such as `process.env` or `localStorage`. ESLint confines reaches, which the
type system cannot see. `bun run lint` proves the tree obeys, and `architecture/LintRules.spec.ts` proves the configuration: it
runs the real `ESLint` over planted texts at governed paths, one for each violation form and each exact exception,
without writing a file.

`CONFINED_REACHES` lists the reaches, each with the exact files allowed to make it. `confinedReachRules` turns the list
into config blocks that bind the same rule ids, so a later block replaces an earlier block's list.

![A grid of two ESLint config blocks against three reaches. Block one forbids process.env, process.cwd and homedir for every file. Block two, for one site, lists process.env alone. cli/tickets/TicketCommand.ts matches block one and ends with all three forbidden. cli/CommandContext.ts matches both, block two wins, and it may reach process.cwd and homedir while process.env stays forbidden.](../figures/architecture-tests-and-testing/confined-reach-blocks.png)

*Read a row of the lower pair: a change to `allowedIn` or to block order changes exactly these cells.*

| reach | allowed in |
| --- | --- |
| `process.env` | `src/shared/Environment.ts`, `src/shared/Environment.integration.spec.ts`, `talos.ts` |
| `process.exit` | `agent-progress.ts`, `talos.ts`, `setup.ts` |
| `process.chdir` | nowhere |
| `process.cwd` | `cli/CommandContext.ts`, `src/lib/claude-code/WorkflowScriptBundle.spec.ts` (no such file) |
| `homedir` from `node:os` | `cli/CommandContext.ts` |

| other rule | scope |
| --- | --- |
| Clock selectors: no `Date.now()`, no zero-argument `new Date()`, under `CLOCK_MESSAGE` | Shipping `src/` and `cli/`. Specs, testing folders, `cli/CommandContext.ts` and `talos.ts` are out. |
| `@typescript-eslint/no-magic-numbers`, ignoring -1, 0, 1, 2, 16 and 100 | Off in specs, testing folders and `constants/` folders |
| `id-length`: only `i`, `a`, `b`, properties exempt | All TypeScript |
| No `!` assertion; inline `type` imports; no `todo`, `fixme`, `xxx` or `hack` anywhere | All TypeScript |
| `node:` protocol, full file extension | All TypeScript |

`MECHANISED_RULE_IDS` lists the rules `architecture/LintRules.spec.ts` plants. The import-style rules and `exhaustive-deps` are
outside it, so `bun run lint` alone holds those.

> **As built.** An ESLint allowlist is not exact both ways. `architecture/LintRules.spec.ts` plants forms and exceptions, and
> never checks that an `allowedIn` site exists, so the stale `process.cwd` entry above survives: see
> stale prose in code.

## Rules that are prose as data

Some text is a build input: rewording it can fail a spec. Check this table before editing a comment or a reference row.

| text | read by | what breaks it |
| --- | --- | --- |
| The `depends on` sentence in a `src/lib/` or `src/domain/` package's main module header | `declaredPackageDependenciesOf` in `architecture/ImportDirection.spec.ts`, also `architecture/TalosClosure.spec.ts` | Dropping a `` `src/lib/<package>` `` the code imports, naming one it does not, or saying it in two modules of one package. |
| Command rows in `docs/cli.md`, under `REFERENCE_COMMAND_TABLE_HEADER` | `cli/HelpText.flags.spec.ts` | Renaming the header, or a flag missing from a row. |
| Signature lines in `cli/HelpText.ts`, by column | `cli/HelpText.flags.spec.ts` | Prose starting short of `HELP_DESCRIPTION_COLUMN`. |
| Command words in `cli/HelpText.ts`, by indentation | `cli/HelpText.spec.ts` | Changing the indent. |
| Commands and flags named in installed templates and skills | `cli/InstalledSurface.spec.ts` | Naming something outside the frozen surface of the current version. |
| `name` and `bin` in `package.json` | `architecture/ProductNames.spec.ts` | Editing either without `PRODUCT_NAMES`. |

## What specs require of docs

Four specs read documentation, so a docs change can fail `bun run test:architecture` for the first two, or `bun test`
for the last two.

| spec | what it requires |
| --- | --- |
| `architecture/ComponentNames.spec.ts` | No file of the folder walk in `src/testing/RepositorySources.ts` holds a name in `RETIRED_NAMES`, as a substring of its path or text. Only binary suffixes, the spec itself, `.agent-progress/` and `docs/design/` are skipped, so `.svg` and `.html` count. `ALLOWED_RETIRED_NAMES` is empty. |
| `architecture/ProseWrap.spec.ts` | Paragraph lines wrap at `PROSE_WIDTH_COLUMNS` in the rule files under `.claude/rules/`, `docs/cli.md`, `docs/backlog.md`, and the Markdown under the skills, `resources/templates/` and `resources/prompts/`. Table rows, fences, frontmatter and a lone code span are exempt. |
| `cli/HelpText.flags.spec.ts` | Every option a handler accepts is in its help entry and its `docs/cli.md` row, and neither names one it refuses. `ENTRIES_DOCUMENTED_AS_ANOTHER` lists the one entry documented by reference. |
| `cli/ReferenceCopies.spec.ts` | Each copy in `resources/templates/Reference.md` holds its `docs/cli.md` section byte for byte, and may add lines around it, never inside it. The sections are the ticket file, the ticket moves and the exit codes. Moving a heading breaks the match. |

## The two suites

The tests split in two, so that an ordinary change does not pay for every real process, git call and socket. The
architecture tests run beside the default suite, on every change.

| suite | files | command | when it runs |
| --- | --- | --- | --- |
| Default | every `*.spec.ts` outside `architecture/`, but no `*.integration.spec.ts` | `bun run verify` | On every change. |
| Architecture | every `*.spec.ts` in `architecture/`, but no `*.integration.spec.ts` | `bun run test:architecture`, also in `bun run verify` | On every change. |
| Real-system | every `*.integration.spec.ts` | `bun run record <boundary>`, per boundary | While somebody builds or changes that boundary; never in `verify` or at a release. |

`bunfig.toml`'s `pathIgnorePatterns` keeps the real-system specs out of a plain `bun test`. A later
`--path-ignore-patterns` replaces that value, which is how `verify:integration` and the record command reach them.

### Recordings and their stamps

`bun run verify` and the release make no real call. A boundary's real system is asked while somebody builds or changes
that boundary, by its record command:

```
bun run record <boundary>        # e.g. bun run record src/lib/git/GitProcess.ts
```

`src/testing/RecordBoundary.ts` runs the specs `BOUNDARY_SPECS` in `src/testing/BoundarySpecs.ts` lists under the
boundary, with the integration specs beside the boundary's module (`Module.ts` runs `Module.integration.spec.ts` and
`Module.<aspect>.integration.spec.ts`). A spec records the real answer to a call shape with `recordAnswer` from
`src/testing/RecordedAnswers.ts`, which writes only during a record run. When every spec passes, the command writes
the answers to `src/testing/recordings/<os>/<boundary>.json` (each `/` of the boundary as `__`), under a stamp of the
boundary, its system, that system's installed version and the OS (`process.platform`). When a spec fails, nothing is
written. Commit the recording with the change.

`SYSTEM_OF_BOUNDARY` in `src/testing/BoundaryRecordings.ts` names the system whose version stamps each boundary: `git`
(`git --version`), `bun` (`Bun.version`) or `operating system` (the kernel type and release).

`bun run verify` runs the stamp check, `src/testing/CheckRecordingStamps.ts`. It reads the recordings of the OS it runs
on and the installed versions, and nothing else:

- a recording whose stamp does not agree (another version, boundary, OS or system, or no readable stamp), or a
  recording of no boundary, fails `verify`; the line names the boundary and the command that records it again; a
  `claude` stamp agrees on the major and minor version alone, as `claude` updates itself to a new patch release
  often;
- a boundary with no recording for this OS is **not finished** for that OS; `verify` lists each one and does not fail.

A platform the boundary has never run on is not finished for it, so a boundary is finished on an OS only once somebody
records it there. `bun run verify:integration` still runs every real-system spec at once, for a person who asks for it.

A plain `bun test` refuses an integration spec even by path, so run one with
`bun test --path-ignore-patterns='.claude/**' ./<path>`.

A boundary ending in `/` is a package whose files all sit behind one port, recorded as one.

`architecture/RealSystemSpecs.spec.ts` holds the split. A default spec may not call `Bun.spawn`, `Bun.spawnSync`, `Bun.serve`,
`Bun.connect`, `Bun.listen`, `Bun.udpSocket`, `fetch`, `WebSocket`, `GitProcess.run` or the Bun shell (`Bun.$` or `$`), may not load a
process or socket module, and may not import a helper export that does, such as `runAgentProgress` or `gitOutputIn`.
Its `REAL_SYSTEM_ALLOWLIST` is empty, and a case holds it empty. An integration spec that
makes no real call, a real-system spec under no boundary and a shipping call site that is no boundary all fail it.

The architecture test reads what a spec names, not where its calls end up. A command run in-process still reaches git through
`GitProcess`, and `InitializedScratchRepository` still runs git to build its template. Those default specs pass: a real
call inside the code under test is not a call in the spec.

A default spec of the DrivePass stands on `useRecordedTalosStages` (`src/testing/RecordedTalosStages.ts`), reached
through `src/testing/DrivePassHarness.ts`. It replaces the process starts in `src/services/hephaestus/ProcessStarts.ts`,
and the process and socket ports with the recorded process table and local endpoint. A session and a gate line are played
in the spec's own process, and each frame of Hephaestus's connection leaves what the real Talos left in that stage of a
child. `talos/Talos.stages.integration.spec.ts` walks the real Talos through the stages and records them under
`bun run record talos/Talos.ts`; a stage with no recorded answer fails the case.

Those specs answer git from recordings, never from an emulator. `useRecordedGit` (`src/testing/RecordedGit.ts`) mocks
`GitProcess.run` and `resolvedCommitOf` for a spec file, and `createInitializedRecordedGitRepository` builds the
initialized template on recorded answers. A spec of a ticket's flow enters a stage of `src/testing/RecordedGitFlow.ts`
(tracker ready, worktree made, tree changed, branch merged and a few variants); each stage is one answer set, answered in
any order and as often as asked, and the call that moves the repository on, such as `worktree add`, enters the next
stage. A call the stage does not hold fails the case, so a new git call in production fails a default spec until it is
added to its stage and recorded again with `bun run record src/lib/git/GitProcess.ts`.
`src/lib/git/RecordedGitAnswers.integration.spec.ts` walks a real repository through the stages to take the answers.

## The test pyramid

Add a test at the lowest tier that can prove the claim. At commit 70ce56de the repository held 348 `.spec.ts` files
and 58 helper files, beside the DOM specs of a browser client that has since left the app.

A higher tier costs more and proves more of the real system. From the bottom, at that commit: architecture tests, 158 tests
in 13 files; pure logic, 2,024 in 176; mutants and seeds, 118 in 2; scratch disk, 768 in 85; in-process commands, 551 in
49; spawned processes, 255 in 22; and a manual smoke that is no spec. The tiers stack by cost, not by count: pure logic
carries the most tests, and few claims need a real process.

| tier | tests | how a spec works there | example |
| --- | --- | --- | --- |
| Architecture tests | 158 | Read the tree or the repository's own files, usually through `ImportGraph` or `RepositorySources` | `architecture/ImportDirection.spec.ts` |
| Pure logic | 2,024 | Model, util or decider, no disk | `src/domain/tracker-model/Board.spec.ts` |
| Mutants and seeds | 118 | `SourceMutant`, `LifecycleWorld` | `src/domain/tracker-model/Playbook.spec.ts` |
| Scratch disk | 768 | Real directories and real git under the scratch root | `src/lib/git/Worktrees.integration.spec.ts` |
| In-process commands | 551 | `runCommandLine` with `createCapturedCommandContext` | `cli/tickets/TicketCommand.spec.ts` |
| Spawned processes | 255 | `CliProcess`, the Talos binary, the fake agent | `src/services/hephaestus/CrashMatrix.integration.spec.ts` |
| Manual smoke | none | A script with real sessions | `cli/testing/CutoverSmoke.ts` |

`bun test` at that commit, on Bun 1.4.2: 3,875 tests, 13,570 `expect()` calls, no failure and no skip, about 15 minutes
on a loaded machine. A spec file counts once, at the highest tier whose helpers it uses,
counted by a scratch script; the numbers are a snapshot, not a rule.

All process reach goes through one seam, `CommandContext`, which is why the in-process tier is so large: a spec drives a
whole command against a frozen clock and reads back its output, with no process to spawn.

Specs spawn the CLI through `cli/testing/CliProcess.ts`, with one exception:
`src/services/hephaestus/InstallChangeWatch.spec.ts` runs `version --json` through the shipping `versionsFromTheBinary`,
under the spawn wrap only. [The two routes](#the-fake-agent-and-real-sessions) show when to spawn.

## Named techniques

Seven techniques recur across the specs; each row of the catalogue uses one or more.

**Planted in memory.** Each finder has its own way in: `graphWithPlantedFiles` for imports, `lintText` for ESLint, a
planted source object for the others.

**Scan floors.** Other scans name their floor as a constant: `MINIMUM_SPEC_FILE_COUNT`,
`SMALLEST_SCANNED_LITERAL_COUNT`, `SMALLEST_COPIED_SECTION_CHARACTERS`.

**Source mutants.** `src/testing/SourceMutant.ts` rewrites one text in one module as Bun bundles it, so a claim can be
watched failing without the line it pins.

![Two independent tests for one Playbook claim. Test one runs the claim on the source: if it fails, the rule is wrong. Test two builds the mutant, whose text must occur exactly once or the build throws, and runs the claim on it: if the claim still holds, it pins nothing. A rule is watched failing only when the claim holds on the source and fails on the mutant.](../figures/architecture-tests-and-testing/source-mutant.png)

*The build's exit is the point: a mutant whose text went stale cannot pass by changing nothing.*

`src/domain/tracker-model/Playbook.spec.ts` gives every claim a `mutant` and runs each claim twice. After editing a line a
claim pins, update that claim's `find` text. `mutatedModuleOf` bundles into a scratch folder and imports the bundle.

**Seeded interleavings.** `src/domain/tracker-model/Playbook.interleavings.spec.ts` runs `LifecycleWorld` for `SEEDS` (200)
seeds of `TURNS_PER_SEED` (60) turns.

![A loop inside a loop. For each seed, and for each turn, the world follows the Playbook on one in-memory Board, checks the invariants, then a fake agent or User acts at random, and the next turn starts. Any violation is listed under its seed, which replays exactly. A second row runs the same world on a mutated policy and requires violations above zero, proving the world notices a broken policy.](../figures/architecture-tests-and-testing/seeded-interleavings.png)

*The lower row tests the test: a world that never saw a violation under a broken policy would prove nothing.*

Violations include two live jobs on a [ticket](../glossary.md#ticket), a launch past the
[concurrency limit](../glossary.md#concurrency-limit), a second answer to a question, two live child instances on a job and
two git operations on a [worktree](../glossary.md#worktree). The generator is Mulberry32, which is why a seed replays.
A last test proves the turns do real work.

**`TupleCoversTheUnion`.** `src/domain/tracker-model/testing/TupleCoversTheUnion.ts` is a type: annotating `true` with it
fails the type check when a constant tuple misses a union member. The `JobStates`, `HephaestusStates`, `Statuses` and
`TicketFields` specs in `src/domain/tracker-model/constants/` use it, because a stored value the tuple lacks makes a file
unreadable.

**Frozen tables.** `cli/FrozenInstalledSurface.json` holds one key per `INSTALL_VERSION` and only grows; the header of
`cli/InstalledSurface.spec.ts` says how to retake it. `cli/adoption/FrozenClaudeInstall.json` holds the files and report
lines of a Claude install; the header of `cli/adoption/TrackerRefresh.claudeInstall.spec.ts` says how to retake it.

**Recorded fixtures.** `src/lib/claude-code/testing/fixtures/` holds real Claude Code stream recordings, data only and
outside the import graph. `src/services/hephaestus/testing/fixtures/` holds the frozen monitor and summary documents.

## Timing audit

Every spec and test helper judged by concept: does its verdict depend on elapsed time, scheduling or machine load? A
wait goes through `src/testing/WaitUntil.ts`, on the state itself, and every spec file runs on the one deadline in
`src/testing/ChildProcessCaseTimeout.ts`, which `src/testing/SharedCaseDeadlinePreload.ts` applies, since a child is
often reached through a helper. A deadline only ends a case that hangs; the verdict is the child's result or the
state. `architecture/SpecSleeps.spec.ts` refuses a new fixed wait. Lines are those of the audit, a pointer rather than a contract.

| file | line | concept | outcome |
| --- | --- | --- | --- |
| `cli/HatchUnderJob.spec.ts` | 271 | unbounded poll loop | Redesigned: `firstValueOf` on the written request. |
| `cli/decisions/DecisionCommands.spec.ts` | 126 | sleep assumed to let a command start | Redesigned: the wait is seen beginning at its `onStopSignal`, an injected event. |
| `cli/RegisterWrittenTracker.integration.spec.ts` | 360 | fixed hold before an assertion, across processes | Kept: a negative across processes; a hold ending on the children's state could outlast their lock retry budget, and a slow start only shortens the window. |
| `cli/RegisterWrittenTracker.integration.spec.ts` | 362 | clock read | Kept: the lock's stamp, recorded and never compared. |
| `cli/MonitorRegistryIsolation.integration.spec.ts` | 70 | private deadline | Redesigned: the shared deadline. |
| `cli/ProductNameIsolation.integration.spec.ts` | 43 | private deadline | Redesigned: the shared deadline. |
| `cli/HoldJournalCrash.integration.spec.ts` | 47 | process signalled and awaited | Kept: the crash is the subject; the child kills itself at the injected write, and the spec awaits its exit. |
| `cli/Main.spec.ts` | 343 | module mock outliving a case | Kept: a `beforeAll` installs it and its `afterAll` mocks the real exports back, so no case outside that `describe` sees it. |
| `cli/hephaestus/HephaestusApi.integration.spec.ts` | 165 | try-count loop | Redesigned: `waitUntil`, and the shared deadline. |
| `cli/hephaestus/HephaestusBuildJob.integration.spec.ts`, `cli/hephaestus/HephaestusBuildJob.spec.ts` | 161 | try-count loops | Redesigned: `waitUntil` over passes, and the shared deadline. |
| `cli/hephaestus/HephaestusBuildJob.integration.spec.ts` | 261 | process signalled | Kept: the kill is the case's injected crash, awaited by state. |
| `cli/hephaestus/StartCommand.integration.spec.ts` | 224 | try-count loops, one assertion re-reading a passing state | Redesigned: `waitUntil` ends on the state; `ready` is no longer read a second time after the old Hephaestus may have moved on. |
| `cli/hephaestus/StartCommand.integration.spec.ts` | 498 | try-count loop on a file that may never exist | Redesigned: `waitUntil` on the board's Talos record serving under a held lease; `src/testing/ScratchTalos.ts` gives the monitor folder a short scratch name, so Talos's endpoint stays inside the bytes macOS allows. |
| `cli/hephaestus/HephaestusDrivePass.spec.ts` | 464 | try-count loop on text that never appears | Redesigned: `waitUntil` on the second line's window; the event log stores a line JSON-escaped, so the quoted word never matched. |
| `cli/hephaestus/HephaestusDrivePass.integration.spec.ts` | 203 | teardown wait for every wake | Kept: cleanup, no verdict; it then stops the board's Talos and every child it ran by what reaches into the repository. |
| `cli/hephaestus/HephaestusDrivePass.integration.spec.ts`, `cli/hephaestus/HephaestusDrivePass.spec.ts` | 124 | try-count loops, an unbounded loop in teardown | Redesigned: `waitUntil` over passes, and the shared deadline. |
| `cli/hephaestus/HephaestusDrivePass.integration.spec.ts` | 166 | wait for a child of Talos ending | Kept: `waitUntil` on the child's liveness as `src/testing/TalosChildReadings.ts` reads it, awaited by state. |
| `cli/hephaestus/HephaestusDrivePass.integration.spec.ts` | 477 | port served | Kept: port 0, assigned by the kernel, reachable by this case alone. |
| `cli/testing/CutoverSmoke.ts` | 68 | sleeps, deadlines, signals, the clock | Kept: the owner's live smoke run, which no `bun test` runs; its deadlines and stamps are its report. |
| `cli/tickets/TicketCommand.review.spec.ts` | 88 | fixed hold while commands queue | Redesigned: the lock is held until both commands parked a retry. |
| `cli/tickets/TicketCommand.spec.ts` | 166 | fixed hold while adds queue | Redesigned: the lock is held until both adds parked a retry. |
| `src/lib/process-identity/ProcessIdentity.integration.spec.ts` | 38 | try-count loop | Redesigned: `waitUntil`. |
| `src/lib/process-identity/ProcessIdentity.integration.spec.ts` | 73 | clock read against a tolerance | Redesigned: the start lies between the clock read either side of the spawn. |
| `src/lib/process-identity/ProcessIdentity.integration.spec.ts` | 81 | processes signalled | Kept: real process groups are the subject; each is awaited or waited on by state. |
| `src/services/lifecycle/GateRun.integration.spec.ts` | 189 | process signalled | Kept: the gate signals itself, and its run is awaited. |
| `src/services/hephaestus/CrashMatrix.integration.spec.ts`, `src/services/hephaestus/CrashMatrix.spec.ts` | 256 | try-count loops, a blocking one | Redesigned: `waitUntil` and `blockUntil`, and the shared deadline. |
| `src/services/hephaestus/CrashMatrix.integration.spec.ts` | 282 | processes signalled | Kept: the crashes are the subject, and each is observed by state. |
| `src/services/hephaestus/DataFolderWatch.spec.ts` | 125 | settle sleeps around a platform watch | Redesigned: fake watches and fake timers for the debounce, the sweep and the stop; the recursive watch plays the folder watch recording (`src/testing/RecordedFolderWatch.ts`), which `src/lib/quiet-watch/QuietWatch.integration.spec.ts` records. `platformWatch` is the injected seam in `src/services/hephaestus/DataFolderWatch.ts`. |
| `src/services/hephaestus/GateRunSlots.integration.spec.ts` | 59 | fixed sleep before a negative | Redesigned: the assertion follows three counted retries against the full slots. |
| `src/services/hephaestus/GateRunSlots.integration.spec.ts` | 119 | process signalled | Kept: a sleeper standing in for a holder, awaited. |
| `src/services/hephaestus/HephaestusServer.integration.spec.ts` | 241 | fixed sleep assumed to let a client subscribe | Redesigned: the publish follows the stream's first chunk. |
| `src/services/hephaestus/HephaestusServer.integration.spec.ts` | 268 | real heartbeat interval, private deadline | Kept: the five-second heartbeat runs in the server under test; the verdict is the `: ping` read, and only the deadline became the shared one. |
| `src/services/hephaestus/Regrouping.integration.spec.ts` | 70 | try-count loop | Redesigned: `waitUntil`. |
| `src/services/hephaestus/Regrouping.integration.spec.ts` | 28 | processes signalled | Kept: real process groups are the subject. |
| `src/services/store/LocalFilesBoardStore.integration.spec.ts` | 46 | clock read | Kept: a clock an hour ahead shows that a record's age frees nothing; no verdict reads the time. |
| `src/services/store/LocalFilesBoardStore.integration.spec.ts` | 109 | process signalled | Kept: a holder killed inside its hold is the subject, and its exit is awaited. |
| `src/services/store/LocalFilesBoardStore.integration.spec.ts` | 74 | blocking wait in a child's script | Kept: the holder must stay inside its hold until the case kills it; the case waits on the line it prints. |
| `src/services/tracker/TrackerLock.integration.spec.ts` | 104 | fixed hold while a call queues | Redesigned: the holder leaves once the second call parked a retry. |
| `src/services/tracker/TrackerLock.integration.spec.ts` | 151 | elapsed time against the retry budget | Redesigned: the recorded lock waits are empty, under `lockRetryWaitsDuring`. |
| `src/services/tracker/TrackerLock.integration.spec.ts` | 56 | clock read | Kept: a clock an hour ahead shows that a record's age frees nothing; no verdict reads the time. |
| `src/testing/FakeAgentAdapter.integration.spec.ts` | 103 | process signalled | Kept: the fake agent's crash is the claim, and its exit is awaited. |
| `architecture/LintRules.spec.ts` | 54 | clock read | Kept: planted text linted in memory, never run. |
| `src/testing/fake-agent/FakeAgentChild.ts` | 27 | process signalled | Kept: the fake agent crashing itself is its scenario; a spec awaits its exit. |
| `src/testing/LockRetryWaits.ts` | 36 | clock read | Kept: turns a `Date` sleep into its length for the record; no verdict reads it. |
| `src/testing/ScratchWorkspace.ts` | 34 | a file another spec can reach | Kept: `mkdtemp`, unique per call under parallel verifies; `src/testing/ScratchTalos.ts` puts each Talos board and monitor folder under such a folder. |
| `src/testing/SharedCaseDeadlinePreload.integration.spec.ts` | 10 | fixed sleep inside a case | Kept: outliving the default deadline is the claim, and Bun exposes no reading of it. |
| `src/testing/WaitUntil.ts` | 36 | fixed poll interval | Kept: the shared wait's own poll; a slow machine only polls longer. |
| `src/testing/WaitUntil.ts` | 23 | clock read | Kept: the wait budget ends only a wait that already failed; a passing verdict never reads it. |
| `src/services/hephaestus/HephaestusLock.spec.ts` | 29 | fixed port | Kept: a value in a stored record, never bound; likewise `port: 1` in the DrivePass, build job, command and crash matrix fixtures. |
| `src/services/hephaestus/HephaestusServer.integration.spec.ts` | 74 | port served | Kept: port 0, assigned by the kernel. |
| `src/lib/process-identity/ProcessIdentity.integration.spec.ts`, `src/services/hephaestus/Regrouping.integration.spec.ts` | 47, 49 | one read assumed to hold a whole line | Kept: a single short write to a pipe is atomic. |
| every other spawning spec | - | deadline | Redesigned: the shared deadline, by the preload. |

## Scratch isolation

Every door a spec helper controls has a lock that forbids, refuses or replaces the reach; a direct library call has
none, as the Careful note below says. The helpers refuse before a command runs, because a throw inside a command
becomes an exit code a spec cannot tell from the command's own.

![Three nested bands around live data, sorted by when each lock acts. Before the run, a lint rule or architecture test forbids changing directory, the real process context, a board's real port and setting the root override in-process. At the helper, a command's directory, discovery walking up and the root override's value are refused. In the context or child, the real home, the monitor registry, a real agent session and a worktree's placement are replaced by scratch. Each door a helper controls is locked before the centre.](../figures/architecture-tests-and-testing/isolation-doors.png)

*Each door a helper controls is locked at the moment its band names; the three helper doors share
`trackerIsolationVerdictFor`, so one defect there opens all three.*

| door | acts | lock | proved by |
| --- | --- | --- | --- |
| Changing directory | forbidden | `process.chdir` is allowed nowhere | `architecture/LintRules.spec.ts` |
| The real process context | forbidden | Test code never names `createProcessContext` | `architecture/TestFileConventions.spec.ts` |
| A board's real port | forbidden | A spec starting a Hephaestus passes `--port 0` | `architecture/TestFileConventions.spec.ts` |
| The root override, set in-process | forbidden | No spec sets it in-process (`CONFINED_REACHES`) | `architecture/LintRules.spec.ts` |
| A command's directory | refused | `requireTrackerIsolation` in `createCapturedCommandContext`, `runAgentProgress` and `startAgentProgress`; also the `cwd` of a piped hook input | `cli/testing/CapturedCommandContext.spec.ts`, `cli/testing/CliProcess.integration.spec.ts` |
| Discovery walking up, or the git common directory | refused | `trackerIsolationVerdictFor` runs `findWorkspace` and checks what it resolves | `src/testing/TrackerIsolation.integration.spec.ts` |
| The root override's value | refused | `runAgentProgress` checks both programs' variables through `ROOT_OVERRIDE_VARIABLES`; `startAgentProgress` does not check them | `src/testing/TrackerIsolation.integration.spec.ts` |
| The real home | replaced | A child spawned through `CliProcess` always gets a scratch `HOME`, and a `HOME` in its `environment` never wins; the captured context defaults to `spec-home` | `cli/MonitorRegistryIsolation.integration.spec.ts` |
| The monitor registry | replaced | The context's `temporaryDirectories` default covers every scratch directory, so nothing registers | `cli/RegisterWrittenTracker.integration.spec.ts` |
| A real agent session | replaced | The trap below, and the fake adapter | `cli/testing/CliProcess.integration.spec.ts` |
| The host's GnuPG | replaced | The trap below, and recorded git answering gpgconf as missing | `src/testing/ProgramTraps.spec.ts`, `src/testing/RecordedGit.spec.ts` |
| A scratch worktree | replaced | `addWorktree` creates it beside the repository, never inside, so a walk up finds no other tracker | the helper itself, `src/testing/ScratchWorkspace.ts` |

> **Why.** The isolation check runs before the command, because a throw inside a command becomes an exit code a spec
> cannot tell from the command's own.

> **Careful.** Every helper a spec drives a command through has a lock. A spec calling a library or service directly
> relies on using `src/testing/ScratchWorkspace.ts`, which no architecture test enforces.

The scratch root is `/tmp/agent-progress-tests` (`SHARED_SCRATCH_ROOT`), short so a Unix socket path under it fits,
and away from macOS's crowded `tmpdir()`, which slows every process started in it. Each run makes its own `run-…` folder
there, directories are named `<prefix>-…` in it, and `removeRunScratchFolder` removes the folder after the whole run,
taking whatever a spec forgot. The two specs needing a tracker outside `/tmp` and `/var/tmp` take a folder from
`createScratchDirectoryOutsideTheFixedTemporaryFolders` under `tmpdir()`, which the isolation check also accepts.
`canonicalPathOf` resolves a path that does not exist yet through its nearest ancestor, because macOS keeps `/tmp` and
`tmpdir()` behind a symlink.

Scratch is cheap by design. `createScratchGitRepository` copies a once-per-run template, and
`createInitializedScratchRepository` copies one per set of `init` arguments and clock reading. The templates live in the
run folder.

### The program traps

No spec reaches the vendor by accident through the adapter or a bare `claude`, and no spec reaches the host's GnuPG
through `gpgconf`. The `claude` trap catches what the fake adapter does not; the `gpgconf` trap catches a recorded-git
player that forgot to answer gpgconf as missing. Both are one guard over `TRAPPED_PROGRAMS`, each program in a folder of
its own; the figure shows `claude`, and `gpgconf` takes the same routes.

![A three-lane sequence. In the test run, the bunfig preload writes a stub claude into the trap folder and puts that folder first on PATH. CliProcess then builds a child environment with the trap and the fake switch, so the binary picks the fake adapter. Separately, the spawn wrap gives a spawn with no env the trap alone. If either child still runs claude, the stub records one line in attempts.log and exits at TRAPPED_EXIT_CODE, and afterEach reads the log and fails the test.](../figures/architecture-tests-and-testing/claude-trap.png)

*The green box is the normal path; the coral box exists so that a mistake fails loudly instead of spending a session.*

`bunfig.toml` preloads `src/testing/ProgramTrapGuard.ts`, whose `prependToExecutableSearchPath` call is the one write
to the process environment outside a spec (a Deviation in [forge's rules](../../../../.claude/rules/forge.md)). The spawn wrap exists because
`Bun.spawn` without `env` uses the environment from process start, before the trap. The `Bun.which` wrap exists for the
same reason: without a `PATH` option it searches the start's `PATH`, so the executable resolver, which `GpgDirectories`
and the Claude Code adapter use in the spec's own process, would find the real program. `childEnvironmentOf` in
`cli/testing/CliProcess.ts` applies the trap and both programs' fake-agent switches last, so no spec's environment turns
them off.

The stub records where it ran and exits at `TRAPPED_EXIT_CODE` (97). `afterEach` throws naming each attempt, and
`afterAll` catches one landing after the last test. The recording stub lives in the run folder and goes with it; a
second stub, which records nothing, stays in `/tmp/agent-progress-tests/claude-launch-trap/bin` behind it on `PATH`, so a
process that outlives the run still finds a stub. Both live in a `program-traps/<program>/` folder.

The real-system spec of the `gpgconf` boundary needs the real program. It calls
`releaseTrappedProgramForThisSpecFile('gpgconf', import.meta.path)`, which takes that program's two folders off `PATH`
for the file's cases and puts them back after. The release is derived, not listed: `trapReleaseVerdictOf` allows only a
`*.integration.spec.ts` that `BOUNDARY_SPECS` lists under a boundary whose `SYSTEM_OF_BOUNDARY` is the program's
`releasingSystem` (`gpg`), and `claude` has none. `src/testing/ProgramTraps.spec.ts` holds that the callers are exactly
the released specs, both ways.

> **Careful.** The trap catches a bare program name on a `PATH` it leads. A `Bun.spawn` with its own `env`, or an
> absolute path to the program, passes it by. The Claude Code adapter and `GpgDirectories` resolve the bare name, so the
> real routes are caught.

### Skips

A test needing a tool the machine may lack goes through `src/testing/ToolGuard.ts`. An unmet requirement skips the
suite with the requirement in its title, and `src/testing/TestRunReport.ts` prints every skip with a count.

| `SpecRequirement` | how it is probed | guard function |
| --- | --- | --- |
| `git` | `Bun.which` | `describeWhenGitIsPresent`, `testWhenGitIsPresent` |
| `bash` | `Bun.which` | `testWhenBashIsPresent` |
| `git-merge-tree-stdin` | Merges a planted pair, never reads a version | `describeWhenGitMergeTreeStdinIsPresent` |
| `sandbox-exec` | Applies a permissive profile; a process already sandboxed may not apply another | `testWhenSandboxExecApplies` |
| `scratch-root-outside-tmp` | Compares `tmpdir()` with `/tmp` and `/var/tmp` | `testWhenTheScratchRootIsOutsideTmp` |
| `chrome` | `chromeExecutablePath` | `testWhenChromeIsPresent` |
| `git-recording` | The git recording of this OS exists | `describeWhenGitIsRecorded`, `testWhenGitIsRecorded` |
| `process-table-recording` | The process table recording of this OS exists | `describeWhenRecorded`, `testWhenRecorded` |
| `local-endpoint-recording` | The local endpoint recording of this OS exists | `describeWhenRecorded`, `testWhenRecorded` |
| `folder-watch-recording` | The folder watch recording of this OS exists | `describeWhenRecorded`, `testWhenRecorded` |
| `fake-agent-outage-recording` | The fake agent's wire scenarios list `network-outage`, which the owner records (gate G1) | `testWhenTheFakeAgentOutageIsRecorded` |

A default spec that plays a recording, and starts no real process for it, takes a recording guard rather than the `git`
guard: on an OS where the boundary is not finished it skips with the stamp check's own words,
`<boundary> is not finished for <os>`. `src/testing/ToolGuard.recordings.spec.ts` holds the two in step.

`FORGE_REQUIRE_EVERY_TOOL=1` registers a failing test instead of each skip. The constant
`EVERY_TOOL_REQUIRED_VARIABLE` builds that name from the program's prefix; [cli.md](../cli.md) holds the table of
variables.

## The fake agent and real sessions

Two harnesses cover what a plain spec cannot: a scripted agent and real sessions.

**The fake agent.** `fakeAgentAdapter` in `src/testing/FakeAgentAdapter.ts` is an `AgentAdapter`, the same interface
`CLAUDE_CODE_ADAPTER` implements, and its session is `src/testing/fake-agent/FakeAgentChild.ts`.

![Two routes from a spec to a command. In-process, runCommandLine with the captured context always carries fakeAgentAdapter. Spawned, CliProcess starts the binary, and agentAdapterOfThisProcess picks fakeAgentAdapter under the fake-agent switch. Both end at FakeAgentChild. The CLAUDE_CODE_ADAPTER branch is dashed, unreachable under test. Only the spawned route shows the shebang, the exit status, a child's environment or a command running beside another.](../figures/architecture-tests-and-testing/two-routes-to-a-command.png)

*Spawn only for what the bottom line names; everything else is cheaper in-process, with the same fake agent.*

The child plays a scenario file of `FakeAgentStep` values: `print` a Claude-shaped stream-json line, run a `shell`
command, `await-line` on stdin, `exit`, or `crash` by SIGKILL. Hephaestus, Talos and crash specs drive real processes
this way with no vendor involved. The switch is `FAKE_AGENT_VARIABLE`.

> **Careful.** This test helper is part of the shipped program, so it must not pull in the Claude Code adapter.
> `cli/CommandContext.ts` imports `src/testing/FakeAgentAdapter.ts`, the one file entry in `TESTING_FOLDER_IMPORTERS`.
> `FakeAgentAdapter.ts` imports `ClaudeStreamLines.ts` rather than the vendor adapter, so the
> vendor seam holds.

**No DOM specs.** forge has no page. `architecture/TestFileConventions.spec.ts` bans a `.spec.tsx`, which `bun test` would run
without a DOM, and a `.dom.tsx`, which nothing runs.

**Manual smoke.** `cli/testing/CutoverSmoke.ts` is a script, never a spec, and it runs real `claude` sessions. Only
its judgement, `cli/testing/CutoverSmokeUtil.ts`, has a spec.

## Test helper folders

A test helper is reachable only from where `TESTING_FOLDER_IMPORTERS` says. A folder entry admits only specs and helpers
there; a file entry admits that one shipping module.

![A thin strip of layers, lib to features. A src/lib/ spec importing src/shared/ directly is refused by LAYER_REACH. The permitted route runs from that spec through TESTING_FOLDER_IMPORTERS to src/testing/ToolGuard.ts, which may import src/shared/Environment.ts because src/testing/ reaches every source layer, never a feature.](../figures/architecture-tests-and-testing/testing-side-door.png)

*The route runs against the import direction, which is why the gate is an exact list. Only `src/testing/` has a reach
of its own; every other testing folder keeps the layer of its parent.*

<details>
<summary>The six helper folders and who may import them</summary>

| folder | admits specs of | what lives there |
| --- | --- | --- |
| `src/testing/` | `src/`, `cli/`, `architecture/`, and the file `cli/CommandContext.ts` | `ScratchWorkspace`, `TrackerIsolation`, `ToolGuard`, `TestRunReport`, the program traps, the fake agent, `ImportGraph`, `RepositorySources`, `SourceMutant`, Talos protocol clients, planted children, Board and tracker fixtures |
| `src/domain/tracker-model/testing/` | `src/domain/tracker-model/`, `src/services/hephaestus/`, `cli/hephaestus/` | `LifecycleFixtures`, `LifecycleWorld`, `TupleCoversTheUnion`, `HookRunWorld` |
| `src/adapters/progress/testing/` | `src/adapters/` | `ProgressFileFixtures` |
| `src/services/tracker/testing/` | `src/services/tracker/` | `ThrownFailure` |
| `src/services/hephaestus/testing/` | `src/services/hephaestus/` | `AirlocksHarness`, `LiveJobFixture`, the frozen monitor and summary documents |
| `cli/testing/` | `cli/` | `CliProcess`, `CapturedCommandContext`, `InitializedScratchRepository`, `OtherProductNamesPreload`, `CutoverSmoke`, stored-file readers |

</details>

`src/lib/claude-code/testing/fixtures/` holds data only, so it is outside the graph and has no entry.

## Invariants

1. An architecture test's green result counts only after its floor holds and each form it claims has been watched failing.
2. An allowlist in a spec is exact both ways. ESLint's are not, as the [As built note](#what-eslint-holds) says.
3. A command run through `createCapturedCommandContext`, `runAgentProgress` or `startAgentProgress` starts in a scratch
   directory with a scratch home, and a spec starting a Hephaestus passes `--port 0`.
4. A bare `claude` or `gpgconf` on a `PATH` the traps lead never reaches the real program; a spec that executes one
   fails, and only the `gpg` boundary's real-system spec takes the `gpgconf` trap off, for its own file.
5. Every binary spawned through `CliProcess` runs with the fake-agent switches on and the trap first on `PATH`,
   whatever the spec's environment says.
6. A skip is printed by name, and `EVERY_TOOL_REQUIRED_VARIABLE` turns it into a failure.
7. `bun test` runs no DOM, and the tree holds no DOM spec.
8. Every Playbook claim holds on the source and fails on its mutant, whose text occurs exactly once.

## In the code

| concept | path | symbol | held by |
| --- | --- | --- | --- |
| Import scan | `src/testing/ImportGraph.ts` | `createImportGraphScanner`, `graphWithPlantedFiles` | `src/testing/ImportGraph.spec.ts` |
| Source scan | `src/testing/RepositorySources.ts` | `repositoryTypeScriptSources` | the architecture tests using it |
| Layer table | `architecture/ImportDirection.spec.ts` | `LAYER_REACH`, `TESTING_FOLDER_IMPORTERS` | itself |
| Confined reaches | `eslint.config.js` | `CONFINED_REACHES`, `confinedReachRules` | `architecture/LintRules.spec.ts` |
| Scratch directories | `src/testing/ScratchWorkspace.ts` | `createScratchDirectory`, `createScratchGitRepository`, `addWorktree` | used by every disk spec |
| Isolation check | `src/testing/TrackerIsolation.ts` | `trackerIsolationVerdictFor`, `requireTrackerIsolation` | `src/testing/TrackerIsolation.integration.spec.ts` |
| In-process commands | `cli/testing/CapturedCommandContext.ts` | `createCapturedCommandContext` | `cli/testing/CapturedCommandContext.spec.ts` |
| Spawned binary | `cli/testing/CliProcess.ts` | `runAgentProgress`, `startAgentProgress`, `childEnvironmentOf` | `cli/testing/CliProcess.integration.spec.ts` |
| Program traps | `src/testing/ProgramTrapGuard.ts`, `src/testing/ProgramTraps.ts` | `failOnAnyTrappedProgramAttempt`, `releaseTrappedProgramForThisSpecFile`, `TRAPPED_EXIT_CODE` | `src/testing/ProgramTraps.spec.ts`, `cli/testing/CliProcess.integration.spec.ts` |
| Skips | `src/testing/ToolGuard.ts`, `src/testing/TestRunReport.ts` | `SpecRequirement` | `src/testing/ToolGuard.integration.spec.ts` |
| Fake agent | `src/testing/FakeAgentAdapter.ts`, `src/testing/fake-agent/FakeAgentChild.ts` | `fakeAgentAdapter`, `FakeAgentStep` | `src/testing/FakeAgentAdapter.integration.spec.ts` |
| Source mutants | `src/testing/SourceMutant.ts` | `mutantPluginFor`, `mutatedModuleOf` | `src/domain/tracker-model/Playbook.spec.ts` |
| Seeded world | `src/domain/tracker-model/testing/LifecycleWorld.ts` | `LifecycleWorld` | `src/domain/tracker-model/Playbook.interleavings.spec.ts` |
