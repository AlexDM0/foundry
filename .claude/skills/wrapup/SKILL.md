---
name: wrapup
description: Wrap up the session's worktree work - commit it, merge the branch into main in the main checkout, remove the worktree and its branch, report to User, then ask whether to push main. Use when User says "wrap up", "wrapup", "finish the session", "merge and clean up" or "/wrapup".
---

# Wrap up

Run the steps in order. Finish and confirm each before the next; stop and tell User on any failure instead of forcing past
it. Never `--no-verify`, never force, never push without User's yes in step 5.

Find the facts first: the worktree path (`git rev-parse --show-toplevel`), its branch (`git branch --show-current`) and the
main checkout (the first line of `git worktree list`, the one on `main`). After step 3 the worktree is gone, so run every
command from then on with `git -C <main checkout>` and absolute paths.

## 1. Commit

- `git status`. Stage only this session's work; leave out evidence, scratch files and anything gitignore should hold.
- Commit with one plain subject line, written as a person would, with no AI attribution of any kind.
- If the tree is already clean and the branch has no commits beyond `main`, say there is nothing to wrap up and stop.

## 2. Merge into main

- In the main checkout: it must be on `main` with a clean tree. If not, stop and tell User what is in the way.
- `git -C <main checkout> merge refs/heads/<branch>` (the full ref, so a tag of the same name cannot win).
- On a conflict, resolve it keeping both sides' intent, then commit the merge. If the right resolution is unclear, run
  `git -C <main checkout> merge --abort` and ask User.

## 3. Clean up the worktree

- `git -C <main checkout> worktree remove <worktree path>`. If it refuses over untracked or modified files, list them to
  User and ask before using `--force`.
- `git -C <main checkout> branch -d <branch>`; `-d` refuses an unmerged branch, which means step 2 did not land: stop.

## 4. Report

Tell User, in a few lines: the commit(s) made, the merge commit on `main`, that the worktree and branch are removed, and
how far local `main` is ahead of `origin/main` (`git -C <main checkout> rev-list --count origin/main..main`).

## 5. Ask whether to push main

Ask with `AskUserQuestion`, written as "User" and "Claude", never "you" and "I":

- Question: "Should Claude push main to origin?" stating the number of commits it would push.
- Options: "Claude pushes main" and "User pushes later".

Only on "Claude pushes main": `git -C <main checkout> push origin main`, then report the result. A rejected push (origin
moved on) is reported to User, not rebased or forced.
