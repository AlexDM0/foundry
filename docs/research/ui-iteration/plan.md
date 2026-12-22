# UI iteration: plan of attack

A run that makes forge usable by working through Gaia the way User does. The run has two passes. Pass 1 makes the
system (Gaia, forge and Hestia) work as designed: an orchestrating session sends a walking agent through every UI of
Gaia towards a set of goals, exploring every branch on the way, while cheap agents build a throwaway website through
every kind of pipeline. Findings are fixed in batches through agent-progress, the system is redeployed, and the walk
starts over, until two walks in a row are clean. Pass 2, started by User, runs the same exercise for the quality of
the design, fed by what pass 1 charted. A fresh session with no other context runs pass 1 from this file. Why each
decision was taken, User's words, what was argued and rejected, and the facts checked are in `history.md` beside this
file.

Each point is **Decided** (User settled it), **Proposed** (Claude's proposal, not confirmed by User), **Postponed**,
**Cut** or **Open**. A point marked *(inferred)* follows from User's words without User saying it outright. A session
running this plan follows a Proposed point as written and records in `decisions.md` whenever it departs from one.

## Goal

Forge must become usable. Every flow User can go through, from adding a folder to landing work through every kind of
pipeline, works through Gaia alone, and the UI is enough to get out of every problem the flow meets.

## Words used in this plan

- **The system under test**: Gaia, forge (Hephaestus and Talos) and Hestia, as installed on this machine.
- **The orchestrator**: the session running the run. It only orchestrates.
- **The walking agent**: the subagent that drives Gaia, explores, screenshots, reads the back end and writes findings.
- **A walk**: one traversal of the route on a fresh test forge, from adding its folder until it stops or completes.
- **A try**: one test forge within a cycle; a cycle has a second try when its first forge is abandoned.
- **A cycle**: a walk, then fixing its batch of findings and deploying the fixes.
- **A goal**: something that must be done through Gaia, such as "build a feature with spec review and plan review" or
  "park a ticket by failing its build twice". Goals guide the walk; the route is the goals in walking order.
- **The frontier**: the branches of the UI tree not yet passed in the current walk.

## What this builds on

Everything the run needs from the rest of the system, in one place.

**The applications.**

- **Forge**: Hephaestus (the overseer) and Talos (its process supervisor, which starts and watches the agent
  children). Forge is headless and serves no page.
- **Hestia**: one data service per forge (`apps/hestia/`). It stores the forge's data, streams its changes and relays
  between Gaia and the forge. All its planned development is merged before this run starts (D1).
- **Gaia**: the one window User works through. Its window is a page served by Gaia's Bun process, shown in a window
  of the Chrome in `/Applications` started with `--app`, its own profile under `~/.gaia/browser-profile`, and
  `--remote-debugging-pipe` (`apps/gaia/src/features/launcher/BrowserWindowWatch.ts`). The debugging pipe is held by
  Gaia's own process, so no outside tool can drive that window.

**Where the system under test runs.** The installed forge and Gaia run from a second clone,
`~/development/foundry-executable`, not from this checkout. `~/Applications/Gaia.app` launches Gaia from
`~/development/foundry-executable/apps/gaia`. A running process keeps its old code until it restarts. Gaia's own
Update button pulls from origin only, so it never sees local work.

**The back end's traces**, which the walking agent reads when something does not boot or a state is in doubt:

- the forge's typed log `.forge/log.jsonl` in the test repository;
- `hephaestus.log`, appended one line per write;
- Talos's `events-<instance>.ndjson` per agent child;
- the machine's `~/.forge-monitor/` (`projects.json`, `agent-slots`, `config.json`) and Gaia's `~/.gaia/`
  (`settings.json`, `token`);
- the forge verbs that read state: `status` and `crash-log`.

**Pipelines.** A pipeline (`apps/forge/GLOSSARY.md`) has four phases (Ticket, Build, Review, Merge) made of steps; a
step can be switched off. Gate steps run named gates that come out green, red or could not run. Hooks run at hook
points and end yes, no or could not run; a User sign-off is one kind. A pipeline is changed through its **Pipeline
draft**; applying the draft makes a new **Pipeline version**, and a ticket keeps the version it was filed under. A
**Spec** is signed off before a **Plan**; a **Plan** is approved against one **Spec**. A filing submits **Draft
tickets** for User's review. **Approve the code** is an optional step in which User signs off a ticket's code in the
merge queue. Gaia's pipeline screens have Artifacts, Board artifacts and Gates panels and a ticket's artifacts page
(`apps/gaia/docs/design/pipeline.md`). A file User marks as a **resource** of a ticket comes from Hestia's design.

**The pipeline's models.** Each step holds a model and an effort. Where the pipeline names none, forge's defaults
(`apps/forge/src/shared/constants/HephaestusLimits.ts`, `apps/forge/src/domain/tracker-model/constants/PipelineDefaults.ts`)
are: spec on sonnet at medium; plan on opus at high; ticket, builder, reviewer and re-review on opus at medium; the
pipeline agent, which sets up the pipeline before one exists, on opus at high; the Assistant on sonnet at medium.

**The rules for code.** Every change follows `CONSTITUTION.md` at the root of this repository. The repository's
`CLAUDE.md` adds the verification (`bun install --frozen-lockfile`, then `bun run verify`), worktrees in
`.claude/worktrees/<name>`, evidence in `.claude/.evidence/`, and commits of one plain subject line with no AI
attribution, never `--no-verify`.

**The design sources** (for the walking agent's understanding in pass 1, and as judges in pass 2):

- Gaia's design documents, `apps/gaia/docs/design/`: `screens.md` (the shell, the fleet views A1 to A4, a forge's
  views B1 to B5, notifications, the splash), `board.md`, `board-menu.md`, `tickets.md`, `agent-questions.md`,
  `versions.md`, `pipeline.md`, `components.md`.
- The design system's constitution, `apps/gaia/page/lib/design-system/CONSTITUTION.md`.
- The UI guidelines, only in `.claude/.evidence/pipeline-artifacts-onboarding/reference/` (gitignored):
  `UI_DESIGN_GUIDELINES.md`, `FOUNDRY_UI_DESIGN_GUIDELINES.md`, `UI_COLOR_DESIGN_GUIDELINES.md`,
  `FOUNDRY_UI_COLOR_DESIGN_GUIDELINES.md`. Their feedback rules: answer every action at once (0.1 second feels
  instant, 1 second keeps the train of thought, 10 seconds is the limit of attention); match the wait (under about 1
  second show nothing, from 1 second an indicator, from 10 seconds how far along); name progress, never "Loading".
- User's rule on cognitive load: overview first; details fold away; an explanation goes behind a targeted `?` or a
  page's help menu; what only needs learning once stays off the working screens.
- User's rule on controls (the Look again work, commit `1b577925a`): a control that only makes up for stale data is
  replaced by the part keeping itself current; where a refresh is truly needed, it refreshes just the part that shows
  the data.

**agent-progress** (`~/.bun/bin/agent-progress`, its source in `~/development/agent-progress`) is a ticket tracker
with a dispatcher. `init` installs the skills agent-po and **agent-progress-orchestrate** (for the session running the
board, which loads agent-po to file tickets). The dispatcher runs one builder per ready ticket in its own worktree,
then a fresh reviewer that did not write the code, is told to show the ticket does not hold, fixes what is in scope
and files the rest as low-priority tickets. Another review round runs only when a pass reworked more lines than its
threshold; two failed passes park a ticket; two agents in a row returning nothing stop the run as an outage; `release`
checks the ticket and fast-forwards main. Builders and reviewers run on opus at medium by default. A SubagentStop hook
records tokens per ticket. `.agent-progress/` is gitignored.

**The tools the run uses to see and act.** Claude's built-in browser (the app's browser pane) can open Gaia's page by
its localhost address, click, type, read the DOM, console and network requests, run timing scripts and screenshot; a
subagent can use it. Computer use grants a browser at read level only: it can screenshot Chrome's windows but never
click or type in them. macOS Accessibility and Screen Recording are granted to the Claude app; each session still asks
`request_access` for Google Chrome once, and gets the read tier.

