# UI iteration: history

The record behind `plan.md`, for the implementation handoff: how each decision came about, User's words, what was
argued and rejected and why, and the facts checked with their sources. Append only; `plan.md` holds the plan as it
stands.

## The request

User, opening the brainstorm on 17 December 2026: while testing, "a lot of things are not working". After Hestia has
landed, Claude does a thorough test of the latest Gaia through its UI: add a new folder, set up a pipeline, build a
hello-world Bun, React and TypeScript website through spec, plan, build, review and the Airlock, change the pipeline,
add "a lorum ipsum paragraph under hello world". Inspect the UI at every stage ("Missing loading indicators, layout
issues, flint not making sense, the agents not spinning up"), check the front and the back end when agents do not boot,
respect the constitution, fix each issue in a worktree, review the fix and address the findings, merge, track issues as
agent-progress tickets, run in cycles "until satisfied", screenshot every screen and have an agent analyse them against
the design principles. "Forge must become usable."

## Documents the plan supersedes

- The memory "design low cognitive load" places the UI guidelines in `docs/design/`. No such folder exists; the four
  guideline documents are only in `.claude/.evidence/pipeline-artifacts-onboarding/reference/`. The plan cites that
  path.
- The memory of 21 November 2026, "No tracker here at all", still holds for forge's tracker. agent-progress is a
  separate tool and tracks only this run (D6).

## How the decisions came about

In order of the discussion.

1. **Fix on the spot or in batches (D7).** Claude argued that the system under test is a running Hephaestus on the
   installed clone, so a fix only takes effect after a pull, setup and restart; fixing every issue immediately would
   restart forge mid-pipeline, change the system under test mid-run and serialise everything. Proposed: blockers now,
   the rest batched between cycles, each cycle from a fresh folder. User: "agreed".
2. **Who decides (D10).** User: "if you encounter something that needs a decision from me, you are to spin up an fable
   agent to decide and log the decision. This fable agent will argue from both sides and do research to make the
   decision. only for important decisions. If you really need to escalate, ask me". This repeats the arrangement of the
   Hestia run of 12 December. Claude argued the hardest case: this run makes new product and UX decisions of taste,
   merged at once, so a wrong one compounds; and a Fable agent that researches repeats the 4.1M-token fan-out. Claude
   proposed opus research with one Fable decision, a definition of "important", and an escalation rule (D10a). Not
   confirmed by User.
3. **Deploy path (D2).** Claude laid out push-to-origin with Gaia's Update button against a local pull. User's next
   message, "you will run with a local-only git repo, no github", was first read by Claude as settling D2; User then
   said "we have not landed the github connector with hestia's branch", which showed the words were about the test
   project, and the inference was withdrawn. User later: "local pull is fine".
4. **Local repository, Gaia only, cheap agents (D11, D12, D13).** User: "you will run with a local-only git repo, no
   github, and all your interaction is through gaia except for troubleshooting and drilling down to issues. Your entire
   flow must work in gaia. Use sonnet medium agents for all agentic work in the PIPELINE, this is the pipeline, not your
   own evaluation".
5. **The pipeline agent's model (D14).** Claude asked whether the pipeline agent, which runs before a pipeline exists
   and defaults to opus at high, should also be sonnet at medium. User: "no thats fine, my goal is to have cheap agents
   working on nonsense projects while you're testing". Claude added the triage of forge failures against weak agent
   work (D13a, Proposed).
6. **Stop criterion (D9).** Claude offered one clean cycle, two in a row, or an empty board, leaning two in a row with a
   cap. User first: "a clean cycle"; then: "revert that, I agree with your 2 clean with the cap". The cap's four cycles
   was Claude's "say, four" and is marked inferred.
7. **Design review criteria (D8).** User: "also consistency, if the buttons are required (see my conversation on the
   look again button)". In that conversation User had said: "for all that remains that NEEDS the look again, make it a
   refresh button for JUST the part of the UI that shows this" (built in commit `1b577925a`). Then: "every button in
   the UI has to have a reason to be there". The three-question test (D8b) and the per-cycle timing (D8a) are Claude's
   and Proposed.
