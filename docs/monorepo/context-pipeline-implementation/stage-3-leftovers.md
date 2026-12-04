# Stage 3: what is left for later stages

Stage 3 is merged on the run's branch in the cut's order: 3.A's design note (`d0578e6bb`), S2-I (`60f6745bd`) and S3-B
(`22153cd99`). The packages' own reports name what they left; each item below has the stage or package that owns it.

## The checks at the stage's close

- `bun install --frozen-lockfile`: no changes.
- `bun run verify` at the root: green, 19 of 19, at S3-B.
- `cd apps/forge && bun run verify:integration`, run at User's word: green at S3-B,
  871 pass, 1 skip (the network-outage session, not recorded yet, the owner's gate G1), 0 fail, in 306 seconds. No
  fix was needed.

## Left open

### From 2.I

1. **An approval's `constitutionCommit` on the old documents endpoint** (`lines/2-I-unowned.md` item 13): it now comes
   from the approved version's `madeFrom`, and is empty for a version that a person or the edit session made, where
   before it was the main line's tip at the approval. The contract's shape does not change. Owner: **5.E**, which decides
   whether the approval shows the version's maker or the main line at the approval.
2. **The glossary's "ticket" entry** still describes the ticket file from before stage 2 (`lines/2-I-unowned.md`
   item 11). Owner: **9.B**, with the documents of `stage-2-leftovers.md` item 6.
3. **`BuildJobPass.ts`'s docblock** (`lines/2-F-unowned.md` item 8): 2.I's change does not reach the file. Owner:
   **4.D**, as `cut-stage-3.md` section 6 gives it.
4. **`verify:integration` after 3.B**: run at this close; see the checks above. Closed.
5. **`ticket show` prints the request, not the ticket's text** (`lines/2-I-unowned.md` item 15). Owner: **5.E**.
6. **The other files 2.I changed outside its list** (`lines/2-I-unowned.md` items 3 to 10 and 14): each keeps the
   owner its item proposes, 4.B, 4.C, 4.F, 5.D, 5.E and 6.A among them.

### From 3.B

7. **`HookPointName` moved to `@types/HookPoint.ts`**, changing `Pipeline.ts` and `PipelineRunOrderUtil.ts` outside
   3.B's list, since keeping the state's types in `@types/Ticket.ts` made an import cycle (`lines/3-B-unowned.md`
   item 1, `run-readings.md` 3.B). Owner of the files' next change: **4.A**, with the hooks in the record.
8. **`HandedOverCode.commit` and `tree` may be null**: the regate, requeue, accept and waiver holds read no commit, and a
   landing reads no tree, which avoids a new git call shape. It differs from 3A's type (`lines/3-B-to-4-E.md`,
   `run-readings.md` 3.B). Owner: **4.E**, whose hook that changes the code writes both.
9. **The forecast's `at-hook-point` step** is left out of the board document, so the contract does not change
   (`lines/3-B-unowned.md` item 3). Owner: **4.F**, which maps the hook point.
10. **A ticket's text edited while it waits at a hook point**: the Playbook's leave commits it with the body as judged
    at the entry, since the model cannot read Markdown; an edit made while the ticket waits is a return and enters
    again. Owner: **5.D**, which builds that return.
11. **`DispatchQueries.ts` and `BoardFacts.ts` not changed**: the held ticket's leave reads the holds the Playbook
    already gets, and `BoardFacts.positionOf` is the Gantt row's position, not the flow's. Nothing is open; recorded so
    no later package looks for the change.
12. **No git, route or install recording retaken**: no call, answer or installed file changed. Owner of the next
    retake: **9.C**, with `stage-2-leftovers.md` item 8.
13. **3.B's other lines** to 4.A, 4.D and 4.F (`lines/3-B-to-4-A.md`, `3-B-to-4-D.md`, `3-B-to-4-F.md`) and its new
    files (`lines/3-B-unowned.md` items 2, 4 and 5): **4.D** for the hook point's types, vocabulary and world; **6.E**
    for `TicketArtifactsAssembly.ts`; the next package that changes it for `BoardFixtures.ts`.

### Still open from stage 2

`stage-2-leftovers.md` items 2 to 13 keep the owners of `cut-stage-3.md` section 6; item 1 (2.I) is closed by S2-I, and
`TargetCatchUps.ts`'s docblock (item 5) by S3-B. Stage 1's leftovers keep the owners of `cut-stage-2.md` section 6.
