# Lines from 1.J for files no package of stage 1 gives it

1. `docs/monorepo/context-pipeline.md`, decision [58]: it marks edit mode "Editing a copy of version N", where the
   specification's PE1 and PE2 and the handoff (section 3.12) draw the tag "Draft · from version N", which 1.J builds
   (run-readings, 1.J). Please bring [58]'s wording in line with the specification. Proposed owner: the workflow, which
   keeps section 2.
2. `apps/gaia/page/board/views/pipeline/view/`, 1.I's folder: 1.J changed it only where 1.I's lines ask
   (`lines/1-I-to-1-J.md`, items 1 and 2). `PipelineViewMode.tsx` takes the edit label and `editRoute` (item 1) and
   imports the hoisted menu and reads (item 2); `ViewModePhases.tsx` now composes the hoisted `PipelinePhases.tsx`,
   since the painted context it read moved with item 2; `PipelineViewMode.dom.tsx` follows item 1. The view model and
   its spec are unchanged. Proposed: the workflow records that these follow-ups of item 1 and 2 pass with 1.J's merge, and
   `view/` stays 1.I's.
