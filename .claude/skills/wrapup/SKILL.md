---
name: wrapup
description: Wrap up the session's worktree work - commit it, merge main into the branch and fix what breaks, fast-forward main to the branch, remove the worktree and its branch, report to User, then ask whether to push main. Use when User says "wrap up", "wrapup", "finish the session", "merge and clean up" or "/wrapup".
---

# Wrap up

Run the steps in order. Finish and confirm each before the next; stop and tell User on any failure instead of forcing past
it. Never `--no-verify`, never force, never push without User's yes in step 6.

Find the facts first: the worktree path (`git rev-parse --show-toplevel`), its branch (`git branch --show-current`) and the
main checkout (the first line of `git worktree list`, the one on `main`). After step 4 the worktree is gone, so run every
command from then on with `git -C <main checkout>` and absolute paths.

## 1. Commit

- `git status`. Stage only this session's work; leave out evidence, scratch files and anything gitignore should hold.
- Commit with one plain subject line, written as a person would, with no AI attribution of any kind.
- If the tree is already clean and the branch has no commits beyond `main`, say there is nothing to wrap up and stop.

## 2. Merge main into the branch

- In the worktree: `git merge main`. Resolve conflicts keeping both sides' intent, then commit the merge.
- Run `bun install --frozen-lockfile` and `bun run verify`, and fix what the merge broke; commit each fix.
- When a conflict or failure has no clear right answer (both sides changed the same behaviour, a fix would undo someone
  else's work), ask User before choosing. If User wants to step back, `git merge --abort` before anything is committed.

## 3. Fast-forward main

- The main checkout must be on `main` with a clean tree. If not, stop and tell User what is in the way.
- `git -C <main checkout> merge --ff-only refs/heads/<branch>` (the full ref, so a tag of the same name cannot win).
- If it refuses, `main` moved on during step 2: go back to step 2 and merge it in again.

## 4. Clean up the worktree

- `git -C <main checkout> worktree remove <worktree path>`. If it refuses over untracked or modified files, list them to
  User and ask before using `--force`.
- `git -C <main checkout> branch -d <branch>`; `-d` refuses an unmerged branch, which means step 3 did not land: stop.

## 5. Report

Tell User, in a few lines: the commit(s) made, what the merge of main needed fixing, where `main` now points, that the
worktree and branch are removed, and how far local `main` is ahead of `origin/main`
(`git -C <main checkout> rev-list --count origin/main..main`).

## 6. Ask whether to push main

Ask with `AskUserQuestion`, written as "User" and "Claude", never "you" and "I":

- Question: "Should Claude push main to origin?" stating the number of commits it would push.
- Options: "Claude pushes main" and "User pushes later".

Only on "Claude pushes main": `git -C <main checkout> push origin main`, then report the result. A rejected push (origin
moved on) is reported to User, not rebased or forced.
