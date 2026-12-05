/**
 * The model and effort each role's session launches on: every step's agent reads its own step in the pipeline its ticket runs on, the Ticket
 * step's agent included; the product owner, the pipeline agent, the Assistant and the editing agent of a hook's file run on forge's pair
 * whatever a version holds; an Airlock agent takes the pair its last worker recorded. That a resume keeps the recorded pair is held by
 * `cli/hephaestus/HephaestusBuildJob.spec.ts`.
 */
import { describe, expect, test } from 'bun:test';

import type { JobKind, JobRole }                      from '../../domain/tracker-model/@types/Job.ts';
import type { PipelineAgentRole }                     from '../../domain/tracker-model/@types/Pipeline.ts';
import type { AgentStep, PipelineDefinition }         from '../../domain/tracker-model/@types/Pipeline.ts';
import type { AgentEffort, AgentModel }               from '../../domain/tracker-model/@types/Ticket.ts';
import type { AgentPair }                             from '../../domain/tracker-model/@types/Ticket.ts';
import { AGENT_EFFORTS, AGENT_MODELS }                from '../../domain/tracker-model/constants/AgentSettings.ts';
import type { AgentStepKey }                          from '../../domain/tracker-model/constants/PipelineDefaults.ts';
import { PipelineDefinitionUtil }                     from '../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { LaunchSettings, type SessionLaunchSettings } from './LaunchSettings.ts';

const LAST_WORKER_SETTINGS: SessionLaunchSettings = { model: 'haiku', effort: 'low' };

/** A version whose agent steps hold the pairs given, forge's default definition otherwise. */
function appliedWith(pairOfStep: Readonly<Partial<Record<AgentStepKey, AgentPair>>>): PipelineDefinition {
  const definition = PipelineDefinitionUtil.defaultDefinitionOf();
  const stepOfKey: Readonly<Record<AgentStepKey, AgentStep>> = {
    'spec':      definition.ticketPhase.spec,
    'plan':      definition.ticketPhase.plan,
    'ticket':    definition.ticketPhase.ticket,
    'builder':   definition.buildPhase.builder,
    'reviewer':  definition.reviewPhase.reviewer,
    're-review': definition.reviewPhase.reReview,
  };
  for (const [stepKey, pair] of Object.entries(pairOfStep)) Object.assign(stepOfKey[stepKey as AgentStepKey], pair);
  return definition;
}

/** Each step names a pair no other step shares, so a row that reads the wrong step fails. */
const EVERY_STEP_APPLIED = appliedWith({
  'builder':   { model: 'fable', effort: 'max' },
  'reviewer':  { model: 'sonnet', effort: 'xhigh' },
  're-review': { model: 'haiku', effort: 'high' },
  'spec':      { model: 'opus', effort: 'max' },
  'plan':      { model: 'sonnet', effort: 'high' },
  'ticket':    { model: 'haiku', effort: 'max' },
});

