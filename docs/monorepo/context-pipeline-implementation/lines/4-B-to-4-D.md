# Lines from 4.B to 4.D

Paths are from `apps/forge/`. 4.B built the line of one run of a script hook in `src/services/hephaestus/`:
`ScriptHookLines.ts` (the launch, the line's state, the end's clean-up), `ScriptHookProgram.ts` (the command),
`ScriptHookReads.ts` (the read copies), `ScriptHookEnding.ts` (the verdict) and `@types/ScriptHookRun.ts`. No job kind,
no Playbook step and no log record: those are 4.C's and yours. The readings are in `run-readings.md`, "4.B".

1. **The launch request** is `ScriptHookLaunchRequest`. Fill it from 4.A's hook and the job: `runIdentity` the job's id;
   `program` and `arguments` the hook's command split into words (4.B takes words, never a line for a shell); the bound
   in minutes times 60 000 as `timeBoundMilliseconds`; `networkDomains`; `secretNames`; `readNames` the names of the
   hook's Reads of delivered and kept files; `readsConstitution` true when its Reads hold the constitution;
   `codeSnapshot` the path of the snapshot of the handed-over commit for a hook that reads code (4.C makes the agent
   hook's; a script hook needs the same, read only), else null; `mainLineTip` the main line's commit at the launch.
2. **The launch context** is `ScriptHookLaunchContext`. `lineEnvironment` is what a gate gets:
   `JobSandbox.gateEnvironmentOf(context, AgentTools.toolNamingStepsOf(pipeline))`. `sandboxRequestOf(writableFolder)`
   is `JobSandbox.processSandboxRequestOf(context, JobSandbox.sandboxFactsFor(context, job, writableFolder),
   { network: false, networkDomains: [], writes: [] })`; the launch passes its folder for deliveries, the one folder the
   line writes, also when it runs in the snapshot, which stays read only, and sets the network itself. It also names no
   git folder: the request's `worktreeAdminFolder` is replaced by null, as the folder for deliveries is no worktree.
   `mainLineReads` is the pass's `MainLineReads`, `executableResolver` and `gateConfinement` the platform ports,
   `board` the pass's Board, read outside the hold as `RunContextFiles` reads it.
3. **Each pass** reads `ScriptHookLines.lineStateOf(context, jobId)`: `unlaunched` and `due-again` call `launch`;
   `running` waits; `ended` is judged (item 5). `launch` answers `launched` (the instance, and the names of the Reads
   that were `damaged` or `unmatched`, which the run started without: log them), `already-launched`, `ticket-held`
   (wait, launch again when the ticket can be used), `talos-unavailable` (launch again next pass; nothing started) or
   `could-not-run` with its `ScriptHookFailure` (record the hook's "could not run" at once; nothing started, and the
   launch removed the copies it made).
4. **The job's `childInstance`** must hold the line's instance. `RunContextFiles` keeps the read copies of a live job by
   `<job id>-<childInstance>`, and a script hook's copies are named the same, so another run of the ticket keeps them.
5. **The end.** With `state.end`: when `ScriptHookEnding.handsOverAt(end)`, hand the folder
   `ScriptHookLines.foldersOf(context, jobId).deliveriesFolder` over in the hold through the hand-over of a job folder
   (`JobArtifactFolder.handedOverFolderOf`, then the hook's row in 4.C's hand-over, with the deliverer
   `{ kind: 'script', rowId: <hook id>, runIdentity: <job id> }`), then take
   `ScriptHookEnding.shortfallOf(delivers, recordAfterTheHandOver, hookId, deliveriesFolder)`; otherwise the shortfall
   is none. `ScriptHookEnding.verdictOf(end, shortfall)` is the verdict: `yes`, `no` with the exit status, or
   `could-not-run` with its failure. Then `ScriptHookLines.removeRunFiles(context, request)`. `state.output` is what the
   program printed, with a last line naming the bound when the bound stopped it: show it with a "could not run" or a no.
6. **Running a hook again** is a new job with a new id, so a new run identity: `launch` never launches an ended or lost
   line again by itself, and a lost line is "could not run" (`line-lost`).
7. **The Hatch.** A script hook's job is no agent: its hatch folder holds only `hand-over/` and `main-line/`, and no
   request of a `script-hook` job may be applied. The Bouncer (4.C) should refuse every request of that kind.
8. **Git.** 4.B runs no git of its own: the main line's files are read through `MainLineReads.textAt` and
   `mainConstitutionAt` (`git show <tip>:<path>`, shapes the recording holds). `JobSandbox.sandboxFactsFor` and
   `processSandboxRequestOf` in the deliveries folder or a snapshot run `for-each-ref`, `worktree list` and
   `rev-parse --absolute-git-dir` from another folder than a gate does; record those shapes for the end to end if the
   recorded git flow lacks them.
9. **Sentences for the rule file** (`.claude/rules/forge.md`, "Stored files" and the Talos deviations), for
   `docs/cli.md` where a hook's run is described, and for the glossary's owner:
   - A script hook runs as a line child of Talos, from the main line or the machine, never the ticket's branch: a word
     of its command with a `/` names a file of the main line, read at the main line's tip and handed as the path of a
     read-only copy in the job's hatch folder (`main-line/`); a relative program the main line lacks is refused; a bare
     or absolute program is the machine's, never inside the worktrees root or the snapshot of the code.
   - The files a script hook reads are read when its run starts through `readFilesForRun`, written read only to
     `<data>/tickets/read-copies/<number>/<job id>-<instance>/`, and their paths follow its arguments. It writes what it
     delivers into the job's hand-over folder, named in `FORGE_DELIVERIES_FOLDER` (the product's prefix), which is its
     working directory unless it reads code; it then runs in the snapshot, which it reads and never writes. That folder
     is the one folder it writes, beside the temporary folder and the gates' caches. `FORGE_RUN_IDENTITY` holds the
     job's id.
   - A secret is the name of a machine variable: Talos copies its value into the child at the spawn
     (`environmentFromTalos`), so no frame, record, file or log of forge holds it. Only a hook that reads no code gets
     one; a secret on a hook that reads code, or a name that is no variable name or that the line's environment already
     sets, makes the run "could not run" before anything starts.
   - Exit status 0 is yes, any other no; a stop by the bound, a signal, a launch that failed and a lost line are "could
     not run", and so is an expected file still missing or over 64 MiB after the hand-over, whatever the exit status.