8. **agent-progress (D6).** Claude found that `init` writes a managed block into the root `CLAUDE.md`, hooks, an agent
   definition and skills, and proposed `--no-claude-md`. Asked to argue against agent-progress, Claude argued a second
   tracker beside the product, the footprint, no cycle field, its own review shape, and evidence being files; it held
   only if the dispatcher runs the fix phase, and the dispatcher's review shape (fresh fixing reviewer, a new round
   past a rework threshold) turned out to match User's own. User: "it is only used for this. Eventually Id like to use
   forge to build forge"; "all tickets made in agent-progress can be destroyed if your tests is over"; "agent-progress
   stays until it's no longer needed and forge can take over. They can live side by side, claude.md does not need to
   know".
9. **Where lasting records live (D6a).** User: "it can go in docs/ui-iteration"; when the plan's place was settled,
   User chose `docs/research/ui-iteration/`, and the records moved with it *(inferred: one folder for both)*.
10. **Driving Gaia (D4).** Claude found that computer use is read-only on browsers and that Gaia's window is a Chrome
    `--app` window; it offered the real window only, the page in the built-in browser only, or acting in the built-in
    browser with check screenshots of the real window. User: "C".
11. **Playwright (D15).** User asked whether Playwright would make the run more repeatable. Claude first proposed
    exploring by hand and scripting the stages that passed. User: "even though every iteration has different UI and
    different tickets". Claude conceded both points (fixes change the screens a script replays; agents change the
    content) and reversed to no Playwright, with repeatability from the playbook's fixed stages. User has not settled
    it.
12. **The back end (D5).** Claude offered read-only, read plus forge verbs, or read plus state edits. User: "A by
    default, B if needed, if that does not work, I'd rather you make a new forge and start over there than directly
    editing. We have to ensure that the UI is enough to fix all issues. You can only use start stop restart of gaia,
    hep or talos. You cannot modify the data." Then: "we can remove all extra forges when your run is over. Make sure
    abandoned forges are not running hep or talos".
13. **When to start (D1).** Claude found Hestia is two runs, run 1 at stage R, and offered starting after run 1, after
    run 2, or now. User: "I want this session to produce a plan of attack document … that I'll point an agent at once
    I'm happy with the merged open work". D1a (leave polish on run-2 views unfixed) and D5c (Hestia in D5's list) are
    Claude's and Proposed.
14. **Coverage (D16).** User, while the plan was being written: "I want you to have checked all parts of gaia, all UI
    elements should be tested and evaluated". The inventory mechanism (D16a) is Claude's and Proposed; D9's clean
    cycle now includes full coverage *(inferred)*.
15. **Large design changes (D17).** User, while the plan was being written: "large design changes need to go through me
    via mockups". This narrows D10: Fable does not decide them. The definition of "large" and the held-ticket handling
    (D17a) are Claude's and Proposed.

## Facts checked

- `hestia-local` is not merged into main and is 608 commits ahead; the installed clone was at `912b3b040`
  (`git merge-base`, `git log`, 17 December).
- Hestia's plan of attack, decision D1: two runs, "User merges it and uses it" between them; run 1 stood at stage R
  with R.A waiting on User (`hestia-local:docs/monorepo/hestia/status.md`, `plan-of-attack.md`).
- Gaia's window: `~/Applications/Gaia.app` launches Gaia from `~/development/foundry-executable/apps/gaia`; Gaia starts
  Chrome with `--app`, its own profile and `--remote-debugging-pipe`
  (`apps/gaia/src/features/launcher/BrowserWindowWatch.ts`, `launcher-programs.json` recording).
- Computer use grants browsers the read tier only (its own instructions).
- Pipeline model defaults: `HephaestusLimits.ts`, `PipelineDefaults.ts` (values in the plan).
- agent-progress: `agent-progress --help` (what `init` writes), `~/development/agent-progress/README.md` (dispatcher,
  review rounds, release). `.agent-progress/` is in `.gitignore`.
- No Playwright, Puppeteer or remote-debugging port anywhere in the monorepo's packages.
- The forge's back-end traces and the verbs: `.claude/rules/forge.md`.
- Gaia's screens: `apps/gaia/docs/design/screens.md` and its siblings.

## Unverified

- Whether Gaia's page accepts a second browser on its address (D4).
- Whether Gaia can remove a forge; a narrow search of `screens.md` found none (D5a).
- How each process's running version is read and how Gaia is restarted after a deploy (D2a).
- Whether agent-progress's hooks fire in sessions unrelated to the run.
- How well Playwright runs under Bun (moot while D15 stands).

## After the plan was first written

