# Lines from 8.D to 8.G

Paths are from `apps/gaia/`. 8.D serves forge 7.7's setup in Gaia 4.20; these are the page types Billing, Research, Constitution and the
editor's pipeline agent read.

1. **The agent behind Billing.** The record opens at Billing; `BoardSetupRecordDocument.agent` is the agent found or chosen, and
   `agentNotFound` (`{ cause, programPath }`, the check's code and the path it checked) says why none was found, `null` once one is chosen
   or found (SU1b). `pipeline-setup-start` carries `agent` optionally (`page/@types/board/BoardCommandDocument.ts`); without one forge
   finds the machine's program. "Change the agent" sends `pipeline-setup-agent` as today.
2. **Billing's states.** `continueHold` on Billing is `no-agent-program`, `billing-not-chosen`, `cap-invalid` or `{ kind:
   'api-key-not-set', keyVariableName }`; `BoardPipelineSetupDocument.billingKey` is `{ keyVariableName, isSet }` for the record's
   billing, `null` with no agent or billing or a billing that needs no key (SU1c's "Not set" reads `isSet: false`).
3. **Research and Constitution.** Each step's hold is `continueHold` (`agent-reading`, `agent-writing`, `questions-open` with `count`,
   `agent-stopped`, `agent-not-started`); a question's `step` is `research`, `constitution` or `pipeline`. The constitution is the setup
   draft's `write-board-document` of the constitution (`pipeline.record.draft`, its `artifactChanges`); the record's `constitution` is
   `null` from forge 7.7.
4. **The pipeline agent beside a board artifact.** The edit draft's `artifactAgent` (`page/@types/board/BoardPipelineRecordDocuments.ts`,
   `BoardArtifactAgentDocument`): `jobId`, `artifact`, `writes` (`ask-first` | `auto-apply`) and `proposedEdit` (`{ markdown, at }` or
   `null`), `null` while none was started. Its commands (`BoardCommandDocument.ts`): `pipeline-document-agent-start` `{ artifact, writes
   }`, `-message` `{ text }`, `-writes` `{ writes }` and `-proposal` `{ move: 'apply' | 'discard' }`. Forge refuses a start beside forge's
   default or a hook with no agent, beside an open setup, `pipeline-agent-already-beside-a-document` beside a second, and
   `no-pipeline-agent-beside-a-document` or `no-proposed-document-edit` where nothing waits; each refusal reaches the page as forge's
   sentence.
5. **Page files 8.D touched for the type change only**: `views/pipeline/agent/AgentChoiceModel.ts` (the agent's Continue on a record now
   shows Billing, `move: 'open'`) with its spec and `setup/AgentStep.dom.tsx`; `setup/AgentStep.tsx` (Billing for its step position);
   `setup/BillingStep.tsx` (no "Back to agent"); `setup/ConstitutionStep.tsx` (its Continue routes to `setup/pipeline`).
