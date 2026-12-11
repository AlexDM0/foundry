/**
 * Pins the bytes log.jsonl stores for every record kind, driven by `src/testing/EveryBoardLogRecord.ts` against a frozen table: JSON keeps
 * key order, so a record built in another order changes the stored file while every structural comparison still passes. To retake the
 * table, print `storedLinesOf` and paste it.
 */
import { expect, test } from 'bun:test';

import { everyRecordKindTheBoardLogs }                 from '../../testing/EveryBoardLogRecord.ts';
import type { LogRecord }                              from './@types/LogRecord.ts';
import { LOG_RECORD_SCHEMA, RETIRED_LOG_RECORD_KINDS } from './constants/LogRecordSchema.ts';

const LOGGED_AT = '2026-09-26T10:15:00+02:00';

const RECORD_KIND_COUNT = Object.keys(LOG_RECORD_SCHEMA).length - RETIRED_LOG_RECORD_KINDS.length;

/**
 * Seven kinds are logged twice (`draft-claimed`, `draft-opened`, `ticket-held`, `pipeline-approval-set`, `gate-profile-requested`,
 * `pipeline-setup-opened`, `pipeline-draft-changed`), four three times (`decision-opened`, `incident-opened`, `job-launched`, `job-ended`) and
 * `pipeline-version-applied` five times, once per `gate` verb that changes the pipeline, each repeat storing different fields.
 */
const RECORD_COUNT = RECORD_KIND_COUNT + 7 + 8 + 4;

