# Lines from 5.G to 5.L

Paths are from `apps/forge/`. The sentences of `docs/reference/hephaestus-api.md`, the contract chain's, that 5.G made
untrue.

1. "Where an occupant stands": the row "A build or review job in `merging-main`" goes. Since 5.G no job enters
   `merging-main`, and `PipelineFlowGraph.ts` draws none of the nodes `merge-before-human-code-review`,
   `re-review-before-human-code-review` and `gates-review-again`; remove them where the reference lists the flow's nodes.
2. The job's `state` values: `merging-main` stays in the contract's `JOB_STATES` until 9.A, entered by nothing; say so
   where the reference lists them. The job kind `bring-up` and its outcomes `brought-up-to-date` and
   `bring-up-abandoned` reach the board document's jobs and the log.
3. The node's placement `before-human-code-review` stays in the contract's `MergePlacement` until 9.A, which forge no
   longer sends; Gaia's pipeline views still name it (5.N, 5.O).