## Decisions

### When, where and in what passes

- **D1. Decided.** The run starts when User points an agent at this plan, once all of Hestia's planned development
  is merged and User is happy with it. Reason: User decides when the system is ready to be tested, and a walk before
  that would test screens that are about to change. Where this plan names a screen or a panel, the merged code's name
  counts.
- **D19. Decided.** Two passes. Pass 1 makes the system work as designed. Pass 2 runs this whole exercise again for
  the quality of the design. In pass 1, quality observations are logged for pass 2, not acted on; where the design is
  silent or stale, working code that is internally consistent is accepted. Reason: each pass has one judge; the design
  can only be judged fairly once its flows run.
- **D19-1. Decided.** In pass 1, a quality observation is acted on when it stops something from working; a doubtful
  element is still made to work; a real contradiction between a design document and the code (they disagree on what a
  flow does) goes to D10; code accepted where the design is silent is noted in `ui-findings.md` for pass 2.
- **D20. Decided.** This plan outlines both passes; User starts pass 2 by hand. Pass 2 is fed by three artifacts of
  pass 1 (see "What pass 1 hands to pass 2").
- **D1a. Decided.** Every finding of pass 1 is fixed in this run, in the page and in its data path, on every view.
- **D11. Decided.** Each test project is a local-only git repository: no GitHub, no code host, no remote. The Airlock
  lands on its local main line. Reason: the code-host connector has not landed.
