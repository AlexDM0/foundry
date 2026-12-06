# Lines from 9.N to 9.A

Paths are from `apps/forge/`.

1. **The closing spec writes the document agent's requests itself.** `cli/hephaestus/HephaestusDrivePass.closing.spec.ts` writes
   `ticket-document-agent-propose`, `ticket-document-agent-ready` and `artifact-hand-over` straight into the agent's Hatch folder,
   as `document propose`, `document ready` and `artifact hand-over` write them, and `cli/testing/ClosingWalk.ts` posts
   `artifact-session-comment` and `artifact-session-mode-set` as the API takes them. A removal or rename of one of these kinds
   moves these two files with it; none of them is a retired kind today.
2. **The landed-constitution flow stages.** `src/testing/RecordedGitFlow.ts` now holds the stages after a setup's Apply
   (`constitution spec agent worktree made`, `constitution plan agent worktree made`, `constitution plan agent alone`,
   `constitution tree changed`, `constitution review round committed`, `constitution reviewed branch landed`). A removal that
   changes a git call of a board with an applied version changes them and is retaken with `bun run record src/lib/git/GitProcess.ts`.
3. **The frozen route's renamed variants.** `FrozenOneTicketRoute.json` names the two bring-up variants `code bring-up` and
   `code bring-up, conflicted` from its last two amendments on; the base and the amendments before them still say `merge update`,
   and must: the base is never edited.
