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
