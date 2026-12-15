# Architecture

How Gaia's parts fit together at run time. The rules and the folder map are in the repository root's `.claude/rules/gaia.md`; every versioned document named here is in
`docs/contracts.md`.

```
Gaia.app ──runs──► gaia launch ──starts──► gaia serve (Bun, 127.0.0.1)
                       │                        ├─ reads    ~/.forge-monitor/projects.json
                       │                        ├─ reads    each Hephaestus: identity, monitor stream or summary
                       └─opens─► browser app    ├─ sends    each Hephaestus: control and board commands
                                 window         ├─ runs     the forge program, for what no Hephaestus API can do
                                    │           └─ writes   ~/.gaia/settings.json, ~/.gaia/token
                                    ▼                │
                                 the page ◄──SSE─────┘   (each forge's board relayed too)
```

## Processes

- **`gaia serve`** (`src/Main.ts`) is the one long-lived process. It holds every forge's token and no state a restart loses, except the
  page sessions. It refuses to start when Gaia's health route already answers on its port.
- **`gaia launch`** (`src/features/launcher/`) probes the health route, starts `gaia serve` as an owned child when nothing answers, opens
  a Chrome or Edge app window with Gaia's kept browser profile, follows that window through the browser's debugging pipe, and when no
  window of Gaia's is left (the one it opened, or one at Gaia's address) stops the browser, whatever other window it still shows on
  that profile, and only the server it started; a server it started that ends closes the window with a dialog.
- **`Gaia.app`** is generated into `~/Applications` by `gaia install-app` (`src/features/app-install/`): a compiled stub that runs a
  generated script, which runs `gaia launch` from this checkout. The stub is the process macOS knows as Gaia: it stays for as long as
  the script runs, as its parent, and opening `Gaia.app` again brings Gaia's window forward.
- **The page** (`page/`) is built by `Bun.build` on its first request and kept in memory, drawn with Forge's linked `design-system`
  package, whose stylesheet and fonts Gaia's server serves from its own origin. It reaches nothing but Gaia's own server, and frames no
  forge's page.

## A reading, from forge to screen

1. `services/ForgeWatch.ts` reads the registry through `adapters/forge-registry/`, and again when its content hash changes. A hidden forge
   is left out.
2. A registry entry that names no Hephaestus is dormant, or missing when its folder is gone. For the others it asks Hephaestus's
   `/api/versions` through `lib/forge-client/`, and its verdict against the one forge version Gaia supports decides whether Gaia talks to
   it at all (`docs/contracts.md`): a newer or an older forge, one that serves no versions included, is asked nothing more. Of the others
   it asks the identity at its versioned path; no answer, or an answer as another forge, is unreachable. The identity's `contracts`
   decide the fidelity: the known monitor contract is followed as a stream of snapshots, or its summary polled where the registry names no
   token file, and any other monitor contract is shown as one Gaia cannot read. Every document passes its ingestion in
   `adapters/forge-api/` and becomes a `ForgeReading`.
3. `features/fleet/FleetAssembly.ts` turns the readings, the machine's facts and the settings into one `FleetSnapshot`, purely: attention
   across forges, the forges that need a look, agents, activity and the figures.
4. `services/FleetStore.ts` keeps the latest snapshot. `features/page-server/FleetBroker.ts` maps it out through `adapters/page-api/` as a
   `FleetDocument`, answers `GET /api/fleet`, and sends a `fleet` event to every open `GET /api/events` stream.
5. The page's `api/FleetStreamClient.ts` follows that stream, and each view derives what it shows from the document in its own model.

A forge that is down is an ordinary reading, never a throw. A reading that stops arriving keeps its last value, marked as last reported.

Nothing waits on User to read again: the registry is checked every 2 s; a forge that does not answer is tried again every 3 s, a summary
polled every 5 s; a dormant forge's folder is looked at every 5 s; a forge Gaia cannot talk to, or whose contract it cannot read, is
asked again every 30 s; and the installed program's versions (`forge version`) are read every 60 s, so a pull of the installed forge
shows without a restart.

## A command, from button to forge

1. The page sends one command per request to `POST /api/commands` (`page/api/CommandSender.ts`).
2. `features/page-server/routes/CommandsRoute.ts` reads it in through `adapters/page-api/GaiaCommandIngestion.ts` and hands it to the
   command port that `src/Main.ts` wires to `features/forge-control/ForgeControl.ts`, and Gaia's own update commands to
   `features/gaia-update/GaiaUpdate.ts`.
