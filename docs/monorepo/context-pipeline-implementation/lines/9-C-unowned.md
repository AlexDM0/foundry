# Lines from 9.C for files no later package of stage 9 owns

Paths are from `apps/gaia/` unless they start at the root or at `apps/forge/`.

1. **A script hook on a scratch board under the fake agent never runs its line** (proposed owner: a follow-up of forge's hook
   runs, `apps/forge/src/services/hephaestus/`). On Example Checkout, the board the board recording drives past a run, a script
   hook after the build (`workDoneBy: 'script'`, `codeAccess: 'snapshot'`, a command that echoes a line and exits 1,
   `whenItSaysNo: 'halts-for-you'`, `boundMinutes: 1`) was launched for each built ticket (`job-launched`, kind `script-hook`, with
   its `readsVersion`), and in four minutes neither job launched a line under Talos, ended, or passed its one-minute bound: both
   stood `running` with an empty `jobs/<J>/script-hook/` folder beside `hook-agent-start.json`. The build's gate lines on the
   same board ran under `sandbox-exec` at once. Reproduce it by adding such a hook to the run of
   `src/lib/forge-client/HephaestusFetch.board.recording.spec.ts` with a `pipeline-edit` and `pipeline-update` before its unpause.
   Until it runs, no recording holds a hook's no on a board.
2. **Recordings of a run that need item 1 or a bring-up's agent** (proposed owner: whoever next changes the board or the
   artifacts recording, after item 1): a ticket halted by a hook's no and its red accepted (`redsAccepted`, a move by hand
   `accept-red`); a hook's file; a version and a commit a run made on the ticket's artifacts (`madeFrom`, `madeBy`,
   `hephaestus-fetch-ticket-artifacts`); and a bring-up's gates (`bringUpGates`), which need a `bring-up` job the fake agent
   that reports does not play. The mappers' and shapes' specs hold each filled form. The board recording now drives Example
   Checkout's two tickets past a build and a review to Approve the code, approves one and moves the other past it by hand.
