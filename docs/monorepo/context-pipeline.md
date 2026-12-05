# Phases and hooks: a pipeline a board can extend

Section 2, decisions 1 to 183, is the design and the final word: where a later decision changes an earlier one, the
later one wins, and where any other part of this document differs from section 2, section 2 is right. Sections 1 and 3
to 11 summarise the design as the run built it. The run is planned in
[`context-pipeline-handoff.md`](context-pipeline-handoff.md), section 7, and recorded in
[`context-pipeline-implementation/`](context-pipeline-implementation/README.md); it built stages 0 to 6, 8 and 9 on
Hephaestus, Talos, the store port and Gaia's own board. Stage 7, rewinding a ticket to a chosen step, is parked
(decision 154). The screens are specified in `apps/gaia/docs/design/pipeline.md`.

The page [`research/context-pipeline/concept.html`](research/context-pipeline/concept.html) presents an earlier state
of this design with its difficulties and the arguments for and against it. It is older than section 2; where the two
differ, this document is right.

## 1. The shape

- **The phases are forge's, in a fixed order: Ticket, Build, Review, Merge** (decisions 1 and 48). The workflow stays
  fixed and programmed, so decision 11 of the rework stands as written.
- **The plan is part of the Ticket phase, not a phase of its own** (decision 48). The Ticket phase has two routes:
  "Single ticket" (Ticket, Approve the ticket) and "Spec, then plan" (Spec, Approve the spec, Plan, Approve the plan
  and test criteria). The ticket's text is its delivered file, `ticket.md` or `spec.md`, and nothing is written into a
  ticket past its own step (decisions 123 and 140).
- **A step is of one kind, given by the step** (decision 91): done by an agent, a command that Hephaestus runs (Merge
  main into the tree, the gate steps, Airlock merge) or an approval. Steps keep their order and cannot be moved or
  removed; an optional step has a switch and stays in its place when off.
- **The gates are placed in gate steps, which a board configures** (decision 52): each says what a red does, return the
  work at most its count or halt for User (decision 145).
- **An approval is a step with two lists of files**, the files User must sign off and the files User also sees
  (decisions 67 and 102). Every sign-off is by User and is recorded per file and version in the ticket's `meta.json`,
  and the flow reads that record (decisions 68 and 80). Approve the code takes the latest commit of the ticket's branch
  and calls nobody back (decision 128).
- **Seven hook points follow the spec, the plan, the ticket, the build, the review, Approve the code and the merge**
  (decision 50). A board fills each with an ordered list of hooks. A hook's work is done by an agent, a script or User,
  and a hook declares what it reads, what it delivers and what its no does (decisions 51, 63 and 4).

```
Ticket:  Spec ─▶ [after the spec] ─▶ Approve the spec ─▶ Plan ─▶ [after the plan] ─▶ Approve the plan and test criteria
         (or: Ticket ─▶ [after the ticket step] ─▶ Approve the ticket)
                                                                                        ─▶ [after the ticket]
Build:   Builder ─▶ Merge main into the tree ─▶ Builder fixes the merge ─▶ Build gates  ─▶ [after the build]
Review:  Merge main into the tree ─▶ Review gates ─▶ Reviewer ─▶ Re-review              ─▶ [after the review]
Merge:   Approve the code ─▶ [after Approve the code] ─▶ Airlock merge ─▶ Done on main  ─▶ [after the merge]
```

A new board gets forge's pipeline: "Single ticket", the approval of the ticket on, Approve the code off ("Airlock only"),
no hook (decision 42). With the plan off and no hook, forge behaves as it did before the pipeline, held against a frozen
table of the git calls and a ticket's status at each point (decision 47), but for the moves decisions 124 and 147
change.

## 2. Decisions

Decisions 1 to 16 are the owner's own. Decisions 17 to 44 were recommended; the owner accepted them as a set on 21
November 2026, after an adversarial review of the design, and answered none of them one by one. Decisions 45 to 47
are the run's own. Decisions 5 and 7 carry the owner's additions of 23 November: approvals are declared on artifacts.
Decisions 48 to 61 are the owner's of 29 November, taken while the screens were designed. Decisions 62 to 78 are the
owner's of the same day, on what an artifact is, who gets it and where it is stored. Decisions 85 to 89 are the owner's
of 30 November. Where one of them changes an earlier decision, the earlier one says so, and the later one wins.

### The owner's

1. The pipeline keeps its fixed phases, and the deterministic gates stay.
2. Plan is a phase of its own that a board configures. *Changed by decision 48: the plan is part of the Ticket phase.*
3. Between the phases that deliver artifacts there are hook points. A board adds a list of hooks to each.
4. A hook can be anything: a gate, a producer of an artifact that a later phase gets as context, a statistics
   tracker, a script that notifies another system with no verdict and no output. What forge needs to know is whether
   the hook can block the flow and which artifacts, if any, it produces. A hook that acts as a gate can also be set
   so that green continues and red halts for a person's review.
5. An artifact can need a person's approval. A board marks which artifacts need approval, at which step, and by which
   roles. The code of a ticket can be approved in the same way, as the human review of the code is. Forge tracks
   each approval on the artifact, for the audit trail and so that Gaia can show what is approved and by whom. That
   record steers nothing: the flow halts at the step where an approval is asked and passes once it is given. Not
   every artifact needs approval; that is the pipeline definition's choice. Ticket review is
   such an approval: on the ticket, after the ticket, by the roles the board names. An approval halts the ticket
   until a person accepts, and what the person does in the meantime is not the flow's concern. An example: an agent
   hook analyses patterns for test criteria and produces an artifact, a person approves it, and a later phase or
   hook gets that artifact as context. *Changed by decisions 49 and 51: every sign-off is by User, as a hook whose
   work you do.*
6. Forge waits for each phase to finish, and for each hook. Nothing at a hook point runs beside the flow.
7. A merge is approved by a person or by the Airlock, as today. By a person, it is the approval of the code at the
   human review, and it keeps its merge queue and its order. The hook points are: after
   the ticket, after the build, after the review, after the human review and after the merge. This design adds one
   after the plan, where a board has a plan. *Changed by decision 50: seven hook points.*
8. The first version is for one person who holds several roles, shaped so that a team fits later. A role is a label
   that routes and filters work. Nothing enforces it, and no login is part of this design. One signature is enough
   for an approval.
9. Forge keeps each artifact as a record of its own, as it keeps a ticket. Where artifacts are stored stays
   replaceable, so that an artifact can later live in a system outside forge. *Made concrete by decisions 72 to 78:
   a storage adapter that a board selects.*
10. One thing happens to a ticket at a time. Inside a phase, the agent may start subagents with tasks and
    deliverables of their own, as its brief defines. Forge sees one session, and records each subagent's tokens and
    time as it does for its own agents.
11. No ticket skips a phase or a hook in the first version. A short lane for small work is a later improvement.
12. Where an approval is defined, it is always followed, and no agent ever passes it. A person keeps a move by
    hand that pushes a ticket past one; it is recorded with who made it and why, and the ticket shows it. A ticket
    that waits for a person holds no agent slot: it is a branch that waits to be picked up.
13. The triggers are the ones forge has today. A source outside forge comes later.
14. A person who does not accept a document edits it, alone or in a conversation that the person leads and the agent
    assists. The result is a new version, and the person who edited may accept it. The ticket is held until someone
    accepts, and no count bounds it.
15. An accepted artifact can be reopened. The reopening is recorded in the audit trail. Every later phase that
    already finished evaluates its work again, in order, as an update and never a restart. When a build is running,
    it stops at the end of the agent's turn and User chooses: the same builder resumes with the change and keeps its
    commits, or the branch's work is discarded and a fresh builder starts from the target's tip.
16. A phase and a hook get what they declare and nothing else. What was said in a conversation reaches a later phase
    only when it is in an artifact.

### Accepted as a set

*What a hook is*

17. A hook declares what it reads: artifacts, and where it needs code, the code. A hook never works in the ticket's
    worktree. One that reads code gets a snapshot of the commit that was handed over, to use and throw away, as the
    pipeline agent gets a snapshot of the main line today. So no hook can change the repository, and none can leave
    files behind that the next job is blamed for. Changed by decision 116: a hook's agent may be allowed to change
    the code.
18. A hook is run by a command or an agent, never by a person, and is never a phase's conversation. An approval is
    a halt with one event the flow knows, accept.
    Conversations that deliver an artifact belong to intake and plan; changing code belongs to build and review, and
    to a gate's `fix` line. *Changed by decision 51: a hook's work may be yours, as a sign-off.*
19. An artifact reaches an agent as labelled data in its first message, as the ticket's body does today, and in the
    message that resumes it when the artifact changed. It never joins the agent's instructions. Those keep coming
    from the main line only, so nothing a ticket or a branch contains can rewrite them.
20. A phase names the artifacts it gets, beside its instructions. The builder and the reviewer get the plan where a
    board has one.
21. A command hook's program comes from the main line or from the machine, never from the ticket's branch. A command
    hook may get secrets the board names. A hook that gets a secret reads artifacts only, never code. An agent hook
    never gets a secret.
22. Today's gates stay a mechanism of their own, and a hook replaces none. Ticket review and merge approval are
    approvals by decision 5 and keep their behaviour: only a person readies a ticket and no agent relays it; the
    approval of the code waits in the merge queue, and the order of accepting is the order of merging.
23. Forge refuses a list of hooks, when it is stored, that holds any of these: a hook that reads something no earlier
    phase or hook delivers; a hook with a secret that reads code; a blocking hook after the merge; a hook set to
    return the work that reads nothing its phase delivered, since the phase could never change its verdict.

*Versions and order*

