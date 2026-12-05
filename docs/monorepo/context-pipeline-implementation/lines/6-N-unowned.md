# Lines from 6.N for files its entry in the cut does not name

Paths are from the repository root.

1. `apps/forge/src/services/hephaestus/JobLiveFactsReader.ts` and its spec: the monitor's `callBudget` reads the recorded bound
   (6.G's line to 6.N). Proposed owner of the next change: 9.A, with the field's rename.
2. `apps/forge/src/services/hephaestus/CodeApprovalGitReads.ts`: the code change with its diff (`ticketCodeChangeGitReadsOf`).
   Proposed owner: the next package that changes `CodeApprovalAssembly.ts`.
3. `apps/forge/src/services/hephaestus/HephaestusServer.ts` and its two specs: the path of `GET /api/tickets/<ticket>/code-change`.
   Proposed owner: the next contract package, as 6.K took it.
4. `apps/gaia/page/board/testing/TicketDocumentsFixture.ts`: the new keys only (`madeFrom`, `deliveringHookId`, `currentStep`,
   `pipeline`); its test criteria's hook named as its deliverer. Proposed owner: 6.J, which owns the documents' editor next.
