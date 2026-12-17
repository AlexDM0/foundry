# Constitution

These rules tell what the finished code is. They apply in each phase of the work. Each section starts with its
reason, so that you can decide a case that no rule names.

When a rule and your task disagree, say so. Do not break the rule quietly.

## Principles

- Code explains itself. Names carry the meaning; comments are the exception.
- Every file has one clear purpose, explainable in two or three lines.
- Features never reach into each other. What two of them need is hoisted and generalized.
- Inside the application there is one internal model. Everything external is mapped in at the
  boundary and mapped back out on the way out.
- Fail closed: when the machine cannot answer, take the safe verdict.
- Where a linter or type checker can hold a rule, it does.

## Project layout

A reader must find a thing by its kind, without a search. Each folder also says what may depend on what.

- `resources/`: files the application reads at runtime (templates, static assets).
- `src/features/`: one folder per feature; features may be grouped into sets for readability.
- `src/adapters/`: every boundary: ingestion, writers, input and output mappers.
- `src/services/`: shared stores, API clients and singletons that live for the app's lifecycle.
- `src/lib/`: building blocks: package-grade parts of the application.
- `src/shared/`: app-specific code used by several parts that is not package-grade.

- **Features** are the implementation: what the application does for its users.
- **`lib/`** is the catalogue of building blocks. Reading it folder by folder tells a new developer
  what the application is made of. Each entry would be its own package in a monorepo.
- **`shared/`** holds code several parts need that is too app-specific to be a building block.
- **`services/`** holds stateful, app-wide things any caller may use.
- **`adapters/`** is the one home for crossing between the outside world and the internal model.
- **Code that compiles for another runtime** gets its own tsconfig, listing exactly the shared files
  it may reach, plus a spec tsconfig so its specs can sit beside it.

## Import direction

Dependencies go one way. Then a change in one feature cannot break a different feature, and a building
block can leave the repository unchanged.

- A feature imports its own folder, `services`, `adapters`, `lib` and `shared`. It never imports
  another feature.
- A service imports `lib`, `shared`, `adapters` and, one way only, another service.
- `shared` imports `lib` and itself.
- A `lib` package imports only the packages it declares, plus external dependencies. It never
  imports `shared`, `services`, `adapters` or a feature.
- No import cycles, at any level.
- No barrel files: a caller imports the one thing it needs from the file named after it.
- The one exception is a library's interface file: a `lib/` library may name its public parts, one
  by one, in one interface file, and code outside the library imports only that file. Inside the
  library no file re-exports.

## Hoisting

Shared code has a cost: each consumer limits how it can change. So code is shared only when a second
consumer is real.

- Code starts beside its only consumer.
- It moves only when a second consumer needs it:
  - to `lib/` if it is a generic building block (package-grade);
  - to `shared/` if it is app-specific.
- Hoisted code is generalized first: no knowledge of either original caller.
- This applies equally to utils, `@types`, constants and components.
- Nothing is hoisted in anticipation of a second consumer.

## State

State that two views read must have one source, or the views disagree. State that one view reads needs
no shared home.

- State starts in the component that uses it.
- It becomes a store in `services/` when a second view needs it and it comes from a domain endpoint.
- A store belongs to a domain, never to a view or a page. A view is not a domain.
- A store is filled from its endpoint and updated by events.
- A view selects from the stores what it needs. No code assembles one state for all views.
- Transient state that one view needs and that is not worth keeping stays local.
- A stream with many events in a second is a class with a subscription and an update hook, outside
  the stores.
- No store is made in anticipation of a second view.

## The package test for `lib/`

`lib/` stays a catalogue of parts that can leave the repository. This test decides if a thing belongs
there.

- A newcomer recognises it by name as a part of the application.
- It depends only on other packages and external dependencies.
- It knows nothing about its callers: no feature names, no user-facing wording, no output codes.
- It carries its own specs and a short description, and could move to `packages/<name>/` unchanged.

## Files

A reader decides from a path and a name if a file is the one to open. A file with one purpose makes
that possible.

- **One purpose per file**, explainable in two or three lines from its path and the name of what it
  exports. A file may do several things in service of that purpose.
- **Several exports serving that one purpose are fine**; the file is named after its main export. A
  file that needs many types moves them to an `@types/` folder, as close to their use as the import
  rules allow.
