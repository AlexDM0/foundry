# Merge {{trackBranch}} into {{mainLine}}

## Report

User pressed Merge to main on the track `{{epicKey}}` ({{epicTitle}}). The tickets of the track landed on
`{{trackBranch}}`:

{{ticketList}}

## Wanted

The work of the track reaches `{{mainLine}}` in one landing. Hephaestus merged the tip of `{{mainLine}}` into this
branch when it made the worktree. When that merge had conflicts, merge the tip that your first message names and
resolve each conflict so that the work of the track and the work of `{{mainLine}}` both hold. Do not change the work
of a ticket of the track for another reason.

## Acceptance

A1. The branch holds the tip of `{{mainLine}}` that Hephaestus recorded for this worktree.
A2. Each conflict of that merge is resolved so that the change of the track and of `{{mainLine}}` both hold.
A3. Every gate of the board passes on the merged tree.
A4. The reviewer read the whole diff of the track against `{{mainLine}}` and the resolution of each conflict.

## Brief

Work belongs in: the repository; change only the files of a conflict of the merge of `{{mainLine}}`.
Out of bounds regardless: every change that the merge does not need.
Facts you do not need to look up:
1. The track branch is `{{trackBranch}}`. Its tickets landed on it and are not on `{{mainLine}}` yet.
2. This ticket runs the gates of the board, never the gates of a proto-track.
Fails review if false: A1 to A4.
