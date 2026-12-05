# Lines from 9.D for files no later package of stage 9 owns

Paths are from `apps/gaia/`.

1. **A key shortcut on the library's `Button`** (proposed owner: the design system's next owner). `page/lib/design-system/atoms/Button.tsx`:
   an optional `keyShortcuts` prop that sets `aria-keyshortcuts`, so the brand bar's "Help" can say `aria-keyshortcuts="?"` as the
   specification asks (`docs/design/pipeline.md`, "The help panel"); listed as a deviation until then.
2. **The profile log's follower, read by no screen** (proposed owner: 9.P for the page, 9.C for Gaia's server route and its recording).
   `page/board/views/pipeline/ProfileLogFollowerContext.ts` and its provider in `PipelineView.tsx` with the prop `followProfileLog`,
   `page/board/shell/BoardTabViews.tsx`'s hand-over, `page/board/@types/BoardServices.ts`'s `followProfileLog`, `page/board/Board.tsx`'s
   `ProfileStreamClient.follow`, the client itself, the specs' stand-ins (`AgentsView.dom.tsx`, `ProgressTabView.dom.tsx`,
   `IntakeTab.dom.tsx`, `BoardApp.dom.tsx`, `page/testing/ShellSurroundingsAt.ts`, `PipelineFixture.ts`) and Gaia's profile stream route.
   No screen of the specification draws a benchmark's log; remove the chain in one change.
