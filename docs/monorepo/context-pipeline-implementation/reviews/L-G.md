# Review findings of L-G

Lens: the items and the decisions. Start commit `851c2de48`.

| Id | Severity | Claim | Outcome | How answered |
| --- | --- | --- | --- | --- |
| L-G-D1 | minor | `pipeline.md`'s new deviation says the fleet follows `screens.md` with no code column on Forges, but `screens.md` still listed a Code column and a Code cell, which the page dropped in `222d7acae` | fixed | `screens.md` names the columns the page draws and has no Code cell |
| L-G-D2 | minor | Moving `SLIDE_SIDE_PANELS_IN_SCRIPT` up in `ArtboardScreens.tsx` left two blank lines before `boardPartScreenDocumentOf` | fixed | one blank line |

Lens: the code and the rules. Start commit `f55c07c09`.

| Id | Severity | Claim | Outcome | How answered |
| --- | --- | --- | --- | --- |
| L-G-C1 | minor | The B1 visual spec found the question panel by its `aside` tag and asserted the side panel's own `data-motion`, a library's insides that no variant prop sets, against gaia.md rule 10 (a library part is read whole or by a variant prop's attributes) | fixed | `MarkupTree` gives `aside` its `complementary` role, with a claim in its spec, and the B1 spec finds the panel by role and name |
| L-G-C2 | minor | A large option's marks now sit on its label line, a new look of `ChoiceOption`, but no story showed it, against the design system's `CONSTITUTION.md` section 12 (a story shows a component's variants) | fixed | the `Large` story carries a recommended mark |
