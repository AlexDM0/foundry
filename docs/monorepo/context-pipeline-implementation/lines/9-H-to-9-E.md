# Lines from 9.H to 9.E

Paths are from `apps/forge/` unless they start at `apps/gaia/`, `packages/` or `.claude/`. 9.H owned `Board.ts`, the refusals and a
file's agent's files first in the stage; these are what 9.E's files need of that work.

1. **The board document's hook point view.** `TicketHookPointViewUtil.hookPointViewOf` reads each hook's standing from the Board's
   `standings` alone, which is now required; `forecastSteps` is read by no rule. In `src/services/hephaestus/BoardDocumentAssembly.ts`
   (`hookPointOf`) drop the `forecastSteps:` argument; 9.A then removes the optional field (`lines/9-H-to-9-A.md` item 1).
2. **The offer of a move by hand past an approval moved to `MoveOffers.ts`.** `approvalMovePastIsOffered(approvalRowId, codeStage)`
   (`src/domain/tracker-model/MoveOffers.ts`) is the rule; it now offers the move at the approval of a spec or a plan too.
   `BoardDocumentAssembly.approvalOf` still reads it through `CodeApprovalAssembly.movePastIsOffered`, kept as an alias for this one
   reader: import `approvalMovePastIsOffered` from `MoveOffers.ts` there (or read `board.movesByHandOfferedOf`), and 9.A removes the
   alias (`lines/9-H-to-9-A.md` item 2).
3. **The contract.** No shape changes. A ticket at Approve the spec or Approve the plan is now served `approval.movePastOffered: true`,
   and a move past either reaches `movesByHand` as `move-past-approval` with `approval` `approve-the-spec` or
   `approve-the-plan-and-test-criteria` and `commit` null. A refusal of a file's agent (`job-is-file-agent`, `file-agent-not-live`,
   `file-snapshot-touched`) reaches Gaia as forge's sentence in `ForgeRefusalDocument`. A version an agent of a file that is no spec or
   plan made in its session is served with the deliverer `edit-session`, which the contract already names. For Gaia's page (9.M, after
   9.E): the ticket's approval panel at a spec's or a plan's approval now offers the move past, as it does at ticket review, and an
   agent's question asked on a file that is no spec or plan is an `agent-question` decision with no `document` (its header is the file's
   name), whose answer reaches the file's session as its next message.
4. **`docs/cli.md`** (its next owner after 9.E):
   - `ticket move-past-approval`: it passes the approval of a spec or a plan too, recorded as an `approval-moved-past` entry of
     `meta.json` (the approval, the document's file, its version at the move, the reason, `USER`), which approves that document at that
     version whatever else its "You must sign off" names; drop "at the approval of a spec or a plan, which only its sign-off passes
     (`approval-move-not-offered`)".
   - `ticket show`: after the moves made by hand, it lists each move by hand the Board takes now with its command (`moves by hand
     offered:`): past the approval the ticket waits at, and each hook's `rerun-hook`, `move-past-hook` and `accept-red`; git is not asked,
     so at Approve the code the branch reads as unknown.
   - `meta.json`'s format is 2, raised for the `approval-moved-past` entry; a record of format 1 is older, and its ticket is held
     (`ticket-record-unusable`, "is of an older format").
   - The document verbs (`document propose`, `ready`, `ask`): the Ticket step's agent and the editing agent of a hook's markdown file use
     them on their file, held to the turn's end as a spec's agent's are; in ask-first an edit waits for User's Apply, in auto-apply it
     applies at once; a version is stamped `edit-session`; `ready` names the current version and approves nothing; the answer to `ask`
     is the file's next message. Refusals: `file-agent-not-live`, `file-snapshot-touched`, and `artifact-version-moved` for a question on a
     version the board holds no text of.
   - `job message`, `job wind-down` and `job stop` at such an agent are refused `job-is-file-agent`.
   - `job stop` of a bring-up with no session (`launching`, `preparing`, `interrupted`, `awaiting-answer`) ends it
     `bring-up-abandoned` with cause `stopped-by-user`, holds no ticket, and its branch goes back to where the job started.
5. **`cli/HelpText.ts`**: the block of `ticket move-past-approval` says "Refused … at the approval of a spec or a …": it is now taken
   there (see item 4); the block of `ticket show` may name the moves by hand offered. The `job stop` block, where it names what a stop
   holds, may add that a bring-up with no session is abandoned and holds no ticket.
6. **`.claude/rules/forge.md`**, new sentences, for the paragraph of the stored formats: "A ticket's record `meta.json` is of format
   2, raised for its `approval-moved-past` entry; a record of format 1 is older, and its ticket is held." The sentences 9.H's change made
   untrue are rewritten in its commits (a move past the approval of a spec or a plan, a file agent's moves, a pin by an edit session).
7. **The log.** No log record is new: the move past a document's approval logs `approval-moved-past` as the other approvals do, with no
   `commit`.
