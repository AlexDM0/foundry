# Lines from 0.E to 0.C

0.C is merged, so these record a change 0.E made in a file of 0.C's; nothing waits on 0.C.

1. `apps/forge/cli/testing/BuildJobDrive.ts`, `reviewerHoldingEveryClaim`: `reviewerReportOf('reviewer', ...)` became
   `reviewerReportOf(FILED_TICKET_ACCEPTANCE_LABELS)`. The fake reviewer's report no longer takes a role: the role only
   told an entity's package reviewer apart, which 0.E removes. The report for `reviewer` is the same, so the frozen
   table of one ticket holds with no amendment. In stage 1 the file is 1.E's.
