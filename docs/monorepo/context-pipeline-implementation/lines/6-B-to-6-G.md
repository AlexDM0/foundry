# Lines from 6.B to 6.G

Paths are from `apps/forge/`. The fields are in `src/domain/tracker-model/@types/Pipeline.ts`; nothing reads them yet.

1. **A step's Context** (`AgentStep.context`, `StepContextEntry[]`), to replace 6.A's fixed list of the agents that get
   the constitution and `DEFAULT_DOCUMENTS_OF_ROLE` for a launch: `{ kind: 'constitution' }` and `{ kind:
   'delivered-file', fileName }` (the exact text of an earlier row's Delivers entry, `*` allowed). The definition forge
   starts from: Spec and Ticket the constitution; Plan `spec.md` and the constitution; the builder, the reviewer and
   Re-review `ticket.md`, `spec.md`, `plan.md` and the constitution (`DEFAULT_CONTEXT_OF_STEP`,
   `constants/PipelineDefaults.ts`). An entry whose only deliverer is off or on the route not taken is kept, dormant
   [174]: the run reads nothing from it. Read a ticket's step Context from its own version where its route differs from
   the applied version's [176] (1.A section 3.7).
2. **The bounds.** `BuilderStep.boundTurns` (150), `ReviewerStep.boundTurns` (75, the reviewer and Re-review, also the
   conflict re-reviewer at Airlock merge), and `DocumentAgentStep.turnsUntilFirstDelivery` (75; Spec, Ticket, Plan),
   which replaces `DOCUMENT_AGENT_BOUND_TURNS_BEFORE_DELIVERY`. A bound over 200 is stored, never refused.
3. **The plan's mode.** `PlanAgentStep.howThePlanIsMade`, `'the-planner-works-alone' | 'in-a-conversation-with-you'`
   (the second by default).
4. **A reviewer without the code** [175]. `ReviewerStep.readsTheCode`, true by default, on the reviewer and Re-review;
   off, the reviewer makes no fix, and the builder takes the work it returns.
5. **The rule file.** `.claude/rules/forge.md`'s sentence on the format says "Nothing runs the new fields yet: the
   launch reads its fixed readings and call budgets"; 6.G rewords it when the launch reads them.
