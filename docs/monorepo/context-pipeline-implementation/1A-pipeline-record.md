# 1.A The record: the pipeline, its versions and its draft

The design note of package 1.A (handoff section 7, stage 1). It designs the whole stored pipeline as one format, where
its versions and its one draft are kept, and gives the build three lists: every reader of the type `Pipeline` with its
owner, every refusal with the fields it reads and the package that builds it, and the kinds of edit of the draft.

Authority: `docs/monorepo/context-pipeline.md` section 2 (cited [N]) wins over this note; the screens' specification
`apps/gaia/docs/design/pipeline.md` (cited "spec: <section>") comes next. Where this note and either differ, this note
is wrong and is corrected. The note is a design: no code is written from it before its review.

## 1. The choices, argued

The documents leave these mechanics to the run. Each choice is the run's own.

1. **The record is a fixed tree of phases and named steps, not a list of steps.** The phases and their steps are
   forge's and keep their order [1], [48], [52], [57]; a step cannot be moved, added or removed [58]. So each step is a
   named field of its phase, keyed by a `StepKey` that never changes. Only hooks are lists, one per hook point [3].
   A list of steps would let a stored file hold an order forge does not run.
2. **Both routes of the Ticket phase are stored at once.** The Spec, Approve the spec, Plan and Approve the plan rows
   and the Ticket and Approve the ticket rows are all kept; `route` picks which run. A route switch is one direct
   action [109] and must lose nothing, as a dormant hook point keeps its hooks [38] (spec: "Edit mode", PE3).
3. **Every row, gate and prepare step has a stable identifier; names may repeat** [103]. A step is identified by its
   `StepKey`, a hook by a `HookId` (`hook-<n>`), a gate by a `GateId` (`gate-<n>`), a prepare step by a
   `PrepareStepId` (`prepare-<n>`). Forge issues the next number; the counters are kept on each version and in the
   draft, never lowered, so an id is never given to a second thing. This replaces today's identification of a gate by
   its name (`names-twice`, `apps/forge/src/domain/tracker-model/@types/StoredRecordProblem.ts:20`; `names-no-gate`
   and `step-and-gate-share-a-name`, `apps/forge/src/domain/tracker-model/@types/PipelineProblem.ts:37`, `:43`),
   which [103] makes wrong. The sign-off
   record names an approval by its `StepKey` or `HookId` [68], and a hook's own instructions are named by its
   `HookId` [163] (D8b), so neither moves when a name changes.
