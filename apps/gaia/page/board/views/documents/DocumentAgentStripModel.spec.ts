/**
 * The head and Flint strip of a file's agent: a working agent named by its running call and the version it started on, waiting on User for
 * an edit to review or its own open questions, done once the file is signed off at its head, and, idle, how to start by view. A hook's
 * file has the editing agent's own Flint habitat, not the spec agent's.
 */
import { describe, expect, test } from 'bun:test';

import type { BoardTranscriptEntryDocument } from '../../../@types/board/ConversationDocument.ts';
import { FLINT_SLOT_CUES }                   from '../../flint/FlintSlotCues.ts';
import { FLINT_SLOT_HABITATS }               from '../../flint/FlintSlotHabitats.ts';
import {
  DOCUMENT_STATES,
  EDITED_SPECS,
  editedFileOf,
  SPEC_TRANSCRIPT_IDLE,
  SPEC_TRANSCRIPT_SPLIT,
  SPEC_TRANSCRIPT_WORKING
} from '../../testing/TicketDocumentsFixture.ts';
import type { EditedArtifact }                                from './ArtifactEditorModel.ts';
import { DocumentAgentStripModelUtil, type DocumentViewMode } from './DocumentAgentStripModel.ts';
import { DocumentChatModel }                                  from './DocumentChatModel.ts';

function stripOf(artifact: EditedArtifact, transcript: readonly BoardTranscriptEntryDocument[], view: DocumentViewMode = 'preview') {
  const chat = DocumentChatModel.documentChatOf(artifact, transcript);
  return DocumentAgentStripModelUtil.stripOf({ artifact, chat, view });
}

describe('the strip of a file\'s agent', () => {
  test('a working agent reads the file its call names for the comment it answers, as artboard 1', () => {
    expect(stripOf(EDITED_SPECS.specWorking, SPEC_TRANSCRIPT_WORKING)).toEqual({
      agentName: 'Spec agent', headLine: 'Replying to C2 · reads v4', status: 'Reading package.json for C2', cue: FLINT_SLOT_CUES.AGENT_READS,
    });
  });

  test('says the version it started on once the head moved under it, as artboard 5', () => {
    const strip = stripOf(EDITED_SPECS.specSplit, SPEC_TRANSCRIPT_SPLIT, 'split');
    expect([strip.headLine, strip.status]).toEqual(['Replying to C3 · started on v5', 'Reading render.ts for C3']);
  });

  test('waits on User while its edit waits for review, as artboard 4', () => {
    expect(stripOf(EDITED_SPECS.specIdle, SPEC_TRANSCRIPT_IDLE)).toMatchObject({
      headLine: 'Waiting on you · 1 edit to review',
      status:   'Waiting on you · 1 edit to review',
      cue:      FLINT_SLOT_CUES.AGENT_WAITS_ON_USER,
    });
  });

  test('is done once its file is signed off at its head, with nothing queued', () => {
    const signed = editedFileOf(DOCUMENT_STATES.specPastItsStep).artifact;
    expect(stripOf(signed, SPEC_TRANSCRIPT_IDLE.slice(0, 6))).toMatchObject({ status: 'Done. spec.md is signed off.', cue: FLINT_SLOT_CUES.AGENT_IS_DONE });
  });

  test('idle, says how to start in the view shown', () => {
    expect(stripOf(EDITED_SPECS.specWorking, SPEC_TRANSCRIPT_IDLE.slice(0, 6)).status).toBe('Idle. Select text to comment, or ask.');
    expect(stripOf(EDITED_SPECS.specWorking, SPEC_TRANSCRIPT_IDLE.slice(0, 6), 'code').status).toBe('Idle. Select lines to comment, or ask.');
  });

  test('an idle agent with its questions open waits on User\'s answers before its edits, as artboard 11', () => {
    const artifact = EDITED_SPECS.specIdle;
    const chat = DocumentChatModel.documentChatOf(artifact, SPEC_TRANSCRIPT_IDLE);
    expect(DocumentAgentStripModelUtil.stripOf({
      artifact, chat, view: 'preview', openQuestionCount: 2
    })).toEqual({
      agentName: 'Spec agent', headLine: 'Waiting on your 2 answers · reads v4', status: 'Waiting on you · 2 questions to answer', cue: FLINT_SLOT_CUES.AGENT_WAITS_ON_USER,
    });
  });

  test('a call that names a file is read by its last segment', () => {
    expect(DocumentAgentStripModelUtil.namedFileOf({
      key: 'k', toolName: 'Read', inputText: '{"file_path":"apps/storefront/server/render.ts"}', state: 'running', startedAt: null
    }))
      .toBe('render.ts');
  });
});

describe('the habitat of a file\'s agent', () => {
  const placeOf = (document: 'spec' | 'plan' | null, agentName: string) => ({
    ticketId: '004', fileName: 'notes.md', document, agentName,
  });

  test('a hook\'s file is the editing agent\'s own habitat; the plan has its own, and the spec and the ticket share the spec agent\'s', () => {
    expect(DocumentAgentStripModelUtil.habitatOf(placeOf(null, 'Editing agent'))).toBe(FLINT_SLOT_HABITATS.editingAgent);
    expect(DocumentAgentStripModelUtil.habitatOf(placeOf('plan', 'Plan agent'))).toBe(FLINT_SLOT_HABITATS.planAgent);
    expect(DocumentAgentStripModelUtil.habitatOf(placeOf('spec', 'Spec agent'))).toBe(FLINT_SLOT_HABITATS.specAgent);
    expect(DocumentAgentStripModelUtil.habitatOf(placeOf(null, 'Ticket agent'))).toBe(FLINT_SLOT_HABITATS.specAgent);
  });
});
