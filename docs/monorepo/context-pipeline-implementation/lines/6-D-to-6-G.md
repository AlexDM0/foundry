# Lines from 6.D to 6.G

Paths are from `apps/forge/`.

1. **The rule file**, `.claude/rules/forge.md`, is 6.G's next. 6.D wrote its sentences on the board documents' commit
   (callers Apply and "Update pipeline", the update's wait, who applied), the `gate` verbs over board documents and
   [178], and the draft's `updateRequest`.
2. **The pipeline agent's write beside a document.** `src/services/control/Bouncer.ts` (6.P's, then 6.G's): add
   `pipeline-board-document-write` to `PIPELINE_AGENT_KINDS`, stamped with the agent's `jobId` (no `setupId`: it edits
   the pipeline's one draft in edit mode, not a setup record). The control (`PipelineDraftControls.writeBoardDocument`)
   counts the save as `pipeline-agent` only where the stamp names a pipeline agent's job, and refuses another job's.
3. **The draft's documents as labelled data.** `PipelineAgentFacts.boardDocumentsInTheDraft` (each `{ path, markdown }`
   the edit draft changes) is filled by `PipelineAgentSessions.pipelineAgentFactsOf`; `cli/hephaestus/HephaestusWording.ts`
   words none of it yet. Word each as labelled data in the pipeline agent's first message and in the message that
   resumes it when a document changed, as the constitution is ([19]).
4. **The relayed command's main line reading.** `src/services/hephaestus/HatchInbox.ts`'s `RELAYED_COMMAND_CONTEXT`
   has no `mainBoardDocumentOf`, so a relayed `pipeline write` is refused `board-document-unread-on-the-main-line`. Give
   it the reading the command line's context has (`cli/CommandControlContext.ts`), or apply the relayed write in the
   inside-Hephaestus context. The file has no owner in the cut: also in `lines/6-D-unowned.md`.
5. **The agent's text.** The pipeline agent's instructions do not name `pipeline write` yet; 8.B owns its text. If 6.G
   words item 3, name the verb there too, in ASD-STE100.
