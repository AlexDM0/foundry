# Lines from 5.D to 5.J

Paths are from `apps/forge/`. What the contract's next owner maps of 5.D's edit session.

1. **The session's commands**, client-only, in `src/shared/@types/ControlCommand.ts`, each known by `ticketReference`
   and `fileName`: `artifact-session-save` (`baseVersion: number | null`, `markdown`), `artifact-session-comment`
   (`anchor: CommentAnchor | null`, `text`), `artifact-session-comment-withdraw` (`messageId`),
   `artifact-session-proposal-apply` (`proposalId`, `replacementLines?`), `artifact-session-proposal-discard`
   (`proposalId`), `artifact-session-mode-set` (`mode`), `artifact-session-turn-stop`, `artifact-session-compact`,
   `artifact-session-clear`, and `artifact-findings-send` (`text`). Map them in the contract's command kinds, readers
   and samples (`BoardCommandMappingUtil.ts`, `BoardCommandReadingUtil.ts`, `BoardCommandSamples.ts`,
   `HephaestusApiContracts.ts`), in place of the `ticket-document-*` kinds, which stay mapped until 9.A.
2. **Their refusals**, with their details: `artifact-not-markdown`, `artifact-version-moved` (`version`,
   `currentNumber`), `artifact-session-unknown-message`, `artifact-session-message-not-queued` (`state`),
   `artifact-session-unknown-proposal`, `artifact-session-proposal-not-open` (`state`), `findings-without-their-agent`
   (`madeBy`), `artifact-not-at-its-step` from every session move past the file's step, and `effect-readings-gone`.
3. **The session record** (`<data>/artifact-sessions/<number>.json`) gains `documentsOpened: false` on a record that
   holds only other files' sessions, `freshStart` on a file's session while its agent User compacted or cleared ends,
   and `offer` (`version`, `byteCount`, `deliveredBy`) on a hook's offered version, a proposal with no edits whose Apply
   makes it current. Serve a file's session by file name, a hook's offer and the board message that asks User again.
4. **The effect reading's fields** the old documents endpoint still serves (`effectReadings` and its type in the
   contract): nothing makes one any more; remove them with the endpoint, as the cut says.
5. **A plan out of date.** Nothing judges `out-of-date` any more, so `TicketDocumentsMappingUtil`'s `outOfDate` is
   always `null`; its spec was changed to say so (`a plan written for an older spec is not out of date`, and the summary
   standing `approved`). Remove the field with the endpoint.
