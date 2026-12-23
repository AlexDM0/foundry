# History: keeping agent sessions for compounding

Append only. The plan says what to build; this says why, and what not to redo.

## 2026-12-23: the discussion

- **Opening.** User: "think on how we store the session transcripts for compounding. If the agents work remotely (see
  remote state) we won't have their sessions to compound."
- **User** asked whether Hestia would be stalled by receiving them, "Or should we have a transcript server?" Claude read
  the upload code: Hestia would not stall. Claude then proposed Hestia as the home, which overlooked D19 (below), and
  corrected that later.
- **User:** "Dropping transcripts is a 'not now' decision. This is an exploration on how we could do exactly this".
  Decision 1.
- **User:** "I want to have plans for future features to add and losing transcripts seems like a gap in compounding".
  Decision 1.
- **User:** "I want the design to be ready for cloud sessions", later "Cloud sessions I mean an engine running on ec2",
  later "ec2 was an example. Can be docker, can be kubernetes can be azure". Decision 2.
- **User:** "If an engine is lost and we can't resume I'm Happy to pay for the rediscovery turns. I assume it's an edge
  case". Decision 3.
- **User:** "For compounding we wanted to investigate runs, do possible reruns." Decision 5.
- **User:** "I'm fine if the first version of compounding would download the transcripts". Decision 4.
- **User:** "start the planning phase". There was no drill-down, so everything Claude proposed is marked Proposed.

## Argued and set aside

- **A transcript server.** Another process, token and retention system to receive a small file now and then.
- **Sessions as files in Hestia.** Technically fine. Set aside because their access and expiry differ from the forge's
  state, D19 already places full sessions outside Hestia, and Hestia deletes files no record names when its storage opens.
- **Mirroring while the session runs.** Claude proposed it so a killed engine loses only a minute, and withdrew it after
  decision 3: if a lost engine is rare, so is its lost session.
- **The vendor's transcript as the source.** Attractive only because resuming needs it; dropped with decision 3.
- **Reading only outliers.** Compounding mostly improves briefs, and that evidence is small friction over many ordinary
  jobs. Replaced by comparing groups.
- **Relying on a stopped virtual machine keeping its disk.** Does not hold for containers.

## Facts checked