24. A hook runs once for each version of what it reads. An approval is asked each time the flow reaches its step.
    The version of an artifact is the hash of its content. The version of a ticket covers what a person
    wrote, not the sections code adds. The version of code is the commit handed over. A hook that reads nothing runs
    once for each pass through its hook point.
25. The hooks of a hook point run in the order the board lists them, each after the one before it passed. The
    approvals asked at that step come after its hooks, so a person is asked only about what the checks let through.
    For now one accept from a person with any of the named roles is enough; how many an approval needs, and from
    whom, is the pipeline definition's to say. An artifact may need approval at more than one
    step.
26. A ticket at a hook point is in a state of its own, which every path that starts a phase or queues a merge checks.
    Today nothing holds a ticket between phases: the transaction that records passed gates also starts the review or
    queues the merge.
27. A person's edit pins an artifact a hook produced: the hook does not overwrite it. When the hook's inputs change,
    the person is asked again and may let the hook produce it anew.

*Outcomes*

28. A hook ends in one of three ways: yes, no, or could not run. An agent that ends without a verdict, a command that
    its bound stopped, and a declared artifact that is missing or lacks its headings all count as could not run.
    *Changed by decision 62: forge checks no headings; an expected artifact that is missing still counts.*
29. Could not run is trouble with the run and never sends work back. Nothing runs the hook again by itself. A hook
    that neither blocks nor produces is recorded and the flow continues. For any other hook the ticket waits, with
    the failure shown, until a person runs the hook again or pushes the ticket past it by hand.
30. A blocking hook says what its no does: it returns the work, or it halts for a person. Returned work goes to the
    phase of that hook point and then passes every later phase and hook point again; a no after the review returns
    to the builder, and the review runs again. A no after the ticket returns the ticket to draft for User, whoever
    filed it. *Changed by decision 53: returned work goes to the agent with the most recent knowledge of the code.*
31. Each hook point counts how often its hooks returned work. The board sets the count, two when it says nothing, and
    forge refuses none. Past the count the ticket is parked. The count is the hook point's own, apart from the count
    of red gates, and it is read from the log. A person's findings do not count and give the tries back. *Changed by
    decision 54: the count is each hook's own.*
32. A no that halts for a person shows that person the hook's output and waits for accept. Accepting continues the
    flow although the hook was red, needs a reason, and is recorded with who accepted which red. If the person
    changes the work first, the hook runs again on the new version.
33. Everything a person does to a halted ticket is recorded: an accept, an edit, findings sent to the builder. An
    approval shows what changed since the version that person accepted, what it was made from, why a hook was red,
    and how long the ticket has waited.
34. A command or agent hook has a bound: the bound of a gate line, and one minute for a hook that neither blocks nor
    produces unless the board sets more. An approval has none. *Changed by decision 55: an agent is bound in turns.* Every run carries an identity of its own, which a
    hook that reports to another system can use to report once.

*The hook points*

35. The hooks after the ticket run when a ticket is submitted, whoever filed it, and before ticket review. The ticket
    is committed once they and the review have passed.
36. The hooks after the human review run after User accepted a merge and before an Airlock takes the ticket. An
    Airlock takes the earliest accepted ticket whose hooks have passed. Work returned from there leaves the merge
    queue, and its acceptance with it.
37. The hooks after the merge run when a ticket is delivered: for a ticket of a group, when its release lands. They
    hold no Airlock, and nothing there blocks.
38. A hook point whose phase is off is dormant, and its hooks are kept.

*The plan, people, change*

39. A board chooses how the plan is made: by a planner that works alone, or in a conversation between a person and
    the planner. The planner reads the committed ticket and a snapshot of the target, and delivers the plan as a
    record of forge, with the commit it was made against. An approval of the plan is declared on the plan.
40. The edit of decision 14 is a session forge hosts when a person asks for help with an artifact, as it hosts an
    intake. It is neither a hook nor a phase, and it holds a slot only while a turn runs.
41. An artifact can be reopened until its ticket enters the merge queue; after that, a change is a new ticket.
    Reopening stops the work under way first, and the session that resumes takes the new version as its start.
42. A new board gets today's pipeline: plan off, the approval of the ticket on, the approval of the code off, no
    hook. During setup the
    pipeline agent proposes a plan phase and hooks, and User adds what the board needs. *Changed by decision 48: the
    plan is switched on as the "spec, then plan" route of the Ticket phase.*
43. A ticket keeps the list of hooks it entered a hook point with. A change of a board's hooks applies from a
    ticket's next hook point; switching plan on or off applies to tickets committed afterwards.
44. In a forge with entities, each entity has its own hooks and its own plan setting, as it has its own gates. A
    package that a ticket crosses runs its own hooks after its build and after its review.

### The run's own

45. This work starts from the result of the rework, after its last stage, the rename, has landed. The rework run is
    live on `hephaestus-talos` and may change any file of this repository, so no code of this design is written
    before it ends.
46. Nothing that exists has to be kept, as in the rework: stored formats change outright and boards are set up anew.
47. A board with plan off and no hook is held against a frozen table of what forge does today: the git calls and a
    ticket's status at each point. Its log gains records and loses or changes none.

### The owner's, 29 November

*Phases and hook points*

48. The phases are Ticket, Build, Review and Merge. There is no Plan phase: on the "spec, then plan" route the plan is
    made in the Ticket phase, and the sign-off of the plan and its test criteria belongs to Ticket.
49. Every sign-off is by User. The first version names no roles.
50. There are seven hook points: after the spec (when the ticket is submitted, before its review; on a route without a
    spec this is "after the ticket"), after the plan, after the ticket (after the sign-off of the plan and test
    criteria, before the build), after the build, after the review, after your review (the human review of the code)
    and after the merge. A hook point is named for what it follows.

*Who does the work*

51. Hephaestus runs the pipeline and every hook in it. A hook's work is done in one of three ways: by an agent, which
    Hephaestus has Talos launch with the context the hook declares; by a script, which Hephaestus runs; or by you,
    when Hephaestus notifies you and waits for your sign-off on an artifact, the code or the progress. A sign-off is
    therefore a hook whose work you do, and ticket review and merge approval are two of them, with the behaviour they
    have today.
52. A phase's steps are forge's and keep their order. A step's work may be done by Hephaestus (foundry's own: the
    gates, merging main into the tree, the Airlock), an agent, a script or you. Hephaestus is a choice for a step,
    never for a hook. A gate is configurable as a step: its checks in order, each of which must pass, and what a
    failed check does (return the work at most a set number of times, or halt for you). A check has no bound of its
    own.
53. Returned work always goes to the agent with the most recent knowledge of the code that may change it, resumed in
    its own session, so nothing is rediscovered. Before the review that is the builder. After the review the reviewer
    takes the work; a fix over the re-review threshold gets a second review by a new reviewer, who is then the most
    recent. A gate that fails after the review goes to the latest reviewer. A no before any code exists returns the
    ticket to draft for User. Whether a hook agent may fix its own findings is set per hook (decision 116); otherwise it is
    read-only (decision 17) and its findings go with the returned work.
54. Each hook that returns work has its own count, which User sets; two when nothing is set. Past the count the
    ticket is parked.
55. An agent is bound in turns, a command in time. The checks of a gate are not bound one by one (decision 52).
56. An agent hook has a model and an effort beside its instructions.

*Editing the pipeline*

57. A hook can be moved to any hook point, by its drag handle in edit mode; a step cannot be moved. Forge refuses a
    move that places a hook after a sign-off of what that hook produces, says why, and leaves the hook where it was.
    The refusal is a notice in place, at the hook point where the hook was dropped, and the hook it returned to stays
    selected; it is no dialog and asks for no OK. This adds to the list of decision 23.
58. The pipeline is edited as a draft. "Edit pipeline" opens edit mode on a copy of the applied version, marked
    "Editing a copy of version N". One dialog edits a step or a hook: the fields follow who does the work, a hook
    adds what its no does and "Remove hook", and a step has no remove, since the phase's steps are forge's. Saving a
    dialog changes the copy; "Update pipeline" applies it as the next version; "Discard changes" drops it. Decision 43
    says from when a ticket sees it.
59. The pipeline screen shows the definition, never a ticket's progress. Empty hook points show only in edit mode,
    where each hook point offers to add a hook. A step's or hook's icon says who does the work (an agent, you,
    Hephaestus or a script); a hook is told apart from a step by where it sits, not by an icon of its own.

*The pipeline screen*

60. A phase is an area holding one box per step. Its header is a 4 px bar in the phase's colour beside its name: Ticket
    graphite, Build the signal orange, Review teal, Merge green, each of the last three with a light wash of its
    colour over the area. In the dark theme the greys are lighter than the decided dark values, and the phase
    colours are tuned so that review and merge differ in lightness as well as hue. The values are in the design
    canvas, `Pipeline · dark theme values`; the colour guidelines' token table and their section 0.1 still need the
    phase bar and wash as a form of their own.
61. Selection takes the primary orange (`--signal`): the selected runner and choice, the radio dot, the hook a refused
    move returned to. Link text keeps the link token. The screen has one primary button at a time: "Update pipeline"
    in edit mode, "Save" in a dialog, none in the view. "Remove hook" is plain text, not crimson. This changes FC2 of
    the colour guidelines, which put selection on the link token.

*What an artifact is*

62. An artifact is one file, of any format. The format is the team's: the brief of the agent that makes it describes
    it, and forge neither defines nor checks it. What takes several files is several artifacts, so an HTML artifact
    carries its styles, scripts and pictures inside the file.
