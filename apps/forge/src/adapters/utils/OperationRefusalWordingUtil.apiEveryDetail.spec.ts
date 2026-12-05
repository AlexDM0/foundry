/**
 * The API sentence of every refusal the type knows. What matters: the sample tables are keyed by every Board reason and every detail kind,
 * so the type checker fails when a new one has no sample, and no API sentence of any sample names a command line or a flag. The kinds
 * only a session's relayed command or a by-hand verb meets keep their command-line words, and the exemption list is exact both ways.
 */
import { describe, expect, test } from 'bun:test';

import type { BoardRefusalDetail }     from '../../domain/tracker-model/BoardRefusal.ts';
import { OperationRefusal }            from '../../shared/OperationRefusal.ts';
import type { OperationRefusalDetail } from '../../shared/OperationRefusal.ts';
import { COMMAND_LINE_FORM }           from '../../testing/CommandLineForm.ts';
import { OperationRefusalWordingUtil } from './OperationRefusalWordingUtil.ts';

type BoardReason = BoardRefusalDetail['reason'];
type DetailKind = OperationRefusalDetail['kind'];

const BOARD_SAMPLE_OF_REASON: { readonly [Reason in BoardReason]: Extract<BoardRefusalDetail, { reason: Reason }> } = {
  'unknown-task':     { reason: 'unknown-task', taskId: 99 },
  'ticket-owned-row': {
    reason: 'ticket-owned-row', taskId: 3, ticketId: '004', targetStatus: 'in-review'
  },
  'ticket-already-has-row': {
    reason: 'ticket-already-has-row', ticketId: '004', taskId: 3, taskName: 'Example row'
  },
  'task-belongs-to-another-ticket': {
    reason: 'task-belongs-to-another-ticket', taskId: 3, owningTicketId: '004', ticketId: '005'
  },
  'ticket-already-in-status': { reason: 'ticket-already-in-status', ticketId: '004', status: 'committed' },
  'illegal-ticket-move':      {
    reason: 'illegal-ticket-move', ticketId: '004', status: 'committed', targetStatus: 'delivered'
  },
  'move-to-draft':                     { reason: 'move-to-draft', ticketId: '004', status: 'committed' },
  'unready-of-a-ticket-not-committed': { reason: 'unready-of-a-ticket-not-committed', ticketId: '004', status: 'in-progress' },
  'unready-of-a-ticket-with-a-job':    { reason: 'unready-of-a-ticket-with-a-job', ticketId: '004', jobId: 'J7' },
  'move-of-a-draft':                   { reason: 'move-of-a-draft', ticketId: '004', targetStatus: 'committed' },
  'move-to-ready-for-review':          { reason: 'move-to-ready-for-review', ticketId: '004', status: 'draft' },
  'move-of-a-ticket-ready-for-review': { reason: 'move-of-a-ticket-ready-for-review', ticketId: '004', targetStatus: 'committed' },
  'ready-of-a-ticket-not-in-draft':    { reason: 'ready-of-a-ticket-not-in-draft', ticketId: '004', status: 'committed' },
  'incomplete-tickets':                { reason: 'incomplete-tickets', incompleteTickets: [{ ticketId: '004', gaps: ['acceptance-unnumbered', 'brief-missing'] }] },
  'ticket-has-no-documents':           { reason: 'ticket-has-no-documents', ticketId: '004' },
  'no-approval-waits':                 { reason: 'no-approval-waits', ticketId: '004' },
  'approval-move-without-reason':      { reason: 'approval-move-without-reason', ticketId: '004', approval: 'approve-the-code' },
  'code-bring-up-running':             { reason: 'code-bring-up-running', ticketId: '004' },
  'approval-move-not-offered':         { reason: 'approval-move-not-offered', ticketId: '004', approval: 'approve-the-spec' },
  'not-a-file-to-sign-off':            {
    reason: 'not-a-file-to-sign-off', ticketId: '004', approval: 'approve-the-spec', file: 'notes.md'
  },
  'sign-off-of-an-older-version': {
    reason: 'sign-off-of-an-older-version', ticketId: '004', approval: 'hook-2', file: 'report.md', version: 'a1b2', currentVersion: 'c3d4'
  },
  'document-not-editable': {
    reason: 'document-not-editable', ticketId: '004', document: 'spec', status: 'in-progress'
  },
  'document-version-moved': {
    reason: 'document-version-moved', ticketId: '004', document: 'spec', version: 3, headNumber: 4
  },
  'document-merge-conflict': {
    reason: 'document-merge-conflict', ticketId: '004', document: 'spec', baseNumber: 3, headNumber: 4
  },
  'document-too-long': {
    reason: 'document-too-long', ticketId: '004', document: 'plan', characterCount: 200_001, characterLimit: 200_000
  },
  'document-unknown-message': {
    reason: 'document-unknown-message', ticketId: '004', document: 'spec', messageId: 'M9'
  },
  'document-message-not-queued': {
    reason: 'document-message-not-queued', ticketId: '004', document: 'spec', messageId: 'M2', state: 'sent'
  },
  'document-answer-not-withdrawn': {
    reason: 'document-answer-not-withdrawn', ticketId: '004', document: 'spec', messageId: 'M2', decisionId: 'E7'
  },
  'document-unknown-proposal': {
    reason: 'document-unknown-proposal', ticketId: '004', document: 'plan', proposalId: 'P9'
  },
  'document-proposal-not-open': {
    reason: 'document-proposal-not-open', ticketId: '004', document: 'plan', proposalId: 'P2', state: 'applied'
  },
  'document-review-is-off':      { reason: 'document-review-is-off', ticketId: '004', document: 'plan' },
  'plan-before-approved-spec':   { reason: 'plan-before-approved-spec', ticketId: '004' },
  'spec-acceptance-unnumbered':  { reason: 'spec-acceptance-unnumbered', ticketId: '004' },
  'document-has-open-questions': {
    reason: 'document-has-open-questions', ticketId: '004', document: 'spec', decisionIds: ['E7']
  },
  'document-agent-not-live': {
    reason: 'document-agent-not-live', ticketId: '004', document: 'spec', jobId: 'J7'
  },
  'document-snapshot-touched': {
    reason: 'document-snapshot-touched', ticketId: '004', document: 'spec', jobId: 'J7', checks: ['V16']
  },
  'document-run-short-of-files': {
    reason: 'document-run-short-of-files', ticketId: '004', document: 'spec', jobId: 'J7', fileNames: ['diagram.html']
  },
  'file-agent-not-live': {
    reason: 'file-agent-not-live', ticketId: '004', fileName: 'report.md', jobId: 'J7'
  },
  'file-snapshot-touched': {
    reason: 'file-snapshot-touched', ticketId: '004', fileName: 'report.md', jobId: 'J7', checks: ['V16']
  },
  'abandon-without-reason':                          { reason: 'abandon-without-reason', ticketId: '004' },
  'tokens-without-a-row':                            { reason: 'tokens-without-a-row', ticketId: '004' },
  'rereview-outside-review':                         { reason: 'rereview-outside-review', ticketId: '004', status: 'reviewed' },
  'review-record-without-a-review-bar':              { reason: 'review-record-without-a-review-bar', ticketId: '004' },
  'review-bar-without-a-round':                      { reason: 'review-bar-without-a-round', ticketId: '004', taskId: 3 },
  'review-record-on-a-row-that-is-not-a-review-bar': { reason: 'review-record-on-a-row-that-is-not-a-review-bar', ticketId: '004', taskId: 3 },
  'review-record-on-a-bar-outside-the-bundle':       {
    reason: 'review-record-on-a-bar-outside-the-bundle', ticketId: '004', taskId: 3, reviewOf: '005'
  },
  'unclaimable-status':                 { reason: 'unclaimable-status', ticketId: '004', status: 'delivered' },
  'claim-waits-on-dependencies':        { reason: 'claim-waits-on-dependencies', ticketId: '004', unsettledTicketIds: ['002'] },
  'claim-of-a-held-ticket':             { reason: 'claim-of-a-held-ticket', ticketId: '004' },
  'claim-under-review':                 { reason: 'claim-under-review', ticketId: '004', reviewBarTaskId: 3 },
  'claim-after-a-ticket-not-in-review': {
    reason: 'claim-after-a-ticket-not-in-review', ticketId: '004', afterTicketId: '003', status: 'committed'
  },
  'claim-after-a-ticket-it-does-not-wait-on': { reason: 'claim-after-a-ticket-it-does-not-wait-on', ticketId: '004', afterTicketId: '003' },
  'concurrency-limit-reached':                {
    reason: 'concurrency-limit-reached', ticketIds: ['004'], agentsInFlight: 2, inProgressRowCount: 2, limit: 2
  },
  'unknown-dependency':                  { reason: 'unknown-dependency', missingTicketIds: ['999'] },
  'dependency-loop':                     { reason: 'dependency-loop', loopTicketIds: ['004', '005', '004'] },
  'unknown-linked-ticket':               { reason: 'unknown-linked-ticket', missingTicketId: '999' },
  'introduced-by-on-a-non-bug':          { reason: 'introduced-by-on-a-non-bug', ticketId: '004', type: 'ticket' },
  'introduced-by-itself':                { reason: 'introduced-by-itself', ticketId: '004' },
  'introduced-by-an-undelivered-ticket': {
    reason: 'introduced-by-an-undelivered-ticket', ticketId: '004', causeTicketId: '003', status: 'committed'
  },
  'priority-unchanged': {
    reason: 'priority-unchanged', ticketId: '004', status: 'committed', priority: 'high'
  },
  'size-unchanged': {
    reason: 'size-unchanged', ticketId: '004', status: 'committed', size: 'M'
  },
  'lowering-a-ticket-that-is-not-committed': { reason: 'lowering-a-ticket-that-is-not-committed', ticketId: '004', status: 'in-progress' },
  'content-of-a-committed-ticket':           { reason: 'content-of-a-committed-ticket', ticketId: '004', status: 'in-progress' },
  'artifact-not-markdown':                   { reason: 'artifact-not-markdown', ticketId: '004', fileName: 'diagram.png' },
  'artifact-version-moved':                  {
    reason: 'artifact-version-moved', ticketId: '004', fileName: 'review-notes.md', version: 1, currentNumber: 2
  },
  'artifact-session-unknown-message': {
    reason: 'artifact-session-unknown-message', ticketId: '004', fileName: 'review-notes.md', messageId: 'M9'
  },
  'artifact-session-message-not-queued': {
    reason: 'artifact-session-message-not-queued', ticketId: '004', fileName: 'review-notes.md', messageId: 'M2', state: 'sent'
  },
  'artifact-session-unknown-proposal': {
    reason: 'artifact-session-unknown-proposal', ticketId: '004', fileName: 'review-notes.md', proposalId: 'P9'
  },
  'artifact-session-proposal-not-open': {
    reason: 'artifact-session-proposal-not-open', ticketId: '004', fileName: 'review-notes.md', proposalId: 'P1', state: 'applied'
  },
  'findings-without-their-agent': {
    reason: 'findings-without-their-agent', ticketId: '004', fileName: 'review-notes.md', madeBy: 'the hook hook-1'
  },
  'artifact-not-at-its-step': {
    reason: 'artifact-not-at-its-step', ticketId: '004', fileName: 'plan.md', standing: 'past-its-step'
  },
  'artifact-delivered-by-another-row': {
    reason: 'artifact-delivered-by-another-row', ticketId: '004', fileName: 'spec.md', deliveringRowId: 'spec'
  },
  'ticket-record-unusable':             { reason: 'ticket-record-unusable', ticketId: '004', verdict: 'damaged' },
  'network-of-a-ticket-past-committed': { reason: 'network-of-a-ticket-past-committed', ticketId: '004', status: 'in-progress' },
  'network-domain-not-public':          { reason: 'network-domain-not-public', ticketId: '004', domains: ['localhost'] },
  'network-unchanged':                  { reason: 'network-unchanged', ticketId: '004', domains: ['example.com'] },
  'agents-of-a-settled-ticket':         { reason: 'agents-of-a-settled-ticket', ticketId: '004', status: 'delivered' },
  'agents-unchanged':                   {
    reason: 'agents-unchanged', ticketId: '004', status: 'committed', agents: { model: 'opus', effort: 'medium' }
  },
  'hold-of-a-settled-ticket': {
    reason: 'hold-of-a-settled-ticket', ticketId: '004', status: 'delivered', action: 'hold'
  },
  'ticket-already-held':                 { reason: 'ticket-already-held', ticketId: '004' },
  'ticket-not-held':                     { reason: 'ticket-not-held', ticketId: '004' },
  'ticket-not-interrupted':              { reason: 'ticket-not-interrupted', ticketId: '004' },
  'claim-after-a-ticket-off-its-track':  { reason: 'claim-after-a-ticket-off-its-track', ticketId: '004', afterTicketId: '003' },
  'ticket-on-two-tracks':                { reason: 'ticket-on-two-tracks', ticketId: '004', epicKeys: ['checkout-redesign', 'search'] },
  'track-of-a-started-ticket':           { reason: 'track-of-a-started-ticket', ticketId: '004', status: 'in-progress' },
  'not-a-track':                         { reason: 'not-a-track', epicKey: 'checkout-redesign' },
  'track-is-merging-to-main':            { reason: 'track-is-merging-to-main', epicKey: 'checkout-redesign', mergeTicketId: '240' },
  'track-has-unsettled-tickets':         { reason: 'track-has-unsettled-tickets', epicKey: 'checkout-redesign', ticketIds: ['227', '233'] },
  'track-has-nothing-landed':            { reason: 'track-has-nothing-landed', epicKey: 'checkout-redesign' },
  'bring-main-in-already-open':          { reason: 'bring-main-in-already-open', epicKey: 'checkout-redesign', ticketId: '241' },
  'track-already-of-that-kind':          { reason: 'track-already-of-that-kind', epicKey: 'checkout-redesign', trackKind: 'proto' },
  'proto-track-without-a-pipeline':      { reason: 'proto-track-without-a-pipeline', epicKey: 'checkout-redesign' },
  'switch-after-a-ticket-off-the-track': { reason: 'switch-after-a-ticket-off-the-track', epicKey: 'checkout-redesign', ticketId: '004' },
  'switch-after-a-settled-ticket':       {
    reason: 'switch-after-a-settled-ticket', epicKey: 'checkout-redesign', ticketId: '004', status: 'reviewed'
  },
  'no-pending-track-kind-switch':      { reason: 'no-pending-track-kind-switch', epicKey: 'checkout-redesign' },
  'track-proposal-names-a-track':      { reason: 'track-proposal-names-a-track', ticketId: '004', epicKey: 'checkout-redesign' },
  'track-proposal-of-a-former-track':  { reason: 'track-proposal-of-a-former-track', epicKey: 'checkout-redesign', mergedToMainAt: '2026-11-28T10:00:00+01:00' },
  'track-mark-over-open-tickets':      { reason: 'track-mark-over-open-tickets', epicKey: 'checkout-redesign', ticketIds: ['226'] },
  'track-merge-ticket-line-fixed':     { reason: 'track-merge-ticket-line-fixed', ticketId: '240' },
  'epic-is-a-track':                   { reason: 'epic-is-a-track', epicKey: 'checkout-redesign' },
  'track-is-landing':                  { reason: 'track-is-landing', epicKey: 'checkout-redesign', ticketId: '226' },
  'track-merge-ticket-closed':         { reason: 'track-merge-ticket-closed', ticketId: '240', status: 'abandoned' },
  'track-ticket-awaits-its-merge':     { reason: 'track-ticket-awaits-its-merge', ticketId: '226', epicKey: 'checkout-redesign' },
  'track-merge-ticket-by-hand':        { reason: 'track-merge-ticket-by-hand', ticketId: '240' },
  'job-of-a-retired-kind':             { reason: 'job-of-a-retired-kind', jobId: 'J9', kind: 'refresh' },
  'malformed-epic-key':                { reason: 'malformed-epic-key', epicKey: 'Checkout Redesign' },
  'epic-already-exists':               { reason: 'epic-already-exists', epicKey: 'checkout-redesign' },
  'unknown-epic':                      { reason: 'unknown-epic', missingEpicKeys: ['checkout-redesign'] },
  'epic-still-named':                  { reason: 'epic-still-named', epicKey: 'checkout-redesign', ticketIds: ['004'] },
  'unknown-gate':                      { reason: 'unknown-gate', gateName: 'lint', gateNames: ['test'] },
  'approval-without-pipeline':         { reason: 'approval-without-pipeline', approval: 'merge' },
  'assistant-without-pipeline':        { reason: 'assistant-without-pipeline' },
  'agent-without-pipeline':            { reason: 'agent-without-pipeline' },
  'tools-without-pipeline':            { reason: 'tools-without-pipeline' },
  'reach-without-pipeline':            { reason: 'reach-without-pipeline' },
  'unknown-draft':                     { reason: 'unknown-draft', draftId: 'D9' },
  'draft-claimed-by-another-owner':    { reason: 'draft-claimed-by-another-owner', draftId: 'D2', owner: 'Alex Example' },
  'draft-closed-into-unknown-tickets': { reason: 'draft-closed-into-unknown-tickets', draftId: 'D2', missingTicketReferences: ['#999'] },
  'draft-has-open-questions':          { reason: 'draft-has-open-questions', draftId: 'D2', openQuestionIds: ['Q1'] },
  'unknown-draft-question':            { reason: 'unknown-draft-question', draftId: 'D2', questionId: 'Q9' },
  'unknown-draft-item':                { reason: 'unknown-draft-item', draftId: 'D2', itemId: 'N9' },
  'draft-question-option-count':       {
    reason: 'draft-question-option-count', draftId: 'D2', optionCount: 1, minimum: 2, maximum: 4
  },
  'draft-question-without-recommendation': { reason: 'draft-question-without-recommendation', draftId: 'D2' },
  'unknown-draft-option-letters':          {
    reason: 'unknown-draft-option-letters', draftId: 'D2', unknownLetters: ['E'], optionLetters: ['A', 'B']
  },
  'several-letters-on-single-select-question': { reason: 'several-letters-on-single-select-question', draftId: 'D2', letters: ['A', 'B'] },
  'unknown-job':                               { reason: 'unknown-job', jobId: 'J9' },
  'job-finished':                              { reason: 'job-finished', jobId: 'J3' },
  'job-not-interrupted':                       { reason: 'job-not-interrupted', jobId: 'J3' },
  'job-has-no-ticket':                         { reason: 'job-has-no-ticket', jobId: 'J3' },
  'job-not-intake':                            { reason: 'job-not-intake', jobId: 'J3', kind: 'build' },
  'intake-title-empty':                        { reason: 'intake-title-empty', jobId: 'J3' },
  'question-options-malformed':                {
    reason: 'question-options-malformed', jobId: 'J3', field: 'options[1].touches', problem: 'not-a-list'
  },
  'intake-empty':       { reason: 'intake-empty' },
  'pictures-not-taken': { reason: 'pictures-not-taken', jobId: 'J3', kind: 'build' },
  'job-move-illegal':   {
    reason: 'job-move-illegal', jobId: 'J3', state: 'running', targetState: 'landing'
  },
  'merge-queue-of-a-ticket-not-in-review': { reason: 'merge-queue-of-a-ticket-not-in-review', ticketId: '004', status: 'committed' },
  'merge-queue-without-a-current-green':   { reason: 'merge-queue-without-a-current-green', ticketId: '004', headTree: 'abc123' },
  'code-approval-off':                     { reason: 'code-approval-off', ticketId: '004' },
  'code-review-not-started':               { reason: 'code-review-not-started', ticketId: '004', stage: 'choosing' },
  'code-approval-files-not-signed-off':    { reason: 'code-approval-files-not-signed-off', ticketId: '004', fileNames: ['review.md'] },
  'code-bring-up-not-offered':             {
    reason: 'code-bring-up-not-offered', ticketId: '004', move: 'bring-up', stage: 'in-review'
  },
  'code-branch-unreadable': { reason: 'code-branch-unreadable', ticketId: '004' },
  'ticket-at-a-hook-point': {
    reason: 'ticket-at-a-hook-point', ticketId: '004', hookPoint: 'after-the-build', move: 'queue-for-merge'
  },
  'hook-not-waiting': {
    reason: 'hook-not-waiting', ticketId: '004', hookId: 'hook-2', move: 'run-again', hookPoint: 'after-the-build'
  },
  'hook-move-without-reason': {
    reason: 'hook-move-without-reason', ticketId: '004', hookId: 'hook-2', move: 'move-past'
  },
  'airlock-held':               { reason: 'airlock-held', target: 'main', jobId: 'J3' },
  'merge-candidate-not-queued': { reason: 'merge-candidate-not-queued', ticketId: '004', target: 'main' },
  'higher-priority-queued':     { reason: 'higher-priority-queued', ticketId: '004', queuedTicketIds: ['005'] },
  'unknown-decision':           { reason: 'unknown-decision', decisionId: 'E9' },
  'decision-already-answered':  { reason: 'decision-already-answered', decisionId: 'E7' },
  'decision-answer-count':      {
    reason: 'decision-answer-count', decisionId: 'E7', answerCount: 1, questionCount: 2
  },
  'decision-without-questions':     { reason: 'decision-without-questions' },
  'decision-questions-repeat':      { reason: 'decision-questions-repeat', question: 'Example question?' },
  'decision-has-several-questions': { reason: 'decision-has-several-questions', decisionId: 'E7', questionCount: 2 },
  'decision-option-unknown':        {
    reason: 'decision-option-unknown', decisionId: 'E7', questionNumber: 1, choice: 'E', optionCount: 2
  },
  'decision-single-choice': {
    reason: 'decision-single-choice', decisionId: 'E7', questionNumber: 1, choice: 'A,B'
  },
  'unknown-incident':        { reason: 'unknown-incident', incidentId: 'I9' },
  'incident-closed':         { reason: 'incident-closed', incidentId: 'I3' },
  'incident-not-a-question': { reason: 'incident-not-a-question', incidentId: 'I3', kind: 'quiet-job' },
  'job-awaits-user-answer':  { reason: 'job-awaits-user-answer', jobId: 'J3' },
  'job-is-product-owner':    { reason: 'job-is-product-owner', jobId: 'J3' },
  'job-is-document-agent':   {
    reason: 'job-is-document-agent', jobId: 'J9', ticketId: '004', document: 'spec'
  },
  'job-is-file-agent': {
    reason: 'job-is-file-agent', jobId: 'J9', ticketId: '004', fileName: 'report.md'
  },
  'worktree-in-use':           { reason: 'worktree-in-use', ticketId: '004', jobIds: ['J3'] },
  'ticket-id-already-filed':   { reason: 'ticket-id-already-filed', ticketId: '004' },
  'gate-without-phase':        { reason: 'gate-without-phase', gateName: 'verify' },
  'unknown-gate-phase':        { reason: 'unknown-gate-phase', phase: 'deploy', phases: ['build', 'review', 'merge'] },
  'phase-order-not-a-reorder': {
    reason: 'phase-order-not-a-reorder', phase: 'merge', names: ['verify'], phaseGateNames: ['verify', 'lint']
  },
  'setup-in-progress':         { reason: 'setup-in-progress', setupId: 'S1' },
  'no-setup-open':             { reason: 'no-setup-open', setupId: 'S1' },
  'pipeline-setup-unreadable': { reason: 'pipeline-setup-unreadable', problem: { code: 'missing', field: 'setupId' } },
  'pipeline-apply-pending':    { reason: 'pipeline-apply-pending', setupId: 'S1' },
  'no-apply-pending':          { reason: 'no-apply-pending', setupId: 'S1' },
  'pipeline-check-running':    { reason: 'pipeline-check-running', setupId: 'S1' },
  'no-gate-to-check':          { reason: 'no-gate-to-check', setupId: 'S1' },
  'setup-question-open':       { reason: 'setup-question-open', setupId: 'S1', questionIds: ['Q1'] },
  'setup-step-needs-recheck':  { reason: 'setup-step-needs-recheck', setupId: 'S1', steps: ['pipeline'] },
  'setup-snapshot-touched':    { reason: 'setup-snapshot-touched', setupId: 'S1' },
  'pipeline-moved':            { reason: 'pipeline-moved', setupId: 'S1', appliedVersionNumber: 2 },
  'constitution-moved':        {
    reason: 'constitution-moved', setupId: 'S1', baseBlob: 'blob-example', mainBlob: null
  },
  'board-document-on-main': {
    reason: 'board-document-on-main', setupId: 'S1', document: { kind: 'constitution' }, baseBlob: null, mainBlob: 'blob-example'
  },
  'billing-cap-not-positive':    { reason: 'billing-cap-not-positive', maxBudgetUsd: 0 },
  'setup-resume-before-billing': { reason: 'setup-resume-before-billing', setupId: 'S1' },
  'setup-billing-before-agent':  { reason: 'setup-billing-before-agent', setupId: 'S1' },
  'billing-not-offered':         {
    reason: 'billing-not-offered', setupId: 'S1', vendor: 'example-agent', mode: 'api'
  },
  'setup-step-not-current': {
    reason: 'setup-step-not-current', setupId: 'S1', step: 'pipeline', currentStep: 'research'
  },
  'setup-step-not-reached':   { reason: 'setup-step-not-reached', setupId: 'S1', step: 'apply' },
  'setup-step-not-continued': { reason: 'setup-step-not-continued', setupId: 'S1', step: 'apply' },
  'setup-continue-held':      {
    reason: 'setup-continue-held', setupId: 'S1', step: 'research', hold: { kind: 'questions-open', count: 1 }
  },
  'pipeline-agent-already-beside-a-document': { reason: 'pipeline-agent-already-beside-a-document', jobId: 'J4', document: { kind: 'constitution' } },
  'no-pipeline-agent-beside-a-document':      { reason: 'no-pipeline-agent-beside-a-document' },
  'no-proposed-document-edit':                { reason: 'no-proposed-document-edit', jobId: 'J4' },
  'unknown-setup-question':                   { reason: 'unknown-setup-question', setupId: 'S1', questionId: 'Q9' },
  'empty-setup-answer':                       { reason: 'empty-setup-answer', setupId: 'S1', questionId: 'Q1' },
  'setup-question-option-count':              {
    reason: 'setup-question-option-count', optionCount: 1, minimum: 2, maximum: 4
  },
  'setup-question-without-recommendation':           { reason: 'setup-question-without-recommendation' },
  'unknown-setup-option-letters':                    { reason: 'unknown-setup-option-letters', unknownLetters: ['Z'], optionLetters: ['A', 'B'] },
  'several-letters-on-single-select-setup-question': { reason: 'several-letters-on-single-select-setup-question', letters: ['A', 'B'] },
  'constitution-empty':                              { reason: 'constitution-empty' },
  'constitution-too-long':                           { reason: 'constitution-too-long', characterCount: 9000, limit: 8000 },
  'pipeline-draft-stale':                            {
    reason: 'pipeline-draft-stale', setupId: 'S1', revision: 2, currentRevision: 3
  },
  'draft-edit-field-not-of-its-step':       { reason: 'draft-edit-field-not-of-its-step', stepKey: 'ticket', field: 'model' },
  'unknown-gate-identifier':                { reason: 'unknown-gate-identifier', gateId: 'gate-9', gateIds: ['gate-1'] },
  'unknown-prepare-step-identifier':        { reason: 'unknown-prepare-step-identifier', prepareStepId: 'prepare-9', prepareStepIds: [] },
  'prepare-step-order-not-a-reorder':       { reason: 'prepare-step-order-not-a-reorder', prepareStepIds: ['prepare-1'], storedPrepareStepIds: ['prepare-1', 'prepare-2'] },
  'pipeline-draft-revision-stale':          { reason: 'pipeline-draft-revision-stale', revision: 2, currentRevision: 3 },
  'no-pipeline-draft':                      { reason: 'no-pipeline-draft' },
  'pipeline-draft-unreadable':              { reason: 'pipeline-draft-unreadable', location: '/example/.forge/pipeline-draft.json' },
  'pipeline-versions-unreadable':           { reason: 'pipeline-versions-unreadable', location: '/example/.forge/pipeline-versions/2.json' },
  'pipeline-draft-of-a-setup':              { reason: 'pipeline-draft-of-a-setup' },
  'pipeline-draft-open':                    { reason: 'pipeline-draft-open', changeCount: 2 },
  'pipeline-draft-unchanged':               { reason: 'pipeline-draft-unchanged' },
  'pipeline-draft-base-stale':              { reason: 'pipeline-draft-base-stale', baseVersionNumber: 1, appliedVersionNumber: 2 },
  'pipeline-draft-refused':                 { reason: 'pipeline-draft-refused', problem: { code: 'has-no-name', field: 'definition.gates[0]' } },
  'instructions-of-forge-default':          { reason: 'instructions-of-forge-default', agentStep: 'builder' },
  'instructions-already-copied':            { reason: 'instructions-already-copied', agentStep: 'builder' },
  'default-instructions-unread':            { reason: 'default-instructions-unread', agentStep: 'plan' },
  'board-document-of-no-agent-hook':        { reason: 'board-document-of-no-agent-hook', hookId: 'hook-3' },
  'board-document-unread-on-the-main-line': { reason: 'board-document-unread-on-the-main-line', document: { kind: 'constitution' } },
  'pipeline-update-waiting':                { reason: 'pipeline-update-waiting', state: 'held' },
  'pipeline-draft-holds-board-documents':   { reason: 'pipeline-draft-holds-board-documents', documentCount: 2 },
  'no-pipeline-update-waiting':             { reason: 'no-pipeline-update-waiting' },
  'hook-identifier-not-reserved':           { reason: 'hook-identifier-not-reserved', hookId: 'hook-4' },
  'unknown-pipeline-version':               { reason: 'unknown-pipeline-version', versionNumber: 7, versionNumbers: [1, 2] },
  'unknown-board-document-version':         { reason: 'unknown-board-document-version', path: 'forge/constitution.md', commit: 'a'.repeat(40) },
  'rollback-to-the-applied-version':        { reason: 'rollback-to-the-applied-version', versionNumber: 2 },
  'names-more-than-one-gate':               { reason: 'names-more-than-one-gate', name: 'Lint', gateIds: ['gate-1', 'gate-3'] },
  'names-more-than-one-prepare-step':       { reason: 'names-more-than-one-prepare-step', name: 'Install', prepareStepIds: ['prepare-1', 'prepare-2'] },
  'gate-profiles-unreadable':               { reason: 'gate-profiles-unreadable', problem: { code: 'missing', field: 'runs' } },
  'gate-profile-running':                   {
    reason: 'gate-profile-running', gateName: 'verify', phase: 'merge', profileRunId: 'P1'
  },
  'unknown-profile-run': { reason: 'unknown-profile-run', profileRunId: 'P9' },
};

