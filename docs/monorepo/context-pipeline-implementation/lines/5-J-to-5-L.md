# Lines from 5.J to 5.L

Paths are from `apps/forge/`.

1. **The effect reading's type.** The contract's effect types (`EffectChange`, `EffectReadingDocument` and the rest) are
   gone with the documents endpoint, and so are their parity lines (`BoardVocabulary.parity.spec.ts`) and the endpoint's
   mapper; `HephaestusRoutes.ts` reads no effect reading. `src/shared/@types/EffectReading.ts` is read now only by forge's
   own code (`ControlContext.ts`'s `effectReadings`, `CommandRoute.ts`, the effect reader's service until 5.B removes it):
   delete it with `ControlContext.ts`'s field once 5.B's removal is in.
2. **`ticket-document-approve`** is the one kind of `ForgeTicketDocumentCommand` left in the contract, beside the edit
   session's `ForgeArtifactSessionCommand`. The sign-off kinds replace it; remove it from the contract, its mappers
   (`BoardCommandMappingUtil.ts`, `BoardCommandReadingUtil.ts`, `BoardCommandSamples.ts`, `HephaestusApiContracts.ts`) and
   Gaia's command files with them.