63. An agent step of a phase, and a hook, has a "delivers" field: a list of patterns, each with how many files it
    expects (exactly one, at least one, or any number up to a limit the entry sets). A pattern is matched against a
    whole file name, and a file belongs to the first pattern it matches. A file is an artifact only when it matches a
    pattern there; nothing else makes one: not a sign-off, not a reader, not an agent that writes one more file.
    *Settled by the owner on 30 November: an entry is a file name, in which `*` may stand for any characters; it is
    no regular expression. It is the name the agent's brief tells the agent to write, and the screens call it a file
    name, not a pattern.*
64. The agent chooses no path. Its first message names the folder it writes its files into: a folder of the job,
    outside the ticket's worktree, so that a draft is never part of a commit.
65. The agent hands its artifacts over with one command that takes no name, relayed through the Hatch as every command
    of a hosted agent is. Hephaestus matches the folder against the patterns, stores every file that matches and
    answers with what is missing or empty, so the agent can still repair it. A file that matches no pattern is
    ignored and stays a working file. For a script, Hephaestus does the same when the script ends. An expected
    artifact that is still missing when the run ends is a failed pass of a phase and could not run for a hook.
66. An artifact is known by its file name, which is unique within a ticket: forge refuses a name that another phase or
    hook of the ticket already delivered. A file that a later hand-over no longer holds is withdrawn, on record, and
    its earlier versions stay readable.
67. Who gets an artifact is declared on the receiving side only. A phase and a hook name what they read (decisions 17
    and 20). A sign-off has two fields: the artifacts User sees, and the ones User must sign off, which User also
    sees. Each of these fields selects from what earlier phases and hooks deliver and can name nothing new; the
    pipeline's edit mode offers them as a choice. This adds to the list of decision 23.
68. A sign-off is recorded for each file and each sign-off hook, with the version it was given for and a user id.
    Until people have an identity the user id is `USER` (decisions 8 and 49).
69. An artifact that nothing reads and no sign-off names is still stored and shown on its ticket. A ticket shows what
    its phases will deliver before they ran, as not delivered yet. The pipeline screen shows what each step and hook
    delivers and where it is read or signed off. A file that matches no pattern is shown nowhere.
70. How an artifact is shown follows its file extension, when it is shown: markdown is rendered, HTML is shown in a
    frame that reaches neither Gaia nor the network, and any other file is opened as a file. An agent gets an
    artifact of text as labelled data (decision 19) and any other as the path of a copy it can only read.
71. Some artifacts belong to the board and to no ticket: the constitution, the agent definitions, and what else a
    board adds. Any artifact, of a ticket or of the board, can need a sign-off. *Changed by decision 85: of the agent
    briefs, only the ones a board changed are its artifacts.*

*Where artifacts are stored*

72. Artifacts are stored through a storage adapter, which has an id and a name. A pipeline selects one, for the whole
    board. A person who sets up a forge can write one, and where it keeps things (files, a database, another system)
    is that person's choice. Forge ships one, on files.
73. An adapter does three things: it reads, writes and lists an artifact by its scope (the board, or one ticket) and
    its file name; it reads an artifact at a version; and it reads and writes the sign-off record of a scope. Content
    is bytes to it. What may be written and by whom, the version of an artifact (decision 24) and whether a sign-off
    still holds are forge's, so an adapter holds no rule of the pipeline. Forge ships a contract spec that an adapter
    must pass.
74. Every version of an artifact is kept, so the version a sign-off was given for stays readable after the artifact
    changed.
75. The adapter on files keeps the board's artifacts in `forge/` at the repository's root, committed:
    `forge/constitution.md`, `forge/agents/<name>.md` (by decision 85 only the briefs the board changed), and a
    sign-off record beside them. It keeps a ticket's
    artifacts in `.forge/tickets/<ticket number>/`, which git ignores: the artifact files, their earlier versions and
    `meta.json` with the sign-offs. So a fresh checkout holds what a forge needs to be set up and to work, and no
    ticket.
76. Forge alone writes `forge/`. Each change is a commit of its own to the main line, as the constitution commit is
    today, and a landing that changes a path under `forge/` is refused. No agent depends on its worktree's copy,
    since it gets what it reads in its message. Where the main line changed a board artifact in another way, a pull
    or a merge, forge takes the file as the main line has it, and a sign-off for the earlier content no longer holds.
77. A ticket's artifact changes only through a command: an agent's hand-over, User's edit in Gaia or the edit session
    of decision 40. Forge reports a stored artifact whose content no longer matches its recorded version as a damaged
    record, and never reads it as an edit, whatever the adapter stores it in.
78. The adapter holds content and sign-offs, never the board's state: a ticket's number, status, allocation and place
    in the merge order stay in the board store. Only the one writer of the board calls the adapter: the forge of
    the machine today, and the state forge where machines share a board
    ([`remote-state-v2.html`](../research/remote-state/remote-state-v2.html)). An adapter's code is installed on the
    machine and the repository only selects it by id; what it needs to connect stays on the machine, outside the
    repository and out of reach of an agent's session.

### Drawn on the board, not yet the owner's

The design canvas carries decisions 62 to 78 as screens: the rows `CPA` (artifacts and storage) and `CPO` (setting up
a board). Drawing them took choices the owner has not made; each stands until the owner says otherwise.

79. A step's and a hook's dialog edits "Delivers" as a list of patterns, each with what it expects, and "Reads" as a
    choice from what earlier steps and hooks deliver. A sign-off's dialog has "You must sign off" and "You also
    see". The artifacts panel shows every artifact with who delivers, reads and signs it and edits none of that: it
    links to the dialog that does. View mode shows the same settings, read only.
80. A ticket at a sign-off asks for each file of "You must sign off" by itself, and one button signs all that are
    still open. The ticket goes on when each is signed off. *This changes the canvas's earlier note, in which a mark
    per artifact never held back the accept.*
81. Where artifacts are stored is one setting, "Stored in", that lists what is installed on the machine. Choosing
    another on a board that has tickets asks once and says that existing tickets stay where they are. Open: what
    happens to them, and to `forge/`, when storage changes; and whether an adapter stays installed on the machine
    (decision 78) or may live in the repository with a step that trusts it once.
82. Setting up a board is six steps, one question each: billing, research, entities (only where research finds
    several apps or packages), constitution, pipeline, apply (decision 86 took out a step for the agents). The step
    names take the place of the forge's
    tabs. The pipeline step is the pipeline's edit screen with the tag "Proposed" and the same dialogs. The pipeline
    agent has a panel beside every step, its open questions above its conversation, and an open question holds back
    the step's Continue. Apply names what it commits to the main line and where tickets are kept.
83. An agent definition, `forge/agents/<name>.md`, holds the agent's brief, model and effort, and a step's dialog
    edits those same values. Open: the file names, and which agents get a definition. *Changed by decision 85: the
    file holds the brief only; model and effort stay settings of the step, as decisions 52 and 56 have them.*
84. Open: with a pipeline for each app and package, each has a constitution of its own, and decision 75 names one
    file.

### The owner's, 30 November

85. Forge's default agent briefs are installed in the board's `.forge/` folder, as `.forge/agents/<name>.md`, and are
    replaced when forge updates. They are not in git and are no artifacts of the board. An agent works by the default
    until the board copies its brief to `forge/agents/<name>.md` and changes it there: that copy is a board artifact,
    committed, and the agent reads it in place of the default. Removing the copy puts the agent back on the default.
    Compounding will later change briefs the same way, through a copy. A copy no longer follows forge's updates, so
    it records which default it was copied from, and Gaia shows when forge's default has changed since; that last
    part is the run's own and stands until the owner says otherwise.
86. An agent is a configured part of a step or a hook, and no screen lists the agents: a hook's agent is set up where
    the hook is, as a step's is. So setting up a board has no step for agents; they are set up in the pipeline step.
87. A step or hook done by an agent has two separate inputs, and forge keeps them apart: its instructions and its
    context. The instructions are one document: forge's default or the board's copy for a step of forge (decision
    85), the board's own for a hook. The context is the artifacts the agent gets as data (decisions 19 and 20).
    Because forge knows which document is the instructions, it can read from them the file names the agent is told
    to write, and compounding can change them. The constitution is context. On the screens the context of an agent is
    called "Context" where earlier text says it reads; a hook done by a script keeps "Reads", which is the run's own
    wording.
88. Every markdown document is read, commented on and edited in the one editor the spec has: the constitution during
    setup, an agent's instructions, and a ticket's artifact. Opening a ticket's markdown artifact leads there, and
    the editor can show what changed since the version a person signed off. An entry of "Delivers" is added as an
    artifact, by its file name.
89. The constitution's draft has no setting for its sources, and no rule shows a source: the draft is synthesized.
    Setting up ends with applying, which saves the pipeline; the pipeline agent has no part in the apply step, and
    its questions are messages in its conversation.

### Settled while the screens were reviewed, 30 November

The screens were reviewed against the guidelines and every control was listed. These decisions made the screens
buildable. They are the run's own and stand until the owner says otherwise; the screens' specification is
[`apps/gaia/docs/design/pipeline.md`](../../apps/gaia/docs/design/pipeline.md).

90. One command of a gate step is a gate, on every screen; the word "check" of decision 52 is not used. A gate is
    one command wherever it runs. It is defined once (name, command, fix command, folder, network, what it writes
    outside the worktree, the files that define it) and placed in the gate steps of Build, Review and Merge. A gate
    step only places gates, orders them and says what a red one does. A "Gates" panel beside "Artifacts" shows where
    each gate runs, its typical time and how often it was red over the last 30 runs; before any run it shows the
    pipeline agent's benchmark. A gate has no time limit of its own in use (decision 52); only the benchmark has one.
91. A step of forge is of one kind, and its icon says which (owner, 30 November): a step that is a command run by
    forge has forge's mark; a step done by an agent has the agent's icon, also where the step is forge's own; an
    approval has the person. The kind belongs to the step and is not chosen in its dialog; only a hook chooses among
    an agent, a script and you. An agent of a forge step is configured like any other agent: model, effort,
    instructions, context, what it delivers and its bound.
