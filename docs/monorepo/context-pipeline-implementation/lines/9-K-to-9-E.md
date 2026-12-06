# Lines from 9.K to 9.E

1. **`merge-accept` out of the attention kinds.** Forge makes no `merge-accept` entry any more: a ticket at Approve the
   code is `sign-off`, `code-asked-again` or `bring-up-stalled` (`src/shared/monitor/AttentionEntries.ts`). Remove
   `merge-accept` from `MonitorAttentionKind` and `BoardAttentionKind` in `packages/forge-contracts/@types/`, the
   stamp word `reviewed` and the action label `Accept` if nothing else uses them, Gaia's kinds and mappings of it, and
   the key example `merge-accept:005` in `src/shared/monitor/@types/MonitorSnapshot.ts` and the contract's docblocks.
   `monitor-v1.json` and `monitor-v2.json` still hold `merge-accept` entries.
2. **`docs/reference/hephaestus-api.md`, `attention[]`**: `code-asked-again` and `bring-up-stalled` are worded by forge
   now (the row says "its next minor words"); `merge-accept` is no longer sent; each of the three Approve the code
   kinds has the `stampWord` `waiting since` and the `actionLabel` `Open`, and is keyed `<kind>:<ticket>`.
3. **`.claude/rules/forge.md`**: if it names the Waiting on User kinds, add that a ticket at Approve the code is the
   `sign-off` of its approval, its code asked again, or its stalled bring-up.
