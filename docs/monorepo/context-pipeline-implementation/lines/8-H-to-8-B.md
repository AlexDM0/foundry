# Lines from 8.H to 8.B

Paths are from `apps/forge/`. The pipeline a setup starts from is `PipelineDefinitionUtil.defaultDefinitionOf()` with
the constants of `src/domain/tracker-model/constants/PipelineDefaults.ts`; `constants/PipelineDefaults.spec.ts` walks
it on both routes, set by the draft's `set-ticket-route` edit. Every default below held already; 8.H added no constant.

1. **Defaults the skill does not propose again.** They are in the draft before the pipeline agent proposes anything,
   on both routes:
   - an empty Delivers for the Builder, the Reviewer and Re-review (`DEFAULT_DELIVERS_OF_STEP`);
   - in the Context of the Builder, the Reviewer and Re-review: `ticket.md`, `spec.md`, `plan.md` and the constitution
     (`DEFAULT_CONTEXT_OF_STEP`). On "Single ticket" `ticket.md` is live and `spec.md` and `plan.md` are dormant; on
     "Spec, then plan" `spec.md` and `plan.md` are live and `ticket.md` is dormant. A switch of the route needs no
     Context edit;
   - `readsTheCode` on for the Reviewer and Re-review;
   - each gate step (Build gates, Review gates, Airlock merge) returns the work at most 2 times
     (`DEFAULT_GATE_RETURN_COUNT`);
   - Approve the code asks again after the merge at Airlock merge's re-review threshold, 750 lines, the same value as
     the re-review threshold (`DEFAULT_RE_REVIEW_THRESHOLD_LINES`);
   - "You also see" of Approve the code holds `spec.md` and `ticket.md`, the one of the route not taken dormant; its
     "Must sign off" holds only the fixed row of the code;
   - the drawn names `ticket.md`, `spec.md`, `plan.md` and `test-criteria.md` (`DEFAULT_OWN_DOCUMENT_NAME_OF_ROUTE`,
     `DEFAULT_PLAN_FILE_NAME`, `DEFAULT_TEST_CRITERIA_FILE_NAME`).
2. **Defaults the pipeline agent proposes beyond the start.** The start keeps a board's default: the route "Single
   ticket", the review phase off, the Airlock alone approves the merge, no gate, no hook, no prepare step. To switch
   the review phase on, to change the route, to add gates, hooks and prepare steps is the pipeline agent's proposal
   (the skill's text).
3. **Files the skill tells the agent to propose only when User asks for one.** Write these in ASD-STE100 in the skill:
   - a Delivers entry for the Builder, the Reviewer or Re-review;
   - in the Context of the Reviewer or of Re-review, a file that the Builder or an earlier reviewer delivers;
   - `test-criteria.md` in a reviewer's Context, unless a hook of the plan delivers it (1A section 5.2).
   The spec fails if one of these gets into the pipeline a setup starts from; a proposal that adds one at User's ask is
   a draft edit and does not touch the defaults.