3. `ForgeControl` picks the carrier: Hephaestus's control API while it answers and its control contract is known; the forge program
   (`adapters/forge-program/`, through `lib/process-run/`) for what no API can do, such as start, update and add; Gaia's own settings for
   hiding a forge or a setting. One command per forge is on its way at a time.
4. It answers a verdict. A forge's refusal passes through unchanged, its sentence the one the forge's command line prints (decision 45);
   only `page-server` maps the verdict to an HTTP status and the command answer. On the way out, `adapters/page-api/ForgeSentenceUtil.ts`
   puts a notice, a warning or another forge sentence that names a command into Gaia's words, so no screen but a refusal tells User to run
   one (D10).
5. The change itself reaches the page as the next fleet snapshot, not through the answer.

## Gaia's own update

Gaia updates the git clone it runs from (`features/gaia-update/GaiaUpdate.ts`, over `adapters/gaia-checkout/GaiaCheckout.ts`). At its
start, every hour and at a press of "Up to date" or "Check for updates" it fetches origin's `main` and counts the commits the clone lacks;
the status rides on every fleet document under `gaia.update`, and the brand bar's update button reads it. "Update Gaia" refuses a clone
with changed tracked files or commits of its own, fast-forwards it, and runs forge's `setup.ts` in it, which installs the clone's
dependencies and compiles the installed `forge` command again; setup exits 0 after a failed step, so a printed failure mark reads as
failed. Once the clone has moved, the button reads "Restart Gaia": the launcher that Gaia.app started passes the bundle to `gaia serve`
and is its parent, so the server starts a detached shell that stops the launcher as a quit does, waits for its end, and opens Gaia.app as
a new instance. The browser starts with `--disable-backgrounding-occluded-windows`: macOS can report the window a relaunch opens as
covered while it is on screen, and the browser would then stop drawing it while the page still runs. A Gaia started from a terminal
cannot restart itself and says to quit and open it again. The brand bar's menu
offers Reboot Gaia (`gaia-reboot`), the same relaunch at any time but while an update or a restart is on its way, and Quit Gaia
(`gaia-quit`), which at the same times stops the launcher as a quit does, or, for a Gaia started from a terminal, the server itself. After the restart, a forge
whose Hephaestus runs older code than the installed program offers Update forge (`forge update`) in its row. A dormant forge whose Start the
forge refuses with `install-version-mismatch`, its board's files installed by an older forge, offers Update forge in that refusal.

## One forge in place

A forge's board opens at `#forge/<trackerId>[/<tab>[/<item>]]`, in Gaia's window or in a browser tab of its own, and only there: Gaia's
bar, then the board's own header and tabs (`page/board/Board.tsx`). Every tab is drawn by Gaia's own view, which
`page/board/shell/BoardTabViews.tsx` names for each. A forge serves no page and has no command that opens a
board, so the board opens one way, through Gaia. A forge whose board Gaia's relay cannot read, or
whose version Gaia cannot talk to, shows why in place of the board.

## A forge's board

Gaia's server reads one forge's board document through `lib/forge-client/` and maps it at its boundary, `adapters/forge-api/`, into its
own model, `ForgeBoard` (`shared/@types/board/`): the last document read, held per forge, never written to a forge or a file. Every forge
value list maps into Gaia's own union, every refusal keeps the forge's code, fields and sentence, and every fact the forge serves (attention
with its typed target, notices, today's figures, the open decisions in answering order, each ticket's and job's offers, the Apply
refusal, the step run times, limits and defaults) is read as served, never
recomputed. The board's event stream is read as change signals only, since its events carry forge's internal state: a `board` event
means the board document is read again. The page never sees this model; it reads the board contract Gaia serves
(`page/@types/board/`), which `adapters/page-api/BoardDocumentMapUtil.ts` maps the model out to, key by key. A board command comes in
the other way: the page's body is read into Gaia's `BoardCommand` (`adapters/page-api/BoardCommandIngestion.ts`) and sent as the forge's
command of the same kind (`adapters/forge-api/utils/BoardCommandMapUtil.ts`).

The page reaches a forge's board only through Gaia's server, which keeps the token (`features/page-server/`): `ForgeAccess.ts` turns a
tracker id into Hephaestus's address and token, or a refusal; the board route reads the document afresh, sharing one read per forge
among the requests that come while it is on its way; `BoardStreams.ts` holds every relayed stream, one forge stream per page stream,
opened with Gaia's handshake, each event mapped once per forge and closed together at the server's stop; the picture and command routes
read their body to their own bound and forward it. The page reads change signals from the stream and the board afresh from the route.

