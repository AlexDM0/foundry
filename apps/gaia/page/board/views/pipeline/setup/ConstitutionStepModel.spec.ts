/**
 * The constitution step's model against the pipeline fixtures: READ BY from the facts' roles, the footer's outline counts, the agent's state, SOURCES
 * ticks and Continue.
 */
import { describe, expect, test }          from 'bun:test';
import type { BoardPipelineSetupDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import { pipelineBoardStateOf }            from '../../../testing/PipelineFixture.ts';
import { ConstitutionStepModel }           from './ConstitutionStepModel.ts';

function constitutionSetup(): BoardPipelineSetupDocument {
  const { setup } = pipelineBoardStateOf('A3b').pipeline;
  if (setup === null || setup === undefined) throw new Error('the fixture A3b has no setup');
  return setup;
}

describe('READ BY', () => {
  test('names Builder, Review and Re-review from the facts, both re-reviewers as one', () => {
    expect(ConstitutionStepModel.readerLabelsOf(constitutionSetup().readByRoles)).toEqual(['Builder', 'Review', 'Re-review']);
  });

  test('names only the roles the facts list', () => {
    expect(ConstitutionStepModel.readerLabelsOf(['reviewer'])).toEqual(['Review']);
  });
});

describe('the footer', () => {
  test('counts the sections and rules of the outline', () => {
    expect(ConstitutionStepModel.outlineTextOf({ sectionCount: 4, ruleCount: 9 })).toBe('4 sections · 9 rules');
    expect(ConstitutionStepModel.outlineTextOf({ sectionCount: 1, ruleCount: 1 })).toBe('1 section · 1 rule');
    expect(ConstitutionStepModel.outlineTextOf(null)).toBeNull();
  });
});

describe('the agent state', () => {
  test('drafts while the agent runs, is ready once it says so, is not running with no job, and never drafts while forge did not launch it', () => {
    const setup = constitutionSetup();
    expect(ConstitutionStepModel.agentStateOf(setup, 'running')).toBe('drafting');
    expect(ConstitutionStepModel.agentStateOf({ ...setup, record: { ...setup.record, readyToContinue: ['constitution'] } }, 'running')).toBe('ready');
    expect(ConstitutionStepModel.agentStateOf(setup, 'stopped')).toBe('not-running');
    expect(ConstitutionStepModel.agentStateOf(setup, 'not-launched')).toBe('not-launched');
  });

  test('the status line and the panel head say it drafts, is ready, does not run or is not launched', () => {
    expect(ConstitutionStepModel.panelStatusOf('drafting')).toEqual({ tone: 'working', text: 'Drafting' });
    expect(ConstitutionStepModel.panelStatusOf('ready')).toEqual({ tone: 'ready', text: 'Draft ready' });
    expect(ConstitutionStepModel.panelStatusOf('not-running')).toEqual({ tone: 'idle', text: 'Not running' });
    expect(ConstitutionStepModel.panelStatusOf('not-launched')).toEqual({ tone: 'failed', text: 'Not launched' });
    expect(ConstitutionStepModel.statusLineOf('not-launched')).toBe('Pipeline agent · not launched');
  });
});

describe('the commands', () => {
  test('a SOURCES tick flips that one choice at the facts revision, with no markdown', () => {
    expect(ConstitutionStepModel.sourcesCommandOf(constitutionSetup(), 'installedDefault')).toEqual({
      boardCommandVersion: 4,
      kind:                'pipeline-constitution-edit',
      setupId:             'S1',
      revision:            3,
      markdown:            null,
      draftedFrom:         { contributing: true, research: true, installedDefault: true },
    });
  });

  test('Continue moves the constitution step', () => {
    expect(ConstitutionStepModel.continueCommandOf(constitutionSetup())).toEqual({
      boardCommandVersion: 4, kind: 'pipeline-setup-step', setupId: 'S1', step: 'constitution', move: 'continue',
    });
  });

  test('before the first draft the editor starts empty at revision 0', () => {
    expect(ConstitutionStepModel.versionOf(null)).toEqual({ markdown: '', revision: 0 });
  });
});

describe('the mode', () => {
  test('only a first setup walks the steps; update and advise edit the applied constitution', () => {
    expect(ConstitutionStepModel.stepModeOf('setup')).toBe('setup');
    expect(ConstitutionStepModel.stepModeOf('update')).toBe('update');
    expect(ConstitutionStepModel.stepModeOf('advise')).toBe('update');
  });
});