- **A file earns its place.** A util object groups a domain, never holds one function; a one-line
  type or constant goes in its consumer's folder file, not in a file of its own.
- **A helper that is one function is a plain function beside its consumer**, not a util object. It
  becomes part of a util object when its domain gets a second function.
- **Self-documenting.** From the purpose and the exported name, a reader can predict what is inside
  and roughly how it works.
- Files are named after their main export, in the language's usual file-name case. Folders
  are lower case, kebab-case only when two words are unavoidable.

## Folders inside a feature, service or package

One name for one domain of helpers keeps each helper easy to find and to search for.

- `utils/`: Pure functions, one frozen object per file: `export const DateUtil = { … } as const;`
- `@types/`: Types, grouped by domain
- `constants/`: Constants, grouped by domain

- Split by domain once a file collects unrelated helpers (`HtmlUtil`, `DateUtil`), never one file
  per function.
- Callers write `DateUtil.formatDuration(…)`, so a util is greppable as one name.
- A file whose purpose is an app-wide list exports one object named as a global:
  `export const LIMITS = { … } as const;`.

## The internal model and its boundaries

The inside of the application must not change when a screen text, a file format or an API changes. So
each of those is translated at the edge.

- **Boundaries** are every place the application meets the outside: user input, output (screens,
  terminal, rendered pages, API responses), stored data (files, databases, caches) and the services
  that the application calls.
- **Map in at the edge, map out at the edge.** Inside, only internal values exist. Wording, labels
  and external formats appear only at the boundary.
- **A user-facing surface may own its own text.** Its prose, messages and usage lines live beside the
  code that prints them; the boundary adapters own only the translations: internal values and error
  codes to their output, and the model to an output format. A display map exists only where the
  displayed word differs from the value.
- **Internal values are string-literal unions**, not enums, and never display text.
- **Stored data is external.** A stored format is read through an ingestion class and written
  through a separate writer, so the format can change and migrate without touching the model.
- **Ingestion is a class per stored format.** It orchestrates read → validate → migrate → map; the
  small steps are utils. A caller hands it a location and gets the domain model back.
- **A plain A → B mapping** is a util of pure mapper functions.
- **Old formats migrate on ingestion** and are stored in the current format on the next write; an
  explicit migration step may also rewrite them.
- **A service that the application calls is external.** Its responses and its events are mapped in
  through one mapper for each contract.
- **The types of that contract are imported only in `adapters/`.** Inside, only the internal model
  exists.
- **That mapper exists also when it maps one to one.** The contract is not ours: a renamed field
  changes the mapper and nothing else.
- **When that contract changes, the adapter owns the previous version and the next** until the
  migration is done.

## Plain data or a domain class

A class is worth its weight only when it guards changes that must happen together.

- **Records that are passed around** and changed by small updates are plain typed data: interfaces
  and unions.
- **When the same compound changes recur across callers** (several records changed together,
  relationships kept in step, a log entry per change), that aggregate becomes a domain class. Its
  methods are those changes and its queries. It does no I/O.
- Decide by looking at how the data is actually used, not in advance.

## Logging from the domain

Code can read a log of typed records, and can word it in more than one way. It cannot do that with a
log of sentences.

- The domain logs through one call over a typed record union (`log({ kind: 'orderShipped', orderId })`);
  the union is the vocabulary, and the domain never composes sentences.
- The logger stores structured entries; a util words them on output.
- The logger is a class only if it writes to storage itself.
- A log that no other data is derived from gets its own storage.

## Errors

The code that finds a failure does not know what the user must see. Each layer adds what it knows, and
the wording happens one time.

- **A function that decides for its caller returns a verdict**, not a throw:
  `'readable' | 'absent' | 'unreadable'`, or a result with the reason on it.
- **A domain class throws a typed domain error** carrying an internal reason code when a rule
  refuses.
- **Services wrap domain errors into one app-level error**: refused (the caller can act) versus
  unrepaired (the application will not repair it).
- **The boundary words the error and maps it to its output** (an exit code, an HTTP status, a
  message on screen), in exactly one place.
- Library code never terminates the process. Only the entry point does.

## Runtime rules

These rules keep a run predictable: the same input gives the same result, whatever the load order, the
machine or the time of day.

