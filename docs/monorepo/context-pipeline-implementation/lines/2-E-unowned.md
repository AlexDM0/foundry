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