92. Everything changed in the pipeline's edit mode is one draft (decision 58): steps, hooks, gates and their
    definitions, copies of instructions, and where artifacts are stored. "Update pipeline" applies it as the next
    version and commits the changed board artifacts in one commit, which narrows decision 76 for edits made there.
    Setting up a board works the same way: its draft is kept as the person goes, and nothing reaches the repository
    before "Apply pipeline". Decision 118 adds where the board's documents are opened.
93. An optional step can be switched off and stays in its place; a ticket passes it by. This includes the approvals
    of the spec and of the plan (confirmed by the owner, decision 97).
94. In setting up, a step's Continue is enabled when the pipeline agent has finished its work for that step and none
    of its questions about that step is open (decision 82).
95. A person who disagrees with what a hook delivered edits the file, with the edit session's agent where wanted
    (decisions 14, 27 and 40). Nothing is sent to a hook. Findings go only to the agent that made the work: the
    planner for the plan, the builder for the code.
96. A dialog refuses in place what forge would refuse: a file name another step already delivers (decision 66), an
    empty name or command, a bound or a return count under one, and the removal of a file that a later step uses or
    an approval names. What only shows across the whole pipeline is refused by "Update pipeline", at the row it
    concerns (decisions 23, 57 and 67).

### The owner's, 30 November: the open points

The specification of the screens listed 27 open points; the owner answered each. Where an answer changes an earlier
decision, it says so. What is marked "the run's own" in this list is how the answer was worked out and stands until
the owner says otherwise.