- **Sizes** (Claude Code transcripts on User's Mac, 130 to 170 model responses): subagents n=257, median 2.7 MB, 90th
  percentile 4.8 MB; main sessions n=43, median 4.2 MB, 90th percentile 12.9 MB. Gzipped medians from a smaller sample
  (n=15 and n=29): 0.58 MB and 1.05 MB.
- **Hestia's uploads** (`hestia-local` at `fbc522440`): `PUT /api/v1/files/<sha256>`, separate from the engine's link;
  body read whole, 50 MiB limit; hashing took 1.3 ms for 3 MB and 11 ms for 25 MB. The disk write was not timed.
- **Past forge sessions on User's Mac:** 155 main and 4,595 subagent files, 8.1 GB, the oldest from 2026-11-09, while the
  repository starts on 2026-09-19. `cleanupPeriodDays` is not set in the user settings.
- **Claude Code sessions can be resumed on another machine** by placing the transcript under `~/.claude/projects/`:
  https://code.claude.com/docs/en/agent-sdk/sessions. External session storage is documented for the Agent SDK only:
  https://code.claude.com/docs/en/agent-sdk/session-storage.
- **One event log per launch:** `TalosFiles.ts`, `events-${instance}.ndjson`. **No redaction code** was found in
  `apps/forge/src` on `hestia-local`.

## Unverified

- Whether the event log holds a subagent's full session. The recorded fixtures show only its progress events.
- The size of event logs. They live in the real forge home, which was not read.

## What earlier documents say that this plan would change

- `docs/research/statistics/plan.md`, D19: full sessions are not kept by the product, and a Board may export them to its
  own collector through the agent adapter's launch settings. This plan keeps "outside Hestia" and has forge write them.
- The same plan, D17: a remote engine's raw logs go with the engine.
- `apps/forge/docs/research/compounding/data-and-improvements.md`: raw logs stay local, the newest 100 are kept, and the
  compounding agent opens a raw log only when User points it at one. Decision 4 replaces the last point.
- `docs/monorepo/hestia/plan-of-attack.md` and remote-state v4: no transcript of an ended job is kept. Still true of
  Hestia.

## 2026-12-23: transcripts go to Hestia

- **User:** "I expect a Hestia api for transcripts which have their own place in the storage adapter". Decision 7, which
  was Proposed as an archive outside Hestia behind a port of the forge (folder, S3, Azure Blob).
- **Why Claude had proposed the archive outside:** other access and expiry rules than the forge's state, and a claim that
  the engine's token reads whatever it writes. The claim was wrong: `HestiaRolePermissions.ts` lists what each role may do
  per subject and operation, so the engine can write transcripts and be refused reading them. A place of their own in the
  adapter covers expiry.
- **Changed with it:** 10 (the session record becomes the transcript model's record), 11 and 13 (now Hestia's roles and the
  adapter's setting). The open question whether the record is a model of its own is answered by decision 7. New open
  question 3: the role compounding reads with.
- **This plan now also changes** the Hestia plan and remote-state v4, which say Hestia keeps no transcript of an ended job,
  and D19, which places full sessions outside Hestia. The line above that calls it "still true of Hestia" no longer holds.
- **Facts checked** on `hestia-local`: roles are `engine` and `portal` (`HestiaRole.ts`); files no record names are removed
  when the storage opens (`StorageAdapter.ts`).

## 2026-12-23: no separate role for reading

- Claude asked whether compounding needs a third role in Hestia, since it had proposed that the engine may write transcripts
  and not read them, and leaned to the third role.
- **User:** "Hestia is essentially a shared database backend". Decision 11, inferred from that sentence.
- **Why Claude's position reversed:** the engine already reads all other data of the forge, agents are no clients of Hestia,
  and the engine can fill compounding's folder itself. What remains is recorded as a risk: confinement is the only wall, and
  Windows has none.
- Open question 3 (the reading role) is closed.

## 2026-12-23: access control stays

- **User:** "A data backend can have access control". This corrects Claude's inference in the entry above, that a shared
  database backend means the engine may read transcripts. Decision 11 now says Hestia controls who may read them.
- **Proposed with it:** decision 16 (the engine writes, a `compounding` role reads) and a changed 15: compounding runs as a
  process of its own, since a token held by the engine that runs build agents would protect nothing.
- **Recorded as a risk:** on one laptop all tokens belong to the same user, so the roles protect little there.

## 2026-12-23: who may read is open

- **User:** "You're rushing to conclusions. Hestia can have access control. That does not mean engines are locked out of
  transcripts". Decision 11 now says only that. Claude had twice turned a statement about what Hestia is into a rule about
  who may read: first no separate role, then engines locked out. Neither was User's.
- Decision 16 (a `compounding` role, engines may not read) is dropped, and 15 is back to a job on an engine. Which clients
  may read is open question 3.

## 2026-12-23: where compounding happens

- **User:** "Compounding will happen in Gaia in an engine. It's not built yet." Decision 15, which was Proposed as a job on
  an engine. So an engine reads transcripts; open question 3 is now only about other clients.
- Claude reads "in Gaia" as: User starts it and sees its results there, and the engine does the work. Not confirmed.

## 2026-12-23: intake transcripts are kept

- **User:** "keep the intake transcripts as well". Decision 14, which was Proposed as pipeline jobs only, because an intake
  holds a person's own words. Claude had since weakened that: Hestia keeps those words as the conversation's messages anyway.
- **Fact checked** on `hestia-local`: a chat picture is sent to the agent as a base64 image block
  (`ClaudeStreamLines.ts`), and the event log keeps that line (`JobTranscript.ts` reads the bytes back from it). So an
  unchanged upload would keep pictures that D16 of the Hestia plan says are lost after the chat. Open question 2.
- Other conversations were not named by User: open question 4.

## 2026-12-23: pictures are left out

- **User:** "leave the pictures out, keep the note". Decision 17, for the pictures User sent in a chat, which is what was
  asked. The known cost: compounding cannot look at a screenshot that caused a misunderstanding.
- Decision 18, the same for pictures in tool results, is Claude's and Proposed. In the measured main sessions, tool results
  with images were 21% of the bytes.
- Number 16 was dropped earlier and is not reused.

## 2026-12-23: subagents in the event log, checked

- **User:** "Check subagents".
- **Probe,** Claude Code 2.1.353, model haiku, one foreground subagent that read one file, `claude -p --output-format
  stream-json --verbose`, run once without and once with `--forward-subagent-text`. The stream was compared with the
  session's own `subagents/agent-<id>.jsonl`:
  - without: prompt, 1 tool call, 1 tool result. Missing: 2 text blocks and 2 thinking blocks that the file has.
  - with: the same blocks and the same sizes as the file, text and thinking included.
- Forge does not pass the option (no match in `apps/forge` on `hestia-local`). The 9 event logs found in boards on User's
  Mac hold no subagent lines, so no real job could be compared.
- Decision 19, Proposed. The open question is closed. This replaces the idea of adding the vendor's subagent files.
- Not tested: background, nested and workflow subagents.

## 2026-12-23: the other conversations are kept

- **User:** "keep the document edit and pipeline setup transcripts too". Decision 14 now covers them beside intakes, and the
  open question is closed. Decision 17 (no chat pictures) holds for them as well, since it covers pictures sent in a chat.

## 2026-12-23: only engines read

- **User:** "And no other clients for now", on which clients besides an engine may read transcripts. Decision 20. The last
  open question is closed.

## 2026-12-23: the Proposed points are confirmed

- **User:** "keep the newest 100 tickets, confirm the rest", after Claude listed 6, 8, 9, 10, 12, 13, 18 and 19 and argued
  for counting tickets instead of transcripts in 13. All eight are Decided; 13 counts tickets on disk and keeps the period in
  the cloud as it was listed.
- The count of 100 began as a rule for raw job logs (16 November, compounding research). Counting tickets replaces it.
- New, from Claude: 21, for transcripts that belong to several tickets or to none.

## 2026-12-23: the rule is the last 100 tickets

- **User:** "Last 100 tickets", in answer to decision 21. Read as: decision 13 is the whole rule. Decision 21 is dropped, its
  number is not reused, and the case it covered is left to the builder.

## 2026-12-23: the end of the brainstorm

- **User:** "we're done, move the plan into the docs". Moved here from the brainstorm's folder in `.claude/.evidence/`.
- The design sections were never argued point by point, so the plan now says they elaborate the decisions.
