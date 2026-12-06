# Lines from 5.B to 5.I

Paths are from `apps/forge/`.

1. **An abandoned bring-up's head.** The bring-up is launched from 5.B on. The hold that abandons one logs
   `code-bring-up-abandoned` with `leftAt` (`BringUps.abandon`), and the reset after the hold takes the commits off the
   branch; until your `recordCommit` and its kept ref, they are named in the log and reachable by git's reflog only.
   Queue the end entry with the head in that hold, before the reset (5.G review 5.G-D7, `lines/5-G-to-5-I.md` item 3).
2. **`src/testing/BoundarySpecs.ts`** (5.H's, then yours): 5.B listed
   `cli/hephaestus/HephaestusDrivePass.approvals.integration.spec.ts` under `talos/Talos.ts`, as the hooks twin is.
3. **`src/adapters/reports/ReportSchemas.ts`**: `EFFECT_READING_REPORT_SCHEMA` has no reader since the effect reader's
   service is gone; remove it with its spec cases.
4. **The frozen route.** 5.B amended `FrozenOneTicketRoute.json` for the four variants with merge approval (named
   `5.B`): `code approve` in place of the accept, the readings of the branch at Approve the code, the kept ref of the
   signed commit, and the two `merge update` variants as approvals of a branch behind the moved main line.
