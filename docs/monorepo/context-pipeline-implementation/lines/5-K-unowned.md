# Lines from 5.K with no owner in the cut

Gaia's paths are from `apps/gaia/`.

1. **`page/shared/BoardRouter.ts` with its spec.** The cut of stage 5 names no owner. Taken by 5.K, added to only: the
   documents route's form `file/<fileName>` (`EditedFileRoute`, `artifactEditorRouteOf`), and `documentOfRoute` answers the
   route's `file` in place of its `document`. No owner needed after 5.K; a later package that changes the router takes it the
   same way.
2. **Two design pages still name the spec and plan route alone.** `docs/design/agent-questions.md` and `docs/design/tickets.md`
   name `documents/ticket/<id>/<spec|plan>`, which still holds; the form by file name is in `docs/design/pipeline.md`'s
   Deviations. Proposed owner: 9.A, with the run's closing pass of the design pages.
