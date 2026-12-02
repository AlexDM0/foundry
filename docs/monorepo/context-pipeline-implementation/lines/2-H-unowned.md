# Files 2.H changed that the cut names for no package

Paths are from `apps/gaia/`. Each change is the smallest the screens of a ticket's artifacts and the HTML frame need; no other package of
group 4 changes Gaia, so none of them meets another package's change. Proposed owner for each: 2.H in stage 2, then the next Gaia package
that changes it.

1. `page/shared/BoardRouter.ts` with its spec: the route-only tab `artifacts`, `artifactsRouteOf` and `artifactsOfRoute`; the tab stands
   under Tickets in the menu.
2. `page/board/shell/BoardTabViews.tsx` and `page/board/shell/Header.tsx`: the tab's view and its label, which the exhaustive tables need.
3. `page/board/sandboxed-html/SandboxedHtmlFrame.tsx`: the placement `artifact` for a markdown artifact drawn read only.
4. `page/index.html`: the link to `styles/board/artifacts.css`, the new style file of 2.H's screens.
5. `src/features/page-server/routes/PageFilesRoute.ts`: the artifact frame built as one classic script beside the diagram frame, with
   `src/Main.ts` wiring it and `src/Main.serve.spec.ts`, `src/WholeFlow.spec.ts` and `src/features/page-server/PageServer.spec.ts` handing a
   stand-in.
6. `src/lib/local-http-guards/ContentSecurityPolicy.ts`: the artifact frame's policy, and `ContentSecurityPolicies`, the three policies by
   name.
7. `src/shared/constants/PageContractVersions.ts` and `docs/contracts.md`: `gaiaArtifactFrame` 1, the protocol between the page and the
   frame; `page/shared/@types/ArtifactFrameMessages.ts`, its messages, beside the diagram frame's.
8. `docs/architecture.md`: the section "The artifact frame" with its security review, which `.claude/rules/gaia.md` rule 7 names.
9. `page/board/views/pipeline/PipelinePhases.tsx`: `shownRow`, which folds a row's Details open and brings it into view, with the
   `data-row-key` attribute it finds the row by, for a name in the Artifacts panel.
10. `page/board/views/pipeline/PipelineRecordReading.ts`: the painted screen's `artifactsPanel`, `storages` and `storageDialog`, which
    PV3, PE8, PD15 and PD16 are painted from.
11. `src/shared/utils/ArtifactFramePolicyUtil.ts` (new) and its line in `page/tsconfig.json`: the artifact frame's policy for Gaia's
    origin, which the server serves and the page sets as the frame's `csp` attribute.
12. `page/views/attention/AttentionLayout.tsx`: the kind pill takes the error tone, for the held ticket in the fleet's attention view.