97. The approvals of the spec and of the plan can be switched off, as any optional step (decision 93, now the
    owner's). A phase that is switched off shows as one line, "Review off", with everything inside it hidden.
98. A switch that is on is graphite, not orange. The orange number in a count pill stays, as an argued deviation from
    the contrast rule. The values of the phase bars and washes are entered in the guidelines as drawn.
99. The notice that forge's default has changed since a copy was made, and the comparison behind it, stay (the last
    part of decision 85, now the owner's).
100. Where artifacts are stored is a choice for tickets' artifacts only. The board's artifacts stay in the repository
     under `forge/`. When the storage changes, a ticket finishes in the storage it started in and new tickets use the
     new one; nothing is moved. An adapter is installed on the machine (decision 78 stands).
101. A pipeline per app and package is designed as its own round. Until then a board has one pipeline.
102. In an approval, a file is either signed off or only seen. Picking a file for one list that is in the other
     moves it. An approval needs at least one file to sign off: adding or saving one without is refused in place.
103. Names of steps, hooks and gates may repeat. Where a list shows a name outside its phase and the name repeats,
     the phase is added ("Lint check, Build").
104. The notice of a refused move leaves at the next action, or by "Dismiss".
105. A new hook done by a script has a time limit of one minute until the person changes it.
106. A bound has no upper limit. Over 200 turns the dialog warns that the context may be full by then and that many
     tokens are spent on every turn.
107. A step that may reach the network names at least one domain; switching the network on without one is refused in
     place.
108. A prepare step runs once per worktree, and the screens say so. There may be several, which is why a prepare
     step is not simply the first gate. The Gates panel adds one, with "Add a prepare step"; they run in the order
     shown, before the build gates.
109. In "Discard N changes?", one change is one saved dialog or one direct action (a switch, a move, an added or a
     removed hook).
110. An earlier version of the pipeline can always be read. Applying one is a rollback: "Roll back to this version"
     applies it as the next version, and the changes of an open draft are discarded after a warning. There is no
     "Edit a copy of this version". That a rollback is recorded as a new version is the run's own.
111. The pipeline page has a help panel, behind "Help" and "?", that says what a step, a hook, a hook point, an
     approval and a gate are, and gives the keys for moving a hook.
112. A board's instructions and its constitution are edited in forge's editor, with an agent beside it to help,
     as the spec's editor has. A document that cannot be changed, such as forge's default, has no agent beside it.
     The owner first answered that no agent helps outside compounding, and went back on that the same evening.
113. The setup screens show no version tag beside the title.
114. The switch of a gate step reads "Run build gates", "Run review gates"; the rule is "Run <phase> gates". The
     merge's gates follow it too: they run at the Airlock, under "Run merge gates". The Airlock itself only gives
     out the merge slots; it is the gates that check.
115. A hook done by a script never fetches an artifact. Before the script starts, forge writes the artifacts the
     hook reads to a folder under `.forge/tickets/` on disk and passes their paths in the script's launch arguments,
     whatever the storage is.
116. Whether a hook's agent may change the code is set per hook, with "May change the code", off by default. Off,
     the hook reads a snapshot and reports, as decision 17 says. On, the hook works in the ticket's worktree and its
     commits pass the gates again. This changes decision 17, which said no hook works in the worktree, and settles
     the open part of decision 53. It is not offered to a hook after the merge, where the code is already on the
     main line (the run's own).
117. Four situations get a screen: a ticket whose record is damaged (decision 77), a file that was withdrawn
     (decision 66), a hook that should deliver and could not run (decision 29), and coming back to a setup that was
     not finished.
118. The pipeline connects context with process, so context documents are changed through the pipeline: the
     constitution and a board's copy of an agent's instructions are part of the pipeline's draft, and "Update
     pipeline" commits them with the rest (decision 92 stands). A panel "Board artifacts", beside "Artifacts" and
     "Gates", lists the artifacts the pipeline uses that are not part of a ticket's flow, with who uses each; one
     opens in the editor from there. The "Artifacts" panel lists tickets' artifacts only. The owner first chose a
     place of their own for these documents, outside the draft, and went back on that the same evening. The
     panel's name is the run's own; the owner said "global artifacts".
119. What a hook after the merge delivers is an artifact of the ticket like any other, and a later hook after the
     merge may read it: one hook writes release notes, the next publishes them. A ticket lists it under "After the
     merge", not under Merge: a ticket's life is defined by the pipeline, not by the merge.
120. The Artifacts panel names every step, hook and approval that gets a file, as their dialogs say.
121. "Re-review after a conflict" of Airlock merge is off when the Review phase is off, with the reason "Review is
     off for this board".
122. While a pipeline is being applied, "Back" is disabled.

### The owner's, 1 December

The system defines the means: an agent's instructions say what it writes, "Delivers" makes a file an artifact, and
context and an approval's lists say who gets it (decisions 62 to 71, 87). Who gets what in a given pipeline is
configuration, which a board changes. Decisions 123 and 127 to 131 are the rules of the system here; decisions 124 to
126 say how the pipeline that forge proposes is configured, and are no rules of the system.

123. A ticket is frozen. Nothing is appended to it: no hand-over, no review, no section an agent or forge adds
     afterwards. New information goes into artifacts. What a ticket contains is the work of the agent that writes
     it: the ticket agent on the single-ticket route, the spec and the plan agents on the other. A builder or a
     reviewer never writes in it, and it has no area set aside for them. Today forge writes the builder's
     hand-over and the review into the ticket file as sections; that ends. The ticket follows decision 127 as
     any artifact does: no later step writes it, and it is edited again only by rewinding to its step.
124. Configuration: the builder, the reviewer and the second reviewer have the same "Delivers" as the planner and
     as a hook (decisions 63 to 65). Whether a builder writes a hand-over, or a reviewer an account of its review,
     is decided by its instructions, as for any file an agent writes. Forge's default instructions for the
     builder and the reviewers name no hand-over and no review account, so in the pipeline forge proposes their
     "Delivers" is empty. A board that wants one writes it into its copy of the instructions and adds the file.
     Forge itself needs no hand-over to work, so what today's forge has for it goes: the builder's report loses
     its hand-over text, the reviewer's report loses the mark that says a claim contradicted the hand-over, and
     the review statistic that counts those marks goes with it.
125. Configuration: in the pipeline forge proposes, a review is independent. The reviewer's context is the plan,
     the test criteria, the constitution and the code; a second reviewer's is the same. Neither gets what the
     builder or an earlier reviewer delivered. A board may add such an artifact to a reviewer's context, as any
     artifact delivered before that step.
126. Configuration: in the pipeline forge proposes, the person who approves the code is shown the intent and the
     result: the ticket's own document (the spec, or the ticket on the single-ticket route) and the code. Nothing
     uses a builder's hand-over or a reviewer's account, and nobody is shown one; a board's hook may ask for it,
     and compounding may use it later.
127. No step delivers an artifact that a step before it delivered: one name, one step, which makes decision 66
     the owner's. So an artifact changes only where it is made: by the step that delivers it and, where an
     approval signs it off, until that approval has signed. To change it afterwards the pipeline is rewound to
     that step, and the artifact can be edited again there; nothing later rewrites it. This is what "frozen" means
     in decision 123, and it is how decisions 15 and 41 hold: reopening an accepted artifact is a rewind to its
     step, possible until the ticket enters the merge queue. What is learned later, without a rewind, goes into a
     new artifact. Rewinding gets no screen for now: forge's command that reopens a ticket is all there is, and
     a control in Gaia that picks the step to rewind to is a later round.
128. An approval is worked at until the person is satisfied. At the approval of the spec and of the plan the person
     changes the spec and the plan (decisions 14 and 27). At the approval of the code the person changes the code
     where they see fit. That review is not done in forge's screens: the person reads and changes the code with
     their own tools, on the ticket's branch. When the person approves, forge takes the latest commit of that
     branch, so their changes are what is approved. Nothing a person writes or does in the approval calls a
     builder or a reviewer back. After the approval the pipeline goes on to the merge as the pipeline has it
     (Airlock merge: the main line, the merge's gates, the merge); this decision adds no step of its own there.
     Beside the control that approves, the person can leave notes. Writing them is optional, and every review
     has its notes file, whether or not the person changed the code and whether or not they wrote anything: an
     empty one is good too. They are there for later sessions and for a complete record of the ticket; nothing acts on them. This
     is built into forge, not configured. The notes of a review are an artifact of the ticket, named
     `code-approval-notes-N.md`, where N is the number of that review. Every review shows the person the notes of
     the reviews before it, as artifacts among those the approval lets them see.
     A second review by a person, after the first one changed the code, is configuration: off unless a board
     switches it on. A person working alone does not review their own work again. It is not built now: forge
     knows one user (decisions 8 and 49) and cannot tell a second person from the first. It waits for people to
     have an identity; its switch and its screen are drawn for then.
129. Before the approval of the code starts, the person can have the code brought up to date: the agent that last
     had the code merges the main line into the ticket's branch, clears up what that breaks, and the review's
     gates run again. So what the person reviews can go into the main line as it is. It is the person's choice;
     forge does not do it unasked. This is no work sent back from the approval: where the person asked for it,
     the approval has not started until the branch is up to date. The run's own, to confirm: the screen shows how
     far the branch is behind the main line; where the Review phase is off the build's gates run instead.
130. A sign-off of the code holds for the code that was signed off. Where the merge, after that sign-off, needed an
     agent to change the code (a conflict with the main line that an agent resolved), and that change is over a
     number of lines the board sets, the code is put before a person again and signed off again. It applies only
     where a person reviewed the code in the first place: with the approval of the code off nothing is asked. This
     is another review in the count of decision 128. The number of lines is a setting of its own, beside the one
     for an agent's re-review after a conflict. The run's own: it starts at the same value; the person is shown
     what changed since their sign-off.
131. Forge keeps, for every ticket, the commit the code was on at each step of the pipeline: where the builder
     left it, after the reviewer, after a second reviewer, after each approval of the code by a person, after an
     agent's change at the merge, and what was merged. So it can be worked out afterwards what each step added:
     what a person changed at review, what the agents' review caught. The record is for later analysis and for
     compounding; no screen needs it yet. The commits are kept in a meta file next to the ticket, with its
     artifacts, and the meta file can be an artifact too: a hook can be given it, as an option, and compounding may
     use it. Forge is the one that delivers it and adds to it as the steps pass, which no agent's artifact does
     (decision 127); a hook sees it as it stands at that moment. The run's own: that is the ticket's `meta.json` of decision 75; a commit is recorded at the start
     and the end of each step that can change the code; and forge keeps the commits reachable in the repository
     after the branch is merged or removed, since a recorded hash of a commit that no longer exists is worth
     nothing.

### The owner's, 1 December: answers to the run's questions

The implementing run asked these questions in
[`context-pipeline-implementation/owner-questions.md`](context-pipeline-implementation/owner-questions.md), each under
its number there. Each answer is the owner's.

132. A pipeline version is independent of the content of the constitution and of the agents' instructions. A version
     holds the pipeline itself: its steps, hooks, gates, prepare steps, their settings and where tickets' artifacts are
     stored. Reading an earlier version shows that pipeline, not the documents as they were then, and "Roll back to
     this version" changes no board artifact: the constitution and the instructions stay as the main line has them.
     "Update pipeline" still commits the board artifacts changed in the draft, in one commit with the new version
     (decisions 92 and 118), but the version does not pin them. A change of a board artifact that comes by a pull or
     a merge (decision 76) makes no new version. This settles question D6 and narrows decision 110: a rollback restores
     the pipeline only. Which board copies of instructions exist is part of the documents, not of a version, so a
     rollback neither adds nor removes a copy under `forge/agents/`.
133. Forge keeps no earlier states of a ticket's meta file (decision 131): a ticket has the one `meta.json`, as it
     stands, and its in-between states are neither kept nor shown as versions. Its entries are only ever added, so the
     file holds its own past. This narrows decision 74, every version of an artifact kept, for the meta file only, and
     settles that part of question D26. The meta file carries a format version under the repository's rule for stored
     formats before 1.0.
134. The constitution and a board's copies of agents' instructions keep their own versions, apart from the pipeline's
     version (decision 132): every version of each is kept, as decision 74 has it for any artifact, and is known by its
     content hash, as the screens show it (`9b3e`). Only the constitution and a board's copies can be changed; forge's
     default instructions cannot (decisions 85 and 112), and an agent's instructions change only once the board has
     copied them. The run's own, to confirm: the versions of a board document are the commits of its file under
     `forge/` on the main line, so no second store holds them.
135. A hook that is given the ticket's meta file gets it as it stands when the flow reaches that hook, and the meta
     file's changes never make a hook run again: it does not count among the versions of what a hook reads (decision
     24). A hook that reads only the meta file runs once for each pass through its hook point, as a hook that reads
     nothing does. This settles that part of question D26.
136. In this run User can read every earlier version of a board document (decision 134), the constitution and a
     board's copy of instructions, in Gaia's editor, read only. Restoring an earlier version is not part of this: a
     document changes only by an edit in the pipeline's draft. The screens draw no control for it; the specification
     gains one.
137. A hook after the approval of the code (after your review, and after the merge) may be given the notes of the
     reviews of the code, `code-approval-notes-N.md` (decision 128), as it may be given the meta file: offered in its
     "Add context" or "Choose an artifact" menu with the source "Kept by forge", never in its list by default, and not
     offered to a hook before that approval, where no notes exist yet. A step and an approval are not offered them;
     Approve the code keeps its fixed row "Notes of earlier reviews". Forge itself still acts on no note. This settles
     that part of question D26.
138. The two files forge makes for a ticket, its meta file and the notes of each review of the code, are artifacts of
     the ticket and sit beside the ticket's own document: stored with the ticket's other artifacts, and listed with
     it. On a ticket they stand in the Ticket group right after the ticket's own document (`ticket.md` or `spec.md`),
     each marked "Kept by forge" where another file names its deliverer; a notes file shows once its review has
     happened. In the pipeline's Artifacts panel they come first, under the heading "With the ticket", each naming the
     hooks that read it, so the panel still names every reader (decision 120). This settles the last part of question
     D26.
139. The context pipeline comes first; work at the level of the monorepo is a later round of its own. This run takes
     today's entities out of forge: a board's apps and packages with their own gates, constitution, review and agents,
     a ticket that crosses them in stages, a proto-track's own gate set, Gaia's level rail for both, and the Entities
     step of setting up a board. A board stored with entities is refused and set up again, as any stored format
     before 1.0. A check of one app or package stays possible as an ordinary gate that runs in that folder (decision
     90). The later round designs entities again on the new pipeline, with a pipeline per app and package (decision
     101), which also withdraws decision 44 until then. Setting up a board is five steps until that round: Billing,
     Research, Constitution, Pipeline, Apply (decision 82). A tracker in a folder of a repository is no entity and
     keeps working; its `forge/` folder sits at the tracker's own folder, which is the repository's root for a tracker
     at the root (decision 75). This settles questions D1 and A1, and D4's part on trackers in a folder.
140. A ticket's text is the file its own step delivers, `ticket.md` on the route "Single ticket" and `spec.md` on the
     route "Spec, then plan": an artifact like any other, with versions and sign-offs, written only by the ticket's own
     agent (decisions 123 and 127). The ticket file of today, frontmatter and body, goes: a ticket's number, title,
     status, epics, branch and place in the merge order are the board's state, in the board store (decision 78). The
     commands of forge and of its clients address an artifact the same way whatever it is, by its ticket and its file
     name, which is unique within a ticket (decisions 66 and 127): no verb or command kind of its own for the ticket,
     the spec or the plan. This settles question D4.
141. Gaia has one dark theme: the dark mapping's values (`apps/gaia/docs/design/dark-mapping.md`) become the
     design-system library's dark theme for every screen of Gaia, not the pipeline's screens alone. Its four held
     points stay open. This settles question D18.
142. A board can copy and change the instructions of the six agents the screens show: Spec, Ticket, Plan, Builder,
     Reviewer and Re-review. The re-review of a conflict fix at Airlock merge works by Re-review's instructions, with a
     message that says it judges a conflict fix. The product owner, the pipeline agent and the Assistant keep forge's
     fixed instructions and are not on the pipeline page. This settles question D10.
143. A gate has no time limit in use (decisions 52 and 90). A line that hangs still ends: past a stop that no screen
     shows and no board sets (the run's own: 60 minutes), a gate line or a prepare step ends as "could not run", never
     as red; it returns no work and counts against nothing, and the ticket waits with the failure shown until User runs
     it again or moves the ticket past it (decision 29). A gate step as a whole has no limit. This replaces the
     15-minute stop of decisions 29, 36 and 37 of `docs/monorepo/hephaestus-talos.md` and settles question D2.
144. The `gate` verbs of the command line edit the pipeline's one draft, as Gaia does (decision 92); a verb applies the
     draft as the next version, recorded as applied from the command line. No verb writes the applied pipeline
     directly. This settles question D16.
145. A gate step returns the work at most 2 times by default, as a hook does (decision 54); the screens' 3 was an
     example. This settles question D14's count.
146. Rewinding a ticket keeps what later steps delivered as their current version, at their step again: each step
     delivers anew as a new version, a file it no longer hands over is withdrawn, the sign-offs stay on record and are
     asked for again when the flow reaches each approval (decision 24), and a ticket waiting at a later hook or approval
     leaves its wait. This settles question D17's part on later steps.
147. A reviewer whose review does not hold fixes its own findings, in its own session; the work is not handed back to
     the builder (decision 53, as the owner meant it). A fix over the re-review threshold gets a review by a new
     reviewer, who is then the most recent. Work returned by a gate goes to the last agent that worked on the code. This
     changes today's move of a review that does not hold, so the frozen table of decision 47 does not hold that move;
     it settles question D28.
148. An agent is bound in turns (decision 55), with today's numbers as forge's defaults: the builder 150 turns, the
     reviewer and the second reviewer 75. Spec, Ticket and Plan get a bound in turns too; the run's own, to confirm:
     75, as a reviewer. A new agent hook keeps its 20 turns. No prompt states a budget of calls any more. This settles
     question D14's bounds.
149. An artifact past its step is read only for everyone, User included, whether an approval signed it or not: no later
     step delivers it (decision 127), and no edit in Gaia changes it. This settles question D17's part (a).
150. A granted waiver of an Acceptance item is kept in the ticket's meta file, beside the sign-offs (decisions 68 and
     131): shown on the ticket, read by the landing, and seen by a hook that is given the meta file. Nothing is written
     into the ticket (decision 123). This settles question D27's part on the waiver.
151. An artifact is known by its ticket and its file name, which is unique within a ticket; it has no id of its own,
     and a renamed Delivers entry delivers a new file (the old one is withdrawn, its versions readable). This settles
     the remark on decision 140.
152. User's answer to an agent's question that outlived its job is kept in the log and shown on the ticket; no file
     holds it and nothing is written into the ticket. A question about a spec, a ticket or a plan is part of making
     that artifact: its answer ends in a new version of the artifact, at its step, by its own agent. The run's own, to
     confirm: the next agent of the step that asked is told the answer in its first message, from the log. This settles
     question D27's part on the answer.
153. A board artifact needs no sign-off in this run: the constitution and a board's copies of instructions show their
     version and who applied it. Sign-offs of board artifacts wait for people to have an identity, as the second
     review does (decision 128). This narrows decision 71 for now and settles question D8.
154. Rewinding is parked. This run builds no rewind to a chosen step and no state of a ticket rewound to one: an
     artifact past its step is refused every change (decisions 127 and 149), and forge's `ticket reopen` stays as it is,
     with decision 146 for what it does to what later steps delivered. Rewinding is a later round with the control that
     picks the step. This settles question D17's parts (c) and (d).
155. Within one step's or hook's "Delivers", two entries may match the same name, and a file belongs to the first entry
     it matches (decision 63). An entry that an earlier entry of the same list fully covers, so that it can never match
     a file, is refused in the dialog. This settles question C6's part on one list.
156. Two different steps or hooks whose "Delivers" could deliver a common file name are refused by "Update pipeline", at
     the row of the later one, with an example of a name both match (decisions 66 and 127). The two names forge delivers
     itself, `meta.json` and `code-approval-notes-N.md`, count as delivered by forge. This settles question C6.
157. An entry of "Delivers" expects exactly one file, at least one, or any number; "At least one" and "Any number" each
     take an optional "at most", and an empty one means no limit, as the screens draw it. This widens decision 63 and
     settles question C7.
158. During the approval of the code User works on the ticket's branch where it is: on the machine of the forge, in
     forge's own worktree of the ticket, which holds the branch. Work in another checkout or remote reaches the
     approval as commits on that branch; forge does not free the branch. Approving takes the latest commit of the
     branch as forge's repository has it (decision 128). This settles question D24's part on where User works.
159. User's own commits during the approval of the code are not gated at the approval: they meet the merge's gates at
     the Airlock and no other (decision 128). Where "Run merge gates" is off, they land ungated: switching the merge's
     gates off is the board's choice to land what nobody gated. This settles question D22's parts (a) and (b).
160. While User is asked again after an agent's change at the merge (decision 130), the Airlock gives up the merge slot
     and the ticket keeps its place at the head of the merge order (decision 22). After the new sign-off the ticket
     lands as signed where `main` did not move; where it moved, the main line is merged in and the merge's gates run
     again. This settles question D23's parts (a) and (b).
161. Bringing the branch up to date (decision 129): a red gate after the agent's merge returns the work to that same
     agent, at most the gate step's count; past it the bring-up is abandoned and the approval starts on the branch as it
     was before the bring-up. The run's own, to confirm: a conflict the agent does not resolve ends the same way. This
     settles question D25's parts (a) and (b) for a red gate.
162. An agent that could not run (it ended without a result, or could not reach its model or the network) stalls its
     ticket and is never silent: forge records it in the log, the ticket waits with the failure shown in what waits on
     User (decision 29), and User can run that agent again, which resumes it where it can. This holds for an agent of a
     step, of a hook and of bringing a branch up to date. A failure that keeps coming back is a fault of forge to be
     fixed, not a state of the flow. This settles question D25's part on an agent that could not run.
163. User takes Claude's recommendation, as reviewed again on 1 December, for every question that is not essential;
     each is recorded with its answer in `context-pipeline-implementation/owner-questions.md`. What they settle:
     - The approval of the code. The screen shows how far the branch is behind the main line, and where the Review
       phase is off, bringing it up to date runs the build's gates (B15); with "Run review gates" off it runs none
       (D25f). The threshold for asking again starts at the value of "Re-review after a conflict" (B16a), and User is
       shown the agent's resolution, with the whole change one step away (B16b). A green made stale by a change of the
       gates does nothing at the approval; the Airlock gates as decision 159 says (D22c). Where User changes the code
       at a review that was asked again, the tree to land meets the merge's gates again when they are on (D23c). The
       hooks after your review run again only where what they read changed (D23d). Approving a branch whose commit
       does not descend from the gated commit warns once and takes it after a confirm (D24c). Bringing a branch up to
       date gets no re-review after a conflict (D25c) and is no review round (D25d). Only a ticket that lands on the
       main line is approved, the track's ticket that merges to main included (D25e).
     - Hooks. A ticket of a track is delivered, and its hooks after the merge run, when its track merges to the main
       line (D5). "May change the code" is offered at the hook points after the build and after the review only: not
       before the build, where no branch exists, and not after Approve the code, so no hook changes code a person
       signed off (D7, narrowing decision 116). For the refusal of a hook that returns work and reads nothing its
       phase delivered, the code counts as delivered by every step that may change it (D15). A prepare step runs once
       per worktree and again after every merge of the main line into it (D12). A hook's own instructions are a file
       named by a stable id forge gives the hook, so a rename keeps them; User sees the hook's name (D8b).
     - Agents and setup. The pipeline forge proposes puts the ticket's own document (`ticket.md`, or `spec.md` on
       "Spec, then plan") in the Context of the builder, the reviewer and the second reviewer, which adds to decision
       125's list (D20). The `advise` mode goes; the pipeline agent still helps beside a board document (decisions 112
       and D11c). Of today's behaviour no decision names, the reading rule `if-person-approved`, a plan "out of date",
       the approver `pipeline`, the Undo of one edit and "View stored pipeline" go; `pipeline check` and the line at
       Apply that says how waiting tickets start stay (D11a). The drawn file names are forge's defaults, and "Stored in"
       lists the storages installed on the machine, today Files (D14). A version records who applied it and how.
       `apps/gaia/docs/design/components.md` takes the phase tokens, the change of FC2 and the count pill's exception,
       and the mapping's `--overlay` gets a name of its own (D18, D19).
     - The screens. The script runner card reads "Command" (A2). "Add context" offers artifacts only in this run (A3).
       The names in an open row of the Artifacts and Board artifacts panels fold that row's Details open in view mode
       (A4). Only the plan has "How it is made"; the Spec and Ticket dialogs do not (C1, decision 39). The hook points
       are named "after Approve the code" and, on "Single ticket", "after the ticket step" (C2, C8). The hook a refused
       move returned to takes the orange ring of decision 61 (C3). In dark, every selection ring is `--signal` (E2),
       the failure box's tint and edge are solid `#483238` and `#8f3c53` (E6), and the crimson is `#ec4274` (E9).
     - The readings stand as written in that file, with three refreshed: a board with the plan off and no hook is
       held against the frozen table except the moves decisions 124 and 147 change (B8); setting up is five steps until
       the monorepo round (B12, decision 139); `ticket reopen` returns a ticket to committed, without passing the plan
       and its approval again, and what later steps delivered follows decision 146 (D17). The answer of decision 152
       also reaches the message that resumes an agent; under decision 161 an agent that reports it cannot resolve a
       conflict abandons the bring-up, and one that ends with no result is decision 162's case.