- **D11a. Decided.** Test repositories live under `~/development/gaia-ui-iteration/`, one folder per try, named
  `cycle-<n>-try-<m>`, created empty with `git init` before Gaia adds it. Before cycle 1, one test folder is created
  and added through Gaia to check that its forge starts there (a forge's Talos socket path must fit the system's
  limit); if it does not, the root moves to a shorter path before the run begins.

### What pass 1 covers

- **D3. Decided.** The run covers every flow User can go through in Gaia. User's opening list is its starting point:
  add a folder, set up a pipeline, build a hello-world page through spec, plan, build, review and the Airlock, change
  the pipeline, add a lorem ipsum paragraph.
- **D3a and D3b. Decided.** The route builds one small feature under each pipeline configuration, each configuration
  set up through the pipeline draft and applied just before its feature, so every change is seen to take effect. The
  configurations, at least:
  1. a ticket built from its brief, with no spec and no plan;
  2. ticket, build, merge: no review step at all;
  3. agentic review only;
  4. agentic review and User review;
  5. ticket review: User reviews the draft ticket the filing submits;
  6. spec review and plan review, with one of the documents sent back once with a change before it is approved;
  7. landing through the Airlock with no code approval;
  8. code review: Approve the code in the merge queue;
  9. a gate added (for example a typecheck gate), seen to run; later the gate removed, seen not to run;
  10. a step switched off, seen to be skipped;
  11. a hook added that makes an artifact, and that artifact checked;
  12. a ticket's and the board's artifacts checked;
  13. a ticket with two uploaded images, one marked as a resource and one not;
  and anything of the same kind found along the way, added as a goal (D16a).
- **D3c. Decided.** One goal applies a pipeline change while a feature is still being built, and checks that the
  feature finishes under the version it was filed under.
- **D3d. Decided.** The features come from `features.md` beside this file: a hundred one-sentence features for a
  single Bun, React and TypeScript page, the first creating it with a "Hello world" banner, the second adding a lorem
  ipsum paragraph, each later one adding a small thing below; taken in order, one per configuration. Each is filed
  through Gaia's intake, and the intake agent turns it into a proper ticket and spec; the one-liner is only the input.
- **D16. Decided.** The run checks all of Gaia: every part and every UI element is tested and evaluated.
- **D16c. Decided.** Gaia's own controls to reboot itself and to stop and restart a forge's programs are goals on the
  route. Reason: deploys use the machine CLI (D2b), so nothing else would test them.
- **D16d. Decided.** "Update forge" is a goal of its own: a forge set up before an install-version change is updated
  through Gaia. Reason: every cycle starts on a fresh forge, so no deploy ever needs it.
- **D16a. Decided.** The design documents are a guideline, not a checklist. The walking agent moves through the UIs
  to reach the goals; on every UI it reaches, it explores every branch. Goals it discovers along the way are kept for
  future runs. A state that no branch reaches (a refusal, a parked ticket, a red gate, an unreadable or crashed forge)
  becomes a goal with its setup, for example "park a ticket by failing its build twice".
- **D16b. Decided.** The first goals beyond the configurations, from Gaia's design documents and the glossary:
  answering a Decision and an agent's question; holding, parking and unparking a ticket; a failed try; an epic and a
  track with Merge to main; the Assistant; Flint; notifications; pausing and restarting a forge; a second forge beside
  the first; a merge the Airlock refuses.
- **D19a. Decided.** Pass 1 is done when two walks in a row explore every branch of every UI and reach every goal,
  with every UI element interacted with (used, not only seen), and every action giving clear feedback: when the UI
  takes noticeably long to change after a press, a visible sign shows the press registered. A missing loading state
  is a pass-1 finding.
- **D19b. Decided.** Every control is timed from the click to the first visible change, at least once while the test
  project's agents are busy; a control that could only be measured idle is marked and remeasured. Each slow-response
  finding names what was running at the time.
- **D19c. Decided.** Slowness is a finding in its own right. A direct action (open, show, save, approve, switch) that
  takes more than 1 second under load is a finding. A long operation (start, apply, launch, deploy) must always have UI
  that shows or explains that User is waiting on it; one without is a finding, however long it takes.