const ROOT = '/example/repository';
const URL = 'http://127.0.0.1:4242';
const HEPHAESTUS_LOCK = '/example/hephaestus/lock-1.json';

const SAMPLE_OF_KIND: { readonly [Kind in DetailKind]: Extract<OperationRefusalDetail, { kind: Kind }> } = {
  'board-refusal':            { kind: 'board-refusal', boardRefusal: BOARD_SAMPLE_OF_REASON['unknown-task'] },
  'unreadable-tracker':       { kind: 'unreadable-tracker', reading: { verdict: 'absent', filePath: `${ROOT}/progress.json` } },
  'no-tracker-at-override':   { kind: 'no-tracker-at-override', overrideDirectory: ROOT },
  'no-tracker-found':         { kind: 'no-tracker-found', searchedFrom: ROOT },
  'tracker-lock-held':        { kind: 'tracker-lock-held', lockDirectoryPath: `${ROOT}/lock` },
  'lock-taken-over':          { kind: 'lock-taken-over', lockDirectoryPath: `${ROOT}/lock` },
  'malformed-hold-journal':   { kind: 'malformed-hold-journal', journalFilePath: `${ROOT}/journal.json`, problem: { code: 'files-not-a-list', field: 'files' } },
  'hold-journal-unremovable': { kind: 'hold-journal-unremovable', journalFilePath: `${ROOT}/journal.json`, systemError: 'Example reason' },
  'install-version-mismatch': {
    kind: 'install-version-mismatch', rootDirectory: ROOT, manifestFilePath: `${ROOT}/version.json`, installVersion: 30, mismatch: { reason: 'unversioned' }
  },
  'no-readable-ticket':    { kind: 'no-readable-ticket', reference: '999' },
  'malformed-ticket-file': {
    kind: 'malformed-ticket-file', filePath: `${ROOT}/004.md`, line: 2, problem: { code: 'not-a-json-object' }
  },
  'unreadable-file-in-the-way':         { kind: 'unreadable-file-in-the-way', filePath: `${ROOT}/epic.md`, record: 'epic' },
  'malformed-pipeline':                 { kind: 'malformed-pipeline', filePath: `${ROOT}/pipeline.json`, problem: { code: 'has-no-name', field: 'gates[0]' } },
  'role-command-refused':               { kind: 'role-command-refused', reason: 'worker-filing-flag', commandKind: 'ticket add' },
  'verb-not-relayable':                 { kind: 'verb-not-relayable', verb: 'init', jobId: 'J3' },
  'malformed-hatch-reply':              { kind: 'malformed-hatch-reply', replyFilePath: `${ROOT}/reply.json` },
  'hephaestus-already-running':         { kind: 'hephaestus-already-running', url: URL, hephaestusLockFilePath: HEPHAESTUS_LOCK },
  'hephaestus-down':                    { kind: 'hephaestus-down', hephaestusDirectory: '/example/hephaestus' },
  'hephaestus-contended':               { kind: 'hephaestus-contended', hephaestusDirectory: '/example/hephaestus' },
  'gate-confinement-unavailable':       { kind: 'gate-confinement-unavailable', unavailability: { cause: 'mechanism-unusable', mechanism: 'sandbox-exec' } },
  'malformed-hephaestus-poll-interval': { kind: 'malformed-hephaestus-poll-interval', variable: 'EXAMPLE_POLL_INTERVAL', value: 'soon' },
  'malformed-versions-answer':          { kind: 'malformed-versions-answer', variable: 'EXAMPLE_VERSIONS_ANSWER', value: 'newest' },
  'git-below-floor':                    { kind: 'git-below-floor', foundVersion: '2.30.0', floorVersion: '2.38.0' },
  'hephaestus-lock-taken':              { kind: 'hephaestus-lock-taken', hephaestusLockFilePath: HEPHAESTUS_LOCK },
  'hephaestus-lock-not-created-whole':  { kind: 'hephaestus-lock-not-created-whole', hephaestusLockFilePath: HEPHAESTUS_LOCK, systemError: 'Example reason' },
  'hephaestus-port-in-use':             { kind: 'hephaestus-port-in-use', firstPort: 4242, lastPort: 4252 },
  'hephaestus-identity-unreadable':     { kind: 'hephaestus-identity-unreadable', processId: 4242, identitySources: [] },
  'hephaestus-did-not-start':           { kind: 'hephaestus-did-not-start', exitCode: 1, logFilePath: '/example/hephaestus.log' },
  'hephaestus-still-live':              { kind: 'hephaestus-still-live', url: URL, processId: 4242 },
  'restart-failed':                     {
    kind: 'restart-failed', successorCodeVersion: 'code-example', step: 'read-jobs', error: 'Example error', url: URL
  },
  'hephaestus-control-is-runtime-only': { kind: 'hephaestus-control-is-runtime-only', commandKind: 'hephaestus-stop' },
  'effect-readings-gone':               { kind: 'effect-readings-gone', commandKind: 'ticket-document-effect-read' },
  'intake-close-without-job':           { kind: 'intake-close-without-job' },
  'intake-title-without-job':           { kind: 'intake-title-without-job' },
  'question-options-without-job':       { kind: 'question-options-without-job' },
  'hand-over-without-job':              { kind: 'hand-over-without-job' },
  'picture-unknown':                    { kind: 'picture-unknown', pictureId: 'example-picture' },
  'too-many-pictures':                  { kind: 'too-many-pictures', pictureCount: 9, limit: 8 },
  'picture-too-large':                  { kind: 'picture-too-large', bytes: 9, sizeLimitBytes: 8 },
  'picture-type-unsupported':           { kind: 'picture-type-unsupported', mediaTypes: ['image/png'] },
  'path-not-owner-only':                { kind: 'path-not-owner-only', path: `${ROOT}/pictures`, cause: 'not-proved-owner-only' },
  'hephaestus-owns-the-lifecycle':      { kind: 'hephaestus-owns-the-lifecycle', url: URL, hephaestusLockFilePath: HEPHAESTUS_LOCK },
  'talos-protocol-differs':             { kind: 'talos-protocol-differs', requiredProtocolVersion: 1, answeredProtocolVersion: 2 },
  'talos-unavailable':                  { kind: 'talos-unavailable', reason: 'not-serving', startNumber: 2 },
  'forge-crashed':                      { kind: 'forge-crashed', component: 'talos', crashLogPath: '/example/hephaestus/crash-logs/crash-4.json' },
  'forge-off-after-crash':              {
    kind: 'forge-off-after-crash', crashedGeneration: 4, crashLogPath: '/example/hephaestus/crash-logs/crash-4.json', suspected: false
  },
  'no-crash-log':        { kind: 'no-crash-log', number: 7 },
  'ticket-has-live-job': {
    kind: 'ticket-has-live-job', ticketId: '004', jobId: 'J3', state: 'running'
  },
  'commit-does-not-resolve':       { kind: 'commit-does-not-resolve', ticketId: '004', commit: 'abc1234' },
  'command-replaced':              { kind: 'command-replaced', commandKind: 'merge-accept', replacedBy: 'code approve' },
  'setup-mode-retired':            { kind: 'setup-mode-retired', commandKind: 'pipeline-update-start' },
  'code-approval-needs-a-confirm': {
    kind: 'code-approval-needs-a-confirm', ticketId: '004', uncommittedPaths: ['README.md'], worktree: '/example/worktree', reviewStart: null, commit: 'abc123'
  },
  'code-bring-up-with-uncommitted-changes': { kind: 'code-bring-up-with-uncommitted-changes', ticketId: '004', paths: ['README.md'] },
  'code-bring-up-abandon-needs-a-confirm':  { kind: 'code-bring-up-abandon-needs-a-confirm', ticketId: '004', paths: ['README.md'] },
  'no-open-incident':                       { kind: 'no-open-incident', subject: 'Job J3', move: 'job-fresh' },
  'several-open-incidents':                 {
    kind: 'several-open-incidents', subject: 'Job J3', move: 'job-fresh', incidentIds: ['I1', 'I2']
  },
  'worktree-has-uncommitted-work': { kind: 'worktree-has-uncommitted-work', ticketId: '004', worktreePath: '/example/worktree' },
  'worktree-repair-failed':        {
    kind:     'worktree-repair-failed',
    ticketId: '004',
    step:     'reset',
    problem:  {
      code: 'git-exited', gitArguments: ['status'], exitCode: 128, gitMessage: 'Example reason'
    }
  },
  'document-agent-not-live': {
    kind: 'document-agent-not-live', ticketId: '004', document: 'spec', jobId: 'J7'
  },
  'file-agent-not-live': {
    kind: 'file-agent-not-live', ticketId: '004', fileName: 'report.md', jobId: 'J7'
  },
  'chart-range-bound-unreadable':   { kind: 'chart-range-bound-unreadable', bound: 'from', written: 'soon' },
  'chart-range-backwards':          { kind: 'chart-range-backwards', from: 'now', to: '-2h' },
  'chart-range-tick-unreadable':    { kind: 'chart-range-tick-unreadable', tickMinutes: '0' },
  'tracker-has-live-jobs':          { kind: 'tracker-has-live-jobs', jobIds: ['J3'] },
  'malformed-hatch-request':        { kind: 'malformed-hatch-request', requestId: 'R1' },
  'hatch-identity-mismatch':        { kind: 'hatch-identity-mismatch', requestId: 'R1', jobId: 'J3' },
  'hephaestus-not-answering':       { kind: 'hephaestus-not-answering', url: URL },
  'machine-agent-limit-above-cpus': { kind: 'machine-agent-limit-above-cpus', limit: 99, ceiling: 8 },
  'machine-agent-limit-not-whole':  { kind: 'machine-agent-limit-not-whole', limit: 0.5 },
  'concurrency-limit-out-of-range': { kind: 'concurrency-limit-out-of-range', limit: 99, ceiling: 8 },
  'machine-limits-newer-version':   { kind: 'machine-limits-newer-version', filePath: '/example/machine-limits.json', version: 9 },
  'older-pipeline':                 { kind: 'older-pipeline', filePath: '/example/pipeline.json' },
  'malformed-setup-command':        { kind: 'malformed-setup-command', commandKind: 'pipeline-setup-answer', field: 'letters' },
  'pipeline-draft-invalid':         { kind: 'pipeline-draft-invalid', setupId: 'S1', problem: { code: 'has-no-name', field: 'gates[0]' } },
  'main-constitution-unreadable':   { kind: 'main-constitution-unreadable', problem: { code: 'main-line-unresolved', mainLine: 'main' } },
  'agent-program-does-not-run':     {
    kind: 'agent-program-does-not-run', cause: 'not-there', programPath: '/opt/example/bin/agent', agentName: 'Example Agent'
  },
  'tool-not-found':               { kind: 'tool-not-found', name: 'example-tool', searchedFolders: ['/opt/example/bin'] },
  'tool-refused':                 { kind: 'tool-refused', name: 'example-tool', refusal: { cause: 'inside-forbidden-root', path: `${ROOT}/bin/tool`, forbiddenRoot: ROOT } },
  'machine-config-unwritable':    { kind: 'machine-config-unwritable', filePath: '/home/example/.example-monitor/config.json', problem: { code: 'not-a-json-object' } },
  'task-ticket-missing':          { kind: 'task-ticket-missing', option: 'review-of', reference: '9' },
  'namespace-board-has-jobs':     { kind: 'namespace-board-has-jobs', jobCount: 2 },
  'namespace-branch-list-failed': {
    kind:    'namespace-branch-list-failed',
    problem: {
      code: 'git-exited', gitArguments: ['status'], exitCode: 128, gitMessage: 'Example reason'
    }
  },
  'namespace-not-free': { kind: 'namespace-not-free', refusal: { reason: 'board-has-branches', branches: ['ticket-003'] }, wantedNamespace: 'web' },

  // Defects of forge's own code, worded as their throws were.
  'merge-job-holds-no-slot':      { kind: 'merge-job-holds-no-slot', jobId: 'J3' },
  'crash-log-number-not-free':    { kind: 'crash-log-number-not-free', attempts: 5, crashLogDirectory: '/example/hephaestus/crash-logs' },
  'ticket-artifacts-not-written': {
    kind: 'ticket-artifacts-not-written', ticketId: '004', outcome: 'too-large', fileName: 'report.html', reason: null
  },
  'relayed-command-sent-setup-message':     { kind: 'relayed-command-sent-setup-message', messageKind: 'setup-opened' },
  'relayed-command-read-main-constitution': { kind: 'relayed-command-read-main-constitution' },
  'relayed-command-judged-billing':         { kind: 'relayed-command-judged-billing', vendor: 'example-vendor' },
};