A ticket in the spec-then-plan route has a spec and a plan, which the page reads as markdown artifacts among the ticket's artifacts.
A markdown file reaches the page as source text, never as HTML: the editor parses it itself and draws every block as React elements, and a
preview draws it into the sandboxed `srcdoc` frame without scripts, so no agent's HTML reaches the page. A save of a file in the editor, its
agent's edit applied, a comment and the findings sent carry the whole text, so the board's command route reads a body to
`TICKET_DOCUMENT_COMMAND_BODY_BOUND_BYTES`, and the command's ingestion keeps every other kind to the smaller bound.

### The diagram frame

A mermaid block of a document is drawn in a diagram frame: `<iframe sandbox="allow-scripts" src="/diagram-frame/">`, with an opaque
origin, so it reaches neither the page, its cookie nor Gaia's API. Its files are page files, unversioned like `/` and served without a
session: a hand-written `page/diagram-frame/index.html` and one classic script, `DiagramFrameScript.ts` bundled with mermaid
(`routes/PageFilesRoute.ts`), under the frame's own policy (`routes/DiagramFrameRoute.ts`): `default-src 'none'; script-src 'self';
style-src 'self' 'unsafe-inline'; img-src data:; sandbox allow-scripts`, the inline styles being the ones a drawn diagram carries. The
script stays classic because a module script from an opaque origin asks with `Origin: null`, which the Origin guard refuses; a classic
script asks with no Origin, so the guards and the page's own policy stay as they are. Mermaid runs at its `strict` level with no HTML
labels, and its drawing is parsed as SVG, never set as markup. The page and the frame speak the `gaia-diagram-frame` protocol
(`page/shared/@types/DiagramFrameMessages.ts`), each message carrying its version both ways: the page sends the source and the board's
colour tokens as mermaid's theme variables, and the frame answers the drawing's height and nodes, the node the pointer is on, or why it
could not draw. Each side takes a message only from the other's window and drops one of another version.

### The artifact frame

An HTML artifact of a ticket runs in the artifact frame (decision 165): `<iframe sandbox="allow-scripts" src="/artifact-frame/">`, an opaque
origin like the diagram frame's, so it reaches neither the page, its cookie nor Gaia's API. Its files are page files served without a
session: a hand-written `page/artifact-frame/index.html` and one classic script, `ArtifactFrameScript.ts` (`routes/PageFilesRoute.ts`),
under the frame's own policy (`src/shared/utils/ArtifactFramePolicyUtil.ts`, built for Gaia's origin; `routes/ArtifactFrameRoute.ts`): of
Gaia's origin only the frame's script, `/artifact-frame/ArtifactFrameScript.js`, and scripts, styles, fonts and images over `https:` or
inline, so an agent need not inline a remote library; `connect-src`, `form-action`, `frame-src`, `worker-src`, `object-src`, `media-src`,
`manifest-src` and `base-uri` are `'none'`, and the sandbox allows scripts alone. The page sets the same policy, less the sandbox its
attribute holds, as the frame's `csp` attribute, and the frame's files answer `Allow-CSP-From` with Gaia's origin: the browser holds every
document of the frame to that policy, and refuses to show one the frame navigates to that does not accept it. The page and the frame speak
the `gaia-artifact-frame` protocol (`page/shared/@types/ArtifactFrameMessages.ts`), each message carrying its version: the frame says it is
ready, and the page, which reads the file's bytes through its relay, sends the artifact's HTML once, after the frame's own page has loaded,
with a load token it draws fresh for each frame (`page/board/views/ticket-artifacts/ArtifactFrame.tsx`). The frame opens its document,
which removes the frame script's listener, so the artifact's scripts are sent nothing more; adds, before the artifact's first script can
run, a witness of the document's own trusted `load`; and writes the artifact (`page/artifact-frame/ArtifactWriter.ts`). The witness answers
the artifact's load with the token, to the parent taken before the artifact ran. The page keeps the frame hidden until that answer, and
takes the frame down and says so on a load after the artifact's own, or on a second load that no answer follows within a grace time, a
navigation that cut the artifact's load short (`ArtifactFrameLoadModel.ts`). A markdown artifact is drawn from its text by
the page into the sandboxed `srcdoc` frame without scripts, as a ticket's description is.

Its security review, held in headless Chrome against the real frame, policy and component, with navigations made while the artifact is
written, after it is parsed and before it has loaded, in and after its load, by script, meta refresh, link, reload and to a page that
accepts the policy:

- **What the frame holds.** Only the artifact's own HTML. Its origin is `null`: reading `document.cookie` or `parent.location` throws, and it
  has no session, token or board document. The page answers no message of the frame but the first `ready`, and takes no `loaded` but one
  with its frame's token.
- **Refused.** `fetch` and every other connection (`connect-src 'none'`, seen as a violation), a form (the sandbox has no `allow-forms`, and
  `form-action 'none'`), a popup (no `allow-popups`), navigating Gaia's window (no `allow-top-navigation`), a nested frame, a worker, a
  plugin, media and a manifest.
- **A navigation away.** Caught once the page it reaches has loaded. A page that does not accept the frame's `csp` attribute is refused by
  the browser, and its own requests are never made; a page that accepts it runs held to the policy and the sandbox. Made before the
  artifact's load is witnessed, it is never shown: no other document can show the frame, since none holds the token (the artifact is
  written in a task after the show message's dispatch, so its scripts cannot read the token from `window.event`), a load the artifact
  dispatches itself is not trusted, and the witness is the document's first load listener, so the artifact cannot stop it. An artifact
  that opens its own document again erases the witness, and is taken down as one that navigated. A script `src` elsewhere on Gaia's
  origin is refused, so the frame asks Gaia's server for nothing but its two files.
- **What no web platform means closes.** A frame with scripts can navigate itself: the sandbox has no flag against it, CSP's `navigate-to`
  never shipped, and the Navigation API fires no `navigate` event in an opaque origin, so nothing can cancel a navigation. Its request
  therefore still leaves, with whatever address the artifact writes. The page sees only the frame's loads, never the moment another
  document takes the frame's place: a page that accepts the policy, reached after the artifact was shown, is shown from then until its own
  load ends, and for good when its load never ends; reached before, the frame stays hidden as long. A navigation made before the artifact
  loaded is told from a slow artifact by the grace time alone, since the witness trails the load event by a message. Such a page is held
  to the policy and the sandbox and shows nothing the artifact could not show itself.
- **Allowed, and what can still leave.** A loaded address can carry data out in its own text: a script, stylesheet, font or image fetched
  over `https:` names any host and query the artifact writes, and so does the request of a navigation away. A `dns-prefetch` hint and a
  WebRTC connection are not governed by the policy either. What can leave this way is only what the frame holds, the artifact itself and
  what a person types into it, never anything of Gaia. Decision 165 accepts this for the sake of remote libraries.

## Guards and sessions

The server binds `127.0.0.1` only and checks Host and Origin on every request (`lib/local-http-guards/`); no route answers a cross-origin
read. Every data route needs the session cookie or Gaia's bearer token. The launcher opens the window on the splash, never on an address
with a code, since a program's arguments are readable by every account on the Mac. Once the window is listed it reads `~/.gaia/token`,
buys a one-time code at `POST /api/session-codes`, and moves the window to Gaia's page with the code in the fragment; the page spends it
at `POST /api/session` for an `HttpOnly`, `SameSite=Strict` cookie.

Three decisions hold these guards together:

- **The window is followed over the browser's debugging pipe, not a port.** The browser starts with `--remote-debugging-pipe` and speaks
  its DevTools protocol over descriptors 3 and 4, which only the launcher holds (`lib/process-run/` hands them over). A debugging port on
  `127.0.0.1` would let any local process, of any account, drive the window that holds the session cookie and so pass every guard of the
  server; the browser therefore opens none.
- **The session cookie stays host-only on `127.0.0.1`.** Cookies ignore ports, so a request the same browser makes to a forge's API, served
  on another port of `127.0.0.1`, carries Gaia's cookie. The only program that receives Gaia's cookie this way is a local forge, which
  Gaia already trusts with that forge's token.
- **Gaia's profile keeps no secret, so it never reads the keychain.** The browser starts with `--use-mock-keychain`, since the read of the
  account's keychain at the window's first cookie can hold the window. The session cookie is worth nothing outside the server that issued
  it, and a window that leaves Gaia for an outside web address, as a link in a document opens, is closed by the launcher at its next look
  and its address handed to the default browser: the browser's own program without Gaia's profile when that is the browser Gaia runs in,
  else `open`. Nothing is signed in to on Gaia's profile.

## Errors

Deciders answer verdicts, and a forge that refuses or is down is one of them. One app-level error, `GaiaError` (`src/shared/GaiaError.ts`),
is `refused` (User can act) or `unrepaired` (Gaia will not repair it). `page-server` alone maps a verdict to an HTTP status and an answer,
and `src/Main.ts` alone maps a `GaiaError` to an exit code and exits.

## Tests and recordings

Every outside system is reached through one boundary util, and every spec but the boundary's own recording spec answers it from recorded
answers. `.claude/rules/gaia.md` ("Boundaries") lists the boundaries and how a recording is taken and checked.
