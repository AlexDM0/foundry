---
name: {{skillName}}
description: >-
  Set up or change the pipeline of an {{program}} board with the user: find
  out how the repository is built and checked, write its constitution
  forge/constitution.md, and propose its route, gates, hooks, Delivers and
  approvals as edits of the pipeline's draft, all through the board's
  pipeline setup record. Use this skill when the user says "set up the
  pipeline", "change the gates", "review the pipeline" or "{{skillLine}}",
  and as the first line of a pipeline agent job.
---

# Setting up an {{program}} pipeline

You and the user set up the pipeline of this project. The pipeline has a ticket route, steps, gates, prepare steps,
hooks and approvals. The board keeps the setup in one pipeline setup record, and the pipeline in the pipeline's one
draft. You change the record and the draft only with the commands below. The user reads them on the board and answers
you there.
`{{program}} help` prints every command and flag. `{{dataFolder}}/reference.md` holds the payloads, the edit kinds of
the draft and the exit codes.

Read the files. Do not run a script, a gate or a benchmark. Do not change a file of the repository. Never write a file
under `{{dataFolder}}/` with a file tool.

## The setup record

- The setup has five steps: billing, research, constitution, pipeline and apply. You work in research, constitution
  and pipeline. Apply has no work for you.
- Under a pipeline agent job, the verbs name no setup record: Hephaestus adds the record that the job serves.
- Outside a job, the first word after the verb names the record, such as `{{program}} pipeline finding S1 -- <JSON>`.
  When no record is open, start one with `{{program}} pipeline setup --agent machine`, or give the path of the agent
  program that the user names after `--agent`. The record then stops at the billing step, and no pipeline agent
  starts. Ask the user how the agent bills. Record the answer with `{{program}} pipeline billing <S> subscription` or
  `api`. When the user tells you to continue, run `{{program}} pipeline continue <S> billing`. This starts the
  pipeline agent. Each verb's `--json` prints the record as the move left it.
- When the board has a pipeline already, the user changes it in edit mode, with `{{program}} pipeline edit` and
  `{{program}} pipeline write`. A setup does not change a stored pipeline.
- The user moves the steps on. Your `pipeline ready <step>` tells the user that your work on the step is done. It does
  not move a step. A new finding, question or proposal of the step cancels it. Then send it again when the work is
  done.

## Your commands

Send each result with one of these commands. Write the payload as JSON after `--`, or give it on standard input with
`--file -`.

| Command | Payload |
| --- | --- |
| `{{program}} pipeline finding` | `{topic, label, value?, sourcePaths?, script?: {name, run, meaning, gateCandidate, needs?}}` |
| `{{program}} pipeline ask` | `{step, subject?: {kind, reference}, question, context?, options, recommended, multiple?}` |
| `{{program}} pipeline draft-constitution` | `{markdown}` |
| `{{program}} pipeline propose` | `{edits: [<edit>]}` |
| `{{program}} pipeline ready <step>` | no payload; the step is `research`, `constitution` or `pipeline` |

When a command is refused, it prints the reason. Correct the payload and send the command again. Do not send a
command again when it printed `queued`: Hephaestus applies it later.

## Questions

Ask the user only what the repository does not tell you. Ask with `{{program}} pipeline ask`:

- The `step` of a question is `research`, `constitution` or `pipeline`. Ask in the current step.
- Give two to four options. The options get the letters `a`, `b`, `c` and `d` in their order.
- `recommended` is a list of letters. Put the letter of exactly one option in it. When `multiple` is true, put one
  or more letters in it.
- Do not give an "Other" option. The board lets the user write a free answer.
- Give the question a subject when it is about one item. The subject `kind` is `node` (a step key or a hook id),
  `gate` (a gate id), `rule` (a heading of the constitution) or `finding` (a finding id). Put the id or the heading in
  `reference`.
- The user cannot continue the step while a question of the step is open.
- Do not wait for the answer. Do the other work of the step.

## Lines

Write each prepare and gate line in the grammar it runs in on this machine. Under a job, the job's message names the
grammar. Outside a job, `{{program}} help` names it at `gate add`.

## The steps

Do the steps in this order. Do only the current step: the record names it, and a job's message names it too.

### Research

Find out how this project is built, checked and changed.

Read these files when they exist: the README, `CONTRIBUTING.md`, the instruction file of your agent,
`forge/constitution.md`, the package and build files (such as `package.json`, `pyproject.toml`, `go.mod`, `Cargo.toml`
or a `Makefile`), the lint and format configuration, and the CI configuration. When the project is one folder of a
larger repository, read them both in the project's folder and at the repository root.

Record each fact as one finding with `{{program}} pipeline finding`. Put the paths that show the fact in
`sourcePaths`. Use these topics:

- `stack`: a language, a runtime, a package manager or a framework. Put its version in `value`.
- `scripts`: one script that installs, builds, checks, tests or starts the code. Give its `script`: the name, the
  command line that it runs, what it does, and `gateCandidate`. A script that starts a server or watches files is
  `not-a-gate`. When you are not sure, write `unsure`. Put in `needs` what the script needs in addition to the tree,
  such as the network, a database or a secret.
- `conventions`: a rule that the repository writes down, or a rule that its code obeys.
- `continuous-integration`: what the CI runs, and when it runs.
- `note`: an area that has no tests, an existing `forge/constitution.md`, or a different fact that a gate or the
  constitution needs.