const FROZEN_STORED_LINES = [
  '{"at":"2026-09-26T10:15:00+02:00","kind":"note","fields":{"text":"Example note from the orchestrator"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"ticket-filed","ticketId":"003","fields":{"title":"Example search page"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"ticket-retitled","ticketId":"003","fields":{"from":"Example search page","to":"Example search results page"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"ticket-network-set","ticketId":"003","fields":{"domains":["api.example.com"]}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"ticket-submitted-for-review","ticketId":"003","fields":{}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"ticket-committed","ticketId":"003","fields":{}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"ticket-unreadied","ticketId":"003","fields":{}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"ticket-priority-changed","ticketId":"001","fields":{"from":"normal","to":"high"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"ticket-size-changed","ticketId":"001","fields":{"to":"M"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"ticket-dependencies-set","ticketId":"002","fields":{"dependsOn":["001"]}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"ticket-agents-changed","ticketId":"001","fields":{"from":{"model":"opus","effort":"medium"},"to":{"model":"sonnet","effort":"high"}}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"ticket-held","ticketId":"001","fields":{"reason":"waiting on Example Agency"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"ticket-unheld","ticketId":"001","fields":{}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"ticket-interrupted-hold-lifted","ticketId":"004","fields":{"hold":"interrupted:merge"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"worktree-repaired","ticketId":"001","fields":{"step":"prune","patchPath":null}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"epic-added","epicKey":"example-checkout","fields":{"title":"Example checkout redesign"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"epic-edited","epicKey":"example-checkout","fields":{"title":"Example checkout overhaul"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"epic-removed","epicKey":"example-checkout","fields":{}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"ticket-epics-set","ticketId":"002","fields":{"epics":[]}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"draft-opened","draftId":"D1","fields":{"title":"Example export","owner":"opus"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"draft-released","draftId":"D1","fields":{"owner":"opus"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"draft-claimed","draftId":"D1","fields":{"owner":"opus"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"draft-claimed","draftId":"D1","fields":{"owner":"example-session","takenFrom":"opus"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"draft-note-added","draftId":"D1","fields":{"noteId":"N1","noteKind":"fact"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"draft-question-asked","draftId":"D1","fields":{"questionId":"Q1"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"draft-question-answered","draftId":"D1","fields":{"questionId":"Q1","answer":"a"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"draft-item-dropped","draftId":"D1","fields":{"itemId":"N1"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"draft-closed","draftId":"D1","fields":{"ticketIds":["003"]}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"draft-opened","draftId":"D2","fields":{"title":"Example import","owner":"opus"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"draft-abandoned","draftId":"D2","fields":{"reason":"folded into D1"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"ticket-started","ticketId":"001","fields":{}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-prepare-step-set","fields":{"name":"install","run":"bun install --frozen-lockfile"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-version-applied","fields":{"versionNumber":1,"application":"update-pipeline","through":"command-line","changeCount":1}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-gate-added","fields":{"name":"checks","run":"bun run example-checks"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-version-applied","fields":{"versionNumber":2,"application":"update-pipeline","through":"command-line","changeCount":1}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-gates-ordered","fields":{"phase":"merge","names":["checks"]}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-step-ran","fields":{"stepKind":"gate","stepName":"checks","gateId":"gate-1","phase":"build",'
    + '"runMilliseconds":4200,"ending":"passed"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-gate-removed","fields":{"name":"checks"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-version-applied","fields":{"versionNumber":3,"application":"update-pipeline","through":"command-line","changeCount":1}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-gates-none","fields":{}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-approval-set","fields":{"approval":"tickets","state":"off"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-version-applied","fields":{"versionNumber":4,"application":"update-pipeline","through":"command-line","changeCount":1}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-assistant-set","fields":{"state":"on"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-agent-set","fields":{"vendor":"example-agent","program":"machine"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-tools-set","fields":{"paths":["/opt/example/bin/bun"]}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-reach-set","fields":{"paths":["/packages/shared"]}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-draft-changed","fields":{"by":"user","through":"api","revision":1,"changeCount":1}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-draft-dropped","fields":{"changeCount":1}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"gate-ran","fields":{"tree":"4b825dc642cb6eb9a060e54bf8d69288fbee4904","outcome":"passed","cached":true}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"ticket-finished","ticketId":"001","fields":{}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"review-bar-started","taskId":3,"ticketId":"001","fields":{"name":"Review 1 #001 — Example checkout page"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"review-recorded","taskId":3,"ticketId":"001","fields":{"round":1,"verdict":"round-requested",'
    + '"reviewStartCommit":"a1b2c3d4e5f60718293a4b5c6d7e8f9012345678","fixReworkedCodeLines":12,"rebaseReworkedCodeLines":4,"totalReworkedCodeLines":16,'
    + '"builderChangedFiles":3,"builderInsertions":120,"builderDeletions":8,"claims":[{"item":"A1","result":"holds"}],'
    + '"findings":[{"class":"test-gap","severity":"quality","file":"src/example/ExampleCheckout.ts","summary":"The empty cart had no spec",'
    + '"evidence":"watched-fail","outcome":"fixed","commit":"b2c3d4e"},{"class":"out-of-scope","severity":"nit","file":"docs/example.md",'
    + '"summary":"An example sentence wraps late","evidence":"reading","outcome":"filed","filedTicketId":"004"}]}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"merge-queued","ticketId":"001","fields":{"target":"main"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"job-launched","jobId":"J1","fields":{"kind":"merge","role":null,"ticketIds":["001"],'
    + '"attempt":1,"target":"main","parentJobId":null}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"merge-started","jobId":"J1","fields":{"target":"main","targetTip":"b2c3d4e5f60718293a4b5c6d7e8f901234567890",'
    + '"branchTip":"c3d4e5f60718293a4b5c6d7e8f90123456789012","predictedConflictFiles":["src/example/ExampleCheckout.ts"]}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-approval-set","fields":{"approval":"merge","state":"on"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-version-applied","fields":{"versionNumber":5,"application":"update-pipeline","through":"command-line","changeCount":1}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"merge-landed","jobId":"J1","fields":{"target":"main","commit":"d4e5f60718293a4b5c6d7e8f9012345678901234",'
    + '"kind":"landed"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"job-ended","jobId":"J1","fields":{"outcome":"landed","commit":"d4e5f60718293a4b5c6d7e8f9012345678901234",'
    + '"deniedPermissions":[]}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"ticket-rereviewed","ticketId":"001","fields":{"round":2}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"ticket-approved","ticketId":"001","fields":{}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"review-bar-closed","taskId":3,"ticketId":"001","fields":{"name":"Review 1 #001 — Example checkout page"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"ticket-delivered","ticketId":"001","fields":{}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"ticket-introduced-by-set","ticketId":"004","fields":{"introducedBy":"001"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"ticket-reopened","ticketId":"001","fields":{}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"ticket-abandoned","ticketId":"003","fields":{"reason":"superseded by #001"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"chart-range-set","fields":{"view":{"kind":"relative","from":"-2h","to":"now","tickMinutes":15}}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"concurrency-limit-set","fields":{"limit":3}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"hephaestus-set","fields":{"state":"running"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"branch-namespace-set","fields":{"namespace":"web"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"agent-stopped","fields":{"agentId":"example-agent","agentType":"agent-progress-worker",'
    + '"apiCallCount":12,"endContextTokens":48000,"totalInputTokens":310000,"cacheReadInputTokens":250000,"outputTokens":9000}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"hephaestus-started","fields":{"codeVersion":"a1b2c3d","installVersion":17}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"start-classified","fields":{"kind":"machine-went-down","startOrigin":"successor","previousGeneration":3,'
    + '"crashSuspected":true,"crashLogNumber":3}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"job-launched","jobId":"J2","fields":{"kind":"build","role":"builder","ticketIds":["002"],'
    + '"attempt":1,"target":"main","parentJobId":null}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"job-interrupted","jobId":"J2","fields":{"cause":"agent-crashed","childInstance":1}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"job-line-lost","jobId":"J2","fields":{"line":"gate","cause":"forge-crashed"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"job-resume-instructed","jobId":"J2","fields":{"childInstance":1}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"usage-limit-hit","jobId":"J2","fields":{"window":"five_hour","resetsAt":"2026-09-26T13:00:34.000Z"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"job-resumed","jobId":"J2","fields":{"childInstance":2,"cause":"agent-crashed","instructed":true}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"job-messaged","jobId":"J2","fields":{"text":"Keep the example export small."}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"job-not-launched","jobId":"J2","fields":{"cause":"not-there","programPath":"/opt/example/bin/agent"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"job-launch-retried","jobId":"J2","fields":{}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"job-stop-requested","jobId":"J2","fields":{"mode":"wind-down"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"ticket-held","ticketId":"002","fields":{"reason":"wound down by User (J2)"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"job-ended","jobId":"J2","fields":{"outcome":"failed","cause":"no report","deniedPermissions":["WebFetch"]}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"job-launched","jobId":"J3","fields":{"kind":"product-owner","role":"product-owner","ticketIds":[],'
    + '"attempt":1,"target":null,"parentJobId":null,"intakeText":"File the example export ticket.",'
    + `"intakePictures":[{"pictureId":"${'a'.repeat(64)}","name":"export-mockup.png"}]}}`,
  '{"at":"2026-09-26T10:15:00+02:00","kind":"intake-titled","jobId":"J3","fields":{"title":"Example export ticket"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"job-ended","jobId":"J3","fields":{"outcome":"closed","deniedPermissions":[]}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"job-reopened","jobId":"J3","fields":{"childInstance":2,"text":"Add the example import as well.",'
    + `"offeredTicketIds":[],"pictures":[{"pictureId":"${'a'.repeat(64)}","name":"import-mockup.png"}]}}`,
  '{"at":"2026-09-26T10:15:00+02:00","kind":"decision-opened","decisionId":"E1","fields":{"kind":"agent-question","ticketIds":["002"],"jobId":"J2"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"decision-answered","decisionId":"E1","fields":{"answer":{"Ship the example export as CSV?":"CSV"},"requestId":"request-1"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"decision-opened","decisionId":"E2","fields":{"kind":"outage","ticketIds":[]}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"decision-withdrawn","decisionId":"E2","fields":{"reason":"job stopped"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"incident-opened","incidentId":"I1","fields":{"kind":"system-question","ticketIds":["002"],"jobId":"J2"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"incident-handled","incidentId":"I1","fields":{"move":"incident-answer"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"incident-answered","incidentId":"I1","fields":{"answer":{"Incident I1":"Use the example setup script"},"requestId":"request-2"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"incident-opened","incidentId":"I2","fields":{"kind":"system-question","ticketIds":["002"],"jobId":"J2"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"incident-noted","incidentId":"I2","fields":{"text":"Example note"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"incident-defaulted","incidentId":"I2","fields":{"move":"incident-escalate","cause":"turn-closed"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"incident-opened","incidentId":"I3","fields":{"kind":"system-question","ticketIds":["002"],"jobId":"J2"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"decision-opened","decisionId":"E3","fields":{"kind":"agent-question","ticketIds":["002"],"jobId":"J2"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"incident-escalated","incidentId":"I3","fields":{"decisionId":"E3"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"hephaestus-stopped","fields":{"reason":"stopped"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"flint-brain-ended","fields":{"startedBy":"bridge","startedAt":"2026-09-26T08:13:00.000Z",'
    + '"endedAt":"2026-09-26T08:15:00.000Z","endedReason":"time","tokens":4200,"calls":3}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"restart-failed","fields":{"successorCodeVersion":"d4e5f6a","step":"read-child-records",'
    + '"error":"Example record error"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"hatch-applied","jobId":"J1","fields":{"requestId":"request-5","commandKind":"ticket-add","outcome":"done","ticketIds":["001"]}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-setup-opened","setupId":"S1","fields":{"mode":"setup","replacesUnreadablePipeline":false}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-setup-billing-set","setupId":"S1","fields":{"mode":"api","maxBudgetUsd":5}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-setup-agent-set","setupId":"S1","fields":{"vendor":"example-agent","program":"machine"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-finding-recorded","setupId":"S1","fields":{"findingId":"F1","topic":"scripts"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-question-asked","setupId":"S1","fields":{"questionId":"Q1","step":"research"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-question-answered","setupId":"S1","fields":{"questionId":"Q1","answer":"a"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-snapshot-touched","setupId":"S1","fields":{"check":"V4","reason":"worktree-dirty"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-step-ready-suggested","setupId":"S1","fields":{"step":"research"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-setup-resumed","setupId":"S1","fields":{"snapshotCommit":"e5f60718293a4b5c6d7e8f9012345678901234ab",'
    + '"changedPaths":["package.json"]}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-setup-step-moved","setupId":"S1","fields":{"step":"research","state":"done","currentStep":"constitution","needsRecheck":[]}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-setup-step-opened","setupId":"S1","fields":{"step":"research"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-draft-changed","fields":{"by":"pipeline-agent","through":"command-line","revision":1,"changeCount":1}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-check-requested","setupId":"S1","fields":{"revision":1,"gateNames":["tests"]}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-apply-requested","setupId":"S1","fields":{"revision":1,"resumesBoard":false}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-apply-held","setupId":"S1","fields":{"reason":"dirty-checkout","blockingFiles":["forge/constitution.md"]}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-apply-refused","setupId":"S1","fields":{"reason":"git-failed","gitFailure":"fatal: example failure"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-apply-cancelled","setupId":"S1","fields":{"revision":1,"state":"refused"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-setup-discarded","setupId":"S1","fields":{}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-setup-opened","setupId":"S2","fields":{"mode":"setup","replacesUnreadablePipeline":false}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-applied","setupId":"S2","fields":{"revision":0,"resumesBoard":false,'
    + '"changedFields":[],"newFields":[],"removedFields":[],"constitutionCommit":null}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"gate-profile-requested","profileRunId":"P1","fields":{"gateName":"tests","phase":"build","setupId":null}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"gate-profiled","profileRunId":"P1","fields":{"gateName":"tests","phase":"build","state":"passed","elapsedMilliseconds":4200}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"gate-profile-requested","profileRunId":"P2","fields":{"gateName":"tests","phase":"build","setupId":null}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"gate-profile-stopped","profileRunId":"P2","fields":{"gateName":"tests","phase":"build"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"ticket-documents-opened","ticketId":"004","fields":{}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"ticket-document-versioned","ticketId":"004","fields":{"document":"spec","number":1,"author":"person"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"ticket-document-message-queued","ticketId":"004","fields":{"document":"spec","messageId":"M1"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"ticket-document-proposed","ticketId":"004","fields":{"document":"spec","proposalId":"P1"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"ticket-document-proposal-settled","ticketId":"004","fields":{"document":"spec","proposalId":"P1","state":"discarded"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"sign-off","ticketId":"004","fields":{"approval":"approve-the-spec","file":"spec.md",'
    + '"version":"62ee7923c0f8ef233a3ce67f7595a484fc50f8c768155740cf5a4ea7ad384633"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"ticket-document-approved","ticketId":"004","fields":{"document":"spec","number":1,"by":"person"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"artifact-handed-over","ticketId":"004","fields":{"jobId":"J4","runIdentity":"J4/1","rowId":"spec",'
    + '"stored":["spec.md"],"withdrawn":[],"madeFrom":{"files":[],"mainCommit":"c1"}}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"ticket-document-mode-set","ticketId":"004","fields":{"document":"plan","mode":"auto-apply"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"ticket-document-snapshot-touched","ticketId":"004","fields":{"document":"plan","jobId":"J9","checks":["V16"]}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"ticket-record-held","ticketId":"005","fields":{"verdict":"damaged"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"ticket-record-released","ticketId":"005","fields":{}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"hook-point-entered","ticketId":"006","fields":{"hookPoint":"after-the-spec-or-ticket-step","entry":"submitted","pipelineVersion":1}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"hook-point-left","ticketId":"006","fields":{"hookPoint":"after-the-spec-or-ticket-step","how":"set-by-hand",'
    + '"status":"abandoned","reason":"Example reason"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"hook-run-again-asked","ticketId":"006","fields":{"hookPoint":"after-the-build","hookId":"hook-1","by":"USER",'
    + '"reason":"Example reason"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"hook-moved-past","ticketId":"006","fields":{"hookPoint":"after-the-build","hookId":"hook-1","by":"USER",'
    + '"reason":"Example reason"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"hook-red-accepted","ticketId":"006","fields":{"hookPoint":"after-the-build","hookId":"hook-1","jobId":"J1",'
    + '"by":"USER","reason":"Example reason"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"approval-moved-past","ticketId":"006","fields":{"approval":"approve-the-code","by":"USER",'
    + '"reason":"Example reason","commit":"a1b2c3d"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"ticket-track-proposal-set","ticketId":"010","fields":{"epicKey":"shop","title":"Shop","trackKind":"normal","reason":"At once"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"epic-track-marked","epicKey":"shop","fields":{"trackKind":"normal","byTicketId":"010"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"track-kind-pending-set","epicKey":"shop","fields":{"trackKind":"proto","afterTicketId":"010"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"track-kind-pending-cleared","epicKey":"shop","fields":{"cause":"user"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"track-kind-set","epicKey":"shop","fields":{"trackKind":"proto"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"track-merge-filed","epicKey":"shop","fields":{"ticketId":"011","trackMerge":"merge-to-main"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"track-merged-to-main","epicKey":"shop","fields":{"commit":"e5f6071","ticketIds":["011","010"]}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"recorded-commit-not-kept","ticketId":"001","fields":{"commit":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",'
    + '"gitMessage":"fatal: example refusal"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"code-review-started","ticketId":"001","fields":{"review":1,"commit":"a1b2c3d","how":"as-it-is","commitsBehind":2}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"code-bring-up-asked","ticketId":"001","fields":{"review":1,"branchCommit":"a1b2c3d","commitsBehind":2,'
    + '"mainLineCommit":"b2c3d4e"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"code-bring-up-abandoned","ticketId":"001","fields":{"review":1,"jobId":"J7","because":"cannot-resolve",'
    + '"resetTo":"a1b2c3d","leftAt":"c3d4e5f","commitsTakenOff":1,"droppedPaths":[]}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"code-asked-again","ticketId":"001","fields":{"review":2,"because":"agent-change-at-the-merge",'
    + '"signedCommit":"a1b2c3d","putBeforeUser":"d4e5f6a","mergeCommit":"c3d4e5f","changedLines":240,"thresholdLines":200,"jobId":"J8"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-document-edit-held","jobId":"J1","fields":{"document":"constitution"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"pipeline-document-edit-discarded","jobId":"J1","fields":{"document":"constitution"}}',
  '{"at":"2026-09-26T10:15:00+02:00","kind":"tracker-cleared","fields":{}}',
];

function storedLinesOf(records: readonly LogRecord[]): string[] {
  return records.map((record) => JSON.stringify(record));
}

test('the scenario logs every record kind but the retired ones, the repeated kinds as often as the count says and every other once', () => {
  const records = everyRecordKindTheBoardLogs(LOGGED_AT);
  const kinds   = new Set<string>(records.map((record) => record.kind));
  expect(records.length).toBe(RECORD_COUNT);
  expect(kinds.size).toBe(RECORD_KIND_COUNT);
  expect(RETIRED_LOG_RECORD_KINDS.filter((kind) => kinds.has(kind))).toEqual([]);
});

test('every record the Board logs is stored byte for byte as the frozen table says', () => {
  expect(storedLinesOf(everyRecordKindTheBoardLogs(LOGGED_AT))).toEqual(FROZEN_STORED_LINES);
});