164. Everything changed in the pipeline's edit mode is one draft, applied by "Update pipeline" as the next version with
     the changed board documents in one commit (decision 92, now the owner's). How a gate is defined across Build,
     Review and Merge is asked again.
165. An HTML artifact runs its scripts in a frame of its own that reaches nothing of Gaia. It may load what it shows
     from the network, such as a remote library, a stylesheet, a font or an image, so an agent need not inline them;
     it makes no request of its own (no fetch, no form, no navigation away). This changes decision 70 for HTML. The
     run's own: the frame's policy allows loading scripts, styles, fonts and images over https and refuses every
     other connection. A loaded address can still carry data out in its own text; Claude names that in the security
     review of the frame. This settles question D9.
166. Forge keeps the commits it records for a ticket (decision 131) as long as the ticket's record, under a local
     namespace that is never pushed, and drops them with it. Pruning the content of old tickets is a later round. This
     settles question B20.
167. A blocking hook's no before any code exists: after the spec it returns the ticket to draft for User (decision 53);
     after the plan it returns the work to the planner, at most its count, since the plan is not signed off yet and so
     still at its step; after the ticket a blocking hook can only halt for User, and "Returns the work" is refused
     there. This narrows decision 53 at those two hook points and settles question D3.
168. Approving the code while forge's worktree of the ticket holds uncommitted changes shows that they are not part of
     what is signed off, and takes the latest commit after one confirm. The control is never disabled. This settles
     question D24's part on uncommitted work.
169. Effect readings go: the effect reader, its prompt, the editor's effect pane and the verb that asks for one. This
     settles question D11's part on them.
170. The Spec, Ticket and Plan agents work with User on an artifact. They are bound in turns only until they first
     deliver their document (the run's own: 75 turns); after that a conversation has no turn bound, and User manages
     the agent's context: "Compact" shortens the conversation, and "Clear" starts the agent again with the artifact,
     at its current version, as fresh context. This changes decision 148 for these three agents. The two controls are
     new on the screens; 5.D and 6.F add them to the agent's panel.
171. The dark primary button keeps `#e15306`, white on it at 3.86:1, as an argued exception beside decision 98's (E8).
     The panel is named "Board artifacts" (B3). The hooks after Approve the code run for a ticket of a track, with no
     approval before them, before it lands on its track's branch (T1).
172. A gate is defined once and placed in any of the gate steps, in its own order per step (decision 90, now the
     owner's). So Build gates may run A, B and C, Review gates A, C and D, and Airlock merge B, C, D and E: each gate is
     written once, a change to it holds everywhere it runs, and a gate unique to one phase is placed there alone. This
     settles question B6.
173. For now the storage adapter has the ticket scope only: it reads, writes, lists and versions a ticket's artifacts
     and its sign-offs, and names no artifact of its own. Forge reads and writes the board's documents under `forge/`
     itself, through git, and a board document's versions are the commits of its file on the main line (decision 134,
     whose reading this confirms). Decision 73's board scope is dropped from the adapter's contract. An adapter that
     also serves the board's documents, with versions of its own, is a later round: it would revisit decision 100. This
     settles question D13.
174. A file that the lists of a row name, whose only deliverer is on the route not taken or is a step that is off, is
     kept and dormant, as a dormant hook point keeps its hooks (decision 38): the row reads nothing from it while that
     is so, and an approval does not ask for a file that nothing on the ticket's route delivers. Only a name that no
     row delivers at all, or delivers only later, is refused by "Update pipeline". This changes the specification's
     "What happens to readers" and settles question 1 of the 1.A note (Q1A-1).
175. A reviewer whose "A snapshot of the code" is off and whose review does not hold does not fix its own findings:
     the work goes to the builder, resumed in its session, as decision 53 gives returned work to the agent with the
     most recent knowledge of the code. Decision 147 holds for a reviewer that has the code. This settles Q1A-2.
176. A ticket keeps the route it started on. A switch of "How a ticket starts" reaches tickets filed after it; a ticket
     already in its Ticket phase finishes that route, and its rows after the Ticket phase read their lists from the
     version it was filed under. This reads decision 43's "committed afterwards" as "filed afterwards", since the
     Ticket phase now runs before the commit (decision 35), and settles Q1A-3 and Q2A-1.
177. Removing a hook leaves its own instructions under `forge/agents/`, so a rollback to a version that held the hook
     brings it back whole and changes no board document (decision 132). This settles Q1A-4.
178. "Update pipeline" refuses an agent hook that has no instructions yet, at the hook's row, with "Write". This
     settles Q1A-5.
179. The product owner, the pipeline agent and the Assistant run on forge's fixed model and effort; a board does not
     set them. This settles Q1A-6.
180. "The progress" of decision 51 has nothing of its own: a hook done by User halts the ticket at its hook point, and
     signing off its files or the code there is the sign-off of the progress so far. This settles Q1A-7.
181. Forge stores a file of at most 64 MiB from an agent's or a script's hand-over. A larger file is named in the
     hand-over's answer as too large, as a missing file is; at the run's end it fails the pass, or the hook could not
     run (decision 65). This settles Q2A-2.
182. A ticket whose file was changed outside forge keeps its state, as TK6 draws: a run that reads the file starts
     without it, and the file is named to the run as damaged. A ticket whose whole `meta.json` is damaged, or whose
     storage is not installed or cannot be reached, is held: no run starts, its head stays as its state, the alert
     stands over its list, and it is listed in what waits on User under a kind of its own. This settles Q2A-3.

### The owner's, 2 December

183. Every agent that works on the code is given, in its first message and in the message that resumes it, the gates
     that will run on its code next, as its definition of done: its work is done when each of them passes on its
     latest commit, so it runs them itself and fixes what is red before it hands over, without a round trip through a
     red gate. That is the gates of the next gate step that runs on its commits, as the pipeline places them (decision
     172): Build gates after the builder, Review gates after a reviewer's fix, the merge's gates after a conflict
     resolved at the merge, and none where that step is switched off; in their order, with their command, folder and
     network (decision 107). It holds for the
     builder, "Builder fixes the merge", a reviewer that fixes its own findings (decision 147), a hook with "May change
     the code" (decision 116), the agent that brings the branch up to date (decision 129), the agent that resolves a
     conflict at the merge (decision 130), and each round of returned work. Forge still runs every gate itself and
     takes no claim as true until it has (decision 52); a gate the agent cannot run, for the network or a tool the
     machine lacks, it names in its report. Today the builder gets its build gates and the reviewer one checks line;
     this gives the same to every agent that changes code, from the record's placements. User chose the next gate step
     only, not every later gate, on 2 December.

## 3. A hook

| It declares | Meaning |
| --- | --- |
| Work done by | An agent with instructions, a model, an effort and a bound in turns; a script with a bound in time; or you, as a sign-off (decisions 51, 55, 56) |
| Reads | For an agent, its Context: the files it gets, and whether it gets a snapshot of the code (decision 87); for a script, the files forge writes for it before it starts (decision 115) |
| Blocks | What its "no" does: never blocks, returns the work (at most its count, decision 54), or halts for you |
| Delivers | Its "Delivers" list: file names, in which `*` may stand for any characters, each with how many files it expects (decisions 63, 155, 157) |
| May change the code | For an agent hook after the build or after the review only: it works in the ticket's worktree and its commits pass the gates again (decisions 116, 163) |
| Network, secrets | Whether it reaches the network, naming at least one domain (decision 107); for a script that reads no code, the secrets it gets (decision 21) |

Forge waits for every hook. A hook ends yes, no or could not run (decision 28), once for each version of what it reads
(decision 24); the declarations decide what an outcome does:

| Blocks | Delivers | A "no" | Could not run | Example |
| --- | --- | --- | --- | --- |
| No | Nothing | Has no meaning | Recorded and shown; the flow continues | A notifier, a statistics tracker |
| No | Files | Has no meaning | The ticket waits for a person | Test criteria the reviewer reads |
| Yes | Nothing | Returns the work, or halts for a person | The ticket waits for a person | A check on the plan |
| Yes | Files | The same, with the files as findings | The ticket waits for a person | An architecture verification with its report |

A script says no through its exit status, as a gate does. An agent says no through a verdict in its report, as a
reviewer does.

### Sign-offs

A sign-off is a hook whose work you do (decision 51), and an approval is a step of the same kind. The flow halts where
it is asked and passes once every file of "You must sign off" has a sign-off at its current version: forge records each
sign-off per file with the version it was given for and `USER`, in the ticket's `meta.json`, and the flow reads that
record (decisions 68 and 80). Every sign-off is by User (decision 49). An approval names the files User sees and the
ones User must sign off, chosen from what earlier steps and hooks deliver (decision 67).

| Approval | On | Asked |
| --- | --- | --- |
| Approve the spec, or Approve the ticket | The ticket's own document | After the hook point that follows it |
| Approve the plan and test criteria | The plan and `test-criteria.md`, which a hook delivers | After the plan, in the Ticket phase |
| Approve the code | The code of the ticket, the latest commit of its branch | In the Merge phase, with "You approve the code" |

A person never says no. The ticket halts until it is signed off. A person who does not accept a document edits it, and
findings go only to the agent that made the work: the planner for the plan, the builder for the code where a hook halts
for that person (decision 95). Nothing a person writes or does at Approve the code calls a builder or a reviewer back
(decision 128); the person changes the code with their own tools on the ticket's branch, and before the approval may ask
for the branch to be brought up to date first (decision 129). Where the merge needed an agent to change the code over
the board's threshold, the code is asked again (decision 130).

### Files, from the one who delivers to the ones who get them

A planner that delivers a plan, pictures with it and notes, on a board that has the plan and the pictures signed off
and gives the builder the plan only (decisions 63 and 67):

| Where | Field | Entries |
| --- | --- | --- |
| Plan, done by an agent | Delivers | `plan.md` (exactly one), `illustration-*.html` (at least one), `notes-*.md` (any number) |
| Approve the plan and test criteria | You must sign off | `plan.md`, `illustration-*.html` |
| | You also see | `notes-*.md` |
| Builder | Context | `plan.md` |

The storage on files then holds (decisions 75, 85 and 173):

```
forge/                             committed to the main line, written by forge alone through git
  constitution.md
  agents/<file>.md                 only the board's copies of instructions and its hooks' own
  agents/copied-from/<file>.md     the default's text each copy was made from
.forge/agents/<file>.md            forge's default instructions, replaced when forge updates
.forge/tickets/<ticket number>/    ignored by git; the storage adapter of tickets' artifacts
  meta.json                        the versions and sign-offs: file, version, user id, sign-off hook, time
  ticket.md
  plan.md
  illustration-1.html
  notes-risks.md
```

## 4. The hook points

Seven hook points (decision 50). A no that returns the work goes to the agent with the most recent knowledge of the code
(decision 53); before any code exists decision 167 says where.

| Hook point | What is handed over | When its hooks run | A "no" that blocks |
| --- | --- | --- | --- |
| After the spec, or after the ticket step | The ticket's own document | When the ticket is submitted, before its approval | Returns the ticket to draft, for User |
| After the plan | The plan | When the plan is made, before its approval | Returns the work to the planner, at most its count |
| After the ticket | The signed-off ticket, plan and test criteria | After the Ticket phase's last approval, before the build | Halts for User only |
| After the build | The commits handed over | After the build gates passed | Returns the work to the builder |
| After the review | The commits the review left | After the review's gates and the reviewer, before the merge queue | Returns the work to the reviewer; over the re-review threshold a new reviewer reviews again |
| After Approve the code | The approved code | After User's sign-off, before an Airlock takes the ticket | Returns the work to the latest agent; the ticket leaves the queue |
| After the merge | The landed change | When the ticket is delivered; for a track's ticket, when its track merges to main | Nothing: no hook blocks here |

## 5. The plan

The plan is made in the Ticket phase on the route "Spec, then plan" (decision 48).

- **Reads:** the committed ticket and a snapshot of the target (decision 39), and what its Context names.
- **Delivers:** its "Delivers" list, `plan.md` in the pipeline forge proposes, with the commit it was made against.
- **Made by:** a planner alone, or a person with the planner in a conversation; only the plan has "How it is made"
  (decision 163).
- **Read by:** the builder and the reviewers where their Context names it, as forge proposes (decisions 20 and 125). A
  reviewer judges Acceptance; the plan is context, not a second list to judge.

## 6. When things change

| What happens | What forge does | Decision |
| --- | --- | --- |
| A hook says no, set to return the work | Returns it to the agent with the most recent knowledge of the code; past the hook's count, parks the ticket | 53, 54, 167 |
| User moves a hook to another hook point | Moves it in the draft, or refuses and says why when the hook would land after an approval of what it delivers | 57 |
| A hook says no, set to halt for a person | Shows the person the hook's output and waits; accepting the red needs a reason and is recorded | 32 |
| A hook could not run | Sends nothing back. The ticket waits for a person, unless the hook neither blocks nor delivers; User can run it again | 29, 162 |
| A person edits a file at its step | Makes a new version; the hooks that read it run again, then the approval waits again | 14, 24, 27 |
| A gate line or a prepare step hangs | Ends past a stop no screen shows and no board sets (60 minutes) as could not run, never red | 143 |
| A person pushes a ticket past a hook or an approval by hand | Records who and why, and shows it on the ticket | 12, 29 |
| The pipeline changes | "Update pipeline" applies the draft as the next version; a ticket keeps the version it was filed under, and a change of hooks applies from its next hook point | 43, 58, 92, 176 |

The audit trail is forge's log. It holds a record for each hook run and its outcome, each sign-off, edit and move by
hand, and each names the version it concerns. A file past its step is read only for everyone (decision 149); rewinding
a ticket to a chosen step is parked (decision 154).

## 7. What stays as it is

- **Gates,** their phases and their hashes, and the run on the merged tree; they are now placed in gate steps.
- **What ticket review and merge approval keep** (decisions 22 and 51): only a person readies a ticket, the approval of
  the code waits in the merge queue, and the order of approving is the order of merging.
- **The Airlock** and the landing by compare-and-swap.
- **Talos.** A hook reaches it as a launch plan, as a gate line or a job does.
- **Tracks, dependencies and epics,** the five stages of a crossing, incidents, slots and budgets. A ticket of a track
  is delivered, and its hooks after the merge run, when its track merges to the main line (decision 163).
- **Decision 11 of the rework:** the workflow is fixed and programmed.

Where instructions come from changed (decision 85): forge's defaults are installed in `.forge/agents/`, outside git, and
only a board's copy and a hook's own document are on the main line, read at every launch and resume.

## 8. What changed, part by part

| Part | Change |
| --- | --- |
| The stored pipeline | Four phases of fixed steps, gate steps, prepare steps and hooks per hook point, edited as one draft and applied as a version; the board's settings beside it (decisions 52, 58, 92) |
| The Playbook and the lifecycle | A state for a ticket at a hook point, checked by every path that starts a phase or queues a merge; returns and their counts from the log (decision 26) |
| The Ticket phase | Its two routes, the Spec, Ticket and Plan agents, their approvals and the ticket's own document (decisions 48, 140) |
| Running a hook | Scripts and agents under Talos, an agent on a snapshot or, with "May change the code", in the worktree; confined, with a bound, a run identity, a verdict and delivered files (decisions 17, 28, 34, 116) |
| Files | A ticket's files with versions and sign-offs; the "Delivers" list, the job's folder for an agent's files and the fields of a sign-off (decisions 62 to 71) |
| Storage | The storage port for tickets' artifacts, the adapter on files under `.forge/tickets/`, and the board's documents under `forge/`, written by forge alone through git (decisions 72 to 78, 100, 173) |
| Approvals | Two lists per approval, the sign-off record, Approve the code with its notes, the bring-up and the code asked again (decisions 67, 68, 128 to 130) |
| Instructions | One document per agent: forge's defaults in `.forge/agents/`, a board's copies and its hooks' own under `forge/agents/`, the constitution as context (decisions 85, 87) |
| Pipeline setup and its agent | Five steps, Billing, Research, Constitution, Pipeline and Apply; the pipeline agent proposes changes to forge's default and helps beside a board document (decisions 82, 86, 89, 139) |
| Gaia | The pipeline page in view and edit mode with its panels and dialogs, the markdown editor, a ticket at an approval and its files, and the setup, in both themes |
| Versions | Forge 7 and its contract, a new install version, Gaia's support of forge 7 |

## 9. Stages

Each stage ended with the root's `bun run verify` green and its end to end spec on a scratch board. The stages, their
packages and their cuts are in the handoff's section 7 and the run's folder.

| Stage | What it delivers | Behaviour a person notices |
| --- | --- | --- |
| 0. Base and baseline | The frozen table of decision 47; today's entities taken out of forge (decision 139) | None |
| 1. The pipeline record | The record, its versions and its draft; view mode, an earlier version and the rollback in Gaia | The pipeline is shown as it is defined |
| 2. Artifact storage | The storage port, `forge/` for the board's documents, a ticket's files with their versions | A ticket's files are listed and opened |
| 3. Hook points | The state of a ticket at a hook point, on every path, with empty lists | None, and that is the test |
| 4. Hooks | Script and agent hooks, their outcomes and counts, "May change the code", hooks in edit mode | A board can add a check or a notifier |
| 5. Approvals | Approvals with two lists, sign-offs in the flow, halts for User and moves by hand, Approve the code | A board can ask for an approval of any file at any step |
| 6. Forge's own steps | Agent steps, instructions, gate steps and prepare steps, board documents in the draft | Every step is configured on the page |
| 7. Reopening | Not built: rewinding is parked (decision 154); `ticket reopen` stays as it is | None |
| 8. Setting up a board | The setup record, the pipeline agent, Apply's one commit and version 1, the setup's screens | A new board is set up in five steps |
| 9. Closing | The older pipeline view and record removed, the documents, the versions and the recordings | None |

## 10. Left out on purpose

- A phase that a board defines, and any other order of phases.
- A hook that is a conversation. A hook changes code only with "May change the code", after the build or after the
  review (decisions 116 and 163).
- A hook on the merged tree. Only the merge gates see it.
- A hook that runs once for a release instead of once for a ticket.
- Two hooks of one hook point at the same time.
- A short lane for small tickets.
- A trigger outside forge. A hook after the merge can already report to another system.
- Identity, permissions and roles that are enforced; a second person's review of the code (decision 128).
- A pipeline per app and package (decisions 101 and 139), and rewinding a ticket to a chosen step (decision 154).

## 11. Risks

1. **What a delivering hook leaves is unchecked.** Forge checks that the expected files are there and nothing of what
   they say (decision 62). It reaches an agent as data and not as instruction (decision 19), and an agent may still
   believe it.
2. **A builder can write for the judge.** A judging hook that reads a hand-over a board's builder writes reads text the
   builder addressed to it. A judge's instructions should make it look at the code and the plan.
3. **Judges multiply false reds.** Four judging hooks that are each wrong one time in ten send about a third of all
   tickets back for nothing. A noisy judge belongs on "halt for a person".
4. **An accept on a red lets work through that a check refused.** It needs a reason and is on record (decision 32),
   and nothing bounds how often a board does it.
5. **Each agent hook that reads code costs about as much as a review,** and it runs once per version, one after the
   other.
6. **Waiting for every hook** puts each one in the path of every ticket, up to its bound.
7. **A person is asked often.** Every approval is one more request per ticket, and one more for each version
   that changed what it covers.
8. **A halted ticket ages** while its target moves. The Airlock still catches a conflict at the merge.
9. **The state at a hook point touches every path** that moves a ticket (decision 26). It was the largest and riskiest
   single change.
10. **A hook with a secret cannot look at code** (decision 21), which rules out a check that needs both, such as a
    migration tried against a staging system. A script's own risks remain: a secret it prints is in its own event log,
    and the line sandbox's network is all or nothing.
11. **Twenty-eight decisions were accepted as a set** (17 to 44). Decisions 26, 30 and 36 shape the most code;
    decisions 30, 31 and 34 are since changed by 53 to 55.
12. **Sign-offs as hooks** (decision 51) merge two mechanisms that this document kept apart. The audit trail and what
    an approver sees (decision 33) must hold for a hook whose work is yours.
13. **Tickets exist on one machine only** (decision 75). The folder is ignored by git, so nothing backs it up and a
    clean of the checkout that removes ignored files removes every ticket.
14. **A storage adapter is a person's code inside the forge** (decision 72). It runs with the forge's rights, which is
    why it is installed on the machine and never loaded from the repository (decision 78).
