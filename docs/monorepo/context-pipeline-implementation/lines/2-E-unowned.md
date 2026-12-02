# Lines from 2.E for files the cut of stage 2 does not give it

Paths are from `apps/forge/`. 2.E, the one forge package of group 4, changed each file below only where its change
needed it; each item says why. Every change passes with 2.E's merge.

1. `src/adapters/hatch/@types/HatchFormat.ts`, `utils/HatchFormatUtil.ts`: the reply's optional `handOver` answer, and the
   `ticket-edit` command's body field renamed `requestText`. Proposed owner: the shared forge files' owner of each group.
2. `src/shared/@types/ControlContext.ts` (2.C's in stage 2): `handedOverFolder`, the job folder read before the hold.
   Proposed owner: as item 1.
3. `src/services/control/ControlService.ts` with its spec, `TicketControls.ts` (2.D's): the two artifact kinds' appliers
   join the table; the request's edit replaces it whole. Proposed owner: none after S2-E.
4. `src/services/hephaestus/LaunchFacts.ts`, `@types/JobLaunchFacts.ts` (`lines/2-D-unowned.md` item 7 proposed 2.E),
   `BuildJobCustoms.ts`, `cli/hephaestus/HephaestusWording.ts` (2.F's): the job folder made at launch and named in the
   first message, and the run's shortfall for Customs V21. Proposed owner: 6.A for the wording, else none.
5. `cli/Main.ts`, `cli/ControlContract.spec.ts`, `cli/HelpText.flags.spec.ts`, `cli/arguments/constants/OptionNamesWithValues.ts`,
   `cli/ReferenceCopies.spec.ts`, `cli/adoption/InstalledFileGeneration.spec.ts`: the `artifact` command and its
   options, and the reference's ticket section moved to the ticket's state. Proposed owner: the command files' owner.
6. `src/testing/AppliedPipelineBoard.ts` (jobs for a spec's board), `src/services/store/BoardStore.contract.spec.ts` and
   `src/services/hephaestus/AssistantSession.spec.ts` (the request replaced, not appended). Proposed owner: none.
7. Not changed: the docblocks of `lines/2-D-unowned.md` item 6 (`FailedPassUtil.ts`, `QUESTIONS_SECTION_HEADING`,
   `ReviewBars.ts`, `TargetCatchUps.ts`, `BuildJobPass.ts`); 2.E touched none of those files. Proposed owner: the
   package that next changes each file.
8. `src/adapters/utils/RefusalDocumentUtil.ts` (the `hand-over-without-job` case) and
   `src/adapters/utils/OperationRefusalWordingUtil.boardRefusal.spec.ts`: the new refusals worded. Proposed owner: the
   refusal wording's owner of each group.
9. The docs of `lines/2-F-unowned.md` item 4, which the cut gave no package: `docs/cli.md`, `docs/glossary.md`,
   `docs/concepts/overview.md`, `docs/concepts/ticket-lifecycle.md`, `docs/operations/runbook.md`,
   `docs/reference/refusals.md` and `docs/development/architecture-tests-and-testing.md`, changed to the hand-over and
   the review that stays with its reviewer. Open: the figures `docs/figures/ticket-lifecycle/happy-path.png` and
   `ways-back.png` still draw the Handoff and the review that goes back to the builder; their alt text is right.
   Proposed owner: whoever next renders the docs' figures. Also open: the document agents' job folder, hand-over and
   V21, with `DocumentAgentPrompt.md` (run-readings, 2.E). Proposed owner: the package that moves the spec and plan
   onto the port (`lines/2-D-unowned.md` item 8), with 6.A for the prompt.
10. Open: the log's hand-over record with `madeFrom` (2A sections 3.14 and 6.5); nothing logs a hand-over yet. Proposed
    owner: the taker of `lines/2-D-unowned.md` item 8, which owns the record's type.
11. Round 1 of review: `src/domain/tracker-model/TicketArtifactMoves.ts` (2.D's) takes the row's current files from
    `ExpectedArtifactsUtil.currentFilesOfRow`, one function with the run's end; `src/adapters/hatch/@types/HatchFormat.ts`
    and `constants/HatchFormatVersion.ts` raise the format to 2, with the specs that name it (`cli/Main.integration.spec.ts`,
    `cli/hephaestus/HephaestusDocumentAgents.spec.ts`, `cli/hephaestus/HephaestusDrivePass.spec.ts`,
    `src/adapters/hatch/utils/HatchFormatUtil.spec.ts`,
    `src/services/hephaestus/DocumentAgentSessions.spec.ts`, `src/services/hephaestus/CrashMatrix.integration.spec.ts`,
    `src/services/hephaestus/HatchInbox.documentAgents.spec.ts`); `src/testing/AppliedPipelineBoard.ts` takes stored log
    records; `docs/concepts/ticket-lifecycle.md` and `docs/operations/runbook.md` lose their last Handoff and review
    section. Proposed owner: as items 1, 6 and 9.
