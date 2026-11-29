/**
 * The pipeline agent panel at a level of monorepo mode: each level's session is its own part of the record, never another level's; the
 * line over the chat counts the other levels' open questions, the forge first; the head and strip name the level; and a proto-track's
 * agent works in the board's own part of the record, scoped to the track.
 */
import { describe, expect, test }                                      from 'bun:test';
import type { BoardPipelineSetupDocument, BoardSetupQuestionDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import { EXAMPLE_NOT_LAUNCHED }                                        from '../../../testing/AgentFixture.ts';
import { PROTO_TRACK_FIXTURE_KEY, pipelineBoardStateOf }               from '../../../testing/PipelineFixture.ts';
import { FORGE_LEVEL, PipelineLevelModel }                             from '../entities/PipelineLevelModel.ts';
import { PipelineAgentPanelModel }                                     from './PipelineAgentPanelModel.ts';

const WEB_LEVEL = PipelineLevelModel.entityLevelOf('web');

const DESIGN_SYSTEM_LEVEL = PipelineLevelModel.entityLevelOf('design-system');

function monorepoSetup(): BoardPipelineSetupDocument {
  const { setup } = pipelineBoardStateOf('mono-design').pipeline;
  if (setup === undefined || setup === null) throw new Error('the fixture mono-design has no setup');
  return setup;
}

function openQuestion(questionId: string): BoardSetupQuestionDocument {
  return {
    questionId, step: 'design', subject: null, question: 'Example question?', context: '', options: [], recommended: [], multiple: false, answer: null,
  };
}

/** The monorepo setup with an open question at the forge and one in the design system. */
function setupAskingEverywhere(): BoardPipelineSetupDocument {
  const setup = monorepoSetup();
  const { record } = setup;
  const entities = record.entities ?? {};
  const designSystem = entities['design-system'];
  if (designSystem === undefined) throw new Error('the fixture mono-design has no design-system part');
  return {
    ...setup,
    record: {
      ...record,
      questions: [...record.questions, openQuestion('Q8')],
      entities:  { ...entities, 'design-system': { ...designSystem, questions: [openQuestion('Q9'), openQuestion('Q10')] } },
    },
  };
}

describe('the session of a level', () => {
  test('the forge\'s session is the record\'s own, as single mode reads it', () => {
    const setup = monorepoSetup();
    const forge = PipelineAgentPanelModel.levelSessionOf(setup, FORGE_LEVEL, []);
    expect(forge).toEqual(PipelineAgentPanelModel.levelSessionOf(setup, null, []));
    expect(forge.agentJobId).toBe(setup.record.agentJobId);
    expect(forge.questions.map((question) => question.questionId)).toEqual(['Q1']);
  });

  test('an entity\'s session holds its own job and questions alone', () => {
    const web = PipelineAgentPanelModel.levelSessionOf(monorepoSetup(), WEB_LEVEL, []);
    expect(web.agentJobId).toBe('J5');
    expect(web.sessionState).toBe('running');
    expect(web.questions.map((question) => question.questionId)).toEqual(['Q4']);
  });

  test('an entity with no part of the record yet has no job and no question', () => {
    expect(PipelineAgentPanelModel.levelSessionOf(monorepoSetup(), PipelineLevelModel.entityLevelOf('root'), [])).toEqual({
      agentJobId: null, sessionState: 'stopped', questions: [], findings: [],
    });
  });

  test('an entity whose job forge did not launch reads not launched, and the forge\'s session beside it still runs', () => {
    const jobs = [{ id: 'J5', notLaunched: EXAMPLE_NOT_LAUNCHED }];
    expect(PipelineAgentPanelModel.levelSessionOf(monorepoSetup(), WEB_LEVEL, jobs).sessionState).toBe('not-launched');
    expect(PipelineAgentPanelModel.levelSessionOf(monorepoSetup(), FORGE_LEVEL, jobs).sessionState)
      .toBe(PipelineAgentPanelModel.levelSessionOf(monorepoSetup(), FORGE_LEVEL, []).sessionState);
  });
});

describe('the open questions of the other levels', () => {
  test('at the forge, the entities that ask', () => {
    expect(PipelineAgentPanelModel.otherLevelQuestionsOf(monorepoSetup(), FORGE_LEVEL)).toEqual({ text: '1 question in an entity', levels: [WEB_LEVEL] });
    expect(PipelineAgentPanelModel.otherLevelQuestionsOf(setupAskingEverywhere(), FORGE_LEVEL))
      .toEqual({ text: '3 questions in entities', levels: [WEB_LEVEL, DESIGN_SYSTEM_LEVEL] });
  });

  test('at an entity, the other entities, and the forge first once it asks too', () => {
    expect(PipelineAgentPanelModel.otherLevelQuestionsOf(monorepoSetup(), DESIGN_SYSTEM_LEVEL))
      .toEqual({ text: '1 question in another entity', levels: [WEB_LEVEL] });
    expect(PipelineAgentPanelModel.otherLevelQuestionsOf(setupAskingEverywhere(), WEB_LEVEL))
      .toEqual({ text: '3 questions at other levels', levels: [FORGE_LEVEL, DESIGN_SYSTEM_LEVEL] });
  });

  test('nothing while no other level asks', () => {
    expect(PipelineAgentPanelModel.otherLevelQuestionsOf(monorepoSetup(), WEB_LEVEL)).toBeNull();
  });
});

describe('the head', () => {
  test('names the level, and says only the agent in single mode', () => {
    expect(PipelineAgentPanelModel.panelTitleOf(null)).toBe('Pipeline agent');
    expect(PipelineAgentPanelModel.panelTitleOf(FORGE_LEVEL)).toBe('Pipeline agent · Forge');
    expect(PipelineAgentPanelModel.panelTitleOf(WEB_LEVEL)).toBe('Pipeline agent · web');
  });
});

describe('the strip at a level', () => {
  const record = { questions: [], readyToContinue: [] };

  test('an entity\'s research session names the entity it reads', () => {
    expect(PipelineAgentPanelModel.agentStripOf('research', record, 'running', 'web')).toMatchObject({ text: 'Reading', entityKey: 'web' });
  });

  test('the forge\'s research strip and an entity\'s design strip read as in single mode', () => {
    expect(PipelineAgentPanelModel.agentStripOf('research', record, 'running', null)).toEqual(PipelineAgentPanelModel.agentStripOf('research', record, 'running'));
    expect(PipelineAgentPanelModel.agentStripOf('design', record, 'running', 'web').text).toBe('Designing the pipeline');
  });
});

describe('at a proto-track\'s level', () => {
  test('the session is the record\'s own, and the head names the track', () => {
    const { setup } = pipelineBoardStateOf('proto-track-editing').pipeline;
    if (setup === undefined || setup === null) throw new Error('the fixture proto-track-editing has no setup');
    const trackLevel = PipelineLevelModel.trackLevelOf(PROTO_TRACK_FIXTURE_KEY);
    expect(PipelineAgentPanelModel.levelSessionOf(setup, trackLevel, []).agentJobId).toBe(setup.record.agentJobId);
    expect(PipelineAgentPanelModel.panelTitleOf(trackLevel)).toBe(`Pipeline agent · ${PROTO_TRACK_FIXTURE_KEY}`);
  });
});