- **D19d. Decided.** When unsure whether an action is direct or a long operation, it counts as direct.
- **D13. Decided.** Every agent step in the test project's pipeline runs on sonnet at medium effort, set through Gaia
  as part of each pipeline configuration. Reason: cheap agents on throwaway projects while Claude tests.
- **D14. Decided.** The pipeline agent, which sets up the first pipeline before one exists, keeps its default (opus at
  high).
- **D13a. Decided.** Claude reviews the process, not the agents' work. Whether the page is pretty or what was asked
  for does not matter; weak or wrong output is forge's to handle (reviews, failed tries, parking), and only how the
  system handles it is under test. Prompts and templates are out of scope.

### How the run works Gaia

- **D12. Decided.** Every step goes through Gaia. The terminal and the back end are for troubleshooting and drilling
  down only. A step that cannot be done in Gaia is a finding, never worked around.
- **D4. Decided.** The walking agent acts in Gaia's page opened in the built-in browser (the localhost address Gaia's
  window loads), opened with the machine CLI's command (D2b), because the page needs a one-time code that only Gaia's
  own window receives and a restart of Gaia drops every session. At each stage it also takes a read-only screenshot of
  the real Gaia window through computer use, to catch what happens only there (painting, focus, the freeze after a
  restart). Before cycle 1, the run checks that the page works in both browsers at once; if it does not, that is the
  first finding and a stop.
- **D4a. Decided.** Every screen the walking agent sees is screenshotted, in both windows, and every screenshot is
  kept after the run.
- **D15. Decided.** No Playwright. The walking agent drives Gaia by hand every walk; repeatability comes from the
  route and the goals.
- **D22. Decided.** The orchestrator only orchestrates: it starts subagents for the work, and agent-progress does the
  building and fixing. One walking agent runs at a time (they share one browser pane and one desktop). The walking
  agent writes its own records (findings, screenshots, journey events), applies the stop rules itself (D7b, D7c), and
  reports only where it stopped, why, and how many findings it wrote. Before cycle 1, the run checks that a subagent
  can use the built-in browser and computer use with the orchestrator's Chrome grant; if computer use is not available
  to a subagent, the walk runs in the orchestrator.

### The back end

- **D5. Decided.** Read-only by default. If needed, Claude may start, stop or restart Gaia, Hephaestus, Talos or
  Hestia, and nothing else. If that does not unblock the walk, Claude abandons that forge and starts over in a new
  forge, through Gaia. Data is never modified: no edit of a forge's files, `~/.forge-monitor/` or `~/.gaia/`. Every
  fallback to a restart or a new forge is a finding. Reason: the UI must be enough to fix every issue.
- **D5a. Decided.** An abandoned forge has its Hephaestus, Talos and Hestia stopped, through Gaia first and with the
  machine CLI if Gaia cannot (which is itself a finding). The abandonment ends with the machine CLI's inventory: no
  Hephaestus, Talos, Hestia or agent child of that forge is still alive; a survivor is a finding. Extra forges are
  removed when the run is over.
- **D5c. Decided.** Before cycle 1, the run checks whether Hestia's writes are atomic (a stop cannot leave a
  half-written record). If they are, Hestia may be restarted whenever needed. If not, Hestia is stopped only when its
  forge is abandoned, and deploys restart it only between cycles, when no forge of the run is in use.
- **D5d. Decided.** Hestia writes that are not atomic are a finding, fixed in this run; once the fix is deployed, the
  restart is allowed again. A fix that needs a stored-format change goes through D10.

### The loop

- **D7. Decided.** Run the walk, collect a batch, fix, restart. Minor findings are written down and the walk moves on
  to the next UI. The walk stops at once on an issue that puts continuing into question (D7b). Otherwise the batch
  closes at the end of a UI once it holds at least five findings.
  When the walk stops or the batch closes, the batch is fixed, deployed, and the next cycle starts from a fresh folder.
- **D7b. Decided.** The walk stops when the walking agent cannot get further, cannot trust what Gaia shows about
  state (what is running, what waits, what was done), or finds an issue whose fix will change what is reachable or
  where it is ahead of it. A cosmetic doubt (a count off by one, a lagging label) and a fix that only adds feedback (a
  loading state, press feedback) are findings, and the walk goes on. Exploration never continues into a part of the
  UI a finding is going to change.
- **D7c. Decided.** When unsure whether a failure is about state, the walking agent reads the back end first. If the
  real state differs from what Gaia shows, the walk stops; if only the drawing lags, it goes on; if the back end
  cannot settle it, the walk stops.