4. **A reader names a file by the exact text of a Delivers entry, not by its deliverer.** Context, Reads and an
   approval's two lists hold the file name a step's or hook's Delivers holds (`plan.md`, `illustration-*.html`).
   [127] gives one name one step, so the name finds its one deliverer; [151] makes a renamed entry a new file, so a
   reader of the old name then reads what nobody delivers and "Update pipeline" refuses at its row (spec: "What
   happens to readers"). The code is not a file: an agent's or a script's access to it is its own field.
5. **A version holds the pipeline only** [132]. Board documents (the constitution, a board's copies of instructions, a
   hook's own instructions) are never in a version: their versions are the commits of their files on the main line
   [134], [173]. The draft holds their edits [92], [118], and "Update pipeline" commits them with the new version.
6. **What is not the pipeline leaves the record.** Today's `billing`, `agent`, `tools`, `assistant` and `reach`
   (`apps/forge/src/domain/tracker-model/@types/Pipeline.ts:190-204`) are set by their own commands outside any draft
   (`pipeline-assistant-set`, `pipeline-agent-set`, `pipeline-tools-set`, `pipeline-reach-set` in
   `apps/forge/src/shared/@types/ControlCommand.ts:221-227`), and are not among what [132] lists: steps, hooks, gates,
   prepare steps, their settings and the storage. None is in the green hash (`phaseHashOf`,
   `apps/forge/src/domain/tracker-model/utils/PipelineUtil.ts:131`). `billing`, `agent` and `tools` are also out of
   `contentHashOf`; `assistant` (`PipelineUtil.ts:182`) and `reach` (`canonicalShapeOf`, `PipelineUtil.ts:112`) are in
   it, which only tells Apply that the stored file changed under it. A rollback that brought back an old billing would
   change a setting of the forge that no pipeline screen shows. `reach` bounds what a ticket's build may change
   (`Pipeline.ts:193`), but it is a setting of the repository's layout, not of a step, a hook or a gate: no pipeline
   screen shows it, and a rollback that changed it would change what a running ticket may touch for a reason no
   version on screen explains. So all five move to a record of their own, the board settings, which has
   no versions and no draft.
7. **Each version is a file of its own, written once, and the applied version is the highest number.** No pointer
   file and no copy of the applied pipeline: nothing can disagree with the history. A rollback writes the next number
   with an earlier version's definition [110], so history is never rewritten (B4).
8. **The draft is a record of its own, apart from the setup record.** Edit mode, setup and the `gate` verbs share one
   draft [92], [144], [164]. Today it lives inside the setup record (`PipelineSetup.draft`, `edits`,
   `draftRevision` in `apps/forge/src/domain/tracker-model/@types/PipelineSetup.ts:334-336`), which also holds the
   setup's walk, findings, questions and agent job. Edit mode and the `gate` verbs need none of that, so the draft
   moves out; the setup record keeps what is the setup's own (8.A).
9. **An edit carries whole values, not patches.** One saved dialog is one change [109], so its edit carries every
   field the dialog shows, in a closed shape. A direct action (a switch, a move, an added or removed hook) is one edit
   of its own. Forge validates each edit and answers a refusal at the field, so the dialog's refusals in place [96] are
   forge's sentences (`.claude/rules/gaia.md`, rule 4).
10. **One format version for the whole run.** The record's format is designed whole now and later stages add the parts
    they run (handoff 7). Nothing is released between stages, so the format version is raised once, to 6, by 1.B, and
    the stages add fields under that number. Every stored file of an earlier format is refused and set up again [46].
11. **A choice the record makes unrepresentable needs no refusal.** Where a closed shape cannot hold a wrong value (a
    step's kind, the fixed rows of Approve the code, "May change the code" without the code, Secrets on an agent hook)
    the shape is the rule. A refusal remains where a stored file could still hold it, since forge reads untrusted
    JSON.

## 2. Where it is stored

All under the board's data folder (`<data>`, the tracker's `.forge/` today), in the board's store, reached only through
the store port (`apps/forge/src/services/store/BoardStore.ts`), its paths named only by
`apps/forge/src/services/tracker/LocalStoreLayout.ts` and `constants/LocalStoreFiles.ts`.

| Path | What it holds | Written |
| --- | --- | --- |
| `<data>/pipeline-versions/<version number>.json` | One applied version: its definition, who applied it, how and when | Once, at "Update pipeline", "Apply pipeline", `pipeline update` or a rollback; never rewritten. Removed only by "Apply pipeline" over an unreadable pipeline, all of them at once |
| `<data>/pipeline-draft.json` | The one draft, while one is open | At each edit; removed by an update, a discard or a rollback |
| `<data>/board-settings.json` | Billing, the agent's program, tools, the Assistant's switch, reach | By their own commands, and once by "Apply pipeline" |
| `<data>/pipeline.json` | Nothing any more | Never; a board that holds it is refused as an older pipeline, with today's own wording (`apps/forge/cli/OlderPipelineRefusal.spec.ts`). "Apply pipeline" removes it |

- An update writes the new version file and removes the draft in one hold, through the hold journal, as every
  multi-file write of the store is today (`apps/forge/src/services/tracker/TrackerPipeline.ts`).
- "Apply pipeline" (8.C) is refused while a readable version is applied, as a first setup's Apply is refused today
  when a readable `pipeline.json` is stored (`pipeline-moved`, its base `null`, `PipelineSetupApplies.ts:506-512`).
  So it never writes beside a readable history. Over no pipeline it writes version 1. Over an older or malformed
  pipeline, which today's flag `replacesUnreadablePipeline` (`ControlCommand.ts:230`) asks for, never silently, it
  removes in the same hold `<data>/pipeline.json` and **every** file under `pipeline-versions/`, of any format,
  malformed ones included, each as a `removed` file of the journal (`TrackerPipeline.ts:108`). It then writes one
  version, numbered one above the highest number among the removed files' names (1 where none is a number). So a
  number is never given to a second definition, and the reader's "highest number" is the new setup. The Apply step's
  "Becomes version 1" (spec: "Apply") is a first setup's; a setup again names its own number there. A board refused
  as older or malformed is readable once it is set up again. 1.C builds the store's part, 1.D the move.
- **No version applied is a state of its own**, as an absent `pipeline.json` is today: `pipelineIsSet` is false
  (`apps/forge/src/domain/tracker-model/PlaybookMoves.ts:72`), so resumes and new work are held and the
  `checks-not-set` decision opens (`Playbook.ts:1000`, `:1009`), and no Airlock is allocated
  (`apps/forge/src/services/hephaestus/AirlockAllocation.ts:63`). Readers never read the default of section 5 in its
  place. The default is only the base a draft starts from where no version exists (section 3.6), as
  `PipelineUtil.minimalPipelineOf` is today (`PipelineSetupRecord.ts:39`, `TrackerChanges.ts:89`).
- On a board with no version, the `gate` verbs keep today's ways out of that state (`apps/forge/docs/cli.md:2237`):
  `gate add`, `gate prepare` and `gate none` open a draft of purpose `'edit'` with `baseVersionNumber: null`, and the
  verb applies it as version 1 with `application: 'update-pipeline'`, `appliedThrough: 'command-line'` [144]. `gate
  none` applies the default definition, nothing placed: no gates on purpose, which counts as set (`cli.md:1050`).
  `gate approval` on a board with no version stays refused (`approval-without-pipeline`), since its version would
  read as no gates on purpose, as today (`cli.md:1052`). `gate order` and `gate remove` find no gate (`unknown-gate`).
  `pipeline update` applies such a draft as it applies any. This keeps the 0.C variants, which start from `gate add`
  and `gate none` on a board with no pipeline (`0C-frozen-table-plan.md:39`, `:53`).
- The four refusals `assistant-`, `agent-`, `tools-` and `reach-without-pipeline`
  (`apps/forge/src/domain/tracker-model/TrackerChanges.ts:199-235`) existed because those settings lived in
  `pipeline.json`, and a file holding only them would read as no gates on purpose. In the board settings record that
  reason is gone. Stage 1 still keeps the four refusals, now read as "no version applied", so behaviour is unchanged
  [47]. 8.A, which owns setup's billing step, drops them with the setup's walk; their commands then write
  `board-settings.json` on a board with no version too.
- Reading the applied pipeline lists the folder and reads the highest number. A version file of a lower format version
  makes the whole pipeline `older`: the board is set up again [46]. A higher one is malformed (`newer-format`,
  `PipelineProblem.ts:45`), as `PipelineFile.ts:712` has it today. A malformed version file, the applied one or an
  earlier one a ticket still names (section 3.7), makes the pipeline malformed: a verdict that opens
  `checks-not-set`, as a malformed `pipeline.json` does today (`cli.md:2238`), never a throw. Version files are written
  once by forge, so a malformed one is damage, not an edit. The way out replaces today's "repair or delete
  `pipeline.json`" (`cli.md:2238`): set the pipeline up again over the unreadable pipeline (`pipeline setup
  --replace-unreadable`, `cli.md:1187`), whose Apply removes every version file (above). Until then every `gate` write
  refuses it, as today. No command removes one version file: a setup again is the one way out, since the history
  around a damaged file can no longer be trusted.
- Each record is read by an ingestion class and written by a separate writer (handoff 6): in
  `apps/forge/src/adapters/pipeline/`, `PipelineVersionFileIngestion.ts` and `PipelineVersionFileWriter.ts`,
  `PipelineDraftFileIngestion.ts` and `PipelineDraftFileWriter.ts`, `BoardSettingsFileIngestion.ts` and
  `BoardSettingsFileWriter.ts`, all 1.C's. `PipelineFile.ts` keeps only the validation of a `PipelineDefinition`,
  which the version and the draft share (1.B); it no longer reads or writes a file. 1.C extends
  `apps/forge/architecture/StoreBoundary.spec.ts` with the new names: `pipeline-draft\.json` and
  `board-settings\.json` in `RECORD_FILE_NAMES` (`:25`), `pipeline-versions` in the folders of `record-folder-join`
  (`:37`), and the new ingestion classes in `stored-record-read` (`:47`). The board settings record and that spec are
  an addition to 1.C's Owns in handoff 7.
- The setup record stays `<data>/pipeline-setup.json` with what is the setup's own; its format version rises when the
  draft leaves it (1.D), and again when its steps change (8.A).
- Not stored in the record: forge's default instructions (`.forge/agents/<name>.md` [85]), a board's documents under
  `forge/` [75], [173], gate statistics and the benchmark (the gate runs and `gate-profiles.json`), and a ticket's
  artifacts (2.A).

## 3. The format

Type sketches. Every name is the one the build uses unless review changes it. "Stage" in a comment names the package
that first adds the field to the type and runs it (section 4).

### 3.1 A version, the definition, the board settings

```ts
export const PIPELINE_FORMAT_VERSION = 6;

/** `<data>/pipeline-versions/<versionNumber>.json`. */
interface PipelineVersionRecord {
  formatVersion:      typeof PIPELINE_FORMAT_VERSION;
  versionNumber:      number;                 // 1 first, one more per application; never reused (section 2)
  appliedAt:          string;                 // ISO time
  appliedBy:          UserId;                 // 'USER' until people have an identity [68]
  application:        PipelineApplicationKind;
  appliedThrough:     'command-line' | 'api'; // never a client's name
  /** Present on a rollback: the version whose definition this one copies [110]. */
  rolledBackTo?:      number;
  identifiersIssued:  IssuedIdentifiers;       // never lower than any earlier version's
  definition:         PipelineDefinition;
}

type PipelineApplicationKind = 'apply-pipeline' /* setup: the lowest version */ | 'update-pipeline' | 'rollback';
type UserId = 'USER';

interface IssuedIdentifiers { hooks: number; gates: number; prepareSteps: number }

/** The pipeline itself: what [132] says a version holds. */
interface PipelineDefinition {
  ticketPhase:            TicketPhase;
  buildPhase:             BuildPhase;
  reviewPhase:            ReviewPhase;
  mergePhase:             MergePhase;
  hookPoints:             Record<HookPointName, Hook[]>;   // 4.A; each list in run order [25]
  gates:                  GateDefinition[];                 // each defined once [90], [172]
  prepareSteps:           PrepareStep[];                    // in run order [108]
  ticketArtifactStorage:  { adapterId: StorageAdapterId };  // 2.D, set by 2.G's command [72], [100], [173]
}

/** `<data>/board-settings.json`: the forge's settings that no version holds (choice 6). */
interface BoardSettingsRecord {
  formatVersion: 1;
  billing?:      PipelineBilling;   // today's type, moved
  agent?:        PipelineAgent;     // today's type, moved
  tools?:        PipelineTool[];    // today's type, moved
  assistant?:    true;
  reach?:        string[];          // repository paths leading with `/`
}
```

### 3.2 Phases and steps

```ts
type StepKey =
  | 'spec' | 'approve-the-spec' | 'plan' | 'approve-the-plan-and-test-criteria'
  | 'ticket' | 'approve-the-ticket'
  | 'builder' | 'build-gates'
  | 'review-gates' | 'reviewer' | 're-review'
  | 'approve-the-code' | 'airlock-merge';

/** Rows with no setting, never stored, named for refusals, the log and the Artifacts panel only. */
type FixedRowKey = 'merge-main-into-the-tree-in-build' | 'builder-fixes-the-merge'
  | 'merge-main-into-the-tree-in-review' | 'done-on-main';

interface TicketPhase {
  route:            'single-ticket' | 'spec-then-plan';   // "How a ticket starts" [48]
  spec:             DocumentAgentStep;                    // Spec, then plan
  specApproval:     SwitchableApprovalStep;               // [93], [97]
  plan:             PlanAgentStep;
  planApproval:     SwitchableApprovalStep;
  ticket:           DocumentAgentStep;                    // Single ticket
  ticketApproval:   SwitchableApprovalStep;
}

interface BuildPhase {                 // always on (spec: "Edit mode")
  builder:     BuilderStep;
  buildGates:  GateStep;
}

interface ReviewPhase {
  enabled:      boolean;               // "Run the review phase" [97]
  reviewGates:  GateStep;
  reviewer:     ReviewerStep;
  reReview:     ReReviewStep;
}

interface MergePhase {
  codeApprover:  'you-approve-the-code' | 'airlock-only';   // "Who approves the merge"
  codeApproval:  CodeApprovalStep;                          // kept, dormant, under 'airlock-only'
  airlockMerge:  AirlockMergeStep;
}

/** What every agent step holds. Its kind is the step's, never chosen [91]. */
interface AgentStepBase {
  name:      string;                    // may repeat [103]
  model:     AgentModel;                // today's tiers
  effort:    AgentEffort;
  context:   ContextEntry[];            // 6.B [87]; stage 1 keeps today's fixed readings
  delivers:  DeliversEntry[];           // 2.D [63]
}

/** Spec and Ticket: bound in turns only until the first delivery [170]; no "How it is made" [163] (C1). */
interface DocumentAgentStep extends AgentStepBase {
  turnsUntilFirstDelivery:  number;     // 6.B; 75 [170]
}

interface PlanAgentStep extends DocumentAgentStep {
  howThePlanIsMade:  'the-planner-works-alone' | 'in-a-conversation-with-you';  // 6.B [39]
}

interface BuilderStep extends AgentStepBase {
  boundTurns:  number;                  // 6.B; 150 [148]. "Builder fixes the merge" is this session, resumed
}

interface ReviewerStep extends AgentStepBase {
  boundTurns:     number;               // 6.B; 75 [148]
  readsTheCode:   boolean;              // "A snapshot of the code"; see Question 2
}

/** Also the agent of the conflict re-review at Airlock merge, with a message that says so [142]. */
interface ReReviewStep extends ReviewerStep {
  thresholdLines:  number;              // "Runs when a fix is over N lines" [53]; at least 1 [96]
}

interface GateStep {
  name:            string;
  enabled:         boolean;             // "Run build gates", "Run review gates" [114]; 6.C runs it
  placedGateIds:   GateId[];            // own order per step [172]
  whenAGateFails:  GateFailureAction;   // 6.C
}

interface AirlockMergeStep {            // never off; its gates are the merge train [114]
  name:                                string;
  runMergeGates:                       boolean;    // "Run merge gates"; 6.C
  placedGateIds:                       GateId[];
  whenAGateFails:                      GateFailureAction;
  reReviewAfterConflictThresholdLines: number;     // kept while Review is off, and then not run [121]
}

type GateFailureAction =
  | { kind: 'returns-the-work'; atMostTimes: number }   // to the last agent that worked on the code [147]; 2 [145]
  | { kind: 'halts-for-you' };

/** An approval step [51]: its two lists are 5.A's; before 5.A only `name` and `enabled` exist. */
interface ApprovalStep {
  name:          string;
  mustSignOff:   ApprovalEntry[];       // 5.A [67], [102]
  alsoSee:       ApprovalEntry[];       // 5.A; never the same file as mustSignOff [102]
  showMe:        'what-changed-since-signed-off' | 'the-whole-artifact';   // 5.A
}

interface SwitchableApprovalStep extends ApprovalStep {
  enabled:  boolean;                    // "Ask for approval of ..." [93], [97]
}

/**
 * The fixed rows "The code of the ticket" and "Notes of earlier reviews" are no entries: they are always there and
 * cannot be removed [128], so the shape holds neither. No switch of a second review is stored [128] (handoff 1).
 */
interface CodeApprovalStep extends ApprovalStep {
  askedAgainAfterMergeThresholdLines:  number;   // 5.A [130]; starts at Airlock merge's re-review threshold [163] (B16a)
}
```

### 3.3 Hook points and hooks (4.A, the lists of a hook done by you 5.A)

```ts
type HookPointName =
  | 'after-the-spec-or-ticket-step'  // "after the spec"; on Single ticket "after the ticket step" [50], [163] (C8)
  | 'after-the-plan'                 // dormant on Single ticket [38]
  | 'after-the-ticket'
  | 'after-the-build'
  | 'after-the-review'               // dormant while Review is off [38]
  | 'after-approve-the-code'         // [163] (C2); dormant under 'airlock-only'
  | 'after-the-merge';

type HookId = `hook-${number}`;

type Hook = AgentHook | ScriptHook | SignOffHook;

interface AgentHook {
  hookId:        HookId;                // stable; names its own instructions, `forge/agents/<hookId>.md` [163] (D8b)
  name:          string;
  workDoneBy:    'agent';
  model:         AgentModel;            // new: Sonnet (spec: "The fields of a step's and a hook's dialog")
  effort:        AgentEffort;           // new: Medium
  context:       ContextEntry[];        // "Context" [87]
  codeAccess:    'none' | 'snapshot' | 'worktree';   // 'worktree' is "May change the code" [116], [163] (D7)
  delivers:      DeliversEntry[];
  network:       NetworkReach;          // new: off
  boundTurns:    number;                // new: 20 [148]
  whenItSaysNo:  WhenItSaysNo;          // new: never blocks
}

interface ScriptHook {
  hookId:        HookId;
  name:          string;
  workDoneBy:    'script';
  command:       string;                // from the main line or the machine, never the branch [21]
  reads:         ContextEntry[];        // "Reads" [87]; written to a folder before the start [115]
  codeAccess:    'none' | 'snapshot';   // a script never works in the worktree
  delivers:      DeliversEntry[];
  network:       NetworkReach;
  boundMinutes:  number;                // new: 1 [105]
  secrets:       string[];              // names of machine variables, never values [21], [78]
  whenItSaysNo:  WhenItSaysNo;
}

/**
 * A sign-off: the same lists as an approval; no bound, no network, no "When it says no" [51]. Its lists may also hold
 * `the-code` (section 3.4), since [51] lets User sign off "an artifact, the code or the progress".
 */
interface SignOffHook extends ApprovalStep {
  hookId:      HookId;
  workDoneBy:  'you';
}

type WhenItSaysNo =
  | { kind: 'never-blocks' }
  | { kind: 'returns-the-work'; atMostTimes: number }   // its own count, 2 [54]
  | { kind: 'halts-for-you' };
```

A hook's instructions are not a field: an agent hook's document is `forge/agents/<hookId>.md`, "This board's" from
the start (spec: "Instructions' source"); whether it exists yet ("No instructions yet") is the board documents' state,
not the version's [132]. The path's exact form is 6.A's to confirm; the record fixes only that the `HookId` names it.
A removed hook's file stays under `forge/agents/`, so a rollback to a version that held the hook brings it back whole
[132]; this is Question 4's recommendation, built until User answers. Whether an agent hook with no instructions may
be applied is Question 5.

"The code" in a hook done by you is the commit taken when User signs off, as at Approve the code. It may stand at a
hook point where the code exists: after the build, after the review, after Approve the code, after the merge. Approve
the code keeps its fixed row and stores no entry for it; an approval step before the build cannot hold it, since no
code exists there (the refusal of section 9.2 for a reader of the code before Builder). The spec draws no such entry
in a hook done by you (spec: "Hooks", PD25); [51] gives it, so the list control's menu gains "The code of the ticket"
for a hook done by you, which 5.F draws. "The progress" of [51] is Question 7.

### 3.4 What is read, what is delivered, the network

```ts
/** One entry of Context or Reads. */
type ContextEntry =
  | { kind: 'delivered-file'; fileName: string }   // the exact text of an earlier row's Delivers entry (choice 4)
  | { kind: 'constitution' }                       // `constitution.md`, "Added by default"; a board document [87]
  | { kind: 'kept-by-forge'; file: 'meta.json' | 'code-approval-notes' };   // hooks only, 5.A [131], [137]

/**
 * One entry of an approval's list. The constitution: the list control is one control for Context, Reads and both
 * approval lists, and its menu offers `constitution.md` like any other entry (spec: "The list control"); [153] keeps it
 * out of "You must sign off". The code: in a hook done by you only, at a hook point where the code exists [51].
 */
type ApprovalEntry =
  | { kind: 'delivered-file'; fileName: string }
  | { kind: 'constitution' }
  | { kind: 'the-code' };   // 5.A; the commit taken is its version (handoff 6, `meta.json`: "file or the code")

interface DeliversEntry {
  fileName:  string;               // letters, digits, `.`, `-`, `_`, `*`; no `/`; `*` any characters [63]
  expects:   DeliversExpectation;
}

type DeliversExpectation =
  | { kind: 'exactly-one' }
  | { kind: 'at-least-one'; atMost: number | null }   // null: no limit [157]
  | { kind: 'any-number'; atMost: number | null };

type NetworkReach =
  | { kind: 'does-not-reach' }
  | { kind: 'reaches'; domains: string[] };   // at least one domain [107]
```

The two `kept-by-forge` names are those forge delivers itself [131], [128]: `meta.json` and
`code-approval-notes-<N>.md`, shown as `code-approval-notes-*.md`. They never make a hook run again [135]; that is the
Playbook's rule (5.B), not the record's.

### 3.5 Gates and prepare steps

```ts
type GateId = `gate-${number}`;
type PrepareStepId = `prepare-${number}`;

/** One command, defined once, placed by `placedGateIds` in any gate step [90], [172]. No time limit [52], [143]. */
interface GateDefinition {
  gateId:                 GateId;
  name:                   string;           // may repeat [103]
  folder:                 string | null;    // null: the project's folder; `/…`: from the repository's root
  command:                string;
  fixCommand:             string | null;
  network:                NetworkReach;
  writesOutsideWorktree:  string[];         // absolute or `~/`
  definedBy:              string[];         // the files that define it
  forgeOnly:              boolean;          // today's `forgeOnly`; no dialog field: set only by `gate add --forge-only` (section 8)
}

/** Runs once per worktree and again after every merge of the main line into it [108], [163] (D12). */
interface PrepareStep {
  prepareStepId:  PrepareStepId;
  name:           string;
  folder:         string | null;
  command:        string;
  network:        NetworkReach;
}
```

A gate placed in no step is allowed: "New gate" from the Gates panel "runs nowhere until a gate step places it"
(spec: "Edit gate and New gate"), so today's `gate-runs-in-no-phase` refusal goes. Where a gate runs ("Runs in") is
read from the steps' `placedGateIds`, never stored on the gate. The phase hash that makes a green stale
(`PipelineUtil.phaseHashOf`) keeps hashing the content of the gates a phase runs and its prepare steps, never their
ids, so an identical gate defined again makes no green stale (1.B).

### 3.6 The draft

```ts
/** `<data>/pipeline-draft.json`: the one draft of edit mode, setup and the `gate` verbs [92], [144], [164]. */
interface PipelineDraftRecord {
  formatVersion:            1;
  /** The draft holds a whole definition, so a draft of another definition format is refused as older. */
  definitionFormatVersion:  typeof PIPELINE_FORMAT_VERSION;
  purpose:                  'edit' | 'setup';
  baseVersionNumber:        number | null;          // "Editing a copy of version N"; null where no version exists
  revision:                 number;                 // raised by every edit; a stale one is refused
  identifiersIssued:        IssuedIdentifiers;
  definition:               PipelineDefinition;
  boardDocumentChanges:     BoardDocumentChange[];  // 2.D from 2.C's lines, then 6.D
  changes:                  DraftChange[];          // counted as [109] says
  leftDialogs:              LeftDialog[];           // section 4; no change, never counted, never applied
}

/** One saved dialog or one direct action [109]; the editor's saves of one document are one change (section 8). */
interface DraftChange {
  changeNumber:  number;
  /**
   * The pipeline agent edits the draft in setup [82], and beside a board document in edit mode, where its edits of
   * that document join the draft [112], [163] (D11c) (spec: ED8, "Done"). Its edits and User's of one document are
   * one change [109]: the first save of the document makes the change, with its author.
   */
  by:            'user' | 'pipeline-agent';
  through:       'command-line' | 'api';
  editKinds:     DraftEditKind[];
  rows:          RowReference[];
  at:            string;
}

/**
 * A dialog that led to another ("Open" on Instructions, the pencil of a placed gate, "Change in Airlock merge",
 * "Define a new gate", "Write" in "Add a hook") keeps its unsaved values in the draft; coming back shows it as it was
 * left (spec: "The dialog", ED1's breadcrumb). The values are the edit its primary would send, unchecked until then.
 */
interface LeftDialog {
  dialog:
    | { kind: 'row'; row: RowReference }
    | { kind: 'add-a-hook'; hookPoint: HookPointName; reservedHookId: HookId }
    | { kind: 'new-gate'; placeInGateStep: StepKey | null }
    | { kind: 'add-a-prepare-step' };
  unsavedEdit:  DraftEdit;
}

type RowReference =
  | { kind: 'step'; stepKey: StepKey }
  | { kind: 'hook'; hookId: HookId }
  | { kind: 'gate'; gateId: GateId }
  | { kind: 'prepare-step'; prepareStepId: PrepareStepId }
  | { kind: 'phase'; phase: 'ticket' | 'review' | 'merge' }
  | { kind: 'storage' }
  | { kind: 'board-document'; path: string };

/** 6.D builds these; they are no version's content [132]. */
interface BoardDocumentChange {
  document:
    | { kind: 'constitution' }                               // `forge/constitution.md`
    | { kind: 'instructions-copy'; agentStep: CopyableAgentStep }   // `forge/agents/<name>.md` [85], [142]
    | { kind: 'hook-instructions'; hookId: HookId };
  change:
    | { kind: 'write'; markdown: string }
    | { kind: 'copy-from-default'; markdown: string; copiedFromDefaultHash: string }   // the copy's origin [85], [99]
    | { kind: 'remove' };                                    // "Back to forge's default" only (Question 4)
  mainBlobWhenStarted:  string | null;                       // as today's `ConstitutionDraft.baseBlob`
}

type CopyableAgentStep = 'spec' | 'ticket' | 'plan' | 'builder' | 'reviewer' | 're-review';   // [142]
```

- The draft opens on "Edit pipeline" (or the first `gate` verb, or setup's first edit) as a copy of the applied
  version's definition and counters [58], or of the default of section 5.1 where no version exists (section 2).
  Opening is no change.
- **The draft differs** when its `definition` is not equal to its base version's (the default where the base is null),
  or a `boardDocumentChange` leaves a document other than the main line has it. "Update pipeline" and "Discard changes"
  are enabled only then (spec: "When the primary buttons are enabled"). An edit that leaves the draft not differing
  empties `changes`, so the count of the footer and of "Discard N changes?" never shows changes while both buttons are
  disabled: a switch turned off and on again reads "Nothing changed yet", not "a draft with 2 changes".
- "Update pipeline" (or `pipeline update`, D16a) refuses a draft whose `baseVersionNumber` is not the applied version,
  or which does not differ; otherwise it writes version N+1 with `application: 'update-pipeline'` and removes the draft.
  The commit of the board documents joins in 2.C and 6.D.
- "Discard changes" removes the draft. "Roll back to this version" removes it too, after the screen's warning [110].
- A draft of `purpose: 'setup'` is applied only by "Apply pipeline" (8.C), as version 1 (or, over an unreadable
  pipeline, one above the highest removed number, section 2) with `application: 'apply-pipeline'`; edit mode,
  `pipeline update` and a rollback are refused while it is open. A `gate` verb during setup edits that draft.
- A removed hook's own instructions stay under `forge/agents/` (Question 4, recommended answer, built until User
  answers), so the draft needs no entry for them.
- `leftDialogs` keeps a dialog that led to another, as the spec asks, without counting it or applying it: it is no
  `DraftChange`, it raises no `revision`, and "Update pipeline" neither reads nor applies it. It leaves the draft when
  that dialog is saved, cancelled or closed, and with the draft at an update, a discard or a rollback. So a reload
  finds the half-edited dialog as it was left (spec: "Rules", "The draft": it survives closing Gaia).
- "Add a hook" has no hook yet, so its "Write" needs an id to name the new document: forge reserves one when the
  dialog is first left (`reservedHookId`, issued from `identifiersIssued.hooks`, never given again), the document's
  `write-board-document` names it, and `add-hook` takes it. Cancel drops the left dialog and the document's change; the
  reserved number stays used.

### 3.7 What a ticket keeps of the record

[43] and [100] need a ticket to know which version it went through. The Ticket phase runs before the commit: Spec or
Ticket, the hooks after the spec or ticket step, and the approval after them all pass before the ticket is committed
[35], [50]. So a ticket records the version it **started** under, not the one it was committed under.

- The record: the key `pipelineVersion` of the ticket file's frontmatter (`<data>/tickets/<id>-<slug>.md`,
  `apps/forge/src/domain/tracker-model/@types/Ticket.ts:28`), the number of the applied version when the ticket is
  filed, written once and never rewritten. A ticket filed while no readable version is applied records `null`. It is
  required: a ticket file without it is of an earlier format and is refused with `OLDER_FORMAT_ADVICE`
  (`apps/forge/src/adapters/tickets/TicketFileProblemWording.ts`), as [46] has it.
  The ticket file has no format version of its own; its unknown or missing values are what tell an older one today.
  When [140] moves a ticket's state into the board store, the key moves with it.
- Its writer and ingestion: `TicketFileWriter.ts` and `TicketFileIngestion.ts` in `apps/forge/src/adapters/tickets/`,
  with `TicketFileProblemWording.ts` and `FrozenTicketProblems.json`. No package of stage 1 names them; this note gives
  them to 1.D, which builds what a ticket in flight keeps [43] (handoff 7, 1.D's "Done when").
- Read from that version for the ticket's whole life: its route, its Ticket phase's steps and their switches, and
  `ticketArtifactStorage`. The storage is so fixed from the ticket's first delivery to its end: a ticket finishes in
  the storage it started in, and new tickets use the new one [100]. One exception, for the storage only: a ticket
  whose `pipelineVersion` is `null` started its record in Files, a board's storage before any version [163] (D14), so
  it stays in Files; so does one whose number names no version file, since Files is the only storage installed in
  this run [163] (D14d) and so the only one a removed version can have named. 2.D's lookup is that (2.A section 3).
- **A `pipelineVersion` that names no version file** reads as the lowest version that exists, and so does `null`. Both
  come only before a first setup or across a setup again over an unreadable pipeline (section 2), the only removal of
  version files: the lowest version is then the setup's, the first one the ticket can run under. This is what a ticket
  in flight does today when the pipeline is set up again: it goes on under the new pipeline [47]. A verdict, never a
  throw (section 9.3). Since a number is never reused, no number a ticket names ever holds a definition it was not
  filed under.
- [43] says a route change "applies to tickets committed afterwards". A ticket that started before the switch and is
  committed after it keeps the route it started on: Question 3's recommendation, built until User answers.
- **The rows after the Ticket phase name files of a route** (the ticket's own document [163] (D20), [126]; `plan.md`
  on "Spec, then plan"). So a ticket on a route the applied version does not have reads the file lists of every step
  after its Ticket phase (`context`, `mustSignOff`, `alsoSee`) from its own `pipelineVersion`, whose lists were
  checked against its route; a ticket on the applied version's route reads them from the applied version. A hook's
  lists come from the version the ticket entered its hook point with (next bullet), which may be of the other route:
  there a reader reads nothing from an entry that nothing on the ticket's own route delivered, and a sign-off does not
  ask for it, as Question 1's option b has it. Both hold until User answers Question 3.
- The version a ticket entered each hook point with is 3.A's to record; its hooks are read from that version.
  Everything else (gates, models, bounds) is read from the applied version when a job starts, as today.
- Every version stays readable while a ticket names it, which section 2's write-once files give; only a setup again
  over an unreadable pipeline removes versions, and the bullet on a `pipelineVersion` that names no version file
  covers the tickets that named them.

## 4. Which stage first runs each part

The format is designed whole here; each part enters the type, the validation and the draft in the package that runs it
(handoff 7: "a dialog offers no setting that nothing runs yet"). The owner of a hot file in a stage (handoff 7's owner
table) writes it: `Pipeline.ts` with its validation is 1.B's, 2.D's, 4.A's, 5.A's and 6.B's in stages 1, 2, 4, 5 and 6;
the draft's edit files are 1.D's, 2.D's, 4.A's, 5.A's and 6.D's. A package that runs a part but owns neither hands its
lines to that owner; "from X" names it.

| Part | Added by (the type; the draft's edit) | Run by | Until then |
| --- | --- | --- | --- |
| Version records, `appliedBy`, `application`, `appliedThrough`, `rolledBackTo`, `identifiersIssued`; the draft record, its `changes` and `definitionFormatVersion`; board settings | 1.B; 1.D | 1.C (store), 1.D (moves) | Today's one `pipeline.json` |
| `route`; the steps' `name`; `ReviewPhase.enabled`; `codeApprover`; the three switchable approvals' `enabled`; agent steps' `model` and `effort`; gates, their placement, prepare steps; `ReReviewStep.thresholdLines`; `reReviewAfterConflictThresholdLines` | 1.B; 1.D | 1.E | Today's `ticketWriting`, `review`, `approvals`, `agents`, `gates`, `phases`, `prepare`, `airlock`. The re-review threshold runs today, so stage 1 runs it; 6.B only moves it into the Re-review dialog |
| A ticket's `pipelineVersion` (section 3.7) | 1.D (the ticket file) | 1.D, 1.E | A ticket reads the applied pipeline |
| `GateStep.enabled`, `runMergeGates`, `whenAGateFails` | 6.B from 6.C; 6.D from 6.C | 6.C | Every gate step runs; a red returns the work at most `RED_HANDOFF_RESUMES_BEFORE_PARKING` (2) |
| `DeliversEntry` on agent steps and hooks; `ticketArtifactStorage` | 2.D; 2.D, `set-ticket-artifact-storage` from 2.G | 2.D, 2.E | Nothing is an artifact; storage is Files |
| `boardDocumentChanges` | 2.D from 2.C (the constitution's path); 6.D (edits in the draft) | 2.C, 6.D | The setup record's constitution draft |
| `leftDialogs` | the draft's edit-file owner of the stage whose screen first leads from a dialog to another: 4.A for "Write" in "Add a hook" if 4.G draws it, else 6.D | Gaia's dialogs (4.G, 6.F) | No dialog leads to another |
| `hookPoints` and every `Hook` field but a sign-off hook's lists | 4.A | 4.B to 4.D | Every hook point empty |
| `ApprovalStep.mustSignOff`, `alsoSee`, `showMe`; `SignOffHook`; the `the-code` entry; `askedAgainAfterMergeThresholdLines`; `kept-by-forge` entries | 5.A | 5.B | An approval asks for the whole document as today |
| `context`, `boundTurns`, `turnsUntilFirstDelivery`, `howThePlanIsMade`, `readsTheCode` | 6.B; 6.D from 6.B | 6.B | Today's fixed readings (`DEFAULT_DOCUMENTS_OF_ROLE` without `if-person-approved` once 5.D removes it) and today's call budgets |

## 5. Defaults

### 5.1 A new board [42]

What a board reads before any version is applied, and the base a setup's draft starts from. It is today's pipeline:
the plan off, the approval of the ticket on, the approval of the code off, no hook [42]. With it, forge behaves as the
frozen table of 0.C holds [47], [163] (B8).

| Field | Default | Source |
| --- | --- | --- |
| `route` | `single-ticket` | [42], today's `DEFAULT_TICKET_WRITING_ROUTE` |
| `ticketApproval.enabled`, `specApproval.enabled`, `planApproval.enabled` | on | [42]; today's `DEFAULT_APPROVALS` |
| `reviewPhase.enabled` | off | today's `minimalPipelineOf` (no `review`); setup proposes it (8.B) |
| `codeApprover` | `airlock-only` | [42] |
| `buildGates.enabled`, `reviewGates.enabled`, `runMergeGates` | on, nothing placed | today: no gates |
| `whenAGateFails` of every gate step | returns the work, at most 2 | [145] |
| Step names | Spec, Approve the spec, Plan, Approve the plan and test criteria, Ticket, Approve the ticket, Builder, Build gates, Review gates, Reviewer, Re-review, Approve the code, Airlock merge | spec: "Edit mode" |
| Models and efforts of the agent steps | forge's launch defaults of today (`apps/forge/src/services/hephaestus/LaunchSettings.ts`) | behaviour unchanged (1.E) |
| `builder.boundTurns`; `reviewer.boundTurns`, `reReview.boundTurns`; `spec`, `ticket`, `plan` `turnsUntilFirstDelivery` | 150; 75, 75; 75 | [148], [170] |
| `reReview.thresholdLines`, `reReviewAfterConflictThresholdLines`, `askedAgainAfterMergeThresholdLines` | 750 each | spec: "Gate steps" ("Both thresholds start at 750 lines"); [163] (B16a) |
| `howThePlanIsMade` | `in-a-conversation-with-you` | [39] gives the choice; spec: "Agent steps" draws the second ("Drawn: the second") |
| `hookPoints` | every list empty | [42] |
| `gates`, `prepareSteps` | empty | today |
| `ticketArtifactStorage` | `files` | [72], [163] (D14) |

### 5.2 The rows' lists in the pipeline forge proposes

These are configuration, not rules [124] to [126]; a board changes them. The drawn names are forge's defaults [163]
(D14a). They hold in the default of 5.1 and in what setup proposes (8.B).

| Row | Context, or a list | Delivers |
| --- | --- | --- |
| Spec | `constitution` | `spec.md`, exactly one [140] |
| Ticket | `constitution` | `ticket.md`, exactly one [140] |
| Plan | `spec.md`, `constitution` | `plan.md`, exactly one |
| Approve the spec / the ticket / the plan and test criteria | must sign off `spec.md` / `ticket.md` / `plan.md` (and `test-criteria.md` where a hook delivers it) | none |
| Builder | the ticket's own document (`ticket.md`, or `spec.md` on "Spec, then plan") [163] (D20), `plan.md` on "Spec, then plan" [20], `constitution` | empty [124] |
| Reviewer, Re-review | as the builder, `test-criteria.md` where delivered, and the code; nothing the builder or an earlier reviewer delivered [125] | empty [124] |
| Approve the code | the fixed rows; also see the ticket's own document [126] | none |

### 5.3 A new row of a board's own

| What | Default | Source |
| --- | --- | --- |
| A new agent hook | model Sonnet, effort Medium, no instructions yet, empty Context, `codeAccess: 'none'`, empty Delivers, no network, 20 turns, never blocks | spec: "The fields of a step's and a hook's dialog"; [148] |
| A new script hook | the same where it applies, 1 minute, no secrets | [105] |
| A count when "Returns the work" is picked | 2 | [54] |
| A new hook done by you | both lists empty, `showMe: 'what-changed-since-signed-off'` | spec: "Hooks" (PD25) |
| A new gate, a new prepare step | every field empty, no network; a gate made from a gate step is placed at the end of that step | spec: "Edit gate and New gate", "Add a gate" |

## 6. Stage 1: today's fields in the new record

So 1.E can read the new record with behaviour unchanged [47].

| Today (`Pipeline.ts`) | Becomes | Notes |
| --- | --- | --- |
| `version: 5` | `formatVersion: 6` on each version | An older `pipeline.json` is refused [46] |
| `prepare` | `prepareSteps`, each with an id | `in` becomes `folder` |
| `gates` | `gates`, each with an id | `run`, `fix`, `in`, `writes`, `network` renamed; `network` a `NetworkReach` |
| `phases.build`, `.review`, `.merge` | `buildGates.placedGateIds`, `reviewGates.placedGateIds`, `airlockMerge.placedGateIds` | by id, not name |
| `review` present / absent; `review.name` | `reviewPhase.enabled`; `reviewer.name` | |
| `review.reReview.thresholdLines` | `reReview.thresholdLines` | always present; at least 1, not 50 [96] |
| `airlock.reReview.thresholdLines` | `reReviewAfterConflictThresholdLines` | always present |
| `reReview` absent (no re-review) | none: Re-review and "Re-review after a conflict" have no switch (spec: "Edit mode", "Gate steps") | a fix over 750 lines is now re-reviewed; the frozen table of 0.C changes far fewer lines, so it still holds |
| `approvals.tickets`, `.spec`, `.plan` | `ticketApproval.enabled`, `specApproval.enabled`, `planApproval.enabled` | |
| `approvals.merge` | `codeApprover` | |
| `ticketWriting` | `route` | `one-ticket` → `single-ticket` |
| `agents.specAgent`, `.planAgent`, `.builder`, `.reviewer`, `.reReviewer` model and effort | the step's `model`, `effort` | |
| `agents.conflictReReviewer` | the Re-review step's | [142] |
| `agents.productOwner`, `.pipelineAgent`, `.assistant` | none: forge's fixed model and effort (`HephaestusLimits.ts:56`) | Question 6's recommendation, built until User answers: [86] configures an agent where its step or hook is, and [142] keeps these three off the pipeline page |
| `agents.*.instructions` | none: one document per agent, read by 6.A | until 6.A, `InstructionFiles.ts` reads the default lists of `PipelineDefaults.ts` |
| `agents.*.documents` | none: Context (6.B) | until 6.B, the fixed readings |
| `constitution.path` | none: `CONSTITUTION.md` until 2.C, then `forge/constitution.md` [75] | |
| `billing`, `agent`, `tools`, `assistant`, `reach` | the board settings record | choice 6 |
| `entities`, `tracks` | none | 0.E takes them out [139] |
| The type `PipelineAgentRole` | `StepKey` for the pipeline's agents; a job's role stays `JobRole` of `@types/Job.ts` | |

## 7. The screens mapped to the record

Every row and field of spec: "Edit mode" and "Dialogs". "Derived" means read from the record, never stored.

### 7.1 Edit mode

| Spec | Record |
| --- | --- |
| Head: tag "Draft · from version 3" | `PipelineDraftRecord.baseVersionNumber` |
| Ticket: "How a ticket starts" | `ticketPhase.route` |
| Build: no control | none |
| Review: "Run the review phase" | `reviewPhase.enabled`; "1 hook kept" derived from `hookPoints['after-the-review']` |
| Merge: "Who approves the merge" | `mergePhase.codeApprover` |
| Spec | `ticketPhase.spec` |
| [after the spec], [after the ticket step] | `hookPoints['after-the-spec-or-ticket-step']` |
| Approve the spec, its switch | `ticketPhase.specApproval`, `.enabled` |
| Plan | `ticketPhase.plan` |
| [after the plan]; its dormant row on Single ticket | `hookPoints['after-the-plan']`; dormancy derived from `route` |
| Approve the plan and test criteria, its switch | `ticketPhase.planApproval`, `.enabled` |
| Ticket | `ticketPhase.ticket` |
| Approve the ticket, its switch | `ticketPhase.ticketApproval`, `.enabled` |
| [after the ticket] | `hookPoints['after-the-ticket']` |
| Builder | `buildPhase.builder` |
| Merge main into the tree (Build and Review) | none: fixed rows (`FixedRowKey`) |
| Builder fixes the merge | none: the builder's session (`FixedRowKey`) |
| Build gates, "Run build gates" | `buildPhase.buildGates`, `.enabled` |
| [after the build] | `hookPoints['after-the-build']` |
| Review gates, "Run review gates" | `reviewPhase.reviewGates`, `.enabled` |
| Reviewer | `reviewPhase.reviewer` |
| Re-review, its tag "If a fix is over 750 lines" | `reviewPhase.reReview`, `.thresholdLines` |
| [after the review] | `hookPoints['after-the-review']` |
| Approve the code | `mergePhase.codeApproval` |
| [after Approve the code] | `hookPoints['after-approve-the-code']` |
| Airlock merge | `mergePhase.airlockMerge` |
| Done on main | none (`FixedRowKey`) |
| [after the merge] | `hookPoints['after-the-merge']` |
| A hook's row: drag handle, icon, name, tag | `Hook.hookId`, `.workDoneBy`, `.name`, `.whenItSaysNo` |
| A step's icon | derived from the `StepKey` [91] |
| "Off" and the switch | the step's `enabled` |
| "Show the kept hook" | derived: a hook point dormant by `route`, `reviewPhase.enabled` or `codeApprover`. A step's switch makes dormant "the hook point that follows only that step" (spec: "Edit mode", "A step's switch"), and no switchable step is alone before a hook point: Approve the spec, the plan and the ticket share theirs with Plan or the whole Ticket phase, the build's gates with Builder, the review's with Reviewer and Re-review, and the merge's gates with Airlock merge, which is never off. PE4 draws Build gates off with "Add a hook after the build" live. 1.B's one util of section 9.1 derives dormancy from the same order, so 3.A and Gaia read one rule |
| "Add a hook", "Move <hook>", "Remove hook" | edits `add-hook`, `move-hook`, `remove-hook` (section 8) |
| "More for this pipeline", "Earlier versions" | the version files: `versionNumber`, `appliedAt`, `application` |
| Footer note "Version 3 · applied 10:30 by you · a draft with 4 changes" | the applied version's `versionNumber`, `appliedAt`, `appliedBy`; `PipelineDraftRecord.changes.length`, which is 0 whenever the draft does not differ (section 3.6) |
| "Discard 4 changes?" | `changes.length` |
| "Update pipeline", "Discard changes", "Nothing changed yet" | whether the draft differs (section 3.6), the one rule both buttons and the count read |
| "Roll back to version 2? It is applied as version 4." | the next `versionNumber`, `rolledBackTo: 2` |
| Artifacts, Board artifacts, Gates panels | derived from the definition (and gate runs, which are not the record) |
| "Stored in: Files", "Change" | `ticketArtifactStorage.adapterId` |

### 7.2 Dialogs

| Spec field | Where | Record |
| --- | --- | --- |
| The step's switch at the top | optional steps | the step's `enabled`; Airlock merge's `runMergeGates`; Approve the code has none (`codeApprover`) |
| "Name" | every one | `name` |
| "Work done by" | step: text; hook: radio cards | step: derived from `StepKey`; hook: `workDoneBy` |
| "Model", "Effort" | agent | `model`, `effort` |
| "Instructions", its source and link | agent | not stored: the step's `StepKey` (or `CopyableAgentStep`) or the `HookId` names the document; "Copy and change", "Back to forge's default", "Write" are `BoardDocumentChange`s |
| "Context", "Add context" | agent | `context` |
| "Command" | script | `ScriptHook.command` |
| "Reads", "Choose an artifact" | script | `ScriptHook.reads` |
| "A snapshot of the code" | hooks, Reviewer, Re-review | hooks: `codeAccess !== 'none'`; Reviewer, Re-review: `readsTheCode` (Question 2) |
| "May change the code" | agent hooks after the build and after the review | `codeAccess: 'worktree'` |
| "Delivers", "Add an artifact", Expects, "at most" | agent, script | `delivers[]`, `fileName`, `expects.kind`, `expects.atMost` |
| "The instructions also name …", "… do not name …" | Delivers | derived from the instructions document [87] (6.A) |
| "Reaches the network", "Domains it reaches" | hooks, gates, prepare steps | `network` |
| "Bound" in turns / minutes | agent, script | `boundTurns` or `turnsUntilFirstDelivery`; `boundMinutes` |
| "Secrets" | script | `ScriptHook.secrets` |
| "When it says no", "At most N times" | agent and script hooks | `whenItSaysNo` |
| "Remove hook" | a hook that exists | edit `remove-hook` |
| "How the plan is made" | Plan only [163] (C1) | `PlanAgentStep.howThePlanIsMade` |
| "Runs when … lines" | Re-review | `ReReviewStep.thresholdLines` |
| Gate list, "Move <gate>", "Remove <gate> from this step", "Add a gate", "Not in this step" | gate steps | `placedGateIds`; "Not in this step" derived from `gates` |
| "Typical time here:" | gate steps | not the record (gate runs) |
| "When a gate fails", "At most N times" | gate steps | `whenAGateFails` |
| "Re-review after a conflict" and "Review is off for this board" | Airlock merge | `reReviewAfterConflictThresholdLines`; disabled from `reviewPhase.enabled` [121] |
| "You must sign off", fixed "The code of the ticket" | approvals, hooks done by you | `mustSignOff`; Approve the code's fixed row is not stored; in a hook done by you the code is an entry, `the-code` [51] |
| "You also see", fixed "Notes of earlier reviews" | approvals, hooks done by you | `alsoSee`; the fixed row is not stored |
| "Show me" | approvals, hooks done by you | `showMe` |
| "Asked again after the merge" | Approve the code | `askedAgainAfterMergeThresholdLines` |
| "A second person reviews when the code was changed at approval" | Approve the code | not stored, not built [128] |
| Gate: "Name", "Folder", "Command", "Fix command", network, "Writes outside the worktree", "Defined by" | Edit gate, New gate | `GateDefinition.name`, `folder`, `command`, `fixCommand`, `network`, `writesOutsideWorktree`, `definedBy` |
| Gate: "Runs in", "Change in Airlock merge", "Not placed yet" | Edit gate | derived from the gate steps' `placedGateIds` |
| "Remove gate", "Also takes it out of Merge" | Edit gate | edit `remove-gate` |
| Prepare step: "Name", "Folder", "Command", network, "Remove prepare step" | Edit / Add a prepare step | `PrepareStep.name`, `folder`, `command`, `network`; edit `remove-prepare-step` |
| "Stored in", "In use", the confirm on a board with tickets | storage dialog | `ticketArtifactStorage.adapterId`; the installed list is the machine's (2.B), not the record |

## 8. List (c): the kinds of edit of the draft

Each kind has a closed shape, mapped by `apps/forge/src/adapters/pipeline-setup/SetupPayloadSchemas.ts` (or the file
1.D gives the draft's payloads) and relayed by the `pipeline` verbs and the contract's command. A command carries one
or more edits and counts as one change [109]: Gaia's dialog Save sends one edit, and a `gate` verb may send several
for its one action. Undo of one edit goes [163] (D11a). Forge refuses an edit whose `revision` is not the draft's.

"Added by" names the owner of the draft's edit files in that stage (section 4), and "from X" the package whose lines
it takes.

| Kind | Carries | One change is | Added by |
| --- | --- | --- | --- |
| `set-ticket-route` | `route` | the switch | 1.D |
| `set-review-phase` | `enabled` | the switch | 1.D |
| `set-code-approver` | `codeApprover` | the switch | 1.D |
| `set-step-switch` | `stepKey` of a switchable approval or gate step, `enabled` (Airlock merge: `runMergeGates`) | the switch | 1.D for approvals; 6.D from 6.C for gate steps |
| `save-agent-step` | `stepKey` of an agent step, and every field of its dialog: `name`, `model`, `effort`, and on Re-review `thresholdLines`; from 2.D `delivers`; from 6.B `context`, the bound, `howThePlanIsMade`, `readsTheCode` | a saved dialog | 1.D; 2.D; 6.D from 6.B |
| `save-gate-step` | `stepKey` of a gate step, `name`, `placedGateIds`; Airlock merge also `reReviewAfterConflictThresholdLines`; from 6.C `whenAGateFails` | a saved dialog | 1.D; 6.D from 6.C |
| `save-approval-step` | `stepKey` of an approval, `name`; from 5.A `mustSignOff`, `alsoSee`, `showMe`, and on Approve the code `askedAgainAfterMergeThresholdLines` | a saved dialog | 1.D; 5.A |
| `add-hook` | `hookPoint`, the `Hook` without `hookId`, or with the `reservedHookId` of its left dialog (section 3.6); forge issues an id where none is reserved and appends the hook at the end | "Add hook" | 4.A |
| `save-hook` | `hookId`, the whole `Hook` (`workDoneBy` may change) | a saved dialog | 4.A |
| `remove-hook` | `hookId` | the action | 4.A |
| `move-hook` | `hookId`, `toHookPoint` (placed at the end of its hooks, spec: "Moving a hook"); refused at a hook point where the hook may not land (section 9.2) | the action | 4.A |
| `define-gate` | the dialog's fields of a `GateDefinition` (all but `gateId` and `forgeOnly`); `placeInGateStep: StepKey | null`; `forgeOnly?`, sent only by `gate add --forge-only`, absent is false | "Add gate" | 1.D |
| `save-gate` | `gateId`, the dialog's fields; `forgeOnly?`, sent only by `gate add`, absent keeps the stored value, so a dialog's Save never clears it | a saved dialog | 1.D |
| `remove-gate` | `gateId`; its placements go with it | the action | 1.D |
| `add-prepare-step` | a `PrepareStep` without id, appended | "Add prepare step" | 1.D |
| `save-prepare-step` | `prepareStepId`, the whole `PrepareStep` | a saved dialog | 1.D |
| `remove-prepare-step` | `prepareStepId` | the action | 1.D |
| `order-prepare-steps` | every `PrepareStepId` in order | the verb | 1.D, for the `gate` verbs only (today's `prepare-order`); no screen offers it |
| `set-ticket-artifact-storage` | `adapterId` | the storage dialog's Save or "Store in …" | 2.D from 2.G |
| `copy-instructions` | `CopyableAgentStep` | "Copy and change" | 6.D |
| `return-instructions-to-default` | `CopyableAgentStep` | "Back to forge's default" | 6.D |
| `write-board-document` | the document (constitution, a copy, a hook's own instructions by `HookId` or reserved `HookId`), `markdown`, written by User or by the pipeline agent beside the editor [112], [163] (D11c) | the first save of that document, by either; later saves of it change no count | 2.D from 2.C (constitution path); 6.D |

Writing or dropping a left dialog (`leftDialogs`, section 3.6) is no edit and no change: the package that adds
`leftDialogs` (section 4) adds the two commands that keep and drop one. `DraftEdit` is one edit of this table.

**The `gate` verbs as edits** [144]. A verb names a gate or a prepare step by its name, as today. The name resolves to
the one gate (or prepare step) of that name; none is today's `unknown-gate`; more than one, which [103] now allows, is
refused with a new code `names-more-than-one-gate` (or `-prepare-step`) at exit 1, nothing written, and the verb's
`--json` names the ids. Each verb is one command, so one change [109], and applies the draft as the next version.

| Verb (`apps/forge/docs/cli.md:1047-1058`) | Its edits |
| --- | --- |
| `gate add <name> … -- <command>` | No gate of that name: `define-gate`, placed at the end of every gate step, or of the steps `--phases` names (build: Build gates, review: Review gates, merge: Airlock merge). One gate: `save-gate` with its new fields, and with `--phases` a `save-gate-step` per step it joins (placed last) or leaves; it keeps its place where it stays. `--forge-only` sets `forgeOnly` |
| `gate prepare <name> … -- <command>` | No step of that name: `add-prepare-step`; one: `save-prepare-step` |
| `gate order build\|review\|merge <name>…` | One `save-gate-step` of that step, `placedGateIds` in the new order; today's `phase-order-not-a-reorder` stays |
| `gate remove <name>` | `remove-gate` |
| `gate none` | `remove-gate` of every gate; on a board with no version, the default definition applied as version 1 (section 2) |
| `gate approval tickets\|spec\|plan on\|off` | `set-step-switch` of Approve the ticket, the spec or the plan |
| `gate approval merge on\|off` | `set-code-approver` |
| `gate assistant`, `gate reach`, `gate agent`, `gate tools` | No edit: they write the board settings (choice 6) |

The log keeps every kind it has: `pipeline-gate-added`, `pipeline-gate-removed`, `pipeline-gates-ordered`,
`pipeline-gates-none`, `pipeline-prepare-step-set` and `pipeline-approval-set` are still written by their verbs with
their fields as they are, gates named by name (`apps/forge/src/domain/tracker-model/constants/LogRecordSchema.ts:316-323`);
the update record of the new version is added beside them [47]. Gate profile runs are kept by the gate's name, its
phase and its hash, and name the setup whose draft the gate came from (`GateProfile.ts:37-50`). With names that may
repeat, a run is kept by `gateId` instead of the name, and `setupId` gives way to `fromDraft: boolean`, since the draft
is no longer the setup record's. 1.C makes that change with `GateProfile.ts` and `GateProfilesFile.ts`, a new format
version of `gate-profiles.json`. The log's `gate-profile-requested` and `-stopped` keep `gateName` and `setupId`
(`LogRecordSchema.ts:260`, `:269`): `setupId` is the setup's id while a setup's draft is open, null otherwise.

The draft's moves that are no edit: open (no change), discard (drops the draft and its count), update, rollback, and a
check of edits that stores nothing, which a dialog calls on each change of a refused field (spec: "The dialog"), as
`PipelineSetupDraftEdits.draftAfterEdits` does today
(`apps/forge/src/domain/tracker-model/PipelineSetupDraftEdits.ts:36`).

Why one document is one change: [109] counts saved dialogs and direct actions, and the editor's "Draft saved" is
neither; counting each save would make "Discard 4 changes?" read a number nobody chose.

What leaves the draft: today's edits of `role:productOwner`, `role:pipelineAgent`, `role:assistant`, `tools`,
`constitution` (the path), every `entity:` and `track:` field, and the setup record's Undo and batch Undo.

## 9. List (b): the refusals

Codes are proposals for 1.B to settle. "Shows" says where the person sees it [96]. Every refusal of a stored pipeline is
checked by `apps/forge/src/adapters/pipeline/PipelineFile.ts`, worded by `PipelineProblemWording.ts` and frozen in
`FrozenPipelineProblems.json`; an edit's refusal is the Board's (`BoardRefusal`). "Earlier rows" are the rows before
the reader in the run order of section 9.1, on the ticket's route.

### 9.1 The run order, which "earlier" reads

Spec, then plan: Spec; after the spec; Approve the spec; Plan; after the plan; Approve the plan and test criteria;
after the ticket; Builder; Merge main into the tree; Builder fixes the merge; Build gates; after the build; Merge main
into the tree; Review gates; Reviewer; Re-review; after the review; Approve the code; after Approve the code; Airlock
merge; Done on main; after the merge. Single ticket: Ticket; after the ticket step; Approve the ticket; then from
"after the ticket" on, the same. Within a hook point, hooks run in their list's order [25]. 1.B gives one util for it.

### 9.2 Refusals of handoff 3.13

| Refusal | Fields read | Shows | Built by |
| --- | --- | --- | --- |
| A reader of something no earlier row delivers (`reads-what-nothing-earlier-delivers`). Allowed: `meta.json` in a hook's list [131]; the notes in a hook after Approve the code or after the merge [137]; the fixed row of Approve the code [128]; `the-code` in a hook done by you after the build [51]. Refused: `meta.json` or the notes in a step or approval; the notes in a hook before Approve the code; `the-code` in an approval step, or in a hook done by you before the build | the reader's `context`, `reads`, `mustSignOff`, `alsoSee` (each `delivered-file`'s `fileName`, each `kept-by-forge`, each `the-code`); its `codeAccess` or `readsTheCode` against the first row that delivers the code (Builder); every earlier row's `delivers[].fileName`; `route`; the switches (`enabled`, `codeApprover`), per Question 1 | "Update pipeline", at the reader's row. A reader of the code before Builder also has no drop line at those hook points, and a `move-hook` there is refused (spec: "Moving a hook", PE10) | 4.A for hooks, 5.A for approvals, `the-code` and the two `kept-by-forge` entries, 6.B for steps' Context |
| A hook with a secret that reads code (`secret-beside-code`) | `ScriptHook.secrets`, `ScriptHook.codeAccess` | "Update pipeline"; the dialog disables Secrets | 4.A |
| A blocking hook after the merge (`blocks-after-the-merge`) | the hook point, `whenItSaysNo.kind` | The dialog disables the choices; no drop line after the merge for a blocking hook, and a `move-hook` there is refused (spec: "Moving a hook": "it returns the work, so not after the merge"); "Update pipeline" for a stored file | 4.A |
| A hook that returns the work and reads nothing its phase delivered; the code counts as delivered by every row that may change it (D15) (`returns-what-its-phase-cannot-change`) | `whenItSaysNo.kind`; the hook's `context` or `reads` and `codeAccess`; the `delivers` of the rows of the hook point's phase before it; the rows that may change the code (Builder, Reviewer, Re-review, Approve the code, a hook with `codeAccess: 'worktree'`) | "Update pipeline" | 4.A |
| "Returns the work" after the ticket (`returns-the-work-after-the-ticket`) [167] | the hook point, `whenItSaysNo.kind` | The dialog; no drop line after the ticket for such a hook, and a `move-hook` there is refused | 4.A |
| "May change the code" at another hook point than after the build or after the review (`changes-code-at-this-hook-point`) [116], [163] | the hook point, `AgentHook.codeAccess` | The dialog offers it nowhere else; no drop line elsewhere for such a hook, and a `move-hook` there is refused | 4.A |
| A move that places a hook after a sign-off of what it delivers (`moved-after-its-sign-off`) [57] | the moved hook's `delivers[].fileName`; `toHookPoint`; every approval step's and sign-off hook's `mustSignOff` at or before it | In place on the drop [104] | 4.A builds the move and the check; the lists it reads come with 5.A, which adds its cases. `move-hook` runs this check and the four hook-point checks above |
| A Delivers entry whose name another row already delivers (`delivered-by-another-row`) [96], [66]: the same entry, or a name without `*` that another row's entry matches. "`spec.md` is already delivered by Spec." (spec: "Refusals: in a dialog", PD6) | the edited entry's `fileName`; every other row's `delivers[].fileName` | The dialog, under the entry | 2.D; 5.A holds the two names of forge again |
| Two rows whose Delivers could deliver a common file name, `meta.json` and `code-approval-notes-<N>.md` counting as forge's (`delivered-by-two-rows`), with an example name both match [156]: the pairs the dialog cannot refuse alone, two entries with `*` | every row's `delivers[].fileName`, matched as names with `*` | "Update pipeline", at the later row | 2.D; 5.A holds the two names again |
| An entry an earlier entry of the same list fully covers (`entry-never-matches`) [155] | one row's `delivers[]` in order | The dialog | 2.D |
| An empty name or command (`has-no-name`, `has-no-command`) | `name` of a step, hook, gate, prepare step; `command` of a gate, prepare step, script hook | The dialog | 1.B (steps, gates, prepare steps), 4.A (hooks) |
| A bound, a count, a threshold or an "at most" under 1 (`under-one`) | `reReview.thresholdLines`, `reReviewAfterConflictThresholdLines` | The dialog | 1.B. A correction of handoff 7's 1.B, whose "Not in this package" leaves out counts and bounds: both thresholds exist and run in stage 1 (`Pipeline.ts:85`), so their refusal moves from today's step of lines (`PipelineFile.ts:293`) to 1 [96] there |
| the same | `delivers[].expects.atMost` | The dialog | 2.D |
| the same | a hook's `boundTurns`, `boundMinutes`, `whenItSaysNo.atMostTimes` | The dialog | 4.A |
| the same | `askedAgainAfterMergeThresholdLines` | The dialog | 5.A |
| the same | a step's `boundTurns`, `turnsUntilFirstDelivery` | The dialog | 6.B |
| the same | `whenAGateFails.atMostTimes` | The dialog | 6.B from 6.C (`PipelineFile.ts` is 6.B's in stage 6) |
| Removing a Delivers entry a later row uses or an approval names (`delivery-still-read`) [96] | the entries the edit drops from `delivers`; every later row's `context`, `reads`, `mustSignOff`, `alsoSee` | The dialog, under the row | 4.A (hook readers), 5.A (approvals), 6.D from 6.B (step readers); the check lives in 2.D's edit of Delivers |
| An approval without a file to sign off (`nothing-to-sign-off`) [102]; Approve the code's fixed row counts | `mustSignOff` of an approval or a sign-off hook | The dialog | 5.A |
| The network on without a domain (`reaches-no-domain`) [107] | `network.kind`, `network.domains` | The dialog | 1.B (gates, prepare steps), 4.A (hooks). For gates and prepare steps a correction of handoff 7's 1.B, which leaves the network out: today's gates carry `network` (`Pipeline.ts:29`), so stage 1 refuses it there |
| A landing that changes a path under `forge/` [76] | the landing's changed paths; not the record | The landing | 2.C |
| A second deliverer of a ticket's file name at hand-over [66] | the hand-over's files, the ticket's delivered files; `delivers` of the row | The hand-over's answer | 2.D, 2.E |

Every check of this table that matches or compares file names (`delivered-by-another-row`, `delivered-by-two-rows`,
`entry-never-matches`, the second deliverer at hand-over) treats two names that differ only in letter case as one name
(2.A section 4.2).

### 9.3 Refusals the decisions and the format imply

| Refusal | Fields read | Shows | Built by |
| --- | --- | --- | --- |
| A stored file of a lower format (`older`) [46]: a version, the draft (also by its `definitionFormatVersion`), the board settings, a ticket file without `pipelineVersion`. A higher one is malformed (`newer-format`); so is an unknown key | `formatVersion`, `definitionFormatVersion`; any key | `status` and every command; the older-pipeline wording, and for a ticket `OLDER_FORMAT_ADVICE` | 1.C (store), 1.B (the keys of the definition), 1.D (the ticket file) |
| A malformed version file, applied or named by a ticket | the file | `checks-not-set`, a verdict, never a throw; the way out is a setup again over it (section 2) | 1.C |
| "Apply pipeline" while a readable version is applied (`pipeline-moved`, exists) | the version files | Apply (spec: "Apply", SU6c's failure style) | 1.D, 8.C |
| A ticket's `pipelineVersion` that names no version file, or `null` | the ticket's `pipelineVersion`; the version files' numbers | No refusal: a verdict that reads the lowest version that exists (section 3.7), never a throw | 1.D |
| A `pipeline.json` left from today's format, or with `entities` or `tracks` [139] | the file's presence | as older | 1.C (0.E for entities first) |
| A placement that names no gate (`names-no-gate`), or a gate twice in one step | `placedGateIds`, `gates[].gateId` | "Update pipeline" | 1.B |
| Two gates, prepare steps or hooks with one id | the ids | stored file | 1.B; 4.A for hooks |
| A gate's or prepare step's folder outside the project (`not-a-folder-inside-the-repository`) | `folder` | The dialog | 1.B (exists) |
| A folder a gate writes that is not absolute or under `~/` (`holds-a-relative-folder`) | `writesOutsideWorktree` | The dialog | 1.B (exists) |
| A Delivers file name with `/` or another character not allowed | `delivers[].fileName` | The dialog | 2.D |
| The ticket's own document not one file (`own-document-not-exactly-one`): the first Delivers entry of Spec or Ticket missing, not "Exactly one", or holding `*` [140] (2.A section 8) | `ticketPhase.spec.delivers[0]`, `ticketPhase.ticket.delivers[0]` | The dialog (PD17, PD18); "Update pipeline" for a stored file | 2.D |
| A file in both lists of one approval [102] | `mustSignOff`, `alsoSee` | stored file; the dialog moves it instead | 5.A |
| The constitution in "You must sign off" [153] | `mustSignOff` | The dialog does not offer it | 5.A |
| A storage that is not installed on this machine | `ticketArtifactStorage.adapterId`; the machine's installed list | "Update pipeline"; at Apply, spec: "Apply" | 2.D (check), 2.B (installed list), 8.C (Apply) |
| An edit of a stale draft (`pipeline-draft-stale`, exists) | the edit's `revision`, the draft's `revision` | The dialog's Save | 1.D |
| An update with nothing changed, or of a draft whose base is not the applied version | `baseVersionNumber`, `definition`, `boardDocumentChanges` | "Update pipeline" | 1.D |
| A rollback to a version that does not exist or is the applied one | the version files | "Roll back" | 1.D |
| An edit of a row that does not exist (an unknown `hookId`, `gateId`, `prepareStepId`, or a `stepKey` of the wrong kind for the edit) | the ids | The command | 1.D; 4.A for hooks |
| A copy of instructions of an agent outside the six [142] | `CopyableAgentStep` | The command | 6.D |
| A `gate` verb that names a gate or prepare step whose name more than one holds (`names-more-than-one-gate`, `names-more-than-one-prepare-step`) [103] | the names | The verb, exit 1 | 1.D |
| An agent hook with no instructions yet (`has-no-instructions`), until User answers Question 5 | the hook's `HookId`; whether `forge/agents/<hookId>.md` exists in the draft or on the main line | "Update pipeline", at the hook's row | 4.A, with 6.A's reading of the file |

Refusals that go: `names-twice` for steps, hooks and gates and `step-and-gate-share-a-name` [103];
`gate-runs-in-no-phase` (section 3.5); `always-read-document` and `lists-twice` with the reading rules and instruction
lists; `not-empty-beside-entities`, `entities-refused`, `entities-in-a-folder`, `tracks-beside-entities` and
`track-key-not-an-epic-key` [139]; `budget-with-subscription` and the agent's program checks move with the board
settings (1.B, as a problem of that record).

## 10. List (a): every reader of the type `Pipeline`

The command, at the repository root, at this note's base (`2d0eb83b7`):

```
grep -rlE "[/.]Pipeline\.ts['\"]" apps/forge/src apps/forge/cli apps/forge/talos | grep -v '\.spec\.ts$' | sort
```

It finds **118** shipping files (the specs it leaves out follow their module's owner). The handoff's grep, which
matches `@types/Pipeline.ts'` only, finds 110: it misses the eight files beside the type under `@types/`, which import
`./Pipeline.ts`. They are marked "beside the type" below. The same search over
`apps/gaia` and `packages` finds none: Gaia and the contract never import forge's type; they read the contract's
documents, which 1.F (`packages/forge-contracts`) and 1.G (Gaia's server) own, and Gaia's page, which 1.I and 1.J own.

The owners follow handoff 7's owner table and the Owns lines of 1.B to 1.F; a file no Owns line names is 1.E's, the
stage's spine, but where the draft's move out of the setup record (choice 8) changes the file as a whole, it is 1.D's,
and that is marked "argued". "0.E first" marks a file whose only import is an entity's name (`EntityKey`,
`PipelineEntity`): 0.E takes the import out, and the file leaves this list unless 0.E leaves another import; the owner
named is its owner if it stays. Nine files exist only for entities and are 0.E's: 0.E removes them or the part that
reads the type.

| Owner | Count | Files |
| --- | --- | --- |
| 1.B | 5 | `apps/forge/src/domain/tracker-model/@types/PipelineProblem.ts` (beside the type), `apps/forge/src/adapters/pipeline/PipelineFile.ts`, `apps/forge/src/domain/tracker-model/constants/PipelineDefaults.ts`, `apps/forge/src/domain/tracker-model/utils/PipelineUtil.ts`, `apps/forge/src/testing/BoardFixtures.ts` (the fixtures that build the type follow it) |
| 1.C | 4 | `apps/forge/src/domain/tracker-model/@types/GateProfile.ts` (beside the type; re-keyed by `gateId`, section 8), `apps/forge/src/adapters/pipeline/GateProfilesFile.ts`, `apps/forge/src/adapters/pipeline/PipelineSetupFile.ts`, `apps/forge/src/services/tracker/TrackerReader.ts` |
| 1.D | 26 | `apps/forge/src/domain/tracker-model/@types/BoardChanges.ts`, `@types/LogRecord.ts`, `@types/PipelineSetup.ts` (all three beside the type), `apps/forge/cli/gates/GatePipelineVerbs.ts`, `apps/forge/src/adapters/pipeline-setup/SetupPayloadSchemas.ts`, `apps/forge/src/domain/tracker-model/Board.ts`, `apps/forge/src/domain/tracker-model/BoardRecords.ts` (argued), `apps/forge/src/domain/tracker-model/PipelineSetupApplies.ts`, `apps/forge/src/domain/tracker-model/PipelineSetupDraftEdits.ts`, `apps/forge/src/domain/tracker-model/PipelineSetupRecord.ts`, `apps/forge/src/domain/tracker-model/PipelineSetups.ts` (argued), `apps/forge/src/domain/tracker-model/TrackerChanges.ts` (argued: the board settings' commands), `apps/forge/src/domain/tracker-model/constants/PipelineSetupVocabulary.ts` (argued), `apps/forge/src/domain/tracker-model/utils/PipelineChangeUtil.ts`, `apps/forge/src/domain/tracker-model/utils/PipelineDraftEditUtil.ts`, `apps/forge/src/domain/tracker-model/utils/PipelineSetupUtil.ts` (argued), `apps/forge/src/services/control/AgentCommandPreparation.ts`, `apps/forge/src/services/control/AgentControls.ts`, `apps/forge/src/services/control/AgentPrograms.ts`, `apps/forge/src/services/control/AgentTools.ts`, `apps/forge/src/services/control/Bouncer.ts` (0.E first; takes 1.E's lines), `apps/forge/src/services/control/GateProfileControls.ts`, `apps/forge/src/services/control/PipelineAgentControls.ts` (0.E first), `apps/forge/src/services/control/PipelineSetupControls.ts`, `apps/forge/src/shared/@types/ControlCommand.ts`, `apps/forge/src/testing/ExamplePipelineAgent.ts` (argued: a fixture of the setup's agent commands) |
| 1.F | 8 | `apps/forge/src/domain/tracker-model/@types/PipelineFacts.ts` (beside the type), `apps/forge/src/adapters/board-commands/utils/BoardCommandMappingUtil.ts`, `apps/forge/src/adapters/board-document/utils/BoardAgentMappingUtil.ts`, `apps/forge/src/adapters/board-document/utils/BoardPipelineMappingUtil.ts`, `apps/forge/src/adapters/board-document/utils/BoardReadingMappingUtil.ts`, `apps/forge/src/services/render/PipelineFactsAssembly.ts`, `apps/forge/src/services/render/PipelineFlowGraph.ts`, `apps/forge/src/services/hephaestus/testing/BoardStateFixture.ts` (the fixture of `BoardDocumentAssembly.spec.ts`) |
| 0.E | 9 | `apps/forge/src/adapters/board-document/utils/BoardEntityRefusalMappingUtil.ts`, `apps/forge/src/domain/tracker-model/utils/EntityOwnershipUtil.ts`, `apps/forge/src/domain/tracker-model/utils/EntityValidationUtil.ts`, `apps/forge/src/services/hephaestus/CrossingStageSettlement.ts`, `apps/forge/src/services/hephaestus/CrossingStages.ts`, `apps/forge/src/services/hephaestus/DependentFixTickets.ts`, `apps/forge/src/services/hephaestus/EntityDecisionAnswers.ts`, `apps/forge/src/services/hephaestus/IntakeSessions.ts` (its entity routing; the session stays, so 1.E owns what remains), `apps/forge/src/testing/EntityForgeFixture.ts` |
| 1.E | 66 | listed below |

1.E's 66, by folder:

- `apps/forge/cli/`: `AgentProgramWords.ts`, `BillingWords.ts` (both read the moved board settings' types),
  `hephaestus/HephaestusWording.ts`.
- `apps/forge/src/adapters/`: `gate-manifest/GateRunManifestIngestion.ts`, `gate-outcome/@types/MergedTreeGate.ts`
  (0.E first), `job-start/JobStartIngestion.ts` (0.E first).
- `apps/forge/src/domain/tracker-model/@types/`: `Job.ts`, `Need.ts` (both beside the type, both 0.E first: their only
  import is `EntityKey`).
- `apps/forge/src/domain/tracker-model/`: `GateProfiles.ts`, `IntakeCloses.ts`, `JobControls.ts` (0.E first),
  `MergeQueueMarks.ts`, `PipelineSetupChecks.ts`, `PipelineSetupConstitutions.ts` (0.E first), `Playbook.ts` (0.E
  first), `ReadingBoard.ts`, `TicketForecasts.ts`, `Tracks.ts` (0.E takes the proto-track gate sets), `constants/TrackFields.ts`,
  `utils/DraftProgressUtil.ts`, `utils/RoundVerdictUtil.ts`, `utils/TicketDocumentReadingUtil.ts`,
  `utils/TicketWritingUtil.ts`.
- `apps/forge/src/services/hephaestus/@types/`: `AirlockAgentScope.ts`, `AirlockParts.ts`, `Airlocks.ts`,
  `JobGateRun.ts` (all four 0.E first), `JobLaunchFacts.ts`.
- `apps/forge/src/services/hephaestus/`: `AgentChildLaunch.ts`, `AgentConfigHits.ts`, `AirlockReadings.ts`,
  `ApiBillingStops.ts`, `BuildJobCustoms.ts` (0.E first), `BuildJobPass.ts`, `ConstitutionCommitAirlock.ts` (0.E
  first), `DrivePass.ts`, `GateProfiling.ts`, `InstructionFiles.ts`, `JobGateRuns.ts`, `JobLines.ts`,
  `JobPipelines.ts`, `JobPreparation.ts`, `JobSandbox.ts`, `LaunchFacts.ts`, `LaunchSettings.ts`,
  `MainMergeRounds.ts`, `MergedTreeGateRun.ts`, `MergedTreeGateRuns.ts` (0.E first), `MergedTreeGating.ts` (0.E
  first), `MonitorSnapshotAssembly.ts`, `NeedTickets.ts`, `PipelineAgentSessions.ts`, `SessionPlace.ts`,
  `StaleGreenRegates.ts` (0.E first), `TargetCatchUps.ts`, `TicketDocumentsAssembly.ts`, `WorkerProfiles.ts`,
  `testing/AirlocksHarness.ts`.
- `apps/forge/src/services/lifecycle/`: `@types/CustomsSubject.ts`, `GateLineRun.ts`, `GateRun.ts`, `MergeRun.ts` (0.E
  first), `ReviewOutcome.ts`.
- `apps/forge/src/shared/`: `@types/AgentFacts.ts`, `constants/HephaestusLimits.ts`, `utils/EntityFoldersUtil.ts`
  (0.E first; it also reads gates' and prepare steps' folders, so it likely stays).

Sum: 5 + 4 + 26 + 8 + 9 + 66 = 118.

**Test support 0.C adds after the base.** `apps/forge/cli/testing/BuildJobDrive.ts` (0C section 6) takes
`setReviewPhase` and `setAgentSettings` out of `HephaestusBuildJob.spec.ts`, which import `PipelineReview` and
`AgentStepSettings` from the type and write `pipeline.json` by hand (`HephaestusBuildJob.spec.ts:23`, `:158-168`), and
`turnTheAssistantOn`, which reads whether `pipeline.json` exists (`:172-173`). The file is not at this note's base, so
neither search finds it. Its owner in stage 1 is 1.E, with `HephaestusBuildJob.frozenRoute.spec.ts` and
`HephaestusBuildJob.spec.ts` following it: the drive sets the review phase and the agents through the draft
(`set-review-phase`, `save-agent-step`, applied by `pipeline update`) and the Assistant through the board settings, so
the frozen table of 0.C still holds with its setup outside the capture.

**Readers through the aggregate.** Many files read the pipeline's fields through `board.pipeline()`,
`records.pipeline` or `pipelineSetup()` without importing the type, so the import search misses them, among them
readers of fields the new record moves or renames: `AirlockAgents.ts:158` (`airlock.reReview`), `:209` (`reach`),
`PassDecisions.ts:36` (`billing`), `PlaybookMoves.ts:74` (`review`). The second search:

```
grep -rlE "\.pipeline\(\)|records\.pipeline\b|\.pipelineSetup\(\)" apps/forge/src apps/forge/cli apps/forge/talos | grep -v '\.spec\.ts$' | sort
```

It finds 60 files; the 27 not in the first list, with their owners:

| Owner | Count | Files |
| --- | --- | --- |
| 1.C | 1 | `apps/forge/src/services/tracker/TrackerPipeline.ts` |
| 1.D | 2 | `apps/forge/src/services/control/JobControls.ts`, `TicketControls.ts` (0.E first) |
| 1.F | 2 | `apps/forge/cli/hephaestus/routes/HephaestusRoutes.ts`, `apps/forge/src/services/hephaestus/BoardDocumentAssembly.ts` |
| 0.E | 1 | `apps/forge/src/services/hephaestus/testing/CrossingStageRun.ts` |
| 1.E | 21 | `apps/forge/cli/hephaestus/HephaestusForeground.ts`; in `apps/forge/src/domain/tracker-model/`: `AirlockClaims.ts`, `DispatchQueries.ts`, `Needs.ts` (0.E first), `PlaybookMoves.ts`, `TicketDocuments.ts`, `TicketMoves.ts` (0.E first), `TicketSettings.ts` (0.E first); in `apps/forge/src/services/hephaestus/`: `AgentFactsReading.ts`, `AirlockAgentHistory.ts` (0.E first), `AirlockAgents.ts`, `AirlockAllocation.ts`, `AirlockLandings.ts`, `DraftProgressReading.ts`, `GateSettlement.ts` (0.E first), `JobLaunch.ts` (0.E first), `JobTicketDocuments.ts`, `LaunchProfile.ts`, `PassDecisions.ts`, `PipelineChecking.ts`; `apps/forge/src/testing/GreenQueue.ts` |

Neither search can be complete: a reader may get the pipeline through a parameter or another accessor. So the Done of
1.E is the typecheck (`bun run verify:forge`), which fails at every reader of a field the new record no longer has,
and both searches after the stage's merge find no file without an owner (handoff 7).

## 11. The decisions [48] to [173] and the record

Where each decision that touches the record has its place. "Not the record's" names a decision whose rule lives in
the flow, the store of artifacts, the log or the screens; the record holds nothing for it.

| Decisions | Place in the record |
| --- | --- |
| [48] | `ticketPhase.route`; no Plan phase; the plan's approval is a Ticket row |
| [49] | No role anywhere; `appliedBy: 'USER'` |
| [50], [163] (C2, C8) | `HookPointName`, seven keys; the first one named by the route |
| [51], [91] | `Hook.workDoneBy`; a step's kind from its `StepKey`; a hook done by you signs off files and `the-code` (section 3.3); "the progress" is Question 7 |
| [52], [172] | `GateStep.placedGateIds`, `whenAGateFails`; `GateDefinition` without a bound |
| [53], [147] | Not the record's (who takes returned work); `whenItSaysNo` and `whenAGateFails` carry the count |
| [54], [145] | `atMostTimes`, default 2 |
| [55], [148], [170] | `boundTurns`, `boundMinutes`, `turnsUntilFirstDelivery`; none on a gate |
| [56] | `AgentHook.model`, `effort`; instructions by `HookId` |
| [57] | `move-hook`; no move of a step; refusal `moved-after-its-sign-off` |
| [43], [35] | A ticket's `pipelineVersion`, from its filing (section 3.7); Question 3 |
| [58], [164] | The draft record, `baseVersionNumber`, discard, `leftDialogs`; a step has no remove |
| [62], [63], [157] | `DeliversEntry`, `DeliversExpectation` |
| [66], [127], [155], [156] | Refusals `delivered-by-two-rows`, `entry-never-matches` |
| [67], [79] | Readers' lists only: `context`, `reads`, `mustSignOff`, `alsoSee`; nothing on the deliverer |
| [68], [80] | Not the record's (`meta.json`); the record gives the stable `StepKey` and `HookId` a sign-off names |
| [72], [78], [81], [100], [163] (D14), [173] | `ticketArtifactStorage.adapterId`, read for a ticket from the version it started under (section 3.7); nothing of the adapter's connection |
| [75], [139] | No `constitution.path`: the paths are fixed, `forge/` at the tracker's own folder |
| [83], [85], [87], [99], [142] | No instructions field; `CopyableAgentStep`; the copy's origin in `BoardDocumentChange` and 6.A's record of copies |
| [86] | A hook's agent is part of the hook; no list of agents |
| [89] | The draft's constitution change holds markdown only: no sources, no annotations |
| [90] | `GateDefinition`, defined once; gate statistics not the record's |
| [92], [118] | `PipelineDraftRecord` with `boardDocumentChanges` and `ticketArtifactStorage` |
| [93], [97] | The switches' `enabled`; `reviewPhase.enabled` |
| [96], [102], [103], [107] | Section 9; names may repeat because ids identify; `NetworkReach`; a `gate` verb refuses a name more than one gate holds |
| [106] | No refusal: the dialog's quiet line over 200 turns, not the record's (spec: "The fields of a step's and a hook's dialog") |
| [101], [139] | One definition per board; no `entities`, no `tracks` |
| [105] | New script hook 1 minute |
| [108], [163] (D12) | `prepareSteps`, ordered |
| [109] | `DraftChange`, section 8 |
| [110], [132], [163] (D16-applier) | Version files, `application`, `appliedThrough`, `appliedBy`, `rolledBackTo`; definition only |
| [114], [121] | `GateStep.enabled`, `runMergeGates`; `reReviewAfterConflictThresholdLines` kept and not run while Review is off |
| [115] | `ScriptHook.reads`; how files are written is 4.B's |
| [116], [163] (D7, B2) | `AgentHook.codeAccess: 'worktree'`; refusal `changes-code-at-this-hook-point` |
| [119] | Hooks after the merge have `delivers` like any |
| [124], [125], [126], [163] (D20, D14a) | Section 5.2's defaults |
| [128] | The fixed rows of Approve the code are not stored; no second review's switch |
| [130], [163] (B16a) | `askedAgainAfterMergeThresholdLines` |
| [131], [135], [137] | `ContextEntry` `kept-by-forge`; the refusal's allowed twins |
| [140] | Spec's and Ticket's default Delivers `spec.md`, `ticket.md` |
| [143] | No time limit on a gate or prepare step; the hidden stop is a constant of 6.C |
| [144], [163] (D16) | `appliedThrough: 'command-line'`; the `gate` verbs as edits, `pipeline update` applies |
| [153] | No board document in `mustSignOff` |
| [163] (C1), [39] | `howThePlanIsMade` on Plan only |
| [163] (D8b) | `HookId` names the hook's own instructions |
| [163] (D15), [167] | Refusals `returns-what-its-phase-cannot-change`, `returns-the-work-after-the-ticket` |
| [163] (D11a) | No reading rule `if-person-approved`, no Undo of one edit, no "View stored pipeline" |

Not the record's concern: [59], [60], [61], [98], [104], [111], [113], [122], [141], [171] (screens and colours);
[64], [65] (the job folder and the hand-over, 2.E); [69], [70], [88], [120], [138], [165] (how artifacts and panels
show); [71] as narrowed by [153], [134], [136], [173] (board documents' versions are commits); [73], [74], [76], [77],
[133], [151], [166] (the storage port, the landing, damaged records, kept commits); [82], [94] (the setup's walk,
8.A); [84] (withdrawn by [101]); [95], [112] (findings, the editor's agent); [117] (screens of situations); [123],
[129], [146], [149], [150], [152], [154] (a ticket's text, bring-up, reopen, read only past its step, waivers,
answers, rewinding); [158] to [162], [168] (the approval of the code at run time, 5.G); [169] (effect readings go,
nothing stored); [163]'s readings on tracks (D5) and dark values (E2, E6, E9).

## 12. Questions for User

Each is about how the system behaves, and no decision settles it.

### Question 1. A file of a route not taken, or of a step that is off

Answered by User on 1 December 2026: Claude's recommendation, recorded as decision 174.

Blocks: 4.A, 5.A and 6.B (the refusal of a reader of something no earlier row delivers). Stage 1 does not wait for it.

The rows' lists name files by name. The pipeline forge proposes puts `ticket.md` (or `spec.md`) in the Context of the
Builder and the reviewers and in "You also see" of Approve the code [163] (D20), [126], and `plan.md` in the Builder's
Context on "Spec, then plan". The specification says a step or route that is off counts as delivering nothing, so
"Update pipeline" refuses at each reader's row (spec: "What happens to readers"). So on a board with the proposed
pipeline, switching "How a ticket starts" alone is refused at four or five rows until User changes each list; turning
the Review phase off refuses at every reader of a reviewer's file.

- **a. As the specification says.** Readers of a route not taken or of a step that is off are refused at "Update
  pipeline" until User takes the file out of each list. Cost: a route switch is never one action on the proposed
  pipeline.
- **b. Kept and dormant, as hooks are.** A reader keeps a file whose only deliverer is off or not on the route, and
  reads nothing from it while that is so, as a dormant hook point keeps its hooks [38]; an approval does not ask for a
  file nothing on the ticket's route delivers. Only a name no row delivers at all, or delivers only later, is
  refused. Cost: a list can name a file that never comes, shown on the row as "not on this route".
- **c. The route switch carries the ticket's own document along.** In the same one change, every list that names the
  old route's own document names the new route's; other files are refused as in a. Cost: a hidden rewrite of lists,
  and `plan.md` readers are still refused.

Claude recommends **b**: it keeps one switch one action [109], matches what [38] does for hooks, and still refuses the
mistake [23] was written for, a file that nothing delivers in time.

### Question 2. A reviewer without the code, when its review does not hold

Answered by User on 1 December 2026: Claude's recommendation, recorded as decision 175.

Blocks: 6.B and the Steps package of 6.F. Stage 1 does not wait: there the reviewers always have the code.

Whether Reviewer and Re-review get the code is configuration, not a question. The 1 December preamble says "Who gets
what in a given pipeline is configuration, which a board changes"; [125] names the code in the reviewer's context of
the pipeline forge proposes, as configuration; [91] configures a forge step's agent "like any other agent", context
included; and the specification draws "A snapshot of the code" on both, checked (spec: "Agent steps", PD19, PD20). So
the record keeps `readsTheCode`, on by default; checked, the reviewer works in the ticket's worktree as today. What no
decision settles: [147] has a reviewer whose review does not hold fix its own findings in its own session, which needs
the code. What does a reviewer without the code do then?

- **a. The work goes to the builder.** Resumed in its own session, as [53] gives returned work to the agent with the
  most recent knowledge of the code; a fix over the threshold then gets Re-review as usual, and a red gate after it
  goes to the builder too [147]. Cost: on such a board [147]'s "not handed back to the builder" does not hold.
- **b. The reviewer gets the worktree for its fix anyway.** The setting governs only what it reads for its review.
  Cost: the checkbox no longer says what the reviewer can touch.
- **c. Its review cannot fail.** Its findings are recorded and the flow goes on. Cost: a review that blocks nothing.

Claude recommends **a**: it is [53]'s rule applied to a reviewer that has no knowledge of the code, and it keeps the
checkbox honest. 6.B builds it until User answers.

### Question 3. A route switch while a ticket is in its Ticket phase

Answered by User on 1 December 2026: Claude's recommendation, recorded as decision 176.

Blocks: 1.D (what a ticket in flight keeps) and 1.E; also 4.B, 5.B and 6.B, which read the lists of such a ticket.
Stage 1 builds the recommendation until User answers.

[43] says switching the plan on or off "applies to tickets committed afterwards". It was written when the plan came
after the commit. Under [48] both routes start before the commit: Spec or Ticket, the hooks after it and its approval
pass first [35], [50]. So a ticket can be at its Spec step, with `spec.md` delivered, when User switches to "Single
ticket", and it is committed afterwards.

- **a. A ticket keeps the route it started on.** The switch reaches tickets filed after it; a ticket already in its
  Ticket phase finishes that route, the plan included. Cost: for a while tickets of both routes run side by side, and
  the rows after the Ticket phase name files of a route (the ticket's own document, `plan.md`). So such a ticket's
  steps read their file lists from the version it started under, not the applied one: a change of the Builder's or a
  reviewer's Context does not reach it. Its hooks, from the version it entered each hook point with, skip an entry
  its route never delivered, and a sign-off does not ask for it (section 3.7).
- **b. A ticket not yet committed takes the new route at its next step.** Its own document becomes the new route's
  (`ticket.md` instead of `spec.md`), and what the old route's steps delivered is withdrawn. Cost: work in progress is
  dropped, and its own document is written again by another agent.
- **c. "Update pipeline" refuses a route switch while a ticket is in its Ticket phase.** Cost: a board with a draft
  waiting for User's approval cannot switch until that ticket is committed or abandoned.

Claude recommends **a**: it loses nothing, matches what [43] does for hooks (a ticket keeps what it entered with), and
[100] does the same for the storage.

### Question 4. A removed hook's own instructions

Answered by User on 1 December 2026: Claude's recommendation, recorded as decision 177.

Blocks: 4.A and 6.D. Stage 1 does not wait.

A hook's own instructions are `forge/agents/<hookId>.md`, a board document [163] (D8b), and a rollback changes no board
document [132]. If removing a hook removed its file at "Update pipeline", a rollback to a version that held the hook
would bring the hook back with "No instructions yet".

- **a. The file stays.** Removing a hook leaves its instructions under `forge/agents/`; a rollback brings the hook back
  whole. Cost: `forge/` keeps files of hooks no version applies now; the Board artifacts panel does not list them,
  since no row uses them.
- **b. The file goes at the update.** A rollback brings the hook back with "No instructions yet", and User writes them
  again. Cost: a rollback that does not restore what it shows.
- **c. The file goes, and a rollback that brings back a hook without instructions warns first.** Cost: a second warning
  on "Roll back", which the specification does not draw.

Claude recommends **a**: a rollback then restores the pipeline whole while it changes no document, which is what
[132] asks of it. 4.A and 6.D build it until User answers.

### Question 5. An agent hook with no instructions yet

Answered by User on 1 December 2026: Claude's recommendation, recorded as decision 178.

Blocks: 4.A. Stage 1 does not wait.

"Add hook" is enabled once the hook has a name (spec: "When the primary buttons are enabled"), so an agent hook can be
added with "No instructions yet". The specification lists no refusal for it at "Update pipeline" (spec: "Refusals: in
a dialog, or by 'Update pipeline'"), and no decision says what such an agent does.

- **a. "Update pipeline" refuses it, at the hook's row**: "<hook> has no instructions yet", with "Write". Cost: one
  more refusal the specification does not list.
- **b. It is applied and runs on its context alone**, with forge's base prompt and no instructions of the board. Cost:
  an agent that runs, spends turns and was told nothing to do.

Claude recommends **a**: an agent's instructions are what a script's command is ([87]), and [96] refuses an empty
command. 4.A builds it until User answers (`has-no-instructions`, section 9.3).

### Question 6. The model and effort of the product owner, the pipeline agent and the Assistant

Answered by User on 1 December 2026: Claude's recommendation, recorded as decision 179.

Blocks: 1.B and 1.D. Stage 1 builds the recommendation until User answers.

Today a board sets these three agents' model and effort in the pipeline (`agents.productOwner`, `.pipelineAgent`,
`.assistant`), through the setup's edits `role:productOwner` and the like. [142] keeps their instructions forge's and
takes them off the pipeline page; [86] configures an agent where its step or hook is, and they belong to none. No
decision says whether their model and effort stay settable.

- **a. Forge's fixed model and effort** (today's defaults, `apps/forge/src/shared/constants/HephaestusLimits.ts:56`),
  no setting. Cost: a board that runs its product owner on another model loses that.
- **b. A board setting, set by a `gate` verb only.** Kept in the board settings record, shown on no screen. Cost: a
  setting only the command line knows.
- **c. A board setting with a screen of its own.** Cost: a screen the specification does not have.

Claude recommends **a**: it follows [86] and [142], and these agents' work does not depend on a board's pipeline.

### Question 7. "The progress" in a sign-off

Answered by User on 1 December 2026: Claude's recommendation, recorded as decision 180.

Blocks: 5.A. Stage 1 does not wait.

[51] lets User sign off "an artifact, the code or the progress". The record gives a hook done by you files and the
code (section 3.3). "The progress" has no field: no decision says what it is, and [102] (later) needs at least one file
to sign off, so a sign-off of nothing but the ticket's state at that point is refused.

- **a. Nothing of its own.** A hook done by you halts the ticket at its hook point; signing off its files or the code
  there is the sign-off of the progress so far. Cost: none on the screens; [51]'s word has no field.
- **b. The ticket's meta file.** `meta.json`, "Kept by forge", is offered in a hook done by you's lists: the record of
  what each step did and the commits [131]. Cost: the specification offers it to no approval's menu (spec: "The list
  control"), and a meta file changes as steps pass, so its sign-off would rarely hold.

Claude recommends **a**: the specification draws a hook done by you with files only, and [102] and [131] leave no
other reading that holds.

## Review

Round 1, adversarial review of this note.

- 1A-D1, blocking, a ticket pinned at its commit though its Ticket phase runs before it: fixed. Section 3.7 records
  `pipelineVersion` at the ticket's filing; route, Ticket phase and storage are read from it for the ticket's life
  [100]; the ticket committed after a route switch is Question 3.
- 1A-D2, major, [51]'s sign-off of the code has no place: fixed. `ApprovalEntry` gains `the-code` for a hook done by
  you after the build, with its refusal before the build (sections 3.3, 3.4, 9.2); "the progress" is Question 7.
- 1A-D3, major, a dialog's unsaved values kept in the page against the spec: fixed. The draft keeps `leftDialogs`, no
  change, never counted or applied, dropped on save, cancel, close, update, discard or rollback (section 3.6).
- 1A-D4, major, "Write" in "Add a hook" has no `HookId`, a removed hook's instructions and a rollback: fixed and asked.
  A left "Add a hook" reserves its `HookId`, which `write-board-document` and `add-hook` use; the removed hook's file
  stays (Question 4); an agent hook without instructions is refused at "Update pipeline" (Question 5); the `remove` change
  of a board document no longer names a removed hook, so it no longer contradicts section 3.6.
- 1A-D5, major, the dialog's refusal of a name another row delivers is missing: fixed. 9.2 gains
  `delivered-by-another-row` in the dialog (PD6, [96]); `delivered-by-two-rows` stays at "Update pipeline" for two
  entries with `*` [156].
- 1A-D6, major, dormancy ignores the step switches: answered, with the util named. No switchable step is the only step
  before a hook point, so the spec's "the hook point that follows only that step" names none today; PE4 draws Build
  gates off with "Add a hook after the build" live. 7.1 says so and names 1.B's one util.
- 1A-D7, major, Question 2 takes away a configuration [125] and [91] give: fixed. Question 2 now treats the setting as
  settled by [125], [91], the 1 December preamble and PD19/PD20, keeps `readsTheCode`, and asks only what a reviewer
  without the code does on [147]'s fix.
- 1A-D8, minor, "no part of today's hash" is false for `assistant` and `reach`: fixed. Choice 6 states which hash holds
  which, bases the move on [132], and argues `reach` on its own.
- 1A-D9, minor, `DraftChange.by` says setup only: fixed. The comment and `write-board-document` name the pipeline
  agent beside a board document [112], [163] (D11c), one change with User's saves [109].
- 1A-D10, minor, the hook-point refusals leave out the move: fixed. Their "Shows" name the missing drop line and the
  refused `move-hook`, which runs the four checks beside `moved-after-its-sign-off`.
- 1A-D11, minor, the constitution in an approval's list has no source: answered, citation fixed. The list control is
  one control for all four lists and offers `constitution.md` like any entry (spec: "The list control"); [153] keeps
  it out of "You must sign off". The comment now cites that.
- 1A-D12, minor, two packages add `thresholdLines`: fixed. 1.B adds it and 1.D's `save-agent-step` carries it from stage
  1; 6.B only moves it into the Re-review dialog (sections 4, 8).
- 1A-D13, minor, the count and "differs" can disagree: fixed. "Differs" is defined once, and an edit that leaves the
  draft not differing empties `changes` (sections 3.6, 7.1).
- 1A-D14, minor, the three fixed agents' model and effort removed as settled: question for User (Question 6); the
  recommendation, forge's fixed values, is built until then.
- 1A-D15, minor, wrong sources: fixed. `howThePlanIsMade` cites [39] and spec: "Agent steps"; [106] maps to no
  refusal, a quiet line in the dialog.
- 1A-C1, blocking, readers do not read a default where no pipeline is applied, and no first version outside setup:
  fixed. Section 2 keeps "no version applied" as its own state (checks-not-set, held work, no Airlock), defines the
  first version made by a `gate` verb (base null, `update-pipeline`, `gate none` as the empty default), checked
  against the 0.C variants, and says what becomes of the `*-without-pipeline` refusals.
- 1A-C2, major, eight readers beside the type missed: fixed. The command matches `./Pipeline.ts`, the count is 118, and
  the eight have owners (1.B, 1.C, 1.D, 1.F; `Job.ts` and `Need.ts` 0.E first, then 1.E).
- 1A-C3, major, readers through the aggregate missed: fixed. A second search with its 27 files and owners; 1.E's Done
  rests on the typecheck.
- 1A-C4, major, a leftover `pipeline.json` is never removed: fixed. "Apply pipeline" removes it, and version files of
  another format, in the hold that writes version 1 (1.C store, 1.D move).
- 1A-C5, major, "Added by" names packages that do not own the hot files: fixed. Sections 4, 8 and 9 name the stage's
  owner and "from X" for the package whose lines it takes.
- 1A-C6, major, the ticket's version has no record: fixed. Frontmatter key `pipelineVersion`, required, older without
  it, its writer and ingestion given to 1.D, a row in section 4.
- 1A-C7, major, gate verbs and stored records still key gates by name: fixed. Section 8 maps each verb to its edits,
  refuses a name more than one gate holds, keeps every log kind [47], and has 1.C re-key gate profile runs by `gateId`.
- 1A-C8, major, no ingestion class or writer named, StoreBoundary not extended: fixed. Section 2 names the six modules,
  keeps `PipelineFile.ts` to the definition's validation, and gives 1.C the spec's new names and the board settings.
- 1A-C9, minor, the hash claim (duplicate of 1A-D8): fixed with 1A-D8.
- 1A-C10, minor, a newer version file called older: fixed. Lower is `older`, higher is `newer-format`; a malformed
  version file, also one a ticket names, is a verdict (section 2, 9.3).
- 1A-C11, minor, 1.B given refusals its handoff leaves out: fixed. Both rows say they correct 1.B's "Not in this
  package", since the thresholds and the gates' network exist in stage 1.
- 1A-C12, minor, `save-gate` would echo or clear `forgeOnly`: fixed. Dialog edits leave it out; only `gate add` sends
  it, and absent keeps the stored value.
- 1A-C13, minor, the draft's version does not follow the definition's: fixed. The draft stores
  `definitionFormatVersion` and is refused as older when it differs.

Round 2, adversarial review of this note.

- 1A-R1, major, no way out of a malformed version file, and "Apply pipeline" could write version 1 beside current
  versions: fixed. Apply is refused while a readable version is applied (today's `pipeline-moved`,
  `PipelineSetupApplies.ts:506-512`); over an unreadable pipeline it removes every version file of any format and
  numbers its version one above the highest removed, so no number is reused. The way out of a damaged file is a setup
  again with `--replace-unreadable` (section 2). A ticket naming no version file reads the lowest that exists, a
  verdict with its row in 9.3 (section 3.7).
- 1A-R2, major, a ticket that keeps its route meets file lists built for the other route: fixed. A ticket on a route
  the applied version does not have reads its steps' file lists after the Ticket phase from its own version; its hooks
  skip an entry its route never delivered, and a sign-off does not ask for it (section 3.7). Question 3's option a
  names this cost, and its Blocks names 4.B, 5.B and 6.B.

Cross-check against 2.A and 0.C.

- CROSS-1, a ticket with `null`, or a number that names no version file, read its storage from the lowest version,
  while 2.A starts a `null` ticket's record in Files and keeps it there [100]: fixed. Both stay in Files (section 3.7);
  2.A states the same lookup.
- CROSS-2, 2.A says 1.A places the refusal of an own document that is not one file; 1.A had none: fixed. Section 9.3
  gains `own-document-not-exactly-one`, built by 2.D.
- CROSS-3, 2.A compares names with letter case ignored at the hand-over, across rows and within one list; section 9.2
  did not say so: fixed, one line under the table.
- CROSS-4, 0.C's drive writes `pipeline.json` by hand and reads the type, and no stage 1 package owned it: fixed.
  Section 10 gives `BuildJobDrive.ts` and the two build job specs to 1.E, setting up through the draft.
