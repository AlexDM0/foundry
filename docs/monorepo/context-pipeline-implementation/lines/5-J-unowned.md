# Lines from 5.J for files it does not own

Paths are from `apps/forge/` but where they start at `apps/gaia/`.

1. **An edit session's save of the spec opens no documents.** `src/domain/tracker-model/ArtifactSessions.ts`,
   `documentKindOf` finds the spec or plan only among the ticket's opened documents, so the first `artifact-session-save` of
   `spec.md` on a draft in the spec-then-plan route that no intake filed (one filed by `ticket add`) stores a generic file
   with `documentsOpened: false` and opens no documents, where `ticket-document-save` opened them (`openForUser`). Proposed:
   find the kind by the ticket's own steps (the first Delivers entry of the spec and plan steps), so the save goes to
   `TicketDocuments.save`, which opens them. The recording `hephaestus-fetch-ticket-documents` plants the opened record
   meanwhile. Proposed owner: 5.B, or 5.C after it, with the document agent's files.
2. **`docs/cli.md`**, the session record's paragraph: "the documents endpoint answers it as unreadable" is untrue from forge
   7.0; the artifacts endpoint serves its files with an empty session. Proposed owner: 5.B, then 5.C, with `docs/cli.md`.
3. **`src/services/hephaestus/HephaestusServer.ts`** and its specs (`HephaestusServer.spec.ts`,
   `HephaestusServer.integration.spec.ts`): the documents route, its path and its route function removed, taken as the cut's
   section 5 gives the documents endpoint to 5.J. No owner needed.
4. **Gaia's interim documents route.** `apps/gaia/src/features/page-server/routes/TicketDocumentsRoute.ts`, its composer
   `src/adapters/forge-api/utils/TicketDocumentsMapUtil.ts`, `src/adapters/page-api/TicketDocumentsDocumentMapUtil.ts`,
   `src/shared/@types/board/TicketDocuments.ts` and the page's `TicketDocumentsDocument.ts` with `page/board/api/TicketDocumentsClient.ts`
   go once 5.K's editor reads a ticket's artifacts. Proposed owner: the first owner of Gaia's server after 5.K is merged
   (5.L or 5.N on the contract's chain), else 9.A.
5. **Two git call shapes no code makes any more.** `src/testing/RecordedGit.ts`, `COMMITS_OF_A_PATH_TWO` and
   `COMMITS_OF_A_PATH_AT_NO_COMMIT` (`rev-list --count --end-of-options <commit> -- <path>`), with their answers in the git
   recording and `src/lib/git/RecordedGitAnswers.integration.spec.ts`: the constitution's count of the old documents endpoint
   was their one caller, and it went with the endpoint. Remove them when the git recording is next retaken. Proposed owner:
   5.I, the git recording's last owner in stage 5.
6. **The `documents` event misses the sessions of other files.** `cli/hephaestus/HephaestusForeground.ts` passes only
   `everyEditedDocuments()` to `TicketDocumentsAssembly.fingerprintsOf`, so a session move on a markdown file that is no
   spec or plan, or on a ticket whose documents are not opened, changes no fingerprint, though the artifacts endpoint now
   serves those sessions. Proposed: pass `board.artifactSessionRecords()` and fingerprint each ticket's record with its
   files, and the ticket's hook point beside its status, since a file's step standing follows it. Proposed owner: 5.C (or
   5.I after it) for `HephaestusForeground.ts`, with 5.L for `TicketDocumentsAssembly.ts` on the contract's chain.
7. **Which files take an edit session is said twice.** `MARKDOWN_FILE_PATTERN` is both in
   `src/domain/tracker-model/ArtifactSessions.ts` (which refuses `artifact-not-markdown`) and in
   `src/services/hephaestus/TicketArtifactsAssembly.ts` (which serves a `session`). Proposed: export one predicate from the
   domain and read it in both (conventions section 14, one reference per fact). Proposed owner: the next owner of
   `ArtifactSessions.ts` (5.B), then 5.L takes the assembly's side.