describe('one row per role', () => {
  const rows: readonly [JobKind, JobRole, AgentModel, AgentEffort, AgentModel, AgentEffort][] = [
    // kind, role, default model, default effort, model and effort the applied version gives it
    ['build', 'builder', 'opus', 'medium', 'fable', 'max'],
    ['review', 'reviewer', 'opus', 'medium', 'sonnet', 'xhigh'],
    ['review', 're-reviewer', 'opus', 'medium', 'haiku', 'high'],
    ['merge-agent', 'conflict-re-reviewer', 'opus', 'medium', 'haiku', 'high'],
    ['product-owner', 'product-owner', 'opus', 'medium', 'opus', 'medium'],
    ['pipeline-agent', 'pipeline-agent', 'opus', 'high', 'opus', 'high'],
    ['assistant', 'assistant', 'sonnet', 'medium', 'sonnet', 'medium'],
    ['document-agent', 'spec-agent', 'sonnet', 'medium', 'opus', 'max'],
    ['document-agent', 'plan-agent', 'opus', 'high', 'sonnet', 'high'],
    ['document-agent', 'ticket-writer', 'opus', 'medium', 'haiku', 'max'],
    ['document-agent', 'editing-agent', 'sonnet', 'medium', 'sonnet', 'medium'],
  ];

  test.each(rows)('a %s job as %s launches on %s %s with no pipeline', (kind, role, model, effort) => {
    expect(LaunchSettings.launchSettingsOf(null, { kind, role }, null)).toEqual({ model, effort });
  });

  test.each(rows)('a %s job as %s launches on its default on forge\'s default definition', (kind, role, model, effort) => {
    expect(LaunchSettings.launchSettingsOf(appliedWith({}), { kind, role }, null)).toEqual({ model, effort });
  });

  test.each(rows)('a %s job as %s launches on its own step, never another role\'s; an agent of no step on forge\'s pair', (
    kind, role, _model, _effort, stepModel, stepEffort,
  ) => {
    expect(LaunchSettings.launchSettingsOf(EVERY_STEP_APPLIED, { kind, role }, null)).toEqual({ model: stepModel, effort: stepEffort });
  });

  test('every role the pipeline names has a default, and the pipeline agent\'s is opus and high', () => {
    const roles: readonly PipelineAgentRole[] = ['productOwner', 'builder', 'reviewer', 'reReviewer', 'conflictReReviewer', 'pipelineAgent', 'assistant'];

    expect(roles.map((role) => LaunchSettings.defaultLaunchSettingsOf(role).model)).not.toContain(undefined);
    expect(LaunchSettings.defaultLaunchSettingsOf('pipelineAgent')).toEqual({ model: 'opus', effort: 'high' });
  });
});

describe('every value of both vocabularies reaches the launch', () => {
  test.each([...AGENT_MODELS])('the model %s', (model) => {
    expect(LaunchSettings.launchSettingsOf(appliedWith({ builder: { model, effort: 'medium' } }), { kind: 'build', role: 'builder' }, null).model).toBe(model);
  });

  test.each([...AGENT_EFFORTS])('the effort %s', (effort) => {
    expect(LaunchSettings.launchSettingsOf(appliedWith({ builder: { model: 'opus', effort } }), { kind: 'build', role: 'builder' }, null).effort).toBe(effort);
  });
});

describe('an Airlock agent', () => {
  test.each(['builder', 'reviewer'] as const)('as %s takes the pair its last worker recorded, whatever the pipeline says now', (role) => {
    expect(LaunchSettings.launchSettingsOf(EVERY_STEP_APPLIED, { kind: 'merge-agent', role }, LAST_WORKER_SETTINGS)).toEqual(LAST_WORKER_SETTINGS);
  });

  test('takes its own role\'s step only when its last worker recorded no pair', () => {
    expect(LaunchSettings.launchSettingsOf(EVERY_STEP_APPLIED, { kind: 'merge-agent', role: 'reviewer' }, null)).toEqual({ model: 'sonnet', effort: 'xhigh' });
  });

  test('as a conflict re-reviewer reads its own step, never its last worker\'s pair', () => {
    expect(LaunchSettings.launchSettingsOf(EVERY_STEP_APPLIED, { kind: 'merge-agent', role: 'conflict-re-reviewer' }, LAST_WORKER_SETTINGS))
      .toEqual({ model: 'haiku', effort: 'high' });
  });
});

describe('the product owner, the pipeline agent and the Assistant', () => {
  const fixedRows: readonly [JobKind, JobRole][] = [['product-owner', 'product-owner'], ['pipeline-agent', 'pipeline-agent'], ['assistant', 'assistant']];

  test.each(fixedRows)('a %s job as %s launches on forge\'s pair, however the pipeline sets every step', (kind, role) => {
    const everyStepOnHaiku = appliedWith({
      'spec':      { model: 'haiku', effort: 'low' },
      'plan':      { model: 'haiku', effort: 'low' },
      'ticket':    { model: 'haiku', effort: 'low' },
      'builder':   { model: 'haiku', effort: 'low' },
      'reviewer':  { model: 'haiku', effort: 'low' },
      're-review': { model: 'haiku', effort: 'low' },
    });

    expect(LaunchSettings.launchSettingsOf(everyStepOnHaiku, { kind, role }, null)).toEqual(LaunchSettings.launchSettingsOf(null, { kind, role }, null));
  });
});
