/**
 * The Apply step's facts and states: the commit's count, the version from the versions stored, the storage's own words, a pipeline applied
 * from the press until its commit lands, and a refusal of the press before one of the commit, each after "Not applied".
 */
import { describe, expect, test } from 'bun:test';

import type { BoardApplyStateDocument, BoardPipelineSetupDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import { SENT_COMMAND_VERSION }                                     from '../../../testing/FakeControls.ts';
import { PIPELINE_VERSIONS_FIXTURE, pipelineBoardStateOf }          from '../../../testing/PipelineFixture.ts';
import { ARTIFACT_STORAGES_FIXTURE }                                from '../../../testing/TicketArtifactsFixture.ts';
import { ApplyStepModel }                                           from './ApplyStepModel.ts';

const SETUP = pipelineBoardStateOf('A2').pipeline.setup as BoardPipelineSetupDocument;

function applyStateOf(state: BoardApplyStateDocument['state'], reason: BoardApplyStateDocument['reason'] = null): { readonly applyState: BoardApplyStateDocument } {
  return {
    applyState: {
      draftRevision: 7, resumesBoard: true, state, reason, blockingFiles: [], ticketIdHoldingMain: null,
    },
  };
}

describe('the Apply step\'s facts', () => {
  test('count the files of the one commit, and nothing where Apply commits none', () => {
    expect(ApplyStepModel.committedCountTextOf(['forge/constitution.md'])).toBe('1 file');
    expect(ApplyStepModel.committedCountTextOf(['forge/constitution.md', 'forge/agents/builder.md', 'forge/agents/reviewer.md'])).toBe('3 files');
    expect(ApplyStepModel.committedCountTextOf([])).toBeNull();
  });

  test('name the version one above the highest stored, 1 with none, and leave it to forge where the versions cannot be read', () => {
    expect(ApplyStepModel.versionTextOf({ readingVerdict: 'absent' })).toBe('Becomes version 1');
    expect(ApplyStepModel.versionTextOf(null)).toBe('Becomes version 1');
    expect(ApplyStepModel.versionTextOf(PIPELINE_VERSIONS_FIXTURE)).toBe('Becomes version 4');
    expect(ApplyStepModel.versionTextOf({ readingVerdict: 'malformed', reason: 'versions/2.json is cut short' })).toBe('Becomes the next version');
  });

  test('say where tickets are kept in the storage\'s own words, and else why they cannot say it', () => {
    const storagesRead = { state: 'read', storages: ARTIFACT_STORAGES_FIXTURE } as const;
    expect(ApplyStepModel.storageFactsOf('files', storagesRead)).toEqual({ name: 'Files', description: 'On this machine, in .forge/tickets/' });
    expect(ApplyStepModel.storageFactsOf('files', { state: 'reading' })).toEqual({ name: 'files', description: 'Reading where they are kept…' });
    expect(ApplyStepModel.storageFactsOf('files', { state: 'failed', sentence: 'The storages could not be read.' }))
      .toEqual({ name: 'files', description: 'The storages could not be read.' });
    expect(ApplyStepModel.storageFactsOf('example-cloud', storagesRead)).toEqual({ name: 'example-cloud', description: 'Not installed on this machine' });
    expect(ApplyStepModel.storageFactsOf(null, storagesRead)).toEqual({ name: 'Not chosen yet', description: 'Not chosen yet' });
  });
});

describe('applying', () => {
  test('lasts from the press while the commit is under way or held, and ends once it was refused', () => {
    expect(ApplyStepModel.isApplyingOf({ applyState: null }, true)).toBe(true);
    expect(ApplyStepModel.isApplyingOf(applyStateOf('committing'), false)).toBe(true);
    expect(ApplyStepModel.isApplyingOf(applyStateOf('held', 'dirty-checkout'), false)).toBe(true);
    expect(ApplyStepModel.isApplyingOf(applyStateOf('refused', 'git-failed'), false)).toBe(false);
    expect(ApplyStepModel.heldLineOf(applyStateOf('held', 'not-on-target-branch'))).toBe('The main checkout is not on the main branch.');
  });

  test('a refusal reads "Not applied" with forge\'s sentence of the press, else the reason the commit was refused', () => {
    const sentence = 'forge/constitution.md already exists on main. Forge did not write it. Move or remove it on main, then apply again. Nothing was committed.';
    expect(ApplyStepModel.refusalTextOf({ applyState: null }, sentence)).toBe(`Not applied: ${sentence}`);
    expect(ApplyStepModel.refusalTextOf(applyStateOf('refused', 'git-failed'), null)).toBe('Not applied: Git failed to commit or land the constitution.');
    expect(ApplyStepModel.refusalTextOf({ applyState: null }, null)).toBeNull();
  });

  test('"Apply pipeline" sends the setup\'s draft revision, and "Change" edits the draft\'s storage at it', () => {
    expect(ApplyStepModel.applyCommandOf(SETUP)).toEqual({
      ...SENT_COMMAND_VERSION, kind: 'pipeline-apply', setupId: 'S1', draftRevision: 7, resumesBoard: true,
    });
    expect(ApplyStepModel.storageEditCommandOf(SETUP, 'team-database')).toEqual({
      ...SENT_COMMAND_VERSION, kind: 'pipeline-edit', revision: 7, edits: [{ kind: 'set-ticket-artifact-storage', adapterId: 'team-database' }],
    });
  });
});
