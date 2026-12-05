/**
 * The Pipeline view's screen choice: the facts decide before the route, across the setup landing, the step an open setup shows whatever
 * the route names, view mode and edit mode, and a record of a retired mode passed over; and a job forge did not launch is fixed where its
 * cause is chosen.
 */
import { describe, expect, test } from 'bun:test';

import { PAGE_CONTRACT_VERSIONS }                          from '../../../../src/shared/constants/PageContractVersions.ts';
import type { BoardCommandDocument }                       from '../../../@types/board/BoardCommandDocument.ts';
import type { BoardDocument }                              from '../../../@types/board/BoardDocument.ts';
import type { BoardRoute }                                 from '../../../shared/BoardRouter.ts';
import { PIPELINE_FIXTURE_SETUP_ID, pipelineBoardStateOf } from '../../testing/PipelineFixture.ts';
import { PIPELINE_SETUP_STEPS, PipelineViewModel }         from './PipelineViewModel.ts';

const { screenOf } = PipelineViewModel;

function pipelineRoute(item: string | null): BoardRoute {
  return { tab: 'pipeline', item };
}

/** A board whose record's applied version reads as given, and nothing else of its pipeline changed. */
function withAppliedVersion(board: BoardDocument, appliedVersion: BoardDocument['pipeline']['record']['appliedVersion']): BoardDocument {
  return { ...board, pipeline: { ...board.pipeline, record: { ...board.pipeline.record, appliedVersion } } };
}

describe('the screen the facts and the route pick', () => {
  test('no record and no pipeline is the setup landing, with nothing unreadable, whatever setup route is named', () => {
    expect(screenOf(pipelineBoardStateOf('A0'), pipelineRoute(null))).toEqual({ screen: 'setup-landing', unreadable: null });
    expect(screenOf(pipelineBoardStateOf('A0'), pipelineRoute('setup/research'))).toEqual({ screen: 'setup-landing', unreadable: null });
    expect(screenOf(pipelineBoardStateOf('A0'), pipelineRoute('setup/agent'))).toEqual({ screen: 'setup-landing', unreadable: null });
  });

  test('an applied version that cannot be read is the setup landing with its reason', () => {
    const malformed = { readingVerdict: 'malformed', reason: 'gates[1] has no run line' } as const;
    expect(screenOf(pipelineBoardStateOf('A0-unreadable'), pipelineRoute(null))).toEqual({ screen: 'setup-landing', unreadable: malformed });
    expect(screenOf(pipelineBoardStateOf('A0-unreadable'), pipelineRoute('setup/billing'))).toEqual({ screen: 'setup-landing', unreadable: malformed });
    const older = withAppliedVersion(pipelineBoardStateOf('A0'), { readingVerdict: 'older' });
    expect(screenOf(older, pipelineRoute(null))).toEqual({ screen: 'setup-landing', unreadable: { readingVerdict: 'older' } });
  });

  test('an applied version of the record that cannot be read is set up again, never view mode, and its setup route stays', () => {
    const malformed = { readingVerdict: 'malformed', reason: 'versions/3.json: gates[1] has no command' } as const;
    const state = pipelineBoardStateOf('view-mode-unreadable');
    expect(screenOf(state, pipelineRoute(null))).toEqual({ screen: 'setup-landing', unreadable: malformed });
    expect(screenOf(state, pipelineRoute('setup/billing'))).toEqual({ screen: 'setup-landing', unreadable: malformed });
    expect(PipelineViewModel.setupRouteIsLeftOf(screenOf(state, pipelineRoute('setup/billing')), pipelineRoute('setup/billing'))).toBe(false);
  });

  test('an open setup shows the step its record shows on the bare route, after a reload, and under any route', () => {
    const state = pipelineBoardStateOf('A1');
    const shownStep = state.pipeline.setup?.record.shownStep;
    for (const item of [null, 'setup/billing', 'setup/apply', 'setup/nowhere', 'edit', 'edit/hook/hook-2']) {
      expect([item, screenOf(state, pipelineRoute(item))]).toEqual([item, { screen: 'setup-step', step: shownStep ?? 'billing' }]);
    }
  });

  test('a step left earlier is the step shown, not the walk\'s step', () => {
    const state = pipelineBoardStateOf('A1');
    const { setup } = state.pipeline;
    if (setup === null) throw new Error('the fixture holds a setup');
    const leftAtBilling: BoardDocument = { ...state, pipeline: { ...state.pipeline, setup: { ...setup, record: { ...setup.record, shownStep: 'billing' } } } };
    expect(screenOf(leftAtBilling, pipelineRoute('setup/research'))).toEqual({ screen: 'setup-step', step: 'billing' });
  });

  test('a setup record wins over an unreadable applied version it replaces', () => {
    const state = withAppliedVersion(pipelineBoardStateOf('A1'), { readingVerdict: 'malformed', reason: 'gates[1] has no run line' });
    expect(screenOf(state, pipelineRoute(null))).toEqual({ screen: 'setup-step', step: 'research' });
  });

  test('a record of a retired mode is passed over: the applied version shows, or the setup landing with none', () => {
    const { setup } = pipelineBoardStateOf('A1').pipeline;
    if (setup === null) throw new Error('the fixture holds a setup');
    const updating = (board: BoardDocument): BoardDocument => ({ ...board, pipeline: { ...board.pipeline, setup: { ...setup, record: { ...setup.record, mode: 'update' } } } });
    expect(screenOf(updating(pipelineBoardStateOf('view-mode')), pipelineRoute(null))).toEqual({ screen: 'view', earlierVersionNumber: null });
    expect(screenOf(updating(pipelineBoardStateOf('view-mode')), pipelineRoute('edit'))).toEqual({ screen: 'edit' });
    expect(screenOf(updating(pipelineBoardStateOf('A0')), pipelineRoute('edit/constitution'))).toEqual({ screen: 'setup-landing', unreadable: null });
  });

  test('a readable applied version is view mode, an earlier version at its route, and edit mode at pipeline/edit', () => {
    const state = pipelineBoardStateOf('view-mode-with-draft');
    expect(screenOf(state, pipelineRoute(null))).toEqual({ screen: 'view', earlierVersionNumber: null });
    expect(screenOf(state, pipelineRoute('version/2'))).toEqual({ screen: 'view', earlierVersionNumber: 2 });
    expect(screenOf(state, PipelineViewModel.editRoute)).toEqual({ screen: 'edit' });
    expect(PipelineViewModel.screenTitleOf({ screen: 'edit' })).toBe('Editing the pipeline');
  });

  test('a setup\'s draft is applied only by its Apply, so pipeline/edit stays in view mode over it', () => {
    const state = pipelineBoardStateOf('view-mode');
    const setupsDraft: BoardDocument = {
      ...state,
      pipeline: {
        ...state.pipeline,
        record: {
          ...state.pipeline.record,
          draft: {
            readingVerdict: 'readable',
            draft:          {
              purpose: 'setup', baseVersionNumber: 3, revision: 1, changeCount: 0, differs: false,
            },
          },
        },
      },
    };
    expect(screenOf(setupsDraft, PipelineViewModel.editRoute)).toEqual({ screen: 'view', earlierVersionNumber: null });
  });

  test('an applied version with no record is view mode under a setup route too', () => {
    expect(screenOf(pipelineBoardStateOf('view-mode'), pipelineRoute('setup/research'))).toEqual({ screen: 'view', earlierVersionNumber: null });
  });
});