16. **Wrapping up uninvited.** User: "you started wrapping up by yourself". Claude had read "I want this session to
    produce a plan of attack document" as the start of the planning phase and wrote the whole plan unasked. The
    brainstorm goes on; the plan follows the discussion.
17. **Playwright (D15).** With D16 in place, Claude weighed Playwright for the coverage sweep only, and kept hand
    driving with a switch from cycle 2 if the sweep proved too slow. User: "no playwright". D15 is Decided; the switch
    is dropped.
18. **The pipeline change (D3a).** Claude offered adding a typecheck gate, switching on a User sign-off, or switching a
    step off, leaning towards the gate. User: "you will need to test all, you need to check how to review a spec, plan,
    ticket, add a gate, remove a gate." D3a now covers all three changes plus removing a gate and User's reviews of a
    ticket, a spec and a plan. The order (D3b), the second pipeline change that undoes the first, and sending one
    document back once are Claude's and Proposed. Fact checked: `apps/forge/GLOSSARY.md` (Spec signed off before a
    Plan; a Plan approved against one Spec; a filing submits Draft tickets for User's review; Pipeline draft and
    version; a ticket keeps the version it was filed under).
19. **The list is a starting point.** User: "my list was just a starting point". D3 now says the run covers every flow
    User can go through in Gaia, with the scenario as its core. The flows beyond it go in the coverage inventory
    (D16a); the examples listed there are Claude's, drawn from the glossary and Gaia's design documents, and Proposed.
20. **Stop on plan updates.** User: "stop with the plan upadte for now, we're brainstorming". Everything from here to
    the end of the brainstorm was decided in the chat and written into `plan.md` only when User said "now write the
    plan. brainstorm is done".
21. **Explore at run time (D16a).** User: "Per UI, you need to explore what is possible and fold it into the plan".
    Claude argued for exploring seeded from the design documents. User: "The design document is a guideline, explore
    when the run reaches it, with the goals outlining of what must be done as a minimum to guide the exploration
    through the UI", then "The agent will move through UI's to reach the goals, for every UI, they explore all
    branches, and if they find goals that should be added as well for future runs, retain them". Claude raised two
    consequences, signed off by User ("agreed"): pass 1 ends on every branch and goal, not on a document checklist;
    unreachable states become goals with their setup.
22. **The loop (D7, D18).** User: "every time you encounter an issue, i suggest you restart the cycle". Claude argued
    the cost (pipeline setup on opus at high per restart, late UIs reached last) and proposed restarting on blockers
    only. User: "run cycle, collect batch (usually per UI, or at least 5 items that do not stack), fix, restart".
    Claude misread "do not stack" as independent fixes; User: "dont stack means that, if you have only minor
    findings, you can go to the next UI and continue. If you find an issue that pull continuation into question, you
    stop", and "if you remove a button that has no purpose, exploring an UI tree behind that button makes no sense,
    but if the UI will be changed by your findings, continuing with the current UI does not make sesne". The frontier
    tree (D18): User "yes". The batch closing at the end of a UI with at least five findings is the plan's reading of
    "usually per UI, or at least 5 items".
23. **Two passes (D19, D20).** User: "The goal of this exploration is to first have forge WORKING as designed, and
    second to evaluate if the design makes sense. maybe we should do 2 passes." Claude ran straight to D19a while D19
    was open; User: "You ran past 1 decision". D19 re-asked in full; User agreed to the shortened re-ask ("I agree
    with your position"), so only its two rules as summarised are Decided and the rest of the position is D19-1,
    Proposed. D19a: "B, but functional requires all UI elements to be itneracted with. I also want to make sure that
    if there are any missing loading states (or it's not clear that the button has been pressed whilst it's still
    taking quite a long time for the UI to change), this is also addressed." D20: "we outline how they should work, I
    manually kick off pass 2, which is fed from a result from pass 1. Pass 1 charts the appilication, has some UI
    findings and has a route through the application."
24. **Hestia (D1a, D5c, D5d).** D1a: C. D5c: User "Yes, since broken state may need to be fixed in hestia's run or to
    have a ticket take effect"; its flip: "b"; D5d: "a".
25. **Tracking (D6b, D7a).** User: "you put every finding during your process in a md file, once you're done, you spin
    up an agent-process-orchestrator and give them the md file, they make tickets and you start the board" (read as
    agent-progress's agent-progress-orchestrate skill). D7a: "no, every change follows
    /Users/alexdemulder/development/forge/CONSTITUTION.md. We use agent progress's defaults for the rest". The
    constitution was untracked; User: "commit that constitution file" (commit `fff4480dd`; three staged deletions of
    someone else's that the first commit swept in were committed separately at User's word as `135931fda`). Every
    ticket names `CONSTITUTION.md`: User "yues".
26. **The scenario widened (D3a, D3b, D3d).** User: "all manual review phases have UI, one with just a ticket (no spec
    no plan), one with ticket review, one with spec review and plan review, one with airlock, one with code review,
    check artifacts, add a hook that makes an artifact. upload an image to a ticket, mark it as resource, upload
    another, dont make it an resource etc", then "a ticket => build => merge, one with agentic review, one with
    agentic and user review". Features: "You write the a list of 100 small features now … these are really just 1
    sentence each" (`features.md`), and "have the intake agent make it a proper spec".
