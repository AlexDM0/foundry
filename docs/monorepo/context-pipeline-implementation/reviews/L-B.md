# Review findings of L-B

| Id | Severity | Claim | Outcome | How answered |
| --- | --- | --- | --- | --- |
| L-B-D1 | major | Item 5: `earlierAgentsOf` in `DocumentAgentSessions.ts` treated an agent that ended with no cause as still running, so after a Compact, a later agent that ended stopped (no cause) was skipped and the agent after it was still given the conversation | fixed | each earlier agent carries whether it ended; the newest ended one decides; a spec claims no conversation after an agent that ended with no cause |
| L-B-D2 | minor | Item 9: the held write logs `pipeline-document-edit-held`, but `heldDocumentAgentWriteOf` answers `logged: []`, so the agent's `pipeline write` prints no logged sentence; the fix needs `Board.ts`'s delegate to return the record | escalated | `lines/L-B-to-L-A.md` item 2 |
| L-B-D3 | minor | Item 6: the reading that the editing agent of a hook's file reads nothing once no wait names its hook is undecided behaviour not recorded in `run-readings.md` | fixed | recorded under "Leftovers", L-B |
