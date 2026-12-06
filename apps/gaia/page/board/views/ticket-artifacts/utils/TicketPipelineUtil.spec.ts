/**
 * The pipeline one ticket runs on, read in words. What matters: names come from the ticket's own pipeline, a hook from any of its lists
 * though no later version holds it, forge's proposed names before the pipeline is read, and the ticket's own document by its route.
 */
import { describe, expect, test } from 'bun:test';

import { EXAMPLE_HOOK_POINTS }                            from '../../../testing/ExampleHooksFixture.ts';
import { SECURITY_SCAN_HOOK }                             from '../../../testing/TicketArtifactsFixture.ts';
import { exampleTicketPipeline, exampleTicketPipelineAt } from '../../../testing/TicketPipelineFixture.ts';
import { TicketPipelineUtil }                             from './TicketPipelineUtil.ts';

const FILED_UNDER_VERSION_TWO = exampleTicketPipelineAt('reviewer', { ...EXAMPLE_HOOK_POINTS, 'after-the-build': [SECURITY_SCAN_HOOK] }, 2);

describe('the ticket\'s own pipeline in words', () => {
  test('names a step by the ticket\'s pipeline, and by forge\'s proposed name before it is read', () => {
    const pipeline = exampleTicketPipeline();
    const renamed = { ...pipeline, reviewPhase: { ...pipeline.reviewPhase, reviewer: { ...pipeline.reviewPhase.reviewer, name: 'Second pair of eyes' } } };
    expect([TicketPipelineUtil.rowNameOf('reviewer', renamed), TicketPipelineUtil.rowNameOf('reviewer', null), TicketPipelineUtil.rowNameOf('done-on-main', null)])
      .toEqual(['Second pair of eyes', 'Reviewer', 'Done on main']);
  });

  test('finds a hook in a passed hook point\'s list, and names an id no list holds by itself', () => {
    expect([
      TicketPipelineUtil.hookOf('hook-6', FILED_UNDER_VERSION_TWO)?.name,
      TicketPipelineUtil.hookPointOfHook('hook-6', FILED_UNDER_VERSION_TWO),
      TicketPipelineUtil.rowNameOf('hook-6', FILED_UNDER_VERSION_TWO),
      TicketPipelineUtil.rowNameOf('hook-6', exampleTicketPipelineAt('reviewer')),
    ]).toEqual(['Security scan', 'after-the-build', 'Security scan', 'hook-6']);
  });

  test('names the ticket\'s own document by its route\'s first step', () => {
    const pipeline = exampleTicketPipeline();
    const singleTicket = { ...pipeline, ticketPhase: { ...pipeline.ticketPhase, route: 'single-ticket' as const } };
    expect([TicketPipelineUtil.ownDocumentNameOf(pipeline), TicketPipelineUtil.ownDocumentNameOf(singleTicket), TicketPipelineUtil.ownDocumentNameOf(null)])
      .toEqual(['spec.md', 'ticket.md', null]);
  });

  test('names a hook point it stands at by its hooks, and one with none as hooks', () => {
    expect([
      TicketPipelineUtil.placeWordsOf('after-the-plan', exampleTicketPipelineAt('after-the-plan')),
      TicketPipelineUtil.placeWordsOf('after-the-review', exampleTicketPipelineAt('after-the-review')),
    ]).toEqual([{ stepName: 'Test criteria', phaseName: 'Ticket phase' }, { stepName: 'Hooks', phaseName: 'Review phase' }]);
  });
});