- **D18. Decided.** The walk is a frontier tree. On a restart, the UIs already passed get a quick walk that checks
  their fixes held and nothing regressed; deep exploration happens only at the frontier. Each open branch is explored
  until it hits a stop. A branch parked behind a pending decision waits while the others go on.
- **D9. Decided.** The run does at least three cycles. It ends after two clean cycles in a row: a clean cycle's walk
  completes the whole route, explores every branch, reaches every goal, finds nothing above minor, and needs no
  fallback (no restart through the CLI, no abandoned forge). Cap: if the number of new findings per cycle has not
  fallen after four cycles, the run stops and asks User.
- **D2. Decided.** A fix reaches the system under test by a local pull, never a push: in
  `~/development/foundry-executable`, `git pull --ff-only /Users/alexdemulder/development/forge main`, then
  `apps/forge/setup.sh`, whose output is searched for `✘` because it exits 0 even when a step failed. Reason: nothing
  leaves the machine, and a running process keeps its old code until it restarts.
- **D2a. Decided.** The order of a deploy: stop the old try's forge, its Hestia included; pull and run setup; restart
  Gaia; start the next cycle's fresh forge through Gaia; run the inventory. All but the fresh forge goes through the
  machine CLI, so a deploy also works when Gaia hangs. The deploy counts only when every line of the inventory says
  current. The proof is the code version (a hash of the program's code taken when the process starts), not the commit.
  Nothing restarts before setup has finished: it could report the new version while running on old dependencies. After
  each restart of Gaia, two screenshots of the real window around a navigation check for the known paint freeze.
- **D2b. Decided.** A machine CLI is built with Hestia's planned development, so it is merged before this run starts
  (D1). It is a command of Gaia's, not of forge's, because nothing forge depends on may name Gaia; it works
  when Gaia is closed. It has:
  - **an inventory** of every running Gaia, Hephaestus, Talos, Hestia and agent child on the machine: its forge's
    folder, process id, start time, running version (asked from the process, never read from disk), installed version,
    and a verdict of current, old or not answering. It reads the machine's processes as well as the registered forges,
    so a leftover process shows. It changes nothing;
  - **lifecycle commands**, start, stop and restart, for Gaia or for one named forge, whole or only its Hephaestus,
    Talos or Hestia. A stop succeeds only when the process is gone, a restart only when a new process answers with the
    installed version. A busy agent finishes its turn unless a flag says otherwise. There is no default of everything;
  - **a command that opens Gaia's page in a chosen browser** without showing Gaia's token. Before it is built, check
    that a program under User's account can already read that token, so the command opens no new way in.

  With it, Gaia computes its code version once at start and reports it in its health answer; today it reports only
  contract and install versions.
- **D2c. Decided.** The machine CLI must not hide a problem in Gaia. Between cycles it is used freely, to deploy and to
  clean up. During a walk D5 holds: Gaia first, and every use of a lifecycle command is a finding.
- **D2d. Decided.** Other forges running on the machine are stopped before the run. Reason: they share the installed
  clone and would show as old after every deploy.

### Tracking and fixing

- **D6. Decided.** Fixes are tracked in agent-progress, initialised in this repository with `--no-claude-md`. It stays
  installed until forge can take over, side by side with it; the root `CLAUDE.md` does not mention it. Its tickets may
  be deleted when the run is over.
- **D6b. Decided.** Every finding goes into the cycle's findings file, `.claude/.evidence/ui-iteration/cycle-<n>/findings.md`.
  When the walk stops or the batch closes, the orchestrator starts an agent-progress orchestrator (the
  agent-progress-orchestrate skill) and gives it that file; it files the tickets, and the orchestrator starts the board
  (the dispatcher). The file's header tells the orchestrator that every ticket names `CONSTITUTION.md` as the rules its
  fix follows. Quality observations for pass 2 (D19) are a section of the file that is never handed over. D9's counts
  are taken from these files.
- **D7a. Decided.** Every fix follows `CONSTITUTION.md`. agent-progress's defaults cover everything else: its briefs,
  models, slots, review rounds and release.
- **D10. Decided.** A decision that would normally be User's, other than a large design change, is decided by a Fable
  agent and logged. Only for important decisions. Claude asks User only when it really has to escalate. This is
  User's explicit exception to "never Fable subagents".
- **D10a. Decided.** Opus subagents gather the facts (code, constitution, guidelines, design documents, earlier
  decisions) and one Fable call argues both sides and decides; it may ask for one extra round of opus research when it
  judges the facts insufficient. Important means it changes direction, a stored format or a contract, or what User
  sees in a way the documents and guidelines do not settle; everything else the fixing agent decides and notes on its
  ticket. A decision comes to User when it would overturn something User settled in words, or would be hard to undo
  once merged. Every decision goes into `decisions.md` with the question, both sides, the decision and its facts.
- **D17. Decided.** A large design change goes to User as a mockup before it is built; Fable does not decide it.
- **D17a. Decided.** A design change is large when at least one of these is true: something moves to another screen or
  panel; the steps of a flow change; the system takes over a decision User used to make; a pattern used on many screens
  changes. Every other design change is built and listed. Mockups are shown to User in one round, the current
  screenshot beside the proposed screen with a sentence or two on why, while other work goes on.

### Records and resuming

- **D21. Decided.** The run's state is `status.json`: the cycle and try, the walk's frontier (passed UIs, open
  branches, parked branches and why), the findings file in use, the batch on the board, the last deploy's versions and
  the exact next step. It is written only through a small Bun CLI in a gitignored `.bin/` at the root of the main
  checkout (`.bin/` is added to `.gitignore`); the CLI only writes it. A fresh session reads this plan, then
  `status.json`, and continues.
- **D21a. Decided.** `status.json` lives at `.claude/.evidence/ui-iteration/status.json`.
- **D21b. Decided.** A step with side effects (handing over a batch, abandoning a forge, creating a folder,
  deploying) records its intent in `status.json` before it acts and its completion after, and checks whether its
  result already exists (a finding already in the file, a batch already handed over, a folder already there). A step
  without side effects (a screenshot, a read of the back end) just runs again.
- **D23. Decided.** The run collects the input for a later post-processing step that turns all findings and
  screenshots into an animated page or movie of the journey, the changes, the cost and the time spent. The journey
  log `.claude/.evidence/ui-iteration/journey.jsonl` holds one line per event, each with its time, cycle, try and the
  files it refers to: a walk starts or stops (and why), a screenshot, a finding, a batch handed over, a ticket filed, a
  fix released with its tokens (copied from agent-progress before its tickets are deleted), a deploy and its
  versions, a restart, an abandoned forge, a Fable decision, a mockup. Cost also comes from the test project's
  pipeline agents as forge or Hestia report it, and from the orchestrator's usage at each walk's start and end, where
  it can be read. Every design change also has a record that links its pictures: the before, taken before anything is built; the
  options considered, the rejected ones with why; the chosen mockup; and the after, from the real Gaia once deployed,
  in the same state and at the same window size as the before. A design change is not finished until its after exists.
  Every visible fix of pass 1 gets a before and an after the same way. Nothing under
  `.claude/.evidence/ui-iteration/` is cleaned up.
- **D23a. Decided.** Both passes also record what the movie needs and nobody can recover later:
  - **field notes**, `field-notes.md` in the cycle's folder: at each stop, finding above minor, fix that held or did
    not, and design choice, two or three sentences on what Claude expected, what happened and what it thought, written
    at that moment;
  - **click positions**: each action's place in the page and the window size, in the journey log with its screenshot,
    so stills can be animated with a moving cursor;
  - **the map per cycle**: a copy of `application-map.md` in the cycle's folder when the cycle ends;
  - **the fixed screens**: the same few screens, named in `route.md`, taken every cycle in the same state and at one
    window size;
  - **the test website** after every feature that landed;
  - **the response times** of D19b, per control and cycle, in the journey log.

  Each field note is marked essential or detail, for a short version later. Private details are kept out of the
  screenshots where possible.
- **D23b. Decided.** The movie is made after the run, for User only; a distilled version for others may follow. It is a
  page with a timeline, captions and sound, from which the video is made. Its chapters are the cycles, and each stands
  on its own. Part 1 asks whether Gaia works: its map lights up as the walks get further. Part 2 asks whether the
  design makes sense, and tells a few design problems in full, from the need to the before and after. It is frank about
  wrong turns, and each chapter ends with the decisions made without User, so User can overrule them. Claude narrates
  in the first person, from the field notes.
- **D23c. Decided.** The voice is ElevenLabs' "Hope - Nonchalant Host" (voice id `xGUHhh2nTjMT9ipYdJSa`, model
  `eleven_v4`), generated through the ElevenLabs MCP, so no API key is needed. Claude writes the script after the run,
  without names, paths or other private details, and User approves it before any of it is sent.