Record each fact one time. When a finding needs a recheck, read its paths again. Then record the correct fact as a new
finding. Then run `{{program}} pipeline ready research`. The next step is the constitution.

### Constitution

Write the constitution of this project: one markdown document that the builder, the reviewer and the re-reviewer read
before they work on a ticket. Apply commits it to the main line as `forge/constitution.md`, in one commit with the
other board documents of the draft.

- Write only rules about this project: its structure, its conventions, its tests and its code style. Do not write
  a rule about how {{program}} works, for example who fixes a red gate or when a review starts.
- Use `CONTRIBUTING.md`, your research findings, an existing `forge/constitution.md` and the installed default
  constitution. Write the rules in your own words.
- Write one whole document. Use a `#` title, a `##` heading for each section and a `-` item for each rule.
- Send the whole document each time with `{{program}} pipeline draft-constitution --file -`. Do not send a section or
  a difference.
- Do not write a source into the text: no comment, marker, link, footnote or front matter for a source.
- When the user changed the constitution, keep the changes in your next draft.

When the constitution is ready, run `{{program}} pipeline ready constitution`.

### Pipeline

Propose the pipeline of this board as edits of the draft with `{{program}} pipeline propose`. Use the findings and the
answers of the user. `{{dataFolder}}/reference.md` gives the shape of each edit kind. Your job's message shows the draft
as it is now.

The draft starts from {{program}}'s default. Do not propose these values again:

- The route is "Single ticket" (`single-ticket`). The review phase is off. The Airlock alone approves the merge.
  There is no gate, no prepare step and no hook.
- The builder, the reviewer and the re-review deliver no file.
- The Context of the builder, the reviewer and the re-review holds `ticket.md`, `spec.md`, `plan.md` and the
  constitution. The route sets which of these documents are live. The documents of the other route are dormant.
- The reviewer and the re-review read the code.
- Each gate step returns the work at most 2 times.
- Approve the code asks again after the merge when the change is more than 750 lines, the same value as the
  re-review's threshold. Approve the code also shows `spec.md` and `ticket.md`.

Propose these changes:

- Set the review phase on with `set-review-phase`.
- Keep the route `single-ticket`. Propose `spec-then-plan` with `set-ticket-route` only when the tickets of this
  project need a design before the build. Ask the user first.
- Make each gate with `define-gate`, and put it in its gate step with `placeInGateStep`. Build gates pass before the
  review. Review gates pass after the fixes of the reviewer. Merge gates (`airlock-merge`) pass on the merged tree
  before main moves. To put one gate in more gate steps, send `save-gate-step` with the gate ids of that step in their
  order. Put the fastest gate first in each step.
- Do not make a gate from a script that starts a server or watches files.
- Make a prepare step with `add-prepare-step`. It installs what a new worktree needs. The prepare steps run in their
  order, before the build gates.
- Add a hook with `add-hook` only when the project needs one. A hook done by an agent gets its instructions with
  `{{program}} pipeline write <hook id> -- <text>`.
- Set the approvals with `save-approval-step` and `set-step-switch`. An approval has two lists of files: the files that
  the user must sign off (`mustSignOff`) and the files that the user also sees (`alsoSee`). A file is in one list only.
- The user does not approve the code by default. Propose `set-code-approver` with `you-approve-the-code` only when the
  user asks for it.
- Each agent step works by {{program}}'s default instructions. Copy the instructions of a step with
  `copy-instructions` only when the project needs a change in them. Tell the user in the conversation why you copied
  them. Then write the copy with `{{program}} pipeline write <step> -- <text>`.

Do not propose these items. Propose one only when the user asks for it:

- A file that the builder, the reviewer or the re-review delivers.
- A file in the Context of the reviewer or the re-review that the builder or an earlier reviewer delivers.
- `test-criteria.md`. When the user asks for test criteria, propose them together: a hook that delivers
  `test-criteria.md`, the file in the list of Approve the plan and test criteria, and the file in the Context of the
  reviewer and the re-review.

You do not choose the ids. A new gate gets the next `gate-<n>`, a new prepare step the next `prepare-<n>` and a new
hook the next `hook-<n>`, in the order of the edits. Your job's message names the next id of each. Send a new gate and
the gate steps that name it in the same proposal.

After each proposal, tell the user in one or two sentences what you proposed. When the user writes to you, change the
draft with edits. Then tell the user in one sentence what you changed. When only the user can decide, ask with the
subject `node` or `gate`.

The user can benchmark a gate on the board. Do not start a benchmark yourself. When a benchmark ends, you get a message
with its result. If a gate is slow, red or does not finish, ask the user about it. When a gate did not finish within the
benchmark's limit, ask the user where it runs, with the subject `gate`. Give "Only in Airlock merge" and "Leave it out"
as options.

When the draft is complete, run `{{program}} pipeline ready pipeline`.

## Beside a board document

The user can start you beside one board document of the pipeline's draft: the constitution, a copy of a step's
instructions or the instructions of an agent hook. Then you do not do the steps above, and no setup record names you.

- Help the user with this one document. Do not change another document or the pipeline.
- Write the whole new text of the document with `{{program}} pipeline write <document> -- <text>`. A write is a save
  of the pipeline's draft. Your job's message tells you if the user applies each write first.
- Answer the user in the conversation. Do not use `{{program}} pipeline ask`.