27. **Measuring (D19b, D19c, D19d).** D19b: "B, also it can be a finding if things take too long to respond, not just
    an UI issue". D19c: "Two kinds of action, but long actions MUST have UI to explain or show the user that they're
    waiting on a long action". D19d by delegation.
28. **Orchestration and resuming (D21, D22).** D21: "b, but make a small bun based cli for this status.json"; "a git
    ignored .bin folder would suffice yes?"; "the cli is just to write the status.json". D22: "the agent running the
    process will only orchestrate. spinning up subagents for the work, agent-progress will handle the building and
    fixing". Consequences (one walking agent at a time, the walker writes its own records and applies the stop
    rules): User "yes". D21a, D7c: "agreed".
29. **Records for the movie (D23).** User: "the screenshots should be available later as well, since I'd like to have
    an agent process ALL findings and screenshots to generate an animated webpage/movie that shows me the journey,
    the changes, the cost and the time spent", then "that is a postprocessing step, which we collect the input for".
30. **The test folders (D11a).** User: "b, development/gaia-ui-iteration/..."; naming and the socket check: "a to
    both". D9: "the run does at least 3 cycles". D7b limits: "D". D10a's extra round: "fable can call 1 extra round".
31. **Delegation.** User: "I'll follow your recommendations from here on." D19d and D21b are Decided by that.

## Facts checked after the plan was first written

- A subagent gets the built-in browser (a read-only call succeeded) and can load computer use; computer use was
  refused for missing macOS permissions in both a subagent and the main session. `request_access` from the main
  session then reported Accessibility and Screen Recording granted, and granted Google Chrome at read tier. Whether a
  subagent inherits that grant is unverified.
- `agent-progress --help` and `~/development/agent-progress/README.md`: what `init` writes, the orchestrate and po
  skills, the dispatcher's review loop, token recording per ticket.
- Forge's Talos socket sits under the forge's folder and must fit the system's socket path limit
  (`.claude/rules/gaia.md`, Boundaries).
- `UI_DESIGN_GUIDELINES.md` §11 and §12 hold the feedback and response thresholds used by D19b and D19c.
- `CONSTITUTION.md` at the repository root was untracked until this brainstorm.

## Superseded within the brainstorm

- The coverage inventory written up front from the design documents (`coverage.md`) is replaced by exploring at run
  time towards goals (D16a); `route.md` and `application-map.md` take its place.
- The design agent running every cycle and mockups in the same pass as fixing are moved to pass 2 (D19, D20).
- Fixing only between whole cycles (the first D7) is replaced by stopping, fixing the batch and restarting (D7).

## Closing pass

32. **The last Proposed points.** Claude listed D19-1, D3c, D16b, D19b's "names what was running" and D7's batch
    reading (the batch closes at the end of a UI once it holds at least five findings). User: "seems good". All five
    are Decided. Left open on purpose: D2a (a fact for the builder) and pass 2's D8a, D8b and D17a (Postponed by D20).

## The open points, 22 December 2026

User asked for an opus agent on D2a and a discussion of the other open points (D8a, D8b, D17a).

33. **Versions and restarts (D2, D2a).** The agent read main and `hestia-local`. Hephaestus, Talos and Hestia report a
    code version, a content hash and not a commit; Gaia reports none. Claude proposed Gaia's own "Reboot Gaia" for the
    restart. Because every cycle starts on a fresh forge, the old one is stopped before the deploy instead of restarted
    on new code, which swapped the last steps of the cycle.
