# Lines from 9.K to 9.N

1. **The kept refs.** `TicketCommitRefs.keepUnkeptCommits` is gone with its spec cases. Its listing under the tracker's
   prefix used the same call shape as a drop's listing under a ticket's prefix (`KEPT_REFS_LISTED`,
   `for-each-ref --format=%(refname)%00%(objectname) <prefix>`), which `dropKeptRefs` still makes, so no recorded git
   shape goes; `KeptCommitRefs.keptRefsUnder` stays, read by `dropKeptRefs`.
2. **The red handoff's message** ends with what the job's last red handoff does, by its kind: an end to end that
   pins the message of a resumed bring-up or agent hook reads "abandons the bring-up" or "the hook could not run".
