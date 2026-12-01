# Lines from 0.C to 0.E

0.E owns `.claude/rules/forge.md` in stage 0. 0.C asks for these two changes in it.

1. In "Trackers in a repository", after the bullet about the rule of `cli/hephaestus/FrozenRootTrackerGitCalls.json`,
   add this bullet:

   - A board with the plan off and no hook asks git, moves its ticket and logs as
     `cli/hephaestus/FrozenOneTicketRoute.json` holds. `cli/hephaestus/HephaestusBuildJob.frozenRoute.spec.ts` holds
     this. A change is an amendment in the table, with its package and its decision. An added record or field passes.

2. In "Deviations", add this row:

   | Rule | Done instead | Why |
   | --- | --- | --- |
   | A frozen table comes from the previous implementation and is retaken on a change. | `cli/hephaestus/FrozenOneTicketRoute.json` is amended, never retaken: each change adds an amendment with its package and its decision, and the spec fails on a base that changed after it was taken. | Decision 47 holds the behaviour of the base of the context pipeline run; a later run's observation is not that behaviour. |

The table must hold after 0.E with no amendment: a root tracker without entities asks git what it asked before.
