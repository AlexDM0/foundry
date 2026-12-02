# Lines from 1.J to 1.G

1. **`.claude/rules/gaia.md` breaks forge's prose-wrap spec**, so `bun run verify` at the root is red at S1-I and at S1-J
   (`apps/forge/architecture/ProseWrap.spec.ts`: lines 90, 91, 92, 219, 220 and 221 run past 120 columns). The lines came
   with rule 10's admitted pairs and the list of the pipeline record's recordings. 1.J does not own the file, so it changed
   nothing there. Rewrapped at 120 columns with no word changed, lines 90 to 92 read:

   ```text
       `apps/gaia/docs/design/components.md` section 4 in both themes, and two argued exceptions, each held by name at a
       floor per theme: white on the primary button (3.31:1 light, 3.86:1 dark), and the count pill's orange number on its
       tint (light 2.65:1 on the page, 2.42:1 on the rail's hovered row; dark holds 4.5:1 but on a selected table row,
       4.24:1). A variant is a `data-*` attribute, never a class. `apps/gaia/page/components/` holds only
   ```

   and lines 219 to 221:

   ```text
   `agent-progress.ts`); and one per endpoint of the pipeline's record: `hephaestus-fetch-pipeline-versions`, its versions,
   none and three; `hephaestus-fetch-pipeline-version`, one version and a number with none; and
   `hephaestus-fetch-pipeline-draft`, its draft with the five commands that change it, an edit refused at its row among
   them. `apps/gaia/architecture/ForgeRecordingsListed.spec.ts` holds that this list names every forge
   ```