34. **The machine CLI (D2b, D2c, D4).** User: "You can add an inventory to the cli which lists all running processes and
    their versions", then "You can also add lifecycle management to the cli". Claude placed it with Gaia because nothing
    forge depends on may name Gaia, and added the rule that it must not hide problems in Gaia. The agent found that
    Gaia's page needs a one-time code bought with Gaia's token and that no command issues one; Claude offered a command
    that opens the page or a menu item User clicks after every reboot, and recommended the command. User: "agreed on the
    CLI". That other forges are stopped before the run (D2d) was not answered on its own and stays Proposed.
35. **Whether a button has a reason (D8b).** Claude proposed the three questions, and removing and listing except where a
    capability is lost. User: "Agreed. Remove and list. It could be possible that a redesign is the solution. Not just
    remove or keep. A different shape or place or reduced functionality of the rest is picked up by the system is also
    possible. Depends on the case".
36. **Large design changes (D17a, D8d, D23).** Claude proposed the four signs of a large change. User: "if a change is
    needed, spin up an agent that is charged with finding the best way to address the issue through design. That will
    lead to something we can implement. Remember that this must keep screenshots for the final changes movie". Asked
    whether D17 still held, User: "Keep the mockups for large changes". Befores and afters for pass 1's visible fixes are
    Claude's and Proposed.
37. **When the design review runs (D8a, D8e, D8f).** Claude proposed a full review first and last, partial ones between,
    and two rules against endless redesign. User: "Agreed, write it into the plan and commit".
38. **Who builds the machine CLI (D2b).** Claude had it built between Hestia's merge and cycle 1. User: "Add the cli to
    hestias task list in the running refactor. That can pick it up".
39. **The last three Proposed points (D2d, D16d, D23).** Claude listed stopping other forges before the run, "Update
    forge" as its own goal, and befores and afters for pass 1's visible fixes. User: "Agreed, mark all three as
    decided". All three are Decided.
40. **The machine CLI's place (D2b).** It is package 6.G of Hestia's run 1, after 4.G and before 6.B, on
    `hestia-local`. Its note names commit `cafb2d758`, so that commit must stay reachable until 6.G is built.
41. **The movie (D23a to D23c).** User: "I want you to think about the movie that describes part 1 and part 2 and what
    we would need to explain the process. There could be a voiceover from you?" Claude named six records that cannot be
    recovered after the run, and asked who it is for. User: "User only, with perhaps a distilled down version down the
    line. As for voice, you have a conversation mode which does voice well". Claude had said it has no voice and
    withdrew that; whether voice mode's audio can be saved, and whether it reads literally, is unverified. User:
    "Agreed, write it into the plan".
42. **The voice (D23c).** User: "I signed up with elevenlabs for the voice". It replaces the test of voice mode. Claude
    proposed that User approves the script before it is sent, since it goes to an outside service. User: "Agreed".
43. **The start moves (D1, D1a).** The session that drives Hestia reported User's words there: "after run 1, we do run
    2. The UI iteration will go if all of hestia's rework and planned development is done." With no later run to hand
    problems to, the exception for data-path fixes is dropped. User here: "run 2 is not yours to worry about. You focus
    on the UI plan".
44. **The voice chosen (D23c, D23d).** Five takes of one ten-second script: George, Daniel, Alice, and Hope in two
    versions. User: "I like hopes 1st one", the nonchalant one. The ElevenLabs MCP generates speech and returns word
    times, so the API key is dropped. Between the last two sentences every take left 0.12 to 0.20 seconds, too short for
    a dry line, hence the blocks with their own silence.

### Facts from the agent's report

Read from code, nothing tried live; paths are on `hestia-local` unless marked main.

- Hephaestus hashes its code once at start (`HephaestusForeground.ts:551`) and Hestia captures its version at start
  (`Hestia.ts:218,242-258`). Talos is handed Hephaestus's value (`TalosStart.ts:421`), so it can look old when it is new.
- Gaia's health and `/api/versions` carry contract and install versions only (main: `VersionsRoute.ts:10`,
  `HealthDocument.ts:23`).
- Setup exits 0 when a step fails and marks it `✘` (main: `GaiaCheckout.ts:44`).
- "Reboot Gaia" works without an update; "Restart" only after one (main: `GaiaUpdate.ts:179-184`). Forges survive it.
- `hestia-local` has no restart of Hestia alone and drops main's `restart` and `talos-restart` verbs.
- Unverified: whether the paint freeze still occurs, and how long Talos waits for busy agents.
