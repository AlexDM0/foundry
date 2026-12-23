# Statistics: start here

The handover of forge's statistics: what is logged, how Hestia stores and answers it, and what Gaia shows. Designed in
December 2026. **Nothing is built yet:** it is run 3 of the Hestia work, after run 2 (User, 23 December 2026).

## What to read, in this order

| File | Holds | Decides on |
| --- | --- | --- |
| [`plan.md`](plan.md) | The decisions D1 to D27, with their reasons | What is logged, and why |
| [`data-model.md`](data-model.md) | The measurements, their storage, the API and the figures | Names, types, storage, endpoints, calculations |
| [The canvas](https://claude.ai/artifact/4L8gRzHZbGMMJr2gapxTmF) | The screens, their states, an inventory and the use cases | What a screen shows and how it looks |
| [`../transcripts/plan.md`](../transcripts/plan.md) | Keeping each launch's transcript, a feature of its own | Transcripts |

`statistics-plan.html` is `plan.md` as a page to browse; where they differ, `plan.md` is right. Which board asks the API
for what is in `data-model.md`, section 5.1; what is written, and how, is in section 5.2.

**The canvas is private to User.** Someone else can open it only after User shares it from its page. The files that
generate it are on User's Mac only, in a folder that git ignores; the canvas itself holds every board.

## Terms

- **Forge**: one project's factory. **Hephaestus** runs its pipeline and **Talos** its agents; together they are an
  **engine**, on a laptop or in the cloud. Several engines can share one forge.
- **Hestia**: the service that stores a forge's data. **Gaia**: the window over all forges.
- **Launch**: one start of an agent. A **job** can take several.
- **Agent service**: one way a forge can run agents, such as a Claude subscription or a Codex API key. Some boards on
  the canvas still have "connection" in their file name, the word used before.
- **Measurement**: the record of one thing that ended. **Figure**: an answer calculated from measurements.
- **User**: the person who owns the forge.

## The rules that are easy to break

1. A cost, a duration or a total is calculated when it is asked for, never stored (P1, D27).
2. Tokens always stand with the exact model that used them, for subagents too (D17).
3. No measurement names a person, an engine or a machine (D25).
4. Readings of a usage limit never go to Hestia (D20).
5. A forge shows its costs in one currency, and nothing is converted (D27). The providers bill; forge only shows, so no
   text on a screen says that forge bills.
6. The statistics decide which models need a price, older ones too, and no price is taken from another model (D27).
7. Dates are ISO strings in UTC that end in `Z`.

## Before building starts

- **Run 3 has its own plan,** with the packages and User's answers of 23 December 2026: `docs/monorepo/hestia/run-3/` on
  the branch `hestia-local`. It also lists where it corrects these documents. Where the two differ, that plan is right.
- `hestia-local` holds the Hestia that this design changes. Start from what has landed by then: the design describes that
  branch at `f25d5750e`, of 23 December 2026.
- The Assistant is treated as removed.
- Run 2 of the Hestia work also touches Hestia's statistics (its package G1.C) and transcripts (G1.N). Check what it
  changed first.

## The order of building

Claude's proposal. Each step can land by itself, and facts that are not logged yet are lost, so logging goes before
showing.

| # | Step | Where in `data-model.md` | Done when |
| --- | --- | --- | --- |
| 1 | The version before the first dynamic path part, in all of Hestia | Section 5 | Every client is generated again and no old path is served |
| 2 | One stream per type, column files and `queryColumns` | Section 4 | A figure over 200,000 measurements opens no line, and rebuilt column files give the same answer |
| 3 | The twelve types, run configurations, and what an open thing keeps | Sections 3.1 to 3.4 | Each type can be appended and read back |
| 4 | The forge's agent services: in the onboarding, in their tab with the tools, and as a dropdown in a step. The Forge settings page goes | Section 5.2 | One forge runs agents of two vendors, and on two subscriptions of one vendor |
| 5 | The engine writes ten of the types, and Hestia the two about engines: tokens per model, subagent and prompt length first, then phases, waits, holds and the rest. With it, a ticket needs a size before it is readied (D13), and a step can be taken and put back (D25) | Sections 3.2, 3.4 and 5.2 | A scratch ticket from intake to landing leaves every type that applies to it, and the launch of an engine that is lost is still written |
| 6 | The figures over one type, then those over several, without costs | Section 5 | Each request of section 5.1 answers its board, and a launch with two records counts once |
| 7 | The currency, the prices, their tab, the costs in the figures, and the pipeline agent's proposal | Sections 3.5 and 5.2 | The tab lists every model in the statistics, and changing a price changes a cost and no measurement |
| 8 | Gaia's screens | Sections 5.1 and 5.3, and the canvas | Each board and state on the canvas exists, but for the line of step 9, the compounding button, and the two that need several people in a role: "Several people and engines" and "Taking a step" |
| 9 | The history of usage limits, on the engine's own machine | D20 in `plan.md` | The line over the week is drawn |

Step 9 depends on none of the others, so it can also go first.

## Still open

**For User to confirm.** Points marked Proposed are Claude's elaboration. Build them as written unless User decides
otherwise: the conflict record (D12), the rest of a job's configuration (D16), and details of D20, D21,
D25, D26 and D27.

**Not decided:**

- Whether the engine's own API (`/api/v3/commands`) follows the path rule of step 1. Claude recommends it.
- Where the text of a cleared ticket is kept, which an exact rerun needs. It belongs with the transcripts plan and
  matters only once reruns exist.

**To check while building:**

- Whether a subagent's transcript names the model of each call. The agent's own messages do.
- Whether the agent's program tells which subscription it runs on (D20), and can keep two sign-ins on one machine (D26).
- Roles need people with an identity. Until then forge writes the fixed value `USER`, and every wait has one role.
- The glossary's "Phase" gets a wider meaning (`plan.md`, "Open risks"), and rule FC10 of the colour guidelines an
  exception for charts. Those guidelines are in no tracked file: `docs/monorepo/context-pipeline-handoff.md` says where.