- **Environment variables are read in exactly one module**, through getters (never a snapshot), each
  saying what it overrides and why.
- **No work at module load.** Importing a module resolves no paths, reads no environment and opens
  no connections or files.
- **Prefer factories of closures over classes**, except for:
  - state carried across a sequence of calls;
  - domain classes;
  - ingestion classes.
  A constructor does no work.
- **Every write of a file a reader may hold open is atomic**: temporary file beside the target,
  flush, rename. Never truncate then write.
- **A clock gives no fact.** Identity is a content hash. Staleness of data is a set difference or a
  version. The order of work is a sequence number. A timestamp is recorded and shown, and it can
  order or select only what is shown.
- **A clock measures real time**: a connection, a heartbeat, a timeout, a grace time, a lifetime, a
  poll interval, a sync interval, an animation, and an instant that an outside system names. Use a
  clock where a thing that runs now must answer, report or end in an actual time.
- **A limit that looks back on work is a count** of calls, sessions, rounds, resumes, tries or
  failed passes, never an elapsed time. A project with no work for a week did nothing wrong: after
  that week each count reads the same.
- Where code does not obey these three clock rules, a comment at its site says so.
- **Index a record keyed by outside text through an own-property check**, never a bare lookup.

## Generated and installed artifacts

A generated file in the repository goes stale without a sign. An installed file of an older version
fails in ways that are hard to trace.

- **Generated files never live in the source repository.** They are generated into their target
  (the build output, or the environment they are installed into).
- **Everything the application installs elsewhere carries one install version.** It changes only
  when the contract between the application and the installed artifacts changes.
- **On a version mismatch the application refuses and asks for an update.** Only what is needed to
  fix or inspect the mismatch still works.

## Naming

A name is read many more times than it is written, and often without its context.

- **Every identifier gets a full, descriptive name.** Write `temporaryPath`, not `tmp`;
  `remainingArguments`, not `args`. An abbreviation is allowed only when it is common practice and
  recognised at once, so it adds no mental overhead: `id`, `props`, `ref`, `argv`, `pid`, `os`,
  `cmd`, `dir`, `bin`. Only loop and callback indexes (`i`) and sort comparators (`(a, b)`) may be
  one letter. Callbacks, destructured bindings and throwaway scripts are not exempt.
- **Name a thing for what it is or does**, never for its layer or its history, and never with a
  name that shadows a global.
- **A function that answers a question is named as the question:** `sourceIsReachable`.
- **A function that produces something is named for the product:** `invoiceTotalFor`.
- **A boolean is a predicate phrase:** `cleanupHandlersAreInstalled`.
- **Constants that are design decisions are `SCREAMING_CASE`,** named for what they bound, with the
  unit in the name: `REQUEST_TIMEOUT_MILLISECONDS`. No magic number appears inline. Arithmetic
  identities are not design decisions and stay inline: a percent of a whole (`100`), a radix, a
  division by two.
- **Everything is English:** identifiers, flags, file names, comments, documents and tickets, whatever
  the domain language. The texts that the application shows to its users are content: they are in the
  language that the requirement asks for.
- **Example data is obviously synthetic:** `Alex Example`, `Example Agency`.

## Comments

A comment goes stale when the code changes, and nothing fails. So a comment holds only what the code
cannot say.

- **No walls of text.** The code explains itself.
- **A file header** (one to three sentences) only when a file's place or purpose is not obvious from
  its path and export name.
- **A docblock** only for a non-obvious edge in a contract: a stated limit, a deliberate refusal, a
  load-bearing direction. One or two sentences.
- **An inline comment** only for a *why* the code cannot show: why this order, why this fallback,
  what was rejected. One sentence.
- **Never** restate the code, narrate history, or carry a measurement. Those belong in the commit
  message.
- **No TODOs.** Work that is agreed and not done is not written into the code.

## Tests

A test is a claim about the code that a reader can trust and a machine can check on each change.

- **A spec sits beside its module:** `<Module>.spec.ts`. A second suite on the same module is
  `<Module>.<aspect>.spec.ts`.
