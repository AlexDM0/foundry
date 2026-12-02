import { describe, expect, test } from 'bun:test';

import { ARTIFACT_STORAGES_FIXTURE } from '../../../testing/TicketArtifactsFixture.ts';
import { StorageDialogModel }        from './StorageDialogModel.ts';

describe('where tickets\' artifacts are stored', () => {
  test('offers each storage installed on the machine, the one in use tagged, one that cannot be reached disabled with why', () => {
    expect(StorageDialogModel.choicesOf(ARTIFACT_STORAGES_FIXTURE, 'files')).toEqual([
      {
        adapterId: 'files', label: 'Files', description: 'On this machine, in .forge/tickets/', isInUse: true, isDisabled: false,
      },
      {
        adapterId: 'team-database', label: 'Team database', description: 'Our shared Postgres, run by the platform team', isInUse: false, isDisabled: false,
      },
      {
        adapterId: 'archive-store', label: 'Archive store', description: 'Not reachable from this machine', isInUse: false, isDisabled: true,
      },
    ]);
  });

  test('Save waits for another choice; a board that has tickets asks once, in the picked storage\'s and the kept one\'s names', () => {
    expect([StorageDialogModel.saveIsEnabled('files', 'files'), StorageDialogModel.saveIsEnabled('team-database', 'files')]).toEqual([false, true]);
    expect([StorageDialogModel.asksBeforeSaving(0), StorageDialogModel.asksBeforeSaving(3)]).toEqual([false, true]);
    const question = StorageDialogModel.questionOf(ARTIFACT_STORAGES_FIXTURE, 'team-database', 'files');
    expect([question.question, question.storeLabel, question.keepLabel]).toEqual(['Store new tickets\' artifacts in Team database?', 'Store in Team database', 'Keep Files']);
  });
});