/**
 * Only a session's own relayed command meets these, or a verb User runs by hand, whose kind no job relays and the API refuses: the Hatch
 * or the command line answers them, and no API route words them.
 */
const KINDS_NO_API_ROUTE_WORDS: readonly DetailKind[] = ['role-command-refused', 'verb-not-relayable', 'task-ticket-missing'];

function apiSentenceOf(detail: OperationRefusalDetail): string {
  return OperationRefusalWordingUtil.apiMessageOf(new OperationRefusal('refused', detail));
}

describe('OperationRefusalWordingUtil.apiMessageOf over every refusal', () => {
  test('no Board reason names a command line or a flag through the API', () => {
    const reasonsNamingOne = Object.values(BOARD_SAMPLE_OF_REASON)
      .filter((boardRefusal) => COMMAND_LINE_FORM.test(apiSentenceOf({ kind: 'board-refusal', boardRefusal })))
      .map((boardRefusal) => boardRefusal.reason);
    expect(reasonsNamingOne).toEqual([]);
  });

  test('no detail kind names a command line or a flag through the API, but the kinds no API route words, which are exactly those that do', () => {
    const kindsNamingOne = Object.values(SAMPLE_OF_KIND).filter((detail) => COMMAND_LINE_FORM.test(apiSentenceOf(detail))).map((detail) => detail.kind);
    expect(kindsNamingOne).toEqual([...KINDS_NO_API_ROUTE_WORDS]);
  });
});
