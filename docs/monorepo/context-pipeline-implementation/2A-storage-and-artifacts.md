# 2.A Storage and artifacts: the design note

The design of package 2.A of the context pipeline run (`docs/monorepo/context-pipeline-handoff.md`, section 7, stage 2).
It settles the mechanics that stage 2 builds and that stages 4 and 5 build on: the storage port with the ticket scope
only, the ticket's record `meta.json`, where a ticket's files and its state live, the ticket's text as its delivered
file, and when an artifact is past its step. It writes no code.

Decisions: [24], [25], [29], [33], [43], [62] to [78], [100], [115], [117], [123], [127], [128], [131], [133] to [135], [137],
[138], [140], [142], [146], [149] to [156], [162], [163], [166], [173]. Where this note and
`docs/monorepo/context-pipeline.md` section 2 or the specification differ, they are right and this note is corrected.

Rewinding is parked [154]: nothing here models a ticket rewound to a chosen step. Stages 2 and 5 build only the refusal
of every change to an artifact outside its step [149].

## 1. The choices, in short

- **Two layers.** The *adapter* is what a storage author writes and the contract spec holds: bytes by ticket, file name
  and version, and the ticket's record as bytes. *Forge's side of the port* holds every rule: the version as a hash, a
  damaged file, the record's format, which version is current, and the refusal of a change outside its step [73],
  [77]. Nothing outside forge's side calls an adapter (section 4.4).
- **The ticket scope only** [173]. Every call takes a ticket number. There is no board scope, no call for `forge/`, no
  sign-off record of the board [153].
- **A ticket's number is today's ticket id**, the padded string `003`. Its folder is `<data>/tickets/003/` [75].
- **`meta.json` is the ticket's record:** an append-only list of entries (each version of each file, each withdrawal,
  each sign-off, each granted waiver, and from 5.H each recorded commit), with a format version and a seal. The adapter
  stores it as opaque bytes through its record calls; forge alone names it `meta.json` [131], [133], [150].
- **A version is the SHA-256 of the file's bytes**, written in full in the record and shown by its first four hex digits
  as the screens do (`2b7e`).
- **The ticket file goes** [140]. The ticket's text is the first file its route's first step delivers (`ticket.md` or
  `spec.md`), written by that step's agent [123], [142]. Filing writes no version: what the filer wrote is the ticket's
  *request*, kept in the board store and handed to that agent. The frontmatter's fields move to a board-store record per
  ticket, `<data>/ticket-states/<number>.json`.
- **Writes are queued, then done after the Board's change.** The command face's appliers are synchronous, so no
  adapter call happens inside a change; the change queues its writes, and the tracker pipeline writes content, then the
  record, then the hold (section 6.2).
- **Past its step is computed, never stored**: a pure function over the ticket's position in the flow, the pipeline the
  ticket runs on and the record's version and sign-off entries. Every refusal of a change reads it.
- **One call serves a run the ticket's files**: `readFilesForRun`, for a step's agent, a hook's agent, a script hook's
  copies and the edit session, `meta.json` and the notes of a review included. The constitution is a board document
  and comes from 2.C's read of the main line; the launch joins the two (section 6.3).

## 2. What the adapter does, and what it does not

[73] gives an adapter three things. [173] keeps all three for the ticket scope and drops the board scope.

| [73]'s call, as [173] keeps it | The adapter's calls (section 4) |
| --- | --- |
| Read, write and list an artifact by its ticket and its file name | `writeArtifactVersion`, `listArtifacts`; reading goes through the next row |
| Read an artifact at a version | `readArtifactVersion` |
| Read and write the sign-off record of a ticket | `readTicketRecord`, `writeTicketRecord` |
| Added by this note | `removeTicket`, `locationOf`, `reachability` |

"Read an artifact by its ticket and its file name" has no adapter call of its own that returns "the latest". Which
version is current is a rule: a file can be withdrawn [66], and a crash can leave a version written whose record entry
never came. So forge reads the record, takes the version it names as current, and reads at that version. An adapter
that also answered "the latest" would hold a second answer that can disagree with the record. Forge's side offers
`readArtifact(ticket, fileName)` with the version optional (section 6); that is where [73]'s plain read lives. This is
the run's own (section 13).

The three added calls, each argued:

- `removeTicket`: `clear` removes tickets today, and [166] drops a ticket's kept commits "with" its record. Something
  must remove a ticket's content and record from any storage. Pruning old tickets stays a later round [166].
- `locationOf`: TK6 has "Open the ticket's folder" (spec: "A ticket whose record is damaged"). The files adapter answers
  the folder; another adapter answers `null`, and Gaia then offers no button. It mirrors `locationOf` of the board
  store (`apps/forge/src/services/store/BoardStore.ts:95`), for a report or a refusal to name, never to read or write.
- `reachability`: the storage dialog draws a storage that is installed and "Not reachable from this machine", disabled
  (spec: "Where tickets' artifacts are stored"). Files is always reachable.

Gaia's server reaches both added calls through forge's side, never through an adapter (section 6, section 4.4).

Out of the adapter's scope:

- **The board's artifacts** [100], [173]. `forge/constitution.md`, `forge/agents/<name>.md` and a hook's own
  instructions are read and written by forge through git; a board document's versions are the commits of its file on
  the main line [134]. 2.C builds that. [75]'s "sign-off record beside them" is not built: a board artifact needs no
  sign-off in this run [153].
- **The board's state** [78], [140]: a ticket's number, title, request, status, epics, branch, place in the merge order,
  the pipeline version it was filed under, which gives its route, its Ticket phase and its storage (section 3), and its
  position in the flow. All of it stays in the board store.
- **Every rule of the pipeline** [73]: what may be written and by whom, the version, whether a sign-off holds, whether
  a file is past its step, whether a file is damaged. The adapter never refuses for a rule; it only answers what it
  holds.
- **The log** (3.14), **the edit session's comments and proposals** (section 6.4), **forge's read-only copies for a
  run** (section 6.3), and **the allocation of ticket numbers**, which is the board store's.

## 3. Where everything lives

All paths are under the tracker's own folder, which is the repository's root for a tracker at the root [139].
`<data>` is the data folder, `PRODUCT_NAMES.DATA_FOLDER` (`apps/forge/src/shared/constants/ProductNames.ts:44`):
`.forge` for this build, `.agent-progress` for the released program (`:21`, `:34`). Every path below derives from it
(`.claude/rules/forge.md`, "Stored files"); the screens' `.forge/` is the build's name.

```
forge/                                    committed, written by forge alone through git (2.C) [75], [76], [173]
  constitution.md
  agents/<name>.md                        a board's copies of instructions [85]; no sign-off record [153]
<data>/agents/<name>.md                   forge's default instructions, not in git [85] (6.A)
<data>/ticket-states/<number>.json        the board store: a ticket's state, today's frontmatter moved [140] (2.D)
<data>/artifact-sessions/<number>.json    the board store: the edit session's state per file (2.D, 5.D)
<data>/tickets/                           ignored by git [75]
  <number>/                               the files adapter's, and only its
    meta.json                             the ticket's record (section 5)
    artifacts/<file name>/<version><ext>  every version of every artifact
  read-copies/<number>/<run identity>/    forge's, whatever the storage is: read-only copies for one run [115]
```

`<number>` is the ticket's number, today's padded id (`apps/forge/src/domain/tracker-model/utils/TicketIdUtil.ts:11`).
The folder `<data>/tickets/` holds today's ticket files `<id>-<slug>.md`
(`apps/forge/src/services/tracker/constants/LocalStoreFiles.ts:9`); they go [140], and a tracker that still has them
is an older format, refused and set up again [46] (section 6.2). A ticket's number is all digits, so `read-copies` is
never a ticket's folder.

Why `artifacts/<file name>/` and not the files beside `meta.json`, as [75]'s tree draws them: a file name may be any
name of letters, digits, `.`, `-` and `_` (spec: "Names and limits"), so `artifacts` or `versions` are names a board may
deliver. Kept one level down, no artifact can collide with the record. Each version's file keeps the extension of its
name (`artifacts/plan.md/9c1e…44.md`), so a person who opens the folder from TK6 opens it in the right program; an
extension longer than 16 bytes is left off, so the version's file name stays inside the file system's 255 bytes. Every
version lives there, the current one included; there is no second copy of the current version that could drift from
it. [75]'s tree names what the folder holds, not its inside; the inside is the run's to decide (handoff section 6,
last paragraph). Why the read copies sit beside the ticket folders and not in them: they are forge's, whatever the
storage is [115], and the files adapter removes only what it wrote (section 4.2).

The board store keeps, per ticket, what [78] and [140] name and what the flow needs, and nothing of the content:

```ts
/** `<data>/ticket-states/<number>.json`: a ticket's state in the board store, today's frontmatter without its body. */
interface StoredTicketState {
  formatVersion:                 typeof TICKET_STATE_FORMAT_VERSION;   // 1
  ticketNumber:                  string;            // '003': today's `id`, the folder's name and the board's key
  title:                         string;
  /** What the filer wrote, handed to the first step's agent (section 8); never an artifact. */
  request:                       string;
  type:                          TicketType;
  priority?:                     TicketPriority;
  size?:                         TicketSize;
  model?:                        AgentModel;
  effort?:                       AgentEffort;
  hold?:                         string;
  status:                        TicketStatus;
  filed:                         string;
  updated:                       string;
  started:                       string | null;
  finished:                      string | null;
  delivered:                     string | null;
  abandonedAt:                   string | null;
  trackProposal?:                TrackProposal;
  trackMerge?:                   TrackMergeKind;
  branch?:                       string;
  commit?:                       string;            // until 5.H's record replaces it (5.H decides)
  reason?:                       string;
  dependsOn?:                    string[];
  epics?:                        string[];
  network?:                      string[];
  introducedBy?:                 string;
  foundInReview?:                string;
  filedByJob?:                   string;
  task:                          number | null;
  /** 1.A section 3.7's key: the applied version when the ticket was filed, written once; null reads as the lowest version that exists. */
  pipelineVersion:               number | null;
}
```

**What the ticket's version gives.** `pipelineVersion` is 1.A's key, moved with the state [140] (1.A section 3.7). A
ticket reads from that version, for its whole life and as a draft too: its route, its Ticket phase's steps, their
switches and Delivers, and its storage, `ticketArtifactStorage.adapterId`. A route switch or a rename of a Ticket
phase's Delivers entry in a later version so never reaches a ticket already filed; it reaches tickets filed after it.
That a ticket in its Ticket phase keeps the route it started on is 1.A's Question 3, built as its recommendation (a)
until User answers (section 14, Question 1). Two things follow, both stored nowhere:

- **The storage** is the version's `ticketArtifactStorage.adapterId`, so a ticket finishes in the storage it started in
  [100]. One case differs: a ticket filed while no version is applied (`null`) starts its record in Files, the storage
  of a board that has applied nothing [163] (D14), and stays there even when version 1 selects another storage [100].
  A ticket whose number names no version file, which only a setup again over an unreadable pipeline leaves (1.A
  section 2), stays in Files too: Files is the only storage installed in this run [163] (D14d). 2.D's lookup is
  `null` or no such version → `files`, else the version's storage (1.A section 3.7).
- **The ticket's own document's name** is the first Delivers entry of its route's first step in that version
  (section 8). Since the version never changes under the ticket, the name never changes either; no field holds it.

Against today's `TicketFrontmatter` (`apps/forge/src/domain/tracker-model/@types/Ticket.ts:28`) four fields go:
`entity` and `crosses` (`Ticket.ts:62`, `:64`), which 0.E takes out before this stage [139]; `contentHash`
(`Ticket.ts:72`), since the ticket's text is now its own document, and with it `<data>/committed-content/`
(`LocalStoreFiles.ts:12`); and `extra`, the frontmatter lines the model did not own, since a JSON record has a fixed
shape. `id` is renamed `ticketNumber`. Of `Ticket` itself (`Ticket.ts:81-84`) `body` goes (its text is the own
document, its filer's text the request), and `lineEnding` and `storedType` go with the file they described: a JSON
record has no line ending of its own to keep, and an older stored type is an older format, refused [46]. The place in
the merge order stays where it is today, in the progress record.

**The domain keeps `frontmatter` in memory.** The Board's `Ticket` keeps a `frontmatter` of today's shape, less the
fields above, built from this record by its ingestion, and gains `request`. So the readers of `.frontmatter` stay as
they are; only the readers of `body`, of `contentHash` and of the stored ticket file change (section 12).

**The title.** A ticket's title is edited as today: on a draft or a ticket in `ready-for-review`, and refused from
`committed` on (`apps/forge/docs/cli.md`, `ticket edit`). The refusal no longer rests on `contentHash`; it rests on the
status, as the refusal of `TicketEdits.ts:59` reads it today. This keeps today's behaviour and is the run's reading of
[123] (section 13).

One file per ticket, as today, keeps a hold's write small. It is JSON with a format version because nothing of it is
prose any more. Today's body lived beside YAML-like frontmatter only because the two were one file.

## 4. The adapter

```ts
/** Today's padded ticket id, '003': the one key of a ticket in the board store and in its storage. */
type TicketNumber = string;
/** The hex SHA-256 of an artifact's bytes, computed by forge. To an adapter it is an opaque key. */
type ArtifactVersion = string;
/** 1.A's id of a storage, 'files', as `ticketArtifactStorage.adapterId` holds it. */
type StorageAdapterId = string;

/** A storage of tickets' artifacts [72], with the ticket scope only [173]. It holds bytes and no rule of the pipeline [73]. */
interface TicketArtifactStorage {
  readonly adapterId:   StorageAdapterId;   // what the pipeline record selects [72], [78]
  readonly adapterName: string;             // 'Files'
  readonly description: string;             // the files adapter's: 'On this machine, in <data>/tickets/'

  reachability(): Promise<StorageReachability>;

  /** Stores one version. A version the storage already holds is left as it is, never rewritten. */
  writeArtifactVersion(request: ArtifactVersionWrite): Promise<StorageWriteOutcome>;
  /** Every file name of the ticket with every version held for it, in no order the caller may rely on. */
  listArtifacts(ticketNumber: TicketNumber): Promise<StoredArtifactListing>;
  readArtifactVersion(request: ArtifactVersionAddress): Promise<StoredBytesReading>;

  /** The ticket's record, as opaque bytes; never listed as an artifact. */
  readTicketRecord(ticketNumber: TicketNumber): Promise<StoredBytesReading>;
  /** Replaces the record whole: a later read sees the old bytes or the new, never a mix. */
  writeTicketRecord(request: TicketRecordWrite): Promise<StorageWriteOutcome>;

  /** Removes every version and the record of the ticket; afterwards the ticket reads as never written. */
  removeTicket(ticketNumber: TicketNumber): Promise<StorageWriteOutcome>;
  /** Where a person finds the ticket's stored files, for a report or a button to name; null when it has no place on this machine. */
  locationOf(ticketNumber: TicketNumber): string | null;
}

interface ArtifactVersionAddress {
  ticketNumber: TicketNumber;
  fileName:     string;
  version:      ArtifactVersion;
}

interface ArtifactVersionWrite extends ArtifactVersionAddress {
  content: Uint8Array;
}

interface TicketRecordWrite {
  ticketNumber: TicketNumber;
  content:      Uint8Array;
}

type StoredArtifactListing =
  | { verdict: 'listed'; files: ReadonlyArray<{ fileName: string; versions: readonly ArtifactVersion[] }> }
  | { verdict: 'unreachable'; reason: string };

type StoredBytesReading =
  | { verdict: 'read'; content: Uint8Array }
  | { verdict: 'absent' }
  | { verdict: 'unreachable'; reason: string };

type StorageWriteOutcome =
  | { verdict: 'written' }
  | { verdict: 'unreachable'; reason: string };

type StorageReachability =
  | { verdict: 'reachable' }
  | { verdict: 'unreachable'; reason: string };
```

A reading is a verdict, never a throw (`.claude/rules/forge.md`). Every call is asynchronous, so a storage on another
system fits; the files adapter answers at once. Content is bytes [73]: the adapter never decodes, parses or hashes. The
file names forge passes are names a file system took in the job's folder (section 6.3): letters, digits, `.`, `-` and
`_`, never `.` or `..`, and so at most 255 bytes. Forge adds no length rule of its own, and the Delivers dialog has
none (spec: "Names and limits").

**The only callers.** Forge's side of the port, in the forge process that writes the board [78]. A write happens only
while one of the board's holds is held: after the Board's change returns and before the hold's own write
(section 6.2), so writes never race. No agent, script, Gaia or other client reaches an adapter, and an adapter's
connection settings stay on the machine [78].

### 4.1 The contract spec

`apps/forge/src/services/artifact-storage/TicketArtifactStorage.contract.spec.ts`, run by `runPortContract`
(`apps/forge/src/testing/PortContract.ts:14`) over a list of subjects, as `BoardStore.contract.spec.ts` does. Its
claims, each through the interface alone:

1. A written version reads back byte for byte: empty bytes, bytes that are no UTF-8, a byte-order mark, and 64 MiB,
   the largest file forge stores (section 6.1).
2. Every version of a file stays readable after later versions of it are written.
3. A second write of a version the storage holds leaves the first bytes as they are.
4. `listArtifacts` names each file name and each version written for it, and nothing else; the record is never in it.
5. A version, a file or a ticket never written reads `absent`; a ticket never written lists no file.
6. Two tickets are apart: one file name with one version in two tickets are two stored things.
7. File names that differ in dots and dashes stay apart (`a.b.md`, `a-b.md`, `.md`, `artifacts`, `meta.json`).
8. The record reads back as written, byte for byte, with no parsing (bytes that are no JSON included).
9. A record write replaces it whole; a read after it sees the new bytes.
10. `removeTicket` leaves the ticket's versions and record `absent` and touches no other ticket.
11. `reachability` answers a verdict.

Two subjects from the start: the files adapter on a scratch folder, and an in-memory adapter in
`apps/forge/src/testing/InMemoryTicketArtifactStorage.ts`. The second proves the contract says nothing only the files
adapter could meet ("would hold any other adapter", 2.B's "Done when"), and serves the specs of 2.D, 2.E and 2.F
without a folder. A later adapter joins the list.

Not in the contract, since the files adapter cannot show them: an `unreachable` answer, and names that differ only in
letter case (section 4.2).

### 4.2 The adapter on files

`apps/forge/src/services/artifact-storage/FilesTicketArtifactStorage.ts`, built with the tracker's data folder, and
its layout, `FilesTicketArtifactLayout.ts` beside it, the one file that names the paths of `<data>/tickets/<number>/`.

- A version is written through the atomic-file library's `createWholeFileAtomically`
  (`apps/forge/src/lib/atomic-file/AtomicFile.ts:163`): a temporary file renamed into place, whole or absent, and only
  when no file of that name is there (claim 3). The record is written through `writeFileAtomically` (`:101`), which
  replaces it whole. Both take text today; 2.B widens their `contents` to `string | Uint8Array`, as
  `writeOwnerOnlyFileAtomically` (`:106`) already takes, so bytes that are no UTF-8 pass (claim 1).
- `listArtifacts` reads `artifacts/`: each folder is a file name, each file in it a version, the extension taken off.
  A temporary file a crash left, `<target>.<pid>.<random>.tmp` (`AtomicFile.ts:32-33`), is passed over: a version's
  file name is 64 hex digits and its name's extension, nothing else.
- `removeTicket` removes `<data>/tickets/<number>/` and nothing else. Forge's read copies are removed by forge's side
  (section 6.3).
- `reachability` is always `reachable`; a folder it cannot write is an error of the write, answered as `unreachable`
  with the system's reason.
- **Letter case.** macOS's volume is case-insensitive by default: `Plan.md` and `plan.md` would be one folder. Forge's
  side treats two names that differ only in letter case as one name everywhere a name is matched or compared: at the
  hand-over [66], at "Update pipeline" across rows [156], and within one Delivers list [155], where an entry that an
  earlier entry covers once letter case is ignored is refused as fully covered, with the dialog's form of message
  ("`plan.md` also matches `Plan.md`.", spec: "Refusals"). Without the last, two "Exactly one" entries `Plan.md` and
  `plan.md` would pass the dialog, and one of them would always be missing at the hand-over [65]. The case never
  reaches the adapter. This is the run's own (section 13).

### 4.3 Which storages are installed

```ts
/** A storage this forge can use, installed on the machine, never loaded from the repository [78]. */
interface InstalledArtifactStorage {
  adapterId:   StorageAdapterId;
  adapterName: string;
  description: string;
  create(context: ArtifactStorageContext): TicketArtifactStorage;
}

interface ArtifactStorageContext {
  /** The tracker's data folder, `<tracker folder>/<PRODUCT_NAMES.DATA_FOLDER>`. */
  trackerDataFolder: string;
}

/** Today Files alone [163] (D14d). */
const INSTALLED_ARTIFACT_STORAGES: readonly InstalledArtifactStorage[] = [FILES_ARTIFACT_STORAGE];
```

In `apps/forge/src/services/artifact-storage/InstalledArtifactStorages.ts`, which also builds each storage from a
`Workspace`, deriving the data folder itself, so its callers name no path. "Installed on the machine" is, in this run,
shipped with forge: how a person installs a storage of their own is a later round. The list is what "Stored in"
offers, each with its reachability, through forge's side's `installedStorages()` (section 6): 2.G serves it, 2.H
draws it.

- A pipeline whose storage id is not installed is refused when it is stored, and "Apply" is refused for it (spec:
  "States without an artboard", "Apply refused because the chosen storage is not installed"). 2.D adds the refusal to
  the record's validation, with its words in `PipelineProblemWording.ts`.
- A ticket whose storage is not installed, or is unreachable, cannot be read or written: every read answers
  `unreachable`. The ticket is held as a ticket with a damaged `meta.json` is (section 6.2, "A held ticket"), with the
  storage's name and reason over its list. Nothing of it is moved to another storage [100]. This is Question 3's
  recommendation, built until User answers.

### 4.4 The boundary

The board store's rule holds the new port too (`.claude/rules/forge.md`, "Stored files"):
`apps/forge/architecture/StoreBoundary.spec.ts` flags a path under `tickets` in any shipping file outside its exact
lists (`:37`, `:52-80`).

- `FilesTicketArtifactStorage.ts`, `FilesTicketArtifactLayout.ts`, `InstalledArtifactStorages.ts` and
  `ReadCopyFolders.ts` (section 6.3) join `STORE_ADAPTER_FILES` (`:52`), each because it names a path under
  `<data>/tickets/` or builds a storage that does.
- `FilesTicketArtifactStorage` and `FilesTicketArtifactLayout` join `STORE_MODULE_NAMES` (`:29`), so no other
  shipping file imports them. `InstalledArtifactStorages` and `ReadCopyFolders` do not, since the pattern at `:43`
  flags every import of a listed module outside the adapter's files: the two composition roots
  (`apps/forge/cli/BoardStoreOf.ts`, `apps/forge/cli/hephaestus/HephaestusForeground.ts`) import
  `InstalledArtifactStorages` to build forge's side and hand it to the board store, and 2.F's `JobTicketDocuments.ts`,
  4.B's script hook launch and `clear`'s removal import `ReadCopyFolders` (section 6.3). Each of the two is on
  `STORE_ADAPTER_FILES` because it names a path; its importers name none, so they need no allowance, and
  `ALLOWED_STORE_LINES` (`:86-91`) keeps exactly its two lines.
- The board store's two new records add their folders to the `record-folder-join` pattern (`:37`), `ticket-states`
  and `artifact-sessions`, each planted in the spec's list of planted lines (`:232-237`), and their ingestion and
  writer folders, `apps/forge/src/adapters/ticket-states/` and `apps/forge/src/adapters/artifact-sessions/`, join
  `STORE_ADAPTER_FOLDERS` (`:71`).
- A new architecture spec, `apps/forge/architecture/ArtifactStorageBoundary.spec.ts`, holds that only
  `TicketArtifacts.ts` calls a method of `TicketArtifactStorage`, and that only the files adapter, the in-memory
  adapter, `InstalledArtifactStorages.ts`, `TicketArtifacts.ts` and the contract spec import its module. Its list is
  exact, as StoreBoundary's is. What a client needs of an adapter, `locationOf` and the installed storages with their
  reachability, it gets from `TicketArtifacts` (section 6), so no file outside the list calls one.

2.B adds the first three points' entries for its own files and writes the new spec; 2.D adds the records' entries.

## 5. The ticket's record: `meta.json`

`meta.json` is the record that [73]'s third call reads and writes, and the meta file of [131], which a hook may be
given. That one file is both is the run's own (B17). Its format is forge's whatever the storage is.

```ts
/** The ticket's record, stored as one JSON document. Its entries are only ever added [133]. */
interface TicketRecord {
  formatVersion: typeof TICKET_RECORD_FORMAT_VERSION;   // 1
  ticketNumber:  TicketNumber;
  entries:       TicketRecordEntry[];                    // in the order written
  /** SHA-256 of the writer's text of this document without `seal`. */
  seal:          string;
}

type TicketRecordEntry =
  | ArtifactVersionEntry
  | ArtifactWithdrawalEntry
  | SignOffEntry
  | WaiverEntry;
  // 5.H adds its entry of a recorded commit to this union (section 5.4)

interface ArtifactVersionEntry {
  entry:       'artifact-version';
  fileName:    string;
  version:     ArtifactVersion;
  byteCount:   number;
  at:          string;
  deliveredBy: ArtifactDeliverer;
}

/** A file a later hand-over of its row no longer held [66], a renamed Delivers entry's old file among them [151]. */
interface ArtifactWithdrawalEntry {
  entry:        'artifact-withdrawn';
  fileName:     string;
  rowId:        string;
  runIdentity:  string;
  at:           string;
}

/** One per file and per approval or sign-off hook [68]; the code's version is the commit that was taken [128]. */
interface SignOffEntry {
  entry:         'sign-off';
  subject:       { kind: 'artifact'; fileName: string } | { kind: 'code' };
  version:       ArtifactVersion | string;   // a commit for the code
  userId:        'USER';                     // until people have an identity [49], [68]
  approvalRowId: string;                     // the approval's `StepKey` or the sign-off hook's `HookId` (1.A choice 3)
  at:            string;
}

/** A granted waiver of an Acceptance item [150]: shown on the ticket, read by the landing, seen by a hook given the file. */
interface WaiverEntry {
  entry:            'waiver-granted';
  acceptanceItem:   number;                  // n of 'A<n>' in the ticket's own document
  reason:           string;
  userId:           'USER';
  reviewRound:      number;
  at:               string;
}

/** Who made a version, and at which row's step. `rowId` is always the delivering row: the step whose file it is. */
type ArtifactDeliverer =
  | { kind: 'agent';        rowId: string; runIdentity: string; jobId: string }   // a run of that row's agent
  | { kind: 'script';       rowId: string; runIdentity: string }
  | { kind: 'person';       rowId: string; userId: 'USER' }          // User's edit in Gaia or on the command line [77]
  | { kind: 'edit-session'; rowId: string; jobId: string }           // [40]
  | { kind: 'forge';        rowId: string };                         // the notes of a review of the code [128]
```

A row id is the stable id of 1.A's choice 3: a step's `StepKey`, a hook's `HookId`. `runIdentity` is [34]'s identity
of a run. An `agent` version always comes from a run of the delivering row's own agent; no other agent's job is
stamped with that row (section 8).

### 5.1 Why the record holds the files' versions

The handoff's table names sign-offs, waivers and commits. This note adds every version and withdrawal of every file:

- Forge, not the adapter, decides which version is current [73]. The record is where that answer is kept, written in
  the same order as everything else forge records of the ticket.
- A damaged file is told by comparing its bytes with the version the record names [77]. The record must name it.
- "Version `2b7e` · Spec, yesterday 15:40" and "2 earlier versions" (spec: "A ticket's artifacts") need who made each
  version and when. "Made from" [33] is not here: it is the run's, in the log (section 6.5).
- A pin [27] needs no field of its own: a version whose deliverer is `person` or `edit-session` on a row that is a hook
  pins the file.

Append-only entries keep [133] literal: "its entries are only ever added, so the file holds its own past". The current
state of a file is the last of its `artifact-version` and `artifact-withdrawn` entries.

A version is its hash: content that returns to an earlier text is that earlier version again. A hand-over whose bytes
hash to the file's current version adds no entry; the hand-over itself is still logged (3.14). **A sign-off passes an
approval only at the current visit of that approval:** it must be at the file's current version and given after the
flow last reached that approval [24], [146]. An earlier sign-off, at the same version or another, stays on record and
is shown ("Signed off at `51ab` · changed since", spec: "A ticket at an approval"), but the approval asks again. So
after `ticket reopen` a step that delivers the same bytes finds its file asked for again, as [146] says. When the flow
last reached an approval is part of the ticket's position (section 9); 5.B builds the passing rule.

### 5.2 How a damaged `meta.json` is told

The record holds the recorded versions of the other files, so it cannot be checked against a recorded version of its
own, and [133] keeps no earlier state of it. It carries a seal instead: the SHA-256 of the writer's text of the document
without its `seal` key. The writer writes every key in one fixed order, as `TicketDocumentsFileWriter.ts` does today,
so a record read and written back is byte for byte as it was.

Forge's side reads the record as one of these verdicts:

```ts
type TicketRecordReading =
  | { verdict: 'read';         record: TicketRecord }
  | { verdict: 'absent' }                                    // a ticket the storage never held
  | { verdict: 'damaged';      problem: TicketRecordProblem }
  | { verdict: 'older-format'; formatVersion: number }       // refused and set up again before 1.0 [46], [133]
  | { verdict: 'unreachable';  reason: string };

type TicketRecordProblem =
  | { code: 'not-json' }
  | { code: 'field-invalid'; field: string }
  | { code: 'seal-differs' }                                  // changed outside forge
  | { code: 'names-another-ticket'; storedTicketNumber: string };
```

A whitespace change parses to the same document, so it passes; any other change outside forge differs from the seal.
Why a seal and not a hash kept in the board store: the record is written through the adapter before the hold's own
write (section 6.2), so a crash between the two writes would mark a sound record damaged. The seal travels with the
bytes and is checked the same way whatever the storage. A person who rewrites the seal by hand defeats it, as a person
can rewrite any record of the board store; [77] guards against a change by mistake, not against the owner of the
machine. The seal as the damage check is the run's own (section 13).

A ticket whose record is damaged is held (section 6.2, "A held ticket"): none of its files can be judged and no
hand-over can be recorded. The record is never overwritten, as an unreadable record in the way is never overwritten
today (`apps/forge/src/services/tracker/LocalRecordAllocation.ts:18`). It shows the damaged-record screen of [117] with
`meta.json` named (spec: "A ticket whose record is damaged"); undoing the change in the folder restores it. 2.H draws
that variant of TK6 with the file name `meta.json`; no artboard draws it. How the held ticket behaves is Question 3's
recommendation, built until User answers.

### 5.3 What another adapter stores for it

The record's bytes, through `writeTicketRecord`, under the ticket. An adapter does not name it `meta.json` and never
lists it as an artifact [173]: "names no artifact of its own". `meta.json` is the name forge gives it, in the
pipeline's lists, in a hook's menu ("Kept by forge") and on a ticket [138], whatever the storage is. The files adapter
happens to write the record to a file of that name.

### 5.4 Room for 5.H and for the waivers

- The waivers have their entry now; 2.F writes it where `ReviewOutcome.ts` rewrites an Acceptance line today, and the
  landing reads it [150].
- 5.H designs the entry of a recorded commit (3.14: the step or hook, which run of it, start or end, the commit, the
  time) and adds it to the union. Nothing is released between stages [46], so 5.H adds it to format 1. A reader
  refuses an entry kind it does not know, as a field it does not know.
- The sign-off of the code is a `sign-off` entry with `subject.kind: 'code'` and the commit "Approve the code" took
  [128]; the review's number N is the count of these entries, this one included (3.5). 5.G writes it.

## 6. Forge's side of the port

`apps/forge/src/services/artifact-storage/TicketArtifacts.ts`, with the record's ingestion and writer in
`apps/forge/src/adapters/ticket-record/` (`TicketRecordIngestion.ts`, `TicketRecordWriter.ts`, its problems' wording
and frozen table), and the domain's types in `apps/forge/src/domain/tracker-model/@types/TicketRecord.ts` and
`@types/TicketArtifact.ts`. 2.B creates both type files with the ingestion and the writer; 2.D removes
`@types/TicketDocument.ts`, whose place they take, when it moves the documents onto them.

Forge's side is built with the installed storages and a lookup of each ticket's storage id, read from its
`pipelineVersion` (section 3); every call below that takes a ticket number goes to that ticket's storage.

```ts
interface TicketArtifacts {
  readTicketRecord(ticketNumber: TicketNumber): Promise<TicketRecordReading>;
  /** The file at a version; without one, at the current version the record names. */
  readArtifact(request: { ticketNumber: TicketNumber; fileName: string; version?: ArtifactVersion }): Promise<ArtifactReading>;
  /** The one call that serves a run the ticket's files (section 6.3). */
  readFilesForRun(request: FilesForRunRequest): Promise<FilesForRunReading>;
  /** The ticket's storage's `locationOf`: TK6's "Open the ticket's folder", or null for no button. */
  locationOf(ticketNumber: TicketNumber): string | null;
  /** What "Stored in" offers: every installed storage with its reachability (section 4.3). */
  installedStorages(): Promise<readonly InstalledStorageReading[]>;

  /** Done by the tracker pipeline only, after the Board's change and before the hold's write (section 6.2). */
  performArtifactWrites(queue: QueuedArtifactWrites): Promise<ArtifactWritesOutcome>;
}

interface InstalledStorageReading {
  adapterId:    StorageAdapterId;
  adapterName:  string;
  description:  string;
  reachability: StorageReachability;
}

type ArtifactReading =
  | { verdict: 'read';            fileName: string; version: ArtifactVersion; content: Uint8Array }
  | { verdict: 'not-delivered' }
  | { verdict: 'withdrawn';       lastVersion: ArtifactVersion }
  | { verdict: 'damaged';         problem: ArtifactContentProblem }
  | { verdict: 'unreachable';     reason: string }
  | { verdict: 'record-unusable'; reading: Exclude<TicketRecordReading, { verdict: 'read' }> };

type ArtifactContentProblem =
  | { code: 'no-content-under-the-version'; version: ArtifactVersion }
  | { code: 'content-differs-from-version'; version: ArtifactVersion };

/** What a change queued, per ticket, in the order it is written. */
interface QueuedArtifactWrites {
  tickets: ReadonlyArray<{
    ticketNumber:  TicketNumber;
    startsRecord:  boolean;                                   // filing (section 8)
    versions:      ReadonlyArray<ArtifactVersionWrite>;       // bytes already hashed
    entries:       readonly TicketRecordEntry[];              // appended to the record as read at the hold's start
  }>;
  removedTickets: readonly TicketNumber[];                    // after the hold's write (section 6.2)
}

type ArtifactWritesOutcome =
  | { verdict: 'written' }
  | { verdict: 'too-large'; ticketNumber: TicketNumber; fileName: string; byteCount: number }
  | { verdict: 'not-at-its-step'; ticketNumber: TicketNumber; fileName: string }
  | { verdict: 'unreachable'; ticketNumber: TicketNumber; reason: string };
```

`performArtifactWrites` checks again what the Board already judged, so the port holds the rule whoever calls it [127],
[149] (2.B's "Done when"): a version over the size limit answers `too-large`, and a change to a file not at its step
answers `not-at-its-step`. It reads the standing through an injected function,
`(ticketNumber, fileName) => ArtifactStepStanding['standing']`, which 2.B tests with a stub and 2.D wires to
`ArtifactStepUtil.standingOf` (section 9). Either answer there is a fault, since the Board refuses first, and the
tracker pipeline leaves with it as `unrepaired`.

### 6.1 Versions and the size of a file

The version is the SHA-256 of the bytes, computed on forge's side with `node:crypto`. Today's hash of a ticket body
and a document version is a 64-bit FNV-1a (`apps/forge/src/domain/tracker-model/utils/TicketBodyHashUtil.ts:2`). It is
kept for what it does today and not used for artifacts: an agent or a script delivers the bytes, a sign-off holds for a
version [24], [68], and an FNV collision can be made on purpose, so a crafted file could carry another version's
signature. The hash is computed outside the domain, which stays plain script (the same file's comment says why); the
domain compares versions as strings. The screens show a version by its first four hex digits.

The largest file forge stores is 64 MiB, until User answers Question 2, which asks whether there is a limit. The
hand-over (2.E) reads the job's folder before the Board's change and matches it (2.D's matching): a file over the limit
is not stored, and the hand-over's answer names it as too large, as it names a missing file, so the agent can repair it
[65]. A run that ends with an expected file still too large ends as one that ends with it missing [65]. The answer's
words are 2.E's: "`report.html` is 80 MiB; forge stores files of at most 64 MiB." `performArtifactWrites` refuses one
that reached it anyway (above), and the contract holds an adapter to 64 MiB (section 4.1, claim 1).

### 6.2 Damaged content and the order of writes

- **Damaged content** [77]. Every read hashes the bytes it got and compares them with the version it asked for. A
  mismatch, or a version the record names that the storage lacks, reads `damaged`: never an edit, never a new version.
  Forge does not use the file, and the ticket's head stays as its state is (spec: "A ticket whose record is damaged"):
  the ticket is not held and waits on no one. A run whose Context or Reads name the file still starts; the file is
  not handed to it, and its first message names it as damaged, beside the names that matched nothing (section 6.3).
  TK6's alert stands over the ticket's list until the change is undone. The ticket's list checks the current version
  of each file when it is listed; an earlier version is checked when it is read. This replaces `text-hash-differs`
  (`apps/forge/src/adapters/tickets/TicketDocumentContentFile.ts:24`). This follows TK6; that the run starts without
  the file is Question 3's recommendation, built until User answers.
- **A held ticket.** A ticket whose `meta.json` reads `damaged`, or whose storage is not installed or
  unreachable (section 4.3), cannot have a file judged or a hand-over recorded. So no run of it starts and no command
  writes to it; a run already running keeps its hand-over in its job's folder, and the pass hands it over once the
  ticket is usable again. The head stays as the ticket's state is, as TK6's does. So that the stall is never silent
  [162], the ticket is listed in what waits on User with the alert's words, under an attention kind of its own,
  `ticket-held` (section 12). Undoing the change, or the storage coming back, ends it at the next pass. This is
  Question 3's recommendation, built until User answers.
- **The write path.** The command face's appliers are synchronous: `ControlService.apply` returns its result, not a
  promise (`apps/forge/src/services/control/ControlService.ts:77`), and `commands.apply` runs it as the hold's change
  (`apps/forge/src/services/store/LocalFilesBoardStore.ts:104-110`). The store writes nothing when the change throws
  (`apps/forge/src/services/store/BoardStore.ts:1-3`, `:62-64`). So no adapter call happens inside a change, on either
  face:
  1. `writeTracker` (`apps/forge/src/services/tracker/TrackerPipeline.ts:179`) takes the lock, reads the board, then
     reads through forge's side the record of every ticket that is neither delivered nor abandoned, and opens the
     Board with them. A record that reads `damaged`, `older-format` or `unreachable` opens as such, and the Board holds
     that ticket.
  2. The change judges every artifact change against the Board and those records. A change to a file that is not at
     its step throws a `BoardRefusal` there (section 9). An accepted change is queued on the `BoardTransaction`:
     versions with their bytes, record entries, a record to start, a ticket to remove. The bytes of a hand-over are
     read from the job's folder and hashed before the transaction (2.E), so the change never reads a file.
  3. After the change returns, `writeTracker` hands the queue to `performArtifactWrites`: content first, then each
     ticket's record whole, then `commitHold` (`TrackerPipeline.ts:206`), then `removeTicket` for each removed ticket.
  4. An answer other than `written` in step 3 stops the write: the hold is not committed, and the command or the pass
     leaves as `unrepaired` with the reason. Content written before it is a leftover; a record written for one ticket
     before another's write failed is ahead of the board store, which the next point allows.

  A refusal thus writes nothing, as the store promises. The files this touches: `BoardTransaction.ts` (the queue),
  `TrackerPipeline.ts` (the records read, the writes done), `LocalFilesBoardStore.ts` (its options take forge's
  side), `BoardStore.ts` (its docblock), `BoardStore.contract.spec.ts`, and the two composition roots, which build
  forge's side (section 4.4). `ControlService.ts` and the appliers' signatures do not change. 2.D owns them in stage 2
  (section 12).
- **The order.** Content first, then the record, then the board's hold. A version the storage holds that the record
  does not name is a leftover of a crash and is passed over; it goes with `removeTicket`. The record may be ahead of
  the board store, never behind: the Board derives what it needs from the record (section 9), so the next pass acts on
  an entry the last hold wrote before it crashed. A hold that finds a record entry that no log record names logs it
  then; 2.D builds that check over the entries of open tickets.
- **A leftover record at filing.** A crash between starting a record and the hold's write leaves a record that no
  ticket state names. Ticket numbers come from the board store alone (`TicketStore.ts:175-195`), so the next filing
  takes that number again. A record that no ticket state names is a crash leftover: starting a record at filing removes
  it with `removeTicket` and writes the new one in its place. A record that a ticket state names is never replaced.
- **Removal.** `clear` [166] is the reverse order: the board's state goes in the hold, then `removeTicket` for each
  ticket after `commitHold`. A crash between the two leaves records that no ticket state names, removed when their
  number is filed again or by the next `clear`. So no ticket state ever names a record that is gone.
- **Reads.** A read may happen anywhere, inside a change of the transaction face included; only writes are queued. The
  lock-free read side stays synchronous (`StoreReadFace.readBoard()`, `BoardStore.ts:75-96`), and its Board holds no
  record. A reading that needs one, the ticket's list or a sign-off count, reads it through forge's side beside it.
  No content is loaded into the Board. Where the domain judges text (the Acceptance items of the ticket's own
  document at the landing), the service reads it through `readArtifact` first and hands the text in.
- **The older format.** 2.D raises the board store's format version, so a tracker that still has ticket files under
  `<data>/tickets/` or a `ticket-documents/` folder is refused whole as older, with `OLDER_FORMAT_ADVICE`, never read
  half [46]. A `meta.json` of an older format reads `older-format` and the ticket is refused the same way.

### 6.3 The one call that serves a run the ticket's files

```ts
interface FilesForRunRequest {
  ticketNumber: TicketNumber;
  /** The run's Context or Reads entries of kind `delivered-file` and `kept-by-forge` (1.A section 3.4): names, `*` allowed. */
  namedFiles:   readonly string[];
}

interface FilesForRunReading {
  /** Every current file that matches a name, each once, at its current version; `meta.json` as the record stands now. */
  files:        ReadonlyArray<{ fileName: string; version: ArtifactVersion | null; content: Uint8Array; keptByForge: boolean }>;
  /** Names that match no delivered file: a step that was off, a file not delivered. */
  unmatched:    readonly string[];
  /** Current files forge will not use (spec: TK6): not handed, named to the run as damaged; the run still starts. */
  damaged:      readonly string[];
  /** An unusable record or a storage not installed or unreachable: the ticket is held and the run does not start (section 6.2). */
  heldBy:       Extract<ArtifactReading, { verdict: 'record-unusable' | 'unreachable' }> | null;
}
```

`readFilesForRun` is the one call for a ticket's files. Every launch reads them through it, when the run starts, and
by no path of its own: a step's agent (2.F, through `JobTicketDocuments.ts`, as labelled data or a read-only copy
[19], [70]), a hook's agent (4.C), a script hook (4.B), and the edit session (5.D).

- **Ordinary artifacts:** each current file whose name matches an entry, at its current version, checked.
- **`meta.json`:** the record's bytes as the storage holds them at the call, every entry written before it included
  [131], [135]. It has no version (`null`): [133] keeps no earlier state, and [135] keeps it out of the versions that
  decide a hook's runs. 2.B builds the call for stored artifacts; 5.H adds this answer.
- **The notes of a review**, `code-approval-notes-N.md`: ordinary stored artifacts of the ticket, matched by the hook's
  entry for them [137], with `keptByForge: true`.
- **The constitution** is no ticket's file. A Context entry `{ kind: 'constitution' }` (1.A section 3.4) is the board
  document `forge/constitution.md` [87], read by 2.C at the main line's commit, as every board document is [173]. The
  launch reads it there and joins it to this call's answer: 2.F for a step's agent, 4.C and 4.B for a hook, 5.D for
  the edit session.
- **The request** (section 8) is no file either: 2.F hands it to the first step's agent in its first message.

A script never fetches [115]. 4.B writes the call's answer to `<data>/tickets/read-copies/<number>/<run identity>/`,
one file per name, read only, and passes the paths in the launch arguments. The folder is forge's, whatever the
storage is [115]; it goes when the run ends, and one a crash left goes when the ticket's next run starts. An agent's
read-only copy of a file that is not text [70] uses the same folder (2.F), so there is one mechanism for a copy. One
forge-side module names that folder, `apps/forge/src/services/artifact-storage/ReadCopyFolders.ts` (2.B), on
`STORE_ADAPTER_FILES` and off `STORE_MODULE_NAMES` (section 4.4); 4.B and 2.F write through it, and `clear` removes
`read-copies/<number>/` through it when it removes the ticket.

### 6.4 The edit session's state

Today's document record holds, beside versions and approvals, the comments, proposals and their counters, the
proposal mode and the version the agent called ready
(`apps/forge/src/domain/tracker-model/@types/TicketDocument.ts:140-151`). They are neither content nor sign-offs, so
the adapter does not hold them [78]. They move to a board-store record per ticket, keyed by file name:

```ts
/** `<data>/artifact-sessions/<number>.json`: the edit session's state of each file, in the board store. */
interface StoredArtifactSession {
  formatVersion: typeof ARTIFACT_SESSION_FORMAT_VERSION;   // 1
  ticketNumber:  TicketNumber;
  files:         Record<string, ArtifactSessionOfFile>;     // keyed by file name
}

interface ArtifactSessionOfFile {
  messages:           DocumentMessage[];      // today's type, moved
  proposals:          DocumentProposal[];     // today's type; `baseNumber` and `appliedNumber` become versions
  proposalMode:       ProposalMode;           // today's type, moved
  /** The version the agent called ready; today's `readyAtNumber`. */
  readyAtVersion?:    ArtifactVersion;
  nextMessageNumber:  number;
  nextCommentNumber:  number;
  nextProposalNumber: number;
}
```

Its ingestion and writer are in `apps/forge/src/adapters/artifact-sessions/`, the ticket state's in
`apps/forge/src/adapters/ticket-states/`, each a separate ingestion class and writer with a frozen table of its
problems (handoff section 6). 2.D moves those of the spec and the plan; 5.D makes them serve any markdown artifact.

**The old documents endpoint until stage 5.** `tickets/{ticketId}/documents` keeps answering (2.G). Its fields come
from the new places: a version's number is its place among the file's `artifact-version` entries, 1 the first; the
approvals are the file's `sign-off` entries, numbered the same way; `proposalMode` and `readyAtNumber` from the
session record, the version turned into its number; `constitutionCommit` and the plan's `onSpecNumber` from the run's
"made from" in the log (section 6.5), `onSpecNumber` as the number of the spec's version the plan's run read. The
document keeps its shape, so its contract version does not change. 2.G maps it in `TicketDocumentsMappingUtil.ts`.

### 6.5 What a version was made from

An approval shows what a version was made from [33] (spec: TK1, "Made from: ticket version `9a20` · main at
`3e1b77`"). It is the run's, not the version's: a run of an agent or a script reads its files and the main line, then
hands over. So the log's hand-over record (3.14, 2.D's type, 2.E writes it) carries `madeFrom`: each file the run read,
with its version, and the main line's commit the run started from. A screen reaches it from a version entry by its
`runIdentity`. A version that a person or the edit session made was made from the version before it. 5.B and 5.F show
it at an approval.

### 6.6 The job's start record and Customs

Two Customs checks hold a ticket's text as the job's start found it: `ticket-content-changed`, against the
frontmatter's `contentHash` (`apps/forge/src/services/lifecycle/CustomsTicketChecks.ts:7-8`, fed by
`apps/forge/src/services/hephaestus/BuildJobCustoms.ts:96-97`), and `ticket-documents-changed` (`:14`), against the
spec's and plan's heads. Both read fields of the stored job-start record, `contentHashAtLaunch` and
`documentVersionsAtLaunch` (`apps/forge/src/adapters/job-start/JobStartIngestion.ts:12`, `:37`, `:51`), stamped by
`apps/forge/src/services/hephaestus/JobLaunch.ts:68`.

Both checks go. A build or a review runs after the Ticket phase, where the ticket's own document, the spec and the
plan are past their step and refused every change [149]; `ticket reopen` returns to the build, after them [146]. So
nothing they guard can change under a job. The two fields leave the job-start record, and
`JOB_START_FORMAT_VERSION` (`JobStartIngestion.ts:8`) becomes 2; a start record of format 1 is refused [46]. The
callers that fill them with `''` (`apps/forge/src/services/lifecycle/MergeRun.ts:99`, `:155`,
`PipelineAgentSessions.ts:354`, `DocumentAgentSessions.ts:385`) drop them. 2.C removes the checks and their reasons
(`@types/CustomsVerdict.ts:15-16`, `@types/CustomsSubject.ts`) on 2.F's lines; 2.F owns the rest (section 12).

## 7. A ticket's list of artifacts

`listTicketArtifacts` gives 2.G what spec: "A ticket's artifacts" and TK7 show. It joins three sources: what the
pipeline the ticket runs on will deliver (each row's Delivers, section 9's view), the record, and the storage's checks.
It lives in its own file, `apps/forge/src/services/artifact-storage/TicketArtifactListing.ts`, built by 2.D over
`TicketArtifacts`' reads and `ArtifactStepUtil`, and 2.G maps it into documents.

```ts
interface TicketArtifactListingEntry {
  fileName:            string;                          // a Delivers entry with `*` while nothing matched it
  group:               'ticket' | 'build' | 'review' | 'merge' | 'after-the-merge';
  /** The row whose entry matched; null for a file forge keeps. */
  deliveringRowId:     string | null;
  /** The Delivers entry the file matched, with what it expects; null for a file forge keeps. */
  deliversEntry:       DeliversEntry | null;
  standing:            'not-delivered-yet' | 'delivered' | 'withdrawn' | 'damaged' | 'not-delivered';
  /** The current version with who made it and when ("Version `2b7e` · Spec, yesterday 15:40"). */
  currentVersion:      ArtifactVersionEntry | null;
  earlierVersions:     readonly ArtifactVersionEntry[];
  /** The approvals whose "You must sign off" names the file; empty is "Also available". */
  signedOffAt:         readonly string[];
  signOffs:            readonly SignOffEntry[];
  /** Section 9; null for a file forge keeps. */
  stepStanding:        ArtifactStepStanding['standing'] | null;
  keptByForge:         boolean;
  /** For `meta.json`: the time of its last entry ("Kept by forge, today 10:41"). */
  lastWrittenAt:       string | null;
}
```

The order is the pipeline's [138]: the ticket's own document first, then `meta.json`, then each
`code-approval-notes-N.md` whose review has happened, then the rest by row, with "After the merge" last [119]. A
withdrawn file stays listed with its versions readable [66]; a Delivers entry with `*` counts its files and its
withdrawn ones from the entries that share its `deliversEntry` (TK7: "`illustration-*.html` 1 file · 1 withdrawn").
`not-delivered` is a file whose row ended without it, a hook that could not run (TK8).

What the pipeline "will deliver" leaves out a step that is switched off [93], the steps of the route the ticket does
not take, and the hooks of a dormant hook point [38]. A file one of them delivered earlier stays listed with its
versions. A group that holds nothing is not shown (spec: "a phase that delivers nothing has no group").

## 8. The ticket's text

The ticket's text is the file its route's first step delivers: `ticket.md` on "Single ticket", `spec.md` on "Spec,
then plan" [140], an artifact like any other with versions and sign-offs. It is written by the ticket's own agent, the
Ticket or the Spec agent [123], [142], and by User at its step (handoff section 9). The two names are forge's defaults
[163]; a board may rename them in the step's Delivers.

- **Which entry is the ticket's own document.** The first entry of the Ticket or Spec step's Delivers. It must expect
  "Exactly one" and hold no `*`, since the ticket has one text. 1.A places that refusal in the record (the dialog of
  PD17 and PD18); it is the run's own (section 13).
- **Filing writes no version.** Filing creates the ticket's state in the board store, with `pipelineVersion`, and
  starts its empty record in the ticket's storage (section 3). What the filer wrote (the product owner's job, a worker's finding, User on
  the command line) is the ticket's `request`, in its state. The first step's agent gets the request as labelled data
  in its first message [19] (2.F) and writes version 1 of the own document, stamped `agent` with its own row and run.
  So a filed ticket lists its own document as "Not delivered yet" until that agent delivers (spec: TK5). The product
  owner's job is no run of the Ticket or the Spec step, and it never delivers a file of a row [142], [140]. What the
  product owner writes into a request stays as its prompt says today; 6.A changes that prompt.
- **The request** is the board's state. It is set at filing and edited by `ticket edit` (below) while the ticket is a
  draft whose first step has not started, as the product owner edits its own drafts today; once that step started it
  is read only. A track-merge ticket, filed `committed` with forge's own text (`apps/forge/docs/cli.md`, "Tracks"),
  has no Ticket phase: its text is its request, and it has no own document.
- **Its name is read from the ticket's version**, never stored: the first Delivers entry of its route's first step in
  the version `pipelineVersion` names (section 3). A ticket reads that version for its whole life, a draft included
  (1.A section 3.7), so neither a route switch [43] nor a renamed entry [151] in a later version reaches it, and the
  name never changes under it. Were User to take 1.A's Question 3 otherwise, section 14's Question 1 says what 2.D
  builds instead.
- **Editing an artifact** is one command for any artifact, by its ticket and its file name [140]: the command kind
  `artifact-edit` with a ticket, a file name and the new text, and its verb `artifact edit <ticket> <file name>
  (--file <path|-> | --text <text>)`. It replaces `ticket edit`'s `--body`, `--body-file` and `--append`. It is refused
  once the file is past its step [149], with a new reason, `artifact-not-at-its-step`, in place of
  `content-of-a-committed-ticket` (`apps/forge/src/domain/tracker-model/BoardRefusal.ts:79`, thrown at
  `TicketEdits.ts:59`). `ticket edit` keeps `--title` and edits the request: the board's state, no artifact. The
  product owner's relayed `ticket-edit` (`apps/forge/src/services/control/Bouncer.ts:82`) stays, and edits the title
  and request of its own drafts only; it is no relayed artifact edit. Help, `docs/cli.md` and the installed files that
  name `ticket edit` change, and `INSTALL_VERSION` is raised (section 12).
- **The committed text** is the current version of the ticket's own document once it is past its step. It can no
  longer change, so `committed-content/` and the frontmatter's `contentHash` have nothing left to do and go.
- **Nothing is appended** [123]. `## Handoff`, `## Review <round>`, a waived Acceptance line and an answer under
  `## Questions` are written by nothing (2.F); a waiver is an entry of the record [150], an answer a record of the log
  [152].

## 9. An artifact's step

[127]: an artifact changes only where it is made, by the row that delivers it and, where an approval signs it off,
until that approval has signed. [149]: past its step it is read only for everyone. [146]: after `ticket reopen` a later
step's files are at their step again when the flow reaches it. [154]: no rewound ticket.

```ts
/** Where a file may change: computed from the pipeline the ticket runs on, never stored. */
interface ArtifactStepSpan {
  fileName:             string;
  /** The row whose Delivers entry matches the name, first in the pipeline's order. */
  deliveringRowId:      string;
  /** The first approval after that row whose "You must sign off" holds the name; null when none does. */
  closingApprovalRowId: string | null;
}

interface ArtifactStepStanding {
  fileName:        string;
  standing:        'before-its-step' | 'at-its-step' | 'past-its-step';
  span:            ArtifactStepSpan;
  positionRowId:   string;          // where the ticket is in the flow
  closingSignOff?: SignOffEntry;    // the sign-off that closed it, when one did
}

/** The pipeline a ticket runs on, each part from the version [43] and 1.A section 3.7 give it. */
interface TicketPipelineView {
  ticketPhase:  TicketPhase;                         // with its route: the version `pipelineVersion` names, draft or not
  hookPoints:   Record<HookPointName, Hook[]>;       // per hook point, the version 3.A records; the applied version until then
  buildPhase:   BuildPhase;                          // the applied version, as every later part; the ticket's own
                                                     // version where its route is not the applied one's (1.A 3.7)
  reviewPhase:  ReviewPhase;
  mergePhase:   MergePhase;
}
```

`ArtifactStepUtil` (2.D) has two pure members: `spanOf(view, fileName)` and `standingOf(view, position, record,
fileName)`. 2.D composes the `TicketPipelineView` in the Board from the stored versions; the ticket state's
`pipelineVersion` says which version the route and the Ticket phase come from, the lowest version that exists for
`null` or a number that names no version file (1.A section 3.7).

The fields that mark a file past its step, all stored elsewhere and read together by `standingOf`:

| Field | Where it is stored |
| --- | --- |
| The Ticket phase's rows, each row's Delivers and each approval's "You must sign off" | The board store: the version `pipelineVersion` names, for a draft too; the lowest version that exists for `null` or a number that names no version file (1.A section 3.7) |
| The hooks of each hook point | The board store: the version the ticket entered that hook point with (3.A); the applied version until 3.A |
| The rows after the Ticket phase | The board store: the applied version; the version `pipelineVersion` names where the ticket's route is not the applied version's (1.A section 3.7) |
| The ticket's position: the row it is at, running, returned to or waiting, and since when it is there | The board store: derived from the status and jobs in stage 2, the stored state of 3.A and 3.B from stage 3 |
| The latest `ticket-reopened` and the row it returned the ticket to | The log |
| Each `sign-off` entry: `subject.fileName`, `approvalRowId`, `at` | `meta.json` |

The rule:

- **at its step** when the position is the delivering row, or lies after it and at or before the closing approval, and
  the closing approval has not signed the file at its current visit (section 5.1);
- **before its step** when the position lies before the delivering row: a new ticket, or a later step's file after
  `ticket reopen` [146];
- **past its step** otherwise.

Every change to a file that is not at its step is refused: a hand-over (2.E), User's edit and the edit session's
(2.D, then 5.B and 5.D). The Board refuses it inside the change, with `artifact-not-at-its-step`, so nothing is
written (section 6.2); `performArtifactWrites` checks it again (section 6). The adapter never refuses [73]. A hand-over
must also come from a run of the delivering row; a name another row delivers is refused there [66].

Why computed and not a stored mark: many paths move a ticket (3.A exists to list them), and a stored mark is wrong the
moment one path forgets it. A function of where the ticket is cannot be. Reading the sign-offs from the record is safe
because the record is written before the hold that acts on it (section 6.2).

What follows:

- With no closing approval, a file is at its step only while its row runs or is returned to (D17a, [149]).
- A returned row may deliver again until the closing approval has signed the file; after that no return reopens it
  [127]. `ticket reopen` does, for the rows after the step it returns to [146], and the sign-offs stay on record and
  are asked again [24].
- With an approval switched off [93], [97], the next approval that signs the file closes it, or none does.
- A file signed off at two approvals [25] is closed by the first; the second signs a file that no longer changes, and
  its "Open" opens read only. This reads "where it is made" and "nothing later rewrites it" of [127] with [149]: the
  second approval is not where the file is made. Listed in section 13.
- The span is per file and per sign-off: at an approval with two files, the one signed is past its step while the other
  is still at its step.
- `meta.json` is no file of a row: forge appends to it, and no command edits it. A notes file is written once, at its
  review, and is past its step from then on [127].

## 10. The artifacts forge makes itself

No Delivers names them; they count as delivered by forge for [156]; they sit right after the ticket's own document
[138].

| File | Written by | Versions | Built in |
| --- | --- | --- | --- |
| `meta.json` | Forge's side, at every entry | None kept; the latest state only [133] | 2.B (the record), 5.H (its answer to a run) |
| `code-approval-notes-N.md` | The approval of the code, from the command's text as written, empty included [128] | One: a second version is refused always | 5.G, queued with `deliveredBy: { kind: 'forge' }` |

An empty notes file is stored, though an empty hand-over by an agent is "empty" by [65]: [128] makes an empty file a
good one. 2.D's second kind of artifact, "one that forge delivers and no entry names", is the `forge` deliverer.

## 11. Withdrawal and earlier versions

A hand-over of a row that no longer holds a file the row delivered before appends an `artifact-withdrawn` entry [66];
a renamed Delivers entry is that case [151]. The file's versions stay in the storage and readable through
`readArtifact` with a version. A later hand-over of the same name delivers it again as a new version entry. Nothing is
ever removed from a ticket but by `removeTicket`.

## 12. Who builds what

The order of merging in stage 2: 2.B before 2.D, so 2.D builds on the port; 2.B holds the standing behind its injected
function (section 6), tested with a stub, and 2.D wires `ArtifactStepUtil.standingOf` in.

| Part | Package |
| --- | --- |
| The adapter interface, the contract spec, the files adapter and the in-memory one, the installed list, the atomic-file library's bytes, `ArtifactStorageBoundary.spec.ts`, the boundary entries of its own files | 2.B |
| Forge's side: hashing, the damaged verdicts, the record's ingestion, writer and seal, `@types/TicketRecord.ts` and `@types/TicketArtifact.ts`, `readFilesForRun` for stored files, `performArtifactWrites` with its size check and its standing check behind the injected function, `locationOf` and `installedStorages`, the leftover record at filing, `ReadCopyFolders.ts` | 2.B |
| `forge/`, its one commit, the refused landing, a board document's versions as commits, the constitution read for a run's context; the two Customs checks removed; `BoardRefusal.ts`'s `artifact-not-at-its-step` with its wording in `OperationRefusalWordingUtil.ts`; `INSTALL_VERSION` with the install recording and both frozen tables of what is installed | 2.C |
| The ticket's state and the session record in the board store, their ingestion and writers, the ticket file and `committed-content/` gone, the request, the ticket's text as its own document, `TicketDocument.ts` removed, Delivers matching with letter case, withdrawal entries, `ArtifactStepUtil` and the `TicketPipelineView`, the storage and the own document's name read from `pipelineVersion`, the write path of section 6.2 with the held ticket and its `ticket-held` entry, `TicketArtifactListing.ts`, the log's `madeFrom`, the storage id's refusal, the raised board-store format | 2.D |
| The hand-over: the folder read and hashed before the transaction, the size answer; the `artifact-edit` kind and verb, `ticket edit` without its body options, in the command files, help and `docs/cli.md`; the installed files that name `ticket edit` or the ticket file | 2.E |
| The waiver entry, agents' context through `readFilesForRun` with the constitution joined, the request in the first step's first message, the job-start record's format 2 | 2.F |
| `listTicketArtifacts` as documents, a file's bytes, the installed storages with their reachability and the ticket's folder through `TicketArtifacts`, the `ticket-held` attention kind in `BoardAttentionKind` and `MonitorAttentionKind`, the old documents endpoint mapped from the new places | 2.G |
| TK2, TK5, TK6 (and its `meta.json` and storage variants), the storage dialog, the held ticket in Gaia's inbox (`WaitingOnUser*`) | 2.H |
| The ticket's position stored, with since when, read by `standingOf` | 3.B |
| The hooks per hook point in the `TicketPipelineView` | 3.A |
| The script hook's read copies, through `ReadCopyFolders.ts` | 4.B |
| An agent hook's context through `readFilesForRun` | 4.C |
| Sign-off entries and the passing rule of section 5.1; the edit kind in the contract | 5.B |
| The edit session through `readFilesForRun` and the session record | 5.D |
| "Made from" shown at an approval | 5.B, 5.F |
| The notes file and the code's sign-off entry | 5.G |
| The commit entry, `meta.json` in `readFilesForRun`, the kept refs dropped with the record [166] | 5.H |

**Lines handed between packages.** 2.D hands 2.E the `artifact-edit` kind for `ControlCommand.ts`, `CommandTable.ts`
and `HelpText.ts` (2.E's in stage 2, handoff owner table); 2.D hands 2.C the reason `artifact-not-at-its-step` for
`BoardRefusal.ts` and its words for `OperationRefusalWordingUtil.ts` (`:649` today), and 2.F the line in
`TicketEdits.ts`, which throws it and is 2.F's. 2.F hands 2.C its lines for `CustomsTicketChecks.ts` and
`@types/CustomsSubject.ts`, `@types/CustomsVerdict.ts`. 2.E hands 2.C the line for `InstallVersion.ts`: `ticket edit`
loses its body options, and installed files change.

**Files that no package of stage 2 names**, found by three searches of shipping code (`ticket\??\.body\b`;
`frontmatter\.contentHash|contentHashAtLaunch|ticketContentHash|committedContent|CommittedContent|restoreKeptTicketContent|committed-content`;
the store's own files). `.frontmatter` and `TicketFrontmatter` are read by about a hundred shipping files; they stay as
they are, since the domain keeps `frontmatter` in memory (section 3). This note proposes each owner; the session writes
them in the run's `README.md` when it cuts the stage. Files in `apps/forge/`:

| File | Why it changes | Proposed owner |
| --- | --- | --- |
| `src/services/tracker/TicketStore.ts`, `LocalRecordAllocation.ts`, `LocalStoreLayout.ts`, `constants/LocalStoreFiles.ts`, `TrackerPipeline.ts`, `TrackerReader.ts`, `BoardTransaction.ts`, `src/services/tracker/@types/BoardRecords.ts`, `src/domain/tracker-model/BoardRecords.ts` | The ticket's state and the write path; 1.C's in stage 1 | 2.D |
| `src/services/store/BoardStore.ts` (`listTickets(): TicketListing`), `LocalFilesBoardStore.ts`, `BoardStore.contract.spec.ts` | The port's ticket listing, its options, its ticket-text clause | 2.D |
| `cli/BoardStoreOf.ts`, `cli/hephaestus/HephaestusForeground.ts` | Build forge's side and hand it to the store | 2.D |
| `architecture/StoreBoundary.spec.ts` | The entries of section 4.4 | 2.D, with 2.B's lines for its own files |
| `src/domain/tracker-model/TicketMoves.ts`, `Tracks.ts`, `IntakeCloses.ts`, `src/services/control/TicketControls.ts` | Read the body or `contentHash`; the request, filing and the edit's applier | 2.D |
| `src/shared/@types/CommittedContentProblem.ts`, `UnreadableTicketProblem.ts`, `src/adapters/UnreadableRecordProblemWording.ts` | Problems of the kept content and the ticket file, which go | 2.D |
| `src/services/hephaestus/JobLaunch.ts`, `BuildJobCustoms.ts`, `DocumentAgentSessions.ts`, `PipelineAgentSessions.ts`, `src/adapters/job-start/`, `cli/hephaestus/DocumentLaunchText.ts` | The job-start record's two fields, the documents' agents reading the body | 2.F |
| `src/services/lifecycle/MergeRun.ts` | Builds a Customs subject with the two fields | 2.C |
| `cli/tickets/TicketReadingSubcommands.ts`, `src/adapters/utils/TicketJsonUtil.ts` | `ticket show` prints the body | 2.E |
| `src/services/render/PagePayloadAssembly.ts` | Reads the body | 2.G |
| `src/shared/monitor/AttentionEntries.ts` | The held ticket's `ticket-held` entry (section 6.2) | 2.D |
| `cli/testing/ReadyTicketFiling.ts`, `cli/testing/BuildJobDrive.ts`, `cli/hephaestus/HephaestusBuildJob.frozenRoute.spec.ts` with the stage's amendments of `FrozenOneTicketRoute.json` (0.C sections 6, 7) | Filing no longer edits a body (`ticket edit --append` goes) and the Ticket step's agent delivers `ticket.md` (section 8); the frozen spec reads the status from the ticket state, not the ticket file (0.C section 3) | 2.E, which owns the stage's drive and verbs, with 2.D's line for the status reader |
| `resources/templates/SessionInstructions.md`, `resources/prompts/ProductOwnerPrompt.md`, `skills/agent-po/SKILL.md` | Name `ticket edit` for the body (`SessionInstructions.md:23`, `ProductOwnerPrompt.md:9`, `SKILL.md:136`) | 2.E |

Files already owned in stage 2 that these searches also return: `Reference.md` (`:42`, `:69`, `:87-90`) and
`TicketBody.md`, 2.E's; `Landing.ts`, `CustomsTicketChecks.ts` and `@types/CustomsSubject.ts`, 2.C's; `TicketEdits.ts`,
`AgentQuestions.ts`, `TicketByHandControls.ts`, `JobTicketDocuments.ts`, `LaunchFacts.ts`, `ReviewOutcome.ts` and
`HephaestusWording.ts`, 2.F's; `src/adapters/tickets/`, `TicketDocumentReadinessUtil.ts`, `Board.ts` and
`TicketDocumentStore.ts`, 2.D's.

## 13. The run's own

Mechanics and readings this note decides, listed so a reviewer can find them:

- The layout inside `<data>/tickets/<number>/`: `meta.json`, `artifacts/<file name>/<version><ext>`, the extension
  left off past 16 bytes; forge's read copies in `<data>/tickets/read-copies/<number>/<run identity>/`.
- `<data>/ticket-states/<number>.json` and `<data>/artifact-sessions/<number>.json` in the board store, each with a
  format version, an ingestion class and a writer.
- `meta.json` holds every version and withdrawal beside the sign-offs, waivers and commits, as append-only entries,
  with a seal as the only check of its damage.
- A version is a SHA-256; shown by four hex digits.
- The adapter has no call that answers "the latest" version; forge's side reads the record and reads at the version it
  names. The adapter has three calls [73] does not name: `removeTicket`, `locationOf`, `reachability`.
- Writes are queued during a change and done after it, before the hold's own write; a record no ticket state names is
  a crash leftover, replaced at filing.
- Two names of one ticket that differ only in letter case count as one name: at the hand-over [66], at "Update
  pipeline" [156], and within one Delivers list as a fully covered entry [155].
- The ticket's own document is the first Delivers entry of the route's first step, "Exactly one" and with no `*`.
- Filing writes no version; the filer's text is the ticket's request in the board store, edited by `ticket edit` until
  the first step starts.
- The ticket's storage and its own document's name are read from its `pipelineVersion`, never stored; a ticket filed
  with `null` keeps its record in Files [100].
- The title is edited as today: refused from `committed` on.
- One `artifact-edit` kind and verb for every artifact; `ticket edit` keeps the title and the request.
- A sign-off passes an approval only at the current visit of that approval [24].
- A file signed off at two approvals is closed by the first.
- A damaged file: the ticket keeps its state (TK6) and a run starts without the file, named to it as damaged. A
  damaged `meta.json` or a storage not installed or unreachable holds the ticket, listed in what waits on User under
  `ticket-held`. Both are Question 3's recommendation, built until User answers.
- The two Customs checks of a ticket's text and documents go, and the job-start record's format becomes 2.
- "Made from" is the run's, carried by the log's hand-over record.
- No length rule of forge's own on a file name: the job's folder's file system bounds it.
- The largest file stored is 64 MiB, until User answers Question 2.

## 14. Questions for User

### Question 1. A draft when its Ticket phase changes under it: folded into 1.A's Question 3

Answered by User on 1 December 2026: Claude's recommendation, recorded as decision 176.

Blocks: nothing of its own. User answers 1.A's Question 3; this entry says what 2.D and 2.F build for each answer.

A ticket reads its route and its Ticket phase from the version it was filed under, a draft included (1.A section 3.7,
section 3 here). So a route switch or a renamed Delivers entry of the first step never reaches a ticket already
filed: under 1.A's recommendation there is no draft whose text changes under it. What 2.A builds for each of 1.A's
answers:

- **1.A's a, a ticket keeps the route it started on** (Claude's recommendation there, built until User answers).
  Nothing more: the own document's name is read from the ticket's version (section 8).
- **1.A's b, a ticket not yet committed takes the new route at its next step.** The Ticket phase of a draft is then
  read from the applied version until its commit, and the own document's name with it. The new first step's agent
  gets the old document beside the request and delivers its own file; the old one is withdrawn, its versions
  readable [66], [151]. 2.D would then store the version a ticket was committed under beside `pipelineVersion`.
- **1.A's c, "Update pipeline" refuses a route switch while a ticket is in its Ticket phase.** Nothing more here.

### Question 2. The largest file forge stores

Answered by User on 1 December 2026: Claude's recommendation, recorded as decision 181.

Blocks: 2.B (the contract's claim and `performArtifactWrites`) and 2.E (the hand-over's answer).

No decision bounds a file's size; [62] allows any format. Forge reads a file whole to hash it, to store it and to hand
it to a run, and an agent can write a file of any size in its folder. A person sees a bound when an agent's file is
refused.

- **a. 64 MiB.** A larger file is answered in the hand-over as too large, as a missing file is, so the agent can
  repair it; at the run's end it is a failed pass, or could not run for a hook [65].
- **b. No bound.** Every file is stored; a very large one slows every read of it and may not fit in memory.
- **c. A bound the board sets**, in the storage dialog, with 64 MiB to start. Cost: a setting no screen draws.

Claude's recommendation: **a**. It holds every text and HTML artifact the screens imagine with room to spare, and it
keeps a run's first message and Gaia's frame within memory. Until User answers, 2.B and 2.E build a (section 6.1).

### Question 3. A ticket whose file, record or storage cannot be used

Answered by User on 1 December 2026: Claude's recommendation, recorded as decision 182.

Blocks: 2.D (the held ticket, the write path, `ticket-held`), 2.F (what a run is given), 2.G and 2.H (the attention
kind, TK6's head and the inbox).

[77] makes a file changed outside forge a damaged record, and [117] gives it a screen. The spec's TK6 says forge "will
not use the file" and that the head "stays as the ticket's state is" (spec: "A ticket whose record is damaged"), with
a builder building. No decision says whether a run that reads the file starts without it, nor what a ticket does when
its whole `meta.json` is damaged or its storage is gone, where no hand-over can be recorded at all. [162] covers an
agent that ended without a result or could not reach its model or the network, not a damaged input.

- **a. Follow TK6.** A damaged file: the ticket keeps its state, and a run that reads the file starts without it, the
  file named to it as damaged. A damaged `meta.json`, or a storage not installed or unreachable: the ticket is held,
  no run starts, its head stays as its state, the alert is over its list, and it is listed in what waits on User
  under a kind of its own.
- **b. Every case is a run that could not run.** A run that needs the file does not start; the ticket waits as TK8
  does, its head "Waiting on you", and User runs it again once the file is restored. Cost: it changes TK6's head.
- **c. As a, but a held ticket is not listed in what waits on User.** Only its own list shows the alert. Cost: a
  stalled ticket seen only by opening it, which [162] does not want for an agent.

Claude's recommendation: **a**. It keeps TK6 as drawn, never stalls a ticket over one file it can do without, and
keeps a real stall visible where every other stall is. Until User answers, 2.D, 2.F, 2.G and 2.H build a (sections
4.3, 5.2, 6.2, 6.3).

## 15. Review

Round 1:

- 2A-D1, major, filer's text as version 1 against [140], [123]: fixed. Filing writes no version; the filer's text is the
  ticket's `request` in the board store, handed to the first step's agent, which writes version 1 (spec: TK5); the
  product owner's relayed `ticket-edit` edits only the title and request of its drafts (sections 3, 8).
- 2A-D2, major, `ticketDocumentName` fixed at filing against [151]: fixed. It is set by the first step's first delivery
  and follows that step's deliveries under a new name; a committed ticket's name no longer changes (section 8).
- 2A-D3, major, "the pipeline the ticket runs on" not one stored version: fixed. `TicketPipelineView` composes the
  Ticket phase from `committedUnderPipelineVersion` (the applied version for a draft), the hooks per hook point from
  3.A, the rest from the applied version; the field is added to `StoredTicketState` (sections 3, 9).
- 2A-D4, major, listing entry lacks fields: fixed. The entry has the current version's entry, the group, the matched
  Delivers entry, the approvals that sign it, a last-written time, and nullable row and standing for forge's files;
  steps off, routes not taken and dormant hook points list nothing (section 7).
- 2A-D5, major, `readFilesForRun` cannot serve `constitution.md`: fixed. The call is narrowed to the ticket's files;
  2.C reads the constitution at the main line, and the launch joins the two (sections 1, 6.3).
- 2A-D6, major, an old sign-off passes again without asking: fixed. A sign-off passes only at the current visit of its
  approval; an earlier one is shown and the approval asks again (sections 5.1, 9).
- 2A-D7, major, invented waits: fixed. Each is read as a run that could not run [29], [162], waiting under that kind,
  and listed in section 13 with the whole-ticket hold; the handoff needs no new kind (sections 4.3, 5.2, 6.2). The
  handoff itself is not this package's to edit.
- 2A-D8, major, 64 MiB and 255 bytes without a place: fixed. The size is placed in 2.E's hand-over and 2.B's
  `performArtifactWrites` with its words, and put to User as Question 2; forge drops its own name-length rule, the
  file system bounds it (sections 4, 6, 6.1, 14).
- 2A-D9, minor, two approvals closed by the first: fixed. Kept as a reading of [127] and [149], with the reason, and
  listed in section 13 (section 9).
- 2A-D10, minor, Question 1 says nothing settles it: fixed. Reframed: [43] puts the draft on the new route; option a is
  offered as a change of [43]; cross-referenced with 1.A's Question 1; the recommendation is now c (section 14).
- 2A-D11, minor, `ticket-edit` as the ticket's own verb: fixed. One `artifact-edit` kind and verb for every artifact;
  `ticket edit` keeps the title and the request, the board's state; `INSTALL_VERSION` is raised (sections 8, 12).
- 2A-D12, minor, the title's freeze dropped and "three fields": fixed. The title is refused from `committed` on, as
  today, on the status; the count reads four, with the other dropped members named (section 3).
- 2A-D13, minor, no home for "Made from": fixed. The log's hand-over record carries `madeFrom`, reached by
  `runIdentity` (section 6.5).
- 2A-D14, minor, section 13 incomplete; ids differ from 1.A: fixed. Section 13 lists the plain read, the three added
  calls, the seal and the read copies; the ids are `adapterId` and `StorageAdapterId` (sections 3, 4, 13).
- 2A-D15, minor, adapter inside or outside the hold: fixed. One wording: the adapter is written while the hold is held,
  after the change and before the hold's own write (sections 4, 5.2, 6.2).
- 2A-D16, minor, letter case within one list: fixed. [155]'s fully covered entry is judged with letter case ignored,
  with the dialog's message (sections 4.2, 13).
- 2A-D17, minor, read copies removed only by the files adapter: fixed. Read copies sit in
  `<data>/tickets/read-copies/<number>/`, forge's, removed by forge through `ReadCopyFolders.ts`; the adapter removes
  only what it wrote (sections 3, 4.2, 6.3).
- 2A-C1, blocking, async port unreachable from synchronous appliers: fixed. Records are read before the Board opens;
  the change queues writes; `writeTracker` writes content, record, then the hold, so a refusal writes nothing; the
  files and their owner are named (section 6.2).
- 2A-C2, major, a crash after the record blocks every later filing: fixed. A record no ticket state names is a crash
  leftover, replaced at filing; removal writes the board state first, then `removeTicket` (section 6.2).
- 2A-C3, major, read copies inside the adapter's folder: fixed. A forge-side module on the boundary's list, a folder
  beside the ticket folders, removed by forge (sections 3, 4.4, 6.3).
- 2A-C4, major, no boundary for the new port: fixed. Section 4.4 names the entries of `STORE_ADAPTER_FILES`,
  `STORE_MODULE_NAMES` and the folders, keeps the allowlist at its two lines, adds `ArtifactStorageBoundary.spec.ts`,
  and gives the composition roots to 2.D.
- 2A-C5, major, the list of unowned files incomplete: fixed. The three searches are run and each shipping file has a
  proposed owner; the domain keeps `frontmatter` in memory, so its readers do not change (sections 3, 12).
- 2A-C6, major, dropping `contentHash` breaks Customs and the job-start record: fixed. Both checks go, since nothing
  they guard can change past its step [149]; the job-start record becomes format 2; owners named (section 6.6).
- 2A-C7, major, work given to packages that do not own the files: fixed. Section 12 names each file's owner and the
  lines handed: the edit kind to 2.E, the refusal to 2.C and 2.F, the type files to 2.B, `TicketDocument.ts`'s removal
  and `TicketArtifactListing.ts` to 2.D.
- 2A-C8, major, 2.B and 2.D depend on each other: fixed. 2.B merges first and takes the standing as an injected
  function, tested with a stub; 2.D wires it (sections 6, 12).
- 2A-C9, major, the two board-store records lack shape and adapters: fixed. `StoredArtifactSession` has its type and
  format version; both records have ingestion and writer folders and StoreBoundary entries, owned by 2.D (sections
  4.4, 6.4).
- 2A-C10, major, the old endpoint's fields have no home: fixed. `proposalMode` and `readyAtVersion` move to the session
  record; numbers come from the entries' order, `constitutionCommit` and `onSpecNumber` from `madeFrom`; the
  document's shape stays (section 6.4).
- 2A-C11, major, installed files and `ticket edit --title`: fixed. The installed files are listed with owners, 2.C
  raises `INSTALL_VERSION` on 2.E's line, and `ticket edit` keeps `--title` as a board-state command (sections 8, 12).
- 2A-C12, minor, no `unreachable` reading: fixed. `ArtifactReading` has it, and `holdingBack` takes it (sections 6,
  6.3).
- 2A-C13, minor, a one-member util: fixed. `ArtifactStepUtil` has `spanOf` and `standingOf` (section 9).
- 2A-C14, minor, the atomic-file library not named: fixed. The files adapter writes through `createWholeFileAtomically`
  and `writeFileAtomically`, widened to bytes by 2.B; the `.tmp` pattern is named (section 4.2).
- 2A-C15, minor, the literal `.forge`: fixed. Paths are written `<data>`, `PRODUCT_NAMES.DATA_FOLDER`, citing
  `ProductNames.ts:44` (sections 3, 4).
- 2A-C16, minor, citations and counts: fixed. Four fields, the dropped `Ticket` members named, both `BoardRecords.ts`
  in full, D14d, `BoardStore.ts:95` (sections 2, 3, 4.3, 12).
- 2A-C17, minor, the 64 MiB check without a place: fixed. Checked in 2.E's hand-over and in 2.B's
  `performArtifactWrites` (`too-large`), worded by 2.E, held by the contract's claim at 64 MiB; and Question 2
  (sections 4.1, 6, 6.1, 14).

Round 2:

- 2A-D3, major, `committedUnderPipelineVersion` and "a draft reads the applied version" contradict 1.A section 3.7:
  fixed. The state holds 1.A's `pipelineVersion`, set at filing; route, Ticket phase, storage and the own document's
  name are read from it for the ticket's life, a draft's included; `artifactStorageAdapterId` and `ticketDocumentName`
  go, derived instead (`null` keeps Files [100]); `TicketPipelineView` and section 9's table match; Question 1 is
  folded into 1.A's Question 3, saying what 2.D builds for each answer (sections 2, 3, 6, 8, 9, 13, 14).
- 2A-D7, major, a damaged file read as "could not run" against TK6's head: fixed and question for User. A damaged file
  follows TK6: the ticket keeps its state and a run starts without the file, named to it as damaged. A damaged
  `meta.json` or a storage gone holds the ticket with its head as its state, listed under `ticket-held`. The run's
  start without the file and the held ticket are Question 3, built as its recommendation a (sections 4.3, 5.2, 6.2,
  6.3, 12, 13, 14).
- 2A-R1, major, `ReadCopyFolders` in `STORE_MODULE_NAMES` bars its own importers: fixed. It stays on
  `STORE_ADAPTER_FILES` and off `STORE_MODULE_NAMES`, as `InstalledArtifactStorages` is; its importers name no path and
  need no allowance (sections 4.4, 6.3).
- 2A-R2, major, `TicketArtifacts` lacks `locationOf` and the installed storages' reachability: fixed. It gains
  `locationOf(ticketNumber)` and `installedStorages()`, built by 2.B; 2.G and 2.H reach both only through it, so
  `ArtifactStorageBoundary.spec.ts` keeps its list (sections 2, 4.3, 4.4, 6, 12).

Cross-check against 1.A and 0.C:

- CROSS-1, `null` read as version 1 against 1.A's lowest version that exists: fixed. Route and Ticket phase come from
  the lowest version for `null` and for a number that names no version file; the storage of both is Files, as 1.A
  section 3.7 now says too (sections 3, 9).
- CROSS-2, `TicketPipelineView` read every row after the Ticket phase from the applied version, against 1.A section
  3.7 for a ticket on a route the applied version does not have: fixed. Those rows come from the ticket's own version
  then (section 9).
- CROSS-3, 0.C's drive, `ReadyTicketFiling.ts` and the frozen spec's status reader change in stage 2 with no owner:
  fixed. Section 12 proposes 2.E, with 2.D's line for the status reader.
