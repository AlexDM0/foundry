/** The pipeline agent panel against fake controls: it follows the record's one session; and the agent strip holds Flint's slot. */
import { cleanup, screen } from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import type { BoardPipelineSetupDocument }        from '../../../../@types/board/BoardPipelineDocuments.ts';
import { FLINT_SLOT_CUES }                        from '../../../flint/FlintSlotCues.ts';
import { FLINT_SLOT_HABITATS }                    from '../../../flint/FlintSlotHabitats.ts';
import { fakeControls, fakeTranscripts }          from '../../../testing/FakeControls.ts';
import { flintHabitatSceneOf, placeAt }           from '../../../testing/FlintHabitatScene.ts';
import { onBoard }                                from '../../../testing/OnBoard.ts';
import { pipelineBoardStateOf }                   from '../../../testing/PipelineFixture.ts';
import { AgentStrip, PIPELINE_AGENT_FLINT_LABEL } from './AgentStrip.tsx';
import { PipelineAgentPanel }                     from './PipelineAgentPanel.tsx';
import type { AgentStripView }                    from './PipelineAgentPanelModel.ts';

afterEach(cleanup);

function designSetup(): BoardPipelineSetupDocument {
  const { setup } = pipelineBoardStateOf('A2').pipeline;
  if (setup === undefined || setup === null) throw new Error('the fixture A2 has no setup');
  return setup;
}

function renderPanel() {
  const controls = fakeControls();
  const transcripts = fakeTranscripts();
  controls.render(onBoard(
    <PipelineAgentPanel
      setup={designSetup()}
      step="pipeline"
      followTranscript={transcripts.follow}
      todayCalendarDate="2026-11-12"
      composerPlaceholder="Ask for a change, or ask why"
      jobs={[]}
    />
  ));
  return { controls, transcripts };
}

describe('the panel', () => {
  test('follows the record\'s one session', () => {
    const { transcripts } = renderPanel();
    expect(transcripts.followedJobs()).toEqual(['J4']);
  });
});

describe('the agent strip', () => {
  test('Flint\'s slot is a strip\'s 60 by 50 px, and Flint lives in it', () => {
    const strip: AgentStripView = { text: 'Proposal ready', flintHabitat: FLINT_SLOT_HABITATS.pipelineDesign, flintCue: FLINT_SLOT_CUES.AGENT_IS_DONE };
    const scene = flintHabitatSceneOf<AgentStripView>({
      storedHabitatKind: 'pipeline-design-slot',
      viewOf:            (shown) => onBoard(<AgentStrip strip={shown} />),
      firstProps:        strip,
      placeView:         () => placeAt(screen.getByRole('img', { name: PIPELINE_AGENT_FLINT_LABEL }), 100, 100, 50, 50),
    });
    expect(screen.getByRole('img', { name: PIPELINE_AGENT_FLINT_LABEL }).getAttribute('data-size')).toBe('60x50');
    expect(scene.handle.livesIn()).toBe('pipeline-design-slot');
  });
});
