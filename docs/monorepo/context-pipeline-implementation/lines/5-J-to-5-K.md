# Lines from 5.J to 5.K

Gaia's paths are from `apps/gaia/`. Gaia 4.13 relays forge 7.0.

1. **The page types of the session.** `page/@types/board/TicketArtifactsDocuments.ts`: each `BoardTicketArtifactDocument`
   carries `session: BoardArtifactSessionDocument | null` (a markdown file the session may take; `null` for any other file
   and for an entry with `*`), with `proposalMode`, `readyAtNumber`, `freshStart` (`compact`, `clear` or `null`),
   `agentJobId` (the spec's and the plan's agent; `null` for any other file until forge types that job), `messages` and
   `proposals` (`BoardArtifactProposalDocument`, a proposal with `offer`: a hook's version offered in place of User's pinned
   one, no edits, whose Apply makes it current). Each `BoardArtifactVersionDocument` carries `number`, its place among the
   file's versions, which an anchor's `versionNumber` and a proposal's `baseNumber` name. `stepStanding` is where the
   session's moves judge the file: open a file that is not `at-its-step` read only [127], [149].
2. **The commands.** `page/@types/board/BoardCommandDocument.ts`, `boardCommandVersion` 5: `artifact-session-save`,
   `-comment`, `-comment-withdraw`, `-proposal-apply`, `-proposal-discard`, `-mode-set`, `-turn-stop`, `-compact`, `-clear`
   and `artifact-findings-send`, each `{ ticketId, fileName, … }`; `ticket-document-approve` stays until 5.L's sign-offs. No
   kind asks for an effect reading.
3. **The interim documents view.** The page's documents route is read from the artifacts by Gaia's server
   (`GaiaTicketDocumentsDocument`, `ticketDocumentsVersion` 2: each document's `fileName`, no constitution fields,
   `effectReadings` always empty and `outOfDate` always `null`). Made to compile, smallest change each:
   `page/board/views/documents/TicketDocumentCommands.ts` (`DocumentPlace.fileName`, the session's kinds, no `effectReadOf`),
   `TicketDocumentsView.tsx` (the place's file, `onOpenEffect={null}`, no constitution in the plan's context line),
   `DocumentChat.tsx` (no effect read), `EffectPane.tsx` (no Refresh), and their specs and fixtures
   (`EffectPane.dom.tsx`, `TicketDocumentsView.dom.tsx`, `DocumentChat.dom.tsx`, `DocumentCodeEditor.dom.tsx`,
   `DocumentPreview.dom.tsx`, `DocumentSplitView.dom.tsx`, `CommentPopoverModel.spec.ts`, `ProposalModel.spec.ts`,
   `page/board/testing/TicketDocumentsFixture.ts`, `TicketArtifactsFixture.ts`). The effect pane, `EffectTreeModel.ts` and the
   page's effect types and `outOfDate` go with 5.K's editor.
4. **The page's session types sit beside the old ones.** `BoardArtifactSessionDocument` imports the message and proposal
   types from `TicketDocumentsDocument.ts`; when the old view goes, move them to the artifacts' file.
5. **No event for a session of another file.** The `documents` event's fingerprint
   (`TicketDocumentsAssembly.fingerprintsOf`) covers only a ticket's opened spec and plan, so a comment, a proposal or a
   Compact on any other markdown file of a ticket, and any session move on a ticket whose documents are not opened, sends no
   `documents` event. An editor that shows any artifact reads the ticket's artifacts again on the `board` event too, or waits
   for the fingerprint to cover every session record (`lines/5-J-unowned.md` item 6).
6. **Read a file's text at the listed version.** Gaia's interim documents route reads each document's current text with
   no `version`, so a version stored between the listing and the read shows a text newer than the `head` the save names as
   its base. The editor reads a file at its listed `currentVersion.version`. The interim route also takes the first named
   file its step lists, in delivery order, where forge takes the step's first Delivers entry and none for a pattern
   (`EditedDocumentUtil.documentFileNameOf`); the editor finds the spec and plan as forge does.
