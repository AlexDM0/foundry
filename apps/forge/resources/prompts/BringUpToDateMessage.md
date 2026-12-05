## Bring the branch up to date

You are the {{role}} of #{{ticketId}}, job {{jobId}}. User asked to bring the branch of this ticket up to date before
User reviews the code. You had the code last, so this work is yours.

- Merge the commit {{mainLineCommit}} of the main line into the branch {{branch}}, in the worktree {{worktree}}. Make
  one merge commit.
- Resolve each conflict. Keep the intent of the two sides.
- If the merge breaks the code, fix it. Commit each fix in this worktree.
- Do not rebase. Do not reset the branch. Do not change a commit that you made before.
- You cannot ask User during this work: {{askUserTool}} is not available.
- You have {{callBudget}} calls.

When the work is done, end with your report: `outcome` `resolved`, and the files you changed in `resolvedFiles`. If
you cannot do the work, give `outcome` `cannot-resolve` and the reason in `notes`. Hephaestus then examines the merge
and runs the gates of this message. If a gate is red, Hephaestus resumes this session with the failure. If the work
cannot be completed, Hephaestus puts the branch back where it was before this work.
