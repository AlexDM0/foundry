/**
 * The rules of a new hook a forge serves in its board's `pipelineRecord`, with the values a forge serves today written out, and a
 * definition's hook points with no hook. Test-only.
 */
import type { BoardHookPointListsDocument, BoardHookPointOffersDocument, BoardHookRulesDocument } from '../../@types/board/BoardPipelineRecordDocuments.ts';

const OFFERS_AFTER_THE_BUILD: BoardHookPointOffersDocument = {
  readsTheCode: true, changesTheCode: true, returnsTheWork: true, haltsForYou: true, doneByYou: true, signsOffTheCode: true, keptByForgeFiles: ['meta.json'],
};

const OFFERS_BEFORE_THE_CODE: BoardHookPointOffersDocument = {
  ...OFFERS_AFTER_THE_BUILD, readsTheCode: false, changesTheCode: false, signsOffTheCode: false
};

const KEPT_BY_FORGE_FILES_ONCE_THE_CODE_IS_APPROVED: BoardHookPointOffersDocument['keptByForgeFiles'] = ['meta.json', 'code-approval-notes'];

export const EXAMPLE_HOOK_RULES: BoardHookRulesDocument = {
  newAgentHook: {
    workDoneBy:   'agent',
    model:        'sonnet',
    effort:       'medium',
    context:      [],
    codeAccess:   'none',
    delivers:     [],
    network:      { kind: 'does-not-reach' },
    boundTurns:   20,
    whenItSaysNo: { kind: 'never-blocks' },
  },
  newScriptHook: {
    workDoneBy:   'script',
    command:      '',
    reads:        [],
    codeAccess:   'none',
    delivers:     [],
    network:      { kind: 'does-not-reach' },
    boundMinutes: 1,
    secrets:      [],
    whenItSaysNo: { kind: 'never-blocks' },
  },
  newSignOffHook: {
    workDoneBy: 'you', mustSignOff: [], alsoSee: [], showMe: 'what-changed-since-signed-off'
  },
  returnCount:       2,
  offersAtHookPoint: {
    'after-the-spec-or-ticket-step': OFFERS_BEFORE_THE_CODE,
    'after-the-plan':                OFFERS_BEFORE_THE_CODE,
    'after-the-ticket':              { ...OFFERS_BEFORE_THE_CODE, returnsTheWork: false },
    'after-the-build':               OFFERS_AFTER_THE_BUILD,
    'after-the-review':              OFFERS_AFTER_THE_BUILD,
    'after-approve-the-code':        { ...OFFERS_AFTER_THE_BUILD, changesTheCode: false, keptByForgeFiles: KEPT_BY_FORGE_FILES_ONCE_THE_CODE_IS_APPROVED },
    'after-the-merge':               {
      readsTheCode:     true,
      changesTheCode:   false,
      returnsTheWork:   false,
      haltsForYou:      false,
      doneByYou:        false,
      signsOffTheCode:  false,
      keptByForgeFiles: KEPT_BY_FORGE_FILES_ONCE_THE_CODE_IS_APPROVED,
    },
  },
};

export const NO_HOOKS_AT_ANY_HOOK_POINT: BoardHookPointListsDocument = {
  'after-the-spec-or-ticket-step': [],
  'after-the-plan':                [],
  'after-the-ticket':              [],
  'after-the-build':               [],
  'after-the-review':              [],
  'after-approve-the-code':        [],
  'after-the-merge':               [],
};