- **D23d. Decided.** The script is written in blocks of one or two sentences, one audio file each, so a block can be
  made again on its own. A take comes back with the start and end of every word; these are kept beside its audio. The
  page ties captions and movements to words, not to a clock, and sets the silence between blocks itself. In five test
  takes the voices spoke 150 to 160 words a minute, at about one credit per character, so 20 to 30 minutes takes 18,000
  to 27,000 credits, more than the free plan's 10,000 a month.

## The pass-1 playbook

Every step that touches the UI goes through Gaia (D12). The orchestrator starts the subagents and keeps
`status.json`; the walking agent does the walking.

### Before the first cycle

1. Check that the run may start: User has pointed the agent at this plan (D1); the root `bun install
   --frozen-lockfile` and `bun run verify` are green on main; `.claude/.evidence/` is gitignored.
2. Add `.bin/` to `.gitignore`, build the status CLI (D21), and create `.claude/.evidence/ui-iteration/` with
   `status.json` and `journey.jsonl`, and `decisions.md`, `deviations.md` and `pass-1/` in this folder.
3. Initialise agent-progress with `--no-claude-md` (D6).
4. Check that the machine CLI and Gaia's code version (D2b) came with Hestia's development, deploy main into the
   installed clone, and check that the inventory lists every process as current (D2a).
