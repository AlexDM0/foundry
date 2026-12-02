# Lines from 1.F for files no package of stage 1 names

Paths are from `apps/forge/`. 1.F changed each file below, since its package could not serve its endpoints or keep its
specs green without it; each names the owner 1.F proposes. The workflow gives them their owner in the cut's section 5.

1. `src/services/hephaestus/HephaestusServer.ts` with `HephaestusServer.spec.ts` and
   `HephaestusServer.integration.spec.ts`: the route table of the API. The three pipeline record paths and one route
   member, `pipelineRecord`, joined it; the specs list the registry's new endpoints and answer at their versioned paths.
   Proposed: 1.F in stage 1, and in each later stage the owner of the contract's files (2.G, 4.F, 5.E, 6.E, 8.D), since a
   new endpoint cannot be served without a line here (the handoff's section 6, "A new endpoint is four things", names
   only the routes folder).
2. `src/testing/BoardCommandSamples.ts`: one sample body of each new command kind and one edit of each kind, which the
   board commands' reading and mapping specs walk. Proposed 1.F, with `src/adapters/board-commands/`.
3. `src/services/hephaestus/BoardState.spec.ts` and `src/services/render/PipelineFactsAssembly.spec.ts`: the specs of 1.F's
   `BoardState.ts` and `PipelineFactsAssembly.ts`, given `pipelineRecords`. Proposed 1.F, as each spec follows its module.
4. `apps/gaia/src/adapters/forge-api/constants/BoardDocumentShapes.ts`: one key, as the cut's section 5 already gives a
   Gaia file 1.F's additive change breaks (1.F's until S1-F, then 1.G's); named in `lines/1-F-to-1-G.md`.

Items 1 to 3 were changed before the workflow named an owner, against section 1's "Files with no owner" (review 1.F-C2).
They cannot be taken back alone: each commit must typecheck, and a spec whose module's type changed, or a route table
without the route, fails it. The second review round changed item 3's specs again for the same reason (they read
`pipelineRecords`). The integrating step should not merge 1.F before the workflow names them in the cut's section 5, or
hands them to another owner, who then takes these changes as lines.

5. A change of the cut, for the workflow: a scoped exception to 1.F's "no file of its own reads today's `Pipeline`". The
   setup record's draft is today's `Pipeline` until 1.D's open item is settled (`lines/1-D-unowned.md`, item 10), and
   the setup's Apply hashes the applied pipeline in that shape (`PipelineSetupApplies.ts`, not 1.F's). The Pipeline
   view's flow draws the draft and the applied version in one shape to compare them, so it draws today's `Pipeline`
   live too, and the old `pipeline` document's `pipeline` and `contentHash` are the applied version made into that
   shape, with or without a setup open. So the exception covers the setup's draft, the Pipeline view's flow (live and
   over a setup) and the old `pipeline` document, in the members `lines/1-F-to-1-E.md` item 2 names; the rest of 1.F's
   readers read the new record. Proposed wording for 1.F's "Done when": "no file of its own reads today's reading of
   `pipeline.json`; today's `Pipeline` only in the members `lines/1-F-to-1-E.md` names, for the setup's draft, the
   Pipeline view's flow and the old `pipeline` document, made from the applied version and the board settings, until
   the draft leaves the setup record". 1.E's "Done when" then needs the same exception (it keeps `Pipeline`, its part
   types, `PipelineFromDefinitionUtil.pipelineOf` and `PipelineUtil`'s `contentHashOf`, `resolvedInstructionsOf` and
   `minimalPipelineOf`), and 1.D's the same for `PipelineChangeUtil`'s `approvalIsOn` and `changesBetween` on today's
   `Pipeline` (`lines/1-F-to-1-D.md`), or the item 10 move first. Until the workflow decides that wording in the cut,
   1.F marks this item not met, and should not be merged before it does.
