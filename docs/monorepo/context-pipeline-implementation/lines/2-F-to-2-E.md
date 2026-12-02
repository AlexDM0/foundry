# Lines from 2.F to 2.E

Paths are from `apps/forge/`. 2.F ended the hand-over and the review account in the code [123], [124], [125], [126]:
no report has `handoff` or `reviewText`, no claim has `handoffContradicted`, nothing is written into a ticket past its
step but a granted waiver, a review that does not hold stays with its reviewer [147], and User's answer to a question
that outlived its job stays in the log [152]. The installed prompts, briefs and templates still ask for the old shapes
until 2.E changes them, with the one raise of `INSTALL_VERSION`.

1. `resources/prompts/BuildPrompt.md`: drop the `handoff` field from the report (line 62 today) and the sentence that
   Hephaestus writes it as `## Handoff` (line 26); the line that a builder never edits its ticket file stays. Drop the
   sentence that folds notes "into your `handoff`" (line 48); a builder that has something to hand over writes it only
   where a board's Delivers names a file [124].
2. `resources/prompts/ReviewPrompt.md`: the review starts from the plan, the test criteria, the constitution and the code,
   never from the ticket's `## Handoff` (line 3) [125]. Drop `reviewText` (lines 27, 51, 65) and `handoffContradicted`
   (line 64) from the report; a claim is `{ item, result, note }`. Nothing is written as the ticket's `## Review`: the
   review is recorded from the claims and findings. Say that a review that does not hold is fixed by the same reviewer
   when its session is resumed with the items that do not hold and its findings [147].
3. `resources/prompts/BuiltInBriefReviewer.md`: drop "Start from the `## Handoff`" (line 4) and `reviewText` (line 15).
4. `resources/prompts/BuiltInBriefReReviewer.md`: drop "Read the `## Review` sections of the ticket first" (line 5) and
   `reviewText` (line 15). A re-reviewer's context is the same as a reviewer's [125].
5. `resources/templates/ReReviewerBrief.md`: drop "Read each `## Review` section" (line 6) and the `reviewText` that
   "becomes the next `## Review`" (line 10).
6. `resources/templates/ConflictReReviewerBrief.md`: drop the `reviewText` line (line 11). A refused merge after the
   re-review now names the items that do not hold and the review's own findings (`AirlockAgents.ts`).
7. `resources/prompts/WindDownMessage.md`: a session at its bound still commits what is green and reports `wound-down`;
   drop "its `handoff` naming what is done, what is not and the next concrete step" (line 2): nothing reads it.
8. `resources/templates/TicketBody.md`: no `## Handoff` section in a new ticket's body (line 16).
9. `resources/templates/Reference.md` with `docs/cli.md`, "A ticket", which it copies byte for byte
   (`cli/ReferenceCopies.spec.ts`), so 2.F left both untouched and the two change together, in 2.E: the `contentHash`
   row (Reference line 66) reads "and moved by forge's one record in the body, a granted waiver's items;" in place of
   "(the Handoff, a review, waived items, an answer)"; the body's template is Report, Wanted, Acceptance and Brief
   (line 84); the paragraph on a review's `## Review` lines (lines 95 to 97) becomes: "A landing reads the claims of the
   ticket's newest `review-recorded` record, one per item named by its label: an item is accounted for when the
   Acceptance marks it waived, or when that record claims it `holds` or `waived` and not `does-not-hold`. Nothing in the
   body is a review: a `## Review` section accounts for nothing." Line 127 ("in the Handoff, naming the file and why")
   goes. Until then both still describe the `## Review` the landing read before 2.F: the code is the landing's word.
10. `resources/prompts/TicketDocumentsSection.md`: unchanged by 2.F.
11. The placeholders `cli/hephaestus/HephaestusWording.ts` fills: none is filled only for the hand-over or the review
    account; `{{round}}` and `{{ticketBody}}` stay. The reviewer's own fix and the builder's catch-up are first
    messages worded in `HephaestusWording.ts` itself (`reviewFixMessageOf`, `targetCatchUpMessageOf`), no template.
12. `cli/HelpText.ts`: the `review-stats` help (lines 205 and 206) drops "the share of claims contradicting the
    Handoff"; `ticket rereview --start-review` (line 389) names N as the round the log gives, this re-review counting
    one, not "the `## Review` sections plus one"; `incident answer` (lines 800 and 801) drops "and a malformed ticket's
    also goes under the ticket's ## Questions": an answer no job waits on stays in the log and reaches the next agent
    of the ticket. `docs/cli.md` already says so for each.
13. `docs/cli.md`, "A ticket": "The body is preserved byte for byte from the ticket template (Report, Wanted,
    Acceptance, Handoff)" drops Handoff with item 8, in the same change as item 9.
14. `src/testing/FakeAgentAdapter.ts`: unchanged by 2.F; `src/testing/FakeReportingSessions.ts` already reports with
    neither field.
