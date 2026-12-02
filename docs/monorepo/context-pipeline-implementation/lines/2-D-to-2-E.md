# Lines from 2.D to 2.E

Paths are from `apps/forge/`. 2.E owns the command files, `cli/tickets/` from S2-D, the installed files and the one raise
of `INSTALL_VERSION`.

1. **The `artifact-edit` kind for `ControlCommand.ts`, `CommandTable.ts` and `HelpText.ts`**: `{ kind: 'artifact-edit';
   ticketReference; fileName; text }`, applied as `Board.editTicketArtifact({ ticketId, fileName, file: { version,
   byteCount, content } }, at)`. The service reads the text to bytes and hashes it with `ArtifactVersionUtil` before
   the change. The Board refuses `artifact-not-at-its-step` (before or past its step) and `ticket-record-unusable`; the write is
   queued and done by the tracker's write after the change. Its verb is `artifact edit <ticket> <file name> (--file
   <path|-> | --text <text>)`.
2. **`ticket edit` without its body options.** Today `--body`, `--body-file` and `--append` edit the ticket's
   *request*, what the filer wrote (`Ticket.request`), refused from committed on (`content-of-a-committed-ticket`), as
   the body was. Keep the request's edit under its own option (for example `--request`) and drop the body options;
   the wording of `content-of-a-committed-ticket` still says "title and body".
3. **The Board's call that stores a hand-over's matched files**: `Board.recordArtifactHandOver({ ticketId, rowId,
   deliverer, runIdentity, files: [{ fileName, version, byteCount, content }] }, at)`. It matches the files against
   the row's Delivers (`DeliversMatchingUtil.handOverMatchingOf`), answers `{ matching, stored, withdrawn }` with
   `matching.ignored`, `empty`, `missing` and `tooMany` for the answer, refuses a name another row delivered
   (`artifact-delivered-by-another-row`) or a file not at its step, and withdraws a file the row delivered before and
   no longer hands over. The size check is the hand-over's: `LARGEST_STORED_FILE_BYTES` in `TicketArtifacts.ts`.
4. **What the prompts' placeholders hold now.** `{{ticketBody}}` (`HephaestusWording.ts`, `DocumentLaunchText.ts`) is
   the ticket's request, `Ticket.request`; no ticket's own document is delivered in stage 2, so the request is the
   ticket's text a builder reads. `ticket show --json` keeps the key `body` for the request; rename it there.
5. **The end to end spec** needs the hand-over verb and the Ticket step's run; the matching, withdrawal and storage are
   held by `src/domain/tracker-model/Board.ticketArtifacts.spec.ts` and `TicketArtifactListing.spec.ts`.
6. **The installed reference still names `contentHash`.** `resources/templates/Reference.md` (lines 40 and 66) describes
   the ticket file and its `contentHash`, which the board no longer keeps. `cli/InstalledSurface.status.spec.ts` carries
   the field in `FIELDS_THE_INSTALLED_FILES_NAME_UNTIL_THE_NEXT_RAISE` until the raise: rewrite the reference's ticket
   section to the ticket's state (`docs/cli.md`, "`<data>/ticket-states/003.json`"), raise `INSTALL_VERSION`, and empty
   that list. `docs/cli.md` keeps the section of the format before the states word for word ("…, the format before
   the ticket states"), since `cli/ReferenceCopies.spec.ts` holds the reference's copy of it: remove it with the raise
   and point `COPIED_SECTIONS` at the new section.
7. **The docs that still describe the ticket file**: `docs/cli.md` keeps sentences on the body, its line endings and the
   kept content in the sections of `ticket edit`, `ticket unready` and `clear` (lines near 441, 576, 610 to 615, 650,
   1876 to 1880, 2491); 2.D rewrote the stored files' sections only. Reword them with the verb changes.
