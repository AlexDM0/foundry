# Files 2.G changed that the cut names for no package

Paths are from `apps/gaia/` but where they start at the root. Each change is the smallest that compiles once forge's attention gains
the kind `ticket-held`, or that the frozen lockfile needs.

1. `src/shared/@types/AttentionItem.ts`: `AttentionKind` gains `ticket-held`, `AttentionStampWord` gains `held since`. Proposed owner:
   2.G, as the fleet's side of the contract it maps; 2.H from S2-G if its inbox words the kind.
2. `page/@types/FleetDocument.ts`: `FleetDocumentAttentionKind` gains `ticket-held`, `FleetDocumentStampWord` gains `held since`.
   Proposed owner: 2.G, beside `page/@types/board/`; 2.H from S2-G.
3. `page/views/attention/AttentionModel.ts`: `KIND_TEXTS` gains `'ticket-held': 'Held'`, as the cut lets 2.G change a page file an
   addition alone breaks. Proposed owner: 2.H from S2-G, which words the held ticket in the inbox.
4. `bun.lock` at the root: the workspace entry of `packages/forge-contracts` names its version 6.1.0, raised with forge's system
   version as the package's `README.md` asks. Proposed owner: whichever package raises a workspace's version.
