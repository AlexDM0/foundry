# Bring {{mainLine}} into {{trackBranch}}

## Report

User pressed Bring main in on the track `{{epicKey}}` ({{epicTitle}}). The track lands only on `{{trackBranch}}`, and
`{{mainLine}}` does not flow into the track by itself. The tickets of the track:

{{ticketList}}

## Wanted

The track holds the current work of `{{mainLine}}`. Hephaestus merged the tip of `{{mainLine}}` into this branch when
it made the worktree. When that merge had conflicts, merge the tip that your first message names and resolve each
conflict so that the work of the track and the work of `{{mainLine}}` both hold. Do not change the work of a ticket of
the track for another reason.

## Acceptance

A1. The branch holds the tip of `{{mainLine}}` that Hephaestus recorded for this worktree.
A2. Each conflict of that merge is resolved so that the change of the track and of `{{mainLine}}` both hold.
A3. Every gate that the track runs passes on the merged tree.
A4. The reviewer read the resolution of each conflict.

## Brief

Work belongs in: the repository; change only the files of a conflict of the merge of `{{mainLine}}`.
Out of bounds regardless: every change that the merge does not need.
Facts you do not need to look up:
1. The track branch is `{{trackBranch}}`. This ticket lands on it, not on `{{mainLine}}`.
2. The gates of the track run on this ticket: its own gates on a proto-track, else the board's.
Fails review if false: A1 to A4.