- **A spec opens with a short docblock** saying which cases matter and why.
- **Test names are claims written as sentences:** `'leaves an unknown variable standing verbatim'`.
- **Pure functions are tested against their own contract**, not through a caller.
- **A frozen table of expected outputs** is taken from the previous implementation, never from the
  current run, and says how to retake it.
- **A test that needs a tool the machine may lack skips** through one shared guard and says what is
  missing. An environment variable can turn the skip into a failure. Skips are counted, never
  silent.
- **End-to-end suites** that run the real application sit at the layer root, named for what they
  pin.
- **Tests never touch live data.** Every test works in a scratch location, and the test helpers
  refuse to run anywhere else.
- **Architecture tests hold the rules that a machine can read from the source:**
  - the strict compiler options;
  - the import directions, no import cycle and no re-export;
  - the one environment module, and no process exit outside the entry point;
  - a spec beside its module, and no test that waits a fixed time;
  - one frozen object in a util file, and a file named after its main export;
  - no TODO, no non-null assertion and no AI attribution in a commit message.
  A repository changes the settings of these tests, not their claims.

## External dependencies: gather, then mock

A test on a real system is slow and fails for reasons that are not ours. A mock that imitates a system
drifts from it. Recorded answers do neither.

- **We do not unit test external dependencies.** A test checks what our code does with a system's
  answer, never what the system itself does.
- **Every interaction with an outside system sits in one util at its boundary** (git, processes and
  signals, the sandbox, sockets, the file system's odd corners, the clock). The rest of the code
  reaches that system only through the util, so a test can replace it.
- **The boundary's own specs are the only ones that touch the real system, and they gather its
  behaviour:** they record the real answer for each call shape the code makes into a frozen table,
  with a command to take it again. Example: real git runs only in the git util's specs; everything
  else never makes a real repository, branch or worktree.
- **Every other test mocks the boundary util with those recorded answers.** A call with no recorded
  answer fails the test. A test that drives a whole flow uses one answer set per stage of the flow,
  not one per call.
- **No emulators.** A mock returns recorded answers; it never imitates the system's behaviour, so
  it cannot drift from it.
- **A mock keeps the real contract, also its demands on the caller.** A mock socket that closed
  without being read hid a real two-second stall in production; the mock must fail where the real
  system fails.
- **A guard holds which specs may use a real system**, with an allowlist that is exact both ways and
  a planted case for each form it claims to catch.

## Tests and recordings

The test suite must give the same answer on each machine. A recording is the one place where a real
system has a say.

- **The test suite touches no real system.**
- **A boundary's real-system specs are a recording command, not tests.** They run while the boundary
  is built or changed, as its feedback loop, and write the recorded answers. They are not part of
  the test suite: an outside system is not expected to change under us.
- **Each recording is stamped with the system's version and the OS** it came from. A test,
  with no real calls, compares the installed versions with the stamps and names the boundary to
  record again.
- **A platform with no recording for a boundary is not finished** for that boundary.
- **Matrices that prove a boundary under failure** (crashes, kills, reboots) are recorded once with
  the boundary layer, and again only when that boundary changes.

## Speed

A slow suite is run less often, and a wait in a test hides the real bound.

- **Speed comes from the code and the tests, not from running test files in parallel.**
- **No test waits out a production bound.** Timeouts, grace periods and poll intervals are
  injectable, and the tests set them short; a bound a child process needs reaches it through a
  documented environment getter. No fixed sleep: a wait is bounded by a setting the test controls.

## Isolation and leaks

A test that leaves a thing behind changes the result of the next test or of the next run.

- **Scratch locations live under a short root of the project's own,** never directly in a shared
  temporary folder. A crowded temporary folder slows every process started in it, and socket paths
  have a length limit.
- **A test removes everything it makes:** folders, processes, sockets, branches and worktrees.
- **A check after each suite fails the run on a leak** and names it: an entry left in the scratch
  root or the temporary folder, a process still running, a worktree or branch outside the scratch
  root, a new file in the repository, a change in the home folder.

## Documentation

Two copies of a fact disagree after the first change.

- **One reference per fact.** A second copy of a command list, format or threshold is either
  generated from the first or deleted.

## Commits

People read the history to find why a line changed.

- **One plain, human-written subject line**, with the history and measurements in the body only when
  they matter.
- **No AI attribution of any kind:** no `Co-Authored-By`, no "generated with" footer.