describe('the words and routes', () => {
  test('view mode leaves a setup route for #pipeline, and no other route', () => {
    const view = screenOf(pipelineBoardStateOf('view-mode'), pipelineRoute(null));
    expect(PipelineViewModel.setupRouteIsLeftOf(view, pipelineRoute('setup/design'))).toBe(true);
    expect(PipelineViewModel.setupRouteIsLeftOf(view, pipelineRoute('edit'))).toBe(false);
    expect(PipelineViewModel.setupRouteIsLeftOf(view, pipelineRoute(null))).toBe(false);
    expect(PipelineViewModel.setupRouteIsLeftOf({ screen: 'setup-step', step: 'pipeline' }, pipelineRoute('setup/pipeline'))).toBe(false);
    expect(PipelineViewModel.liveRoute).toEqual(pipelineRoute(null));
  });

  test('a setup step reopens at its own route', () => {
    expect(PipelineViewModel.setupStepRouteOf('pipeline')).toEqual(pipelineRoute('setup/pipeline'));
  });

  test('each screen has its title, a step its name', () => {
    expect(PipelineViewModel.screenTitleOf({ screen: 'setup-step', step: 'pipeline' })).toBe('Pipeline');
    expect(PipelineViewModel.screenTitleOf({ screen: 'view', earlierVersionNumber: null })).toBe('Pipeline');
    expect(PipelineViewModel.screenTitleOf({ screen: 'setup-landing', unreadable: null })).toBe('Set up the pipeline');
  });

  test('an unreadable file\'s banner names its reason and says a new setup replaces it', () => {
    expect(PipelineViewModel.unreadableTextOf({ readingVerdict: 'older' }))
      .toBe('The pipeline cannot be read: it is in an older format. A new setup replaces it when it is applied.');
    expect(PipelineViewModel.unreadableTextOf({ readingVerdict: 'malformed', reason: 'gates[1] has no run line' }))
      .toBe('The pipeline cannot be read: gates[1] has no run line. A new setup replaces it when it is applied.');
  });
});

describe('the five steps', () => {
  test('Billing leads the steps, the agent chosen behind it', () => {
    expect(PIPELINE_SETUP_STEPS).toEqual(['billing', 'research', 'constitution', 'pipeline', 'apply']);
  });
});

describe('where a job forge did not launch is fixed', () => {
  const openBilling: BoardCommandDocument = {
    boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'pipeline-setup-step', setupId: PIPELINE_FIXTURE_SETUP_ID, step: 'billing', move: 'open',
  };

  test('a program cause leads to Billing, by its move, while a first setup shows another step, the landing with no setup, else the settings', () => {
    expect(PipelineViewModel.notLaunchedFixOf(pipelineBoardStateOf('A1'), 'not-there'))
      .toEqual({ label: 'Choose the Example Agent program…', route: pipelineRoute('setup/billing'), opening: openBilling });
    expect(PipelineViewModel.notLaunchedFixOf(pipelineBoardStateOf('A0'), 'not-there')).toEqual({ label: 'Set up the pipeline', route: pipelineRoute(null), opening: null });
    expect(PipelineViewModel.notLaunchedFixOf(pipelineBoardStateOf('view-mode'), 'not-there'))
      .toEqual({ label: 'Choose the Example Agent program…', route: pipelineRoute('settings'), opening: null });
  });

  test('a billing its vendor does not offer leads to the billing step while a first setup is open, else to the forge\'s settings\' billing', () => {
    expect(PipelineViewModel.notLaunchedFixOf(pipelineBoardStateOf('A1'), 'billing-not-offered'))
      .toEqual({ label: 'Choose how the agent bills', route: pipelineRoute('setup/billing'), opening: openBilling });
    expect(PipelineViewModel.notLaunchedFixOf(pipelineBoardStateOf('view-mode'), 'billing-not-offered'))
      .toEqual({ label: 'Choose how the agent bills', route: pipelineRoute('settings'), opening: null });
  });
});