5. Ask `request_access` for Google Chrome (read tier), and check that a subagent can use the built-in browser and
   computer use (D22).
6. Check that Gaia's page works in the built-in browser beside its own window (D4), that a forge starts from
   `~/development/gaia-ui-iteration/` (D11a), and whether Hestia's writes are atomic (D5c). A failed check is the first finding.
7. Write the first route into `pass-1/route.md`: the configurations of D3a and D3b with their features from
   `features.md`, then the goals of D16b.

### One cycle

1. Create the try's empty repository, `~/development/gaia-ui-iteration/cycle-<n>-try-<m>` (D11a).
2. Start the walking agent with the route, the frontier from `status.json`, the stop rules and the records' paths.
3. The walking agent walks the route in Gaia, acting in the built-in browser (D4):
   - on a UI already passed, a quick check that its fixes held (D18);
   - at the frontier, every branch explored, every element used, every control timed under load (D16a, D19a,
     D19b);
   - every screen screenshotted in both windows (D4a), every event in the journey log (D23), and what
     the movie needs (D23a);
   - every finding written to the cycle's findings file the moment it is made, with its UI, its goal, the steps to
     bring it back, its screenshots and back-end evidence, and whether it is above minor;
   - on a doubt about state, the back end read first (D7c);
   - new goals and unreachable states with their setups added to the route (D16a).
4. The walk stops on D7b, or the batch closes at the end of a UI with five or more findings (D7). The walking agent
   reports where and why.
5. The orchestrator hands the findings file to an agent-progress orchestrator, which files the tickets; the
   orchestrator starts the board (D6b). Decisions go through D10 into `decisions.md`; a large design change gets a
   mockup and waits for User (D17), and the branch behind it stays parked.
6. When the board's batch is released, stop the try's forge and any abandoned one, and check with the inventory that
   nothing of them is running (D5a).
7. Deploy (D2, D2a). The next cycle's fresh forge completes the deploy's version check.
8. Copy the map into the cycle's folder (D23a) and count the cycle against D9.

### When pass 1 ends

1. Write the three artifacts of pass 1 (below) in their final form.
2. Write the run's outcome at the head of `decisions.md`: the cycles run, the clean ones, the findings left open.
3. The extra forges are removed (D5a); the agent-progress tickets may be deleted (D6). Nothing under
   `.claude/.evidence/ui-iteration/` is removed.

## What pass 1 hands to pass 2

Three documents in `docs/research/ui-iteration/pass-1/`, kept current through pass 1, rewritten in place:

- **`application-map.md`**, the chart: every UI with how it is reached, its branches and controls, and the states it
  can show, the conditional ones with their setups. For each control: the goal it served, what it did, and where else
  the same action exists; a control that served no goal is a candidate for pass 2, not a verdict (D8b).
- **`route.md`**, the route: the goals in walking order with each goal's setup, including the goals found along the
  way. Kept for future runs.
- **`ui-findings.md`**, the UI findings: the quality observations pass 1 logged and did not act on, each with its UI,
  what was seen, and its screenshot paths.

## Pass 2, in outline

User starts pass 2 by hand, after pass 1. It runs this exercise again, from pass 1's three artifacts, for the quality
of the design:

- **D8. Decided.** A design agent analyses the screenshots against the constitution, the UI guidelines and the rule on
  cognitive load, for consistency (the same thing labelled, placed and shaped the same way on every screen), and for
  whether each control is needed: every button in the UI has to have a reason to be there.
