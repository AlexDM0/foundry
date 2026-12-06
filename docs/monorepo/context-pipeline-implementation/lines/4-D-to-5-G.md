# Lines from 4.D to 5.G

Paths are from `apps/forge/`.

1. `src/domain/tracker-model/MergeQueueMarks.ts` enters `after-approve-the-code` on User's accept with
   `handedOver.commit` `null` and only the row's green tree. A hook there that reads code then cannot start: its
   snapshot needs a commit, so `AgentHookSessions.placeOf` answers `no-code-handed-over` and the run ends could not run
   at every accept. When 5.G enters the hook point from the approval, hand over the gated commit (its reading 9). The
   version of what such a hook reads already names the green tree when no commit is handed over
   (`HookRunUtil.readsVersionOf`), so it changes with the code either way.
