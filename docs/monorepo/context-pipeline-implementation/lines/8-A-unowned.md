# Lines from 8.A for files no row of the cut gives it

Paths are from `apps/forge/`. Each was taken to keep every commit green; the proposed owner reads it.

1. **The relayed board document write reads main** (taken): `src/services/hephaestus/HatchInbox.ts`,
   `RELAYED_COMMAND_CONTEXT` gets `mainBoardDocumentOf` (`PipelineAgentSessions.mainBoardDocumentOf`), since the
   pipeline agent's constitution and `pipeline write` are board document writes, which refuse with no main line reading.
   Proposed owner: 8.C, with the stage's end to end specs.
2. **The pipeline agent's constitution from the setup draft** (taken): `src/services/hephaestus/InstructionFiles.ts`
   (`draftConstitutionOf` reads the setup draft's board document change) with its spec, and `AgentChildLaunch.ts`,
   `AgentFactsReading.ts`, `GateProfiling.ts` and `BoardDocumentsReading.ts` for the removed record fields. Proposed
   owner: 9.A.
3. **The document's text as labelled data** (taken): `cli/hephaestus/ConstitutionText.ts`
   (`documentBesideTheAgentSectionOf`, in `labelledDataSectionOf`). Proposed owner: 8.B, with its text.
4. **The `advise` verb** stays only for the files installed at INSTALL_VERSION 57 (`lines/8-A-to-8-B.md` item 4).
   Proposed owner: 9.A, once 8.B raised the install version.