- **D8a. Decided.** Pass 2 starts with a full review, on the screenshots of pass 1's last clean walk. The screenshots
  are grouped by kind of element, not by screen: one agent per group, then one that merges their findings. Later cycles
  review what changed and every screen that uses the same element. A last full review closes the pass. The reviews run
  on opus, at high effort for the first and last and at medium in between.
- **D8b. Decided.** Each control is held against three questions: does User have a goal, or a way out of a problem, that
  needs it; could the system do it itself; is this the right place for it. They find what is wrong; the outcome depends
  on the case: keep, remove, move, reshape, or shrink, where the system takes over a part and User keeps the rest. The
  review judges the need, not the button. How rarely a control is used is never a reason to remove it, only to make it
  less prominent. The change is made and listed with its reason; one that would take a capability from User goes to
  User first.
- **D8d. Decided.** The review writes down the problem, never the solution: what User is trying to do, what gets in the
  way, and the screenshots. A design agent (opus at high effort) is then charged with finding the best way to solve it
  through design. It works out several solutions, picks one with its reasons, and delivers something that can be built:
  a mockup made from Gaia's design system, the behaviour in every state, and the screens it changes. Problems that
  share a cause or a screen go to one design agent. The result becomes an agent-progress ticket, after User has seen
  the mockup when the change is large (D17, D17a), and the walking agent checks what was built against the mockup.
- **D8e. Decided.** Two rules keep the pass finite. A decided design is reopened only with something new, such as a
  problem that showed up in a walk; every reviewer gets the earlier choices with their reasons. A finding names its
  harm: what User cannot find, misreads or does for nothing, or the rule or screen it contradicts.
- **D8f. Decided.** Pass 2 is done when the last full review finds nothing that meets D8e and the walk after it is
  clean. D9's cap applies: if new findings have not fallen after four cycles, the run stops and asks User.
- **D8c. Decided.** A UI that differs from a design is kept only with its argument, listed in `deviations.md`.
- **D17, D17a, D23 and D23a** apply to every design change: mockups for the large ones, and the pictures for the movie.
- **D18** applies as in pass 1.

## Records

| What | Where | Kept |
| --- | --- | --- |
| This plan and its history | `docs/research/ui-iteration/plan.md`, `history.md` | tracked |
| The features | `docs/research/ui-iteration/features.md` | tracked |
| The decision log (D10) | `docs/research/ui-iteration/decisions.md` | tracked |
| Kept design deviations (D8c) | `docs/research/ui-iteration/deviations.md` | tracked |
| Pass 1's artifacts (D20) | `docs/research/ui-iteration/pass-1/` | tracked |
| The run's state (D21) | `.claude/.evidence/ui-iteration/status.json`, written by `.bin/` | local, kept |
| The journey log (D23) | `.claude/.evidence/ui-iteration/journey.jsonl` | local, kept |
| Findings, field notes, screenshots, the map's copy, back-end evidence | `.claude/.evidence/ui-iteration/cycle-<n>/` | local, kept |
| Design changes' pictures and records (D23) | `.claude/.evidence/ui-iteration/design-changes/<name>/` | local, kept |
| Tickets | `.agent-progress/` | disposable |

## Out of scope

- A code host, pull requests or any push (D11, D2).
- Editing any forge's data or the machine's state files (D5).
- The quality of what the test project's agents produce, and their prompts and templates (D13a).
- Making the movie; the run only collects its input (D23, D23a, D23b).
- Moving the UI guidelines into tracked docs. For later.
- Forge tracking this repository. For later, once forge can take over from agent-progress (D6).

## Open risks

- Gaia's page may not work in two browsers at once (D4); then no route meets D12 until it does.
- A bug in the machine CLI could stop the wrong process (D2b); its own review and naming every target are the guard.
- Gaia may have no way to remove a forge; abandoned forges then stay in the Forges view until the run ends (D5a).
- A subagent may not get computer use; then the walk runs in the orchestrator and its context grows (D22).
- Hestia's writes may not be atomic; until fixed, every hung relay costs a new forge (D5c, D5d).
- Every restart re-runs pipeline setup on opus at high (D14); many restarts make pass 1 expensive.
- A process left running on old code silently tests the previous build; the inventory is the guard (D2a).
- Fable decisions merged during the run compound into later cycles before User sees them (D10); `decisions.md` is
  where User overrules them.

## Next steps

1. User reviews this plan.
2. User merges the open work and points an agent at this plan.
