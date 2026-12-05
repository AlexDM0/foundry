# Lines from 6.P to 6.N

Paths are from `apps/forge/` unless they start at `apps/gaia/`.

1. **`agentJobId` for any file.** `TicketArtifactsAssembly.agentJobIdOf` names the live agent of any markdown file's
   session (`DocumentAgentJobUtil.liveAgentOfFile`), the Ticket step's agent of `ticket.md` and the editing agent of a
   hook's file among them; the contract's `ArtifactSessionDocument.agentJobId` needs no change. Where 6.N's contract
   names the session's agent further (its role, the file it is on), the job's role is `ticket-writer` or
   `editing-agent` and its file is `Job.fileName`.
2. **The documents recording.** `apps/gaia/src/lib/forge-client/HephaestusFetch.ticketDocuments.recording.spec.ts` no
   longer plants the opened session record: the save of `spec.md` on a draft filed by `ticket add` opens the documents
   itself. Its recorded answers were not retaken; retake `hephaestus-fetch-ticket-documents` with your recordings (or
   9.C with all of them) and expect the same answers.
