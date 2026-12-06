/**
 * The example ticket waiting at a hook point on Example Storefront: Test criteria after the plan could not run, its file not delivered, or
 * Staging smoke after Approve the code said no and halts; with the list its artifacts page reads then. Test-only.
 */
import type { BoardTicketHookDocument, BoardTicketHookPointDocument }    from '../../@types/board/BoardJobDocuments.ts';
import type { BoardTicketDocument }                                      from '../../@types/board/BoardTicketDocuments.ts';
import type { BoardTicketArtifactDocument, GaiaTicketArtifactsDocument } from '../../@types/board/TicketArtifactsDocuments.ts';
import { STAGING_SMOKE_HOOK, TEST_CRITERIA_HOOK }                        from './ExampleHooksFixture.ts';
import { artifactsTicket, exampleArtifactVersion, ticketArtifactsOf }    from './TicketArtifactsFixture.ts';
import { exampleTicketPipelineAt }                                       from './TicketPipelineFixture.ts';

const ENTERED_AT = '2026-11-12T09:05:00+00:00';

const BOTH_MOVES: BoardTicketHookDocument['offers'] = ['ticket-hook-run-again', 'ticket-hook-move-past'];

/** A hook that said no is run again or its red accepted; the forge moves past only a hook that could not run. */
const SAID_NO_MOVES: BoardTicketHookDocument['offers'] = ['ticket-hook-run-again', 'ticket-hook-red-accept'];

/** Test criteria's one run, which ended without delivering `test-criteria.md`. */
export const TEST_CRITERIA_COULD_NOT_RUN: BoardTicketHookDocument = {
  hook:     TEST_CRITERIA_HOOK,
  standing: 'could-not-run',
  cause:    'delivery-short',
  findings: [],
  runs:     [{
    jobId: 'J31', launchedAt: '2026-11-12T09:06:00+00:00', outcome: 'could-not-run', cause: 'delivery-short', findings: [], endedAt: '2026-11-12T09:41:00+00:00',
  }],
  movesByHand:  [],
  offers:       BOTH_MOVES,
  redsAccepted: [],
};

export const TEST_CRITERIA_WAIT: BoardTicketHookPointDocument = {
  hookPoint: 'after-the-plan', enteredAt: ENTERED_AT, pipelineVersion: 3, hooks: [TEST_CRITERIA_COULD_NOT_RUN],
};

export const STAGING_SMOKE_FINDING = 'The checkout page answered 502 on staging.';

/** Staging smoke said no on its second run, after User ran it again once. */
export const STAGING_SMOKE_SAID_NO: BoardTicketHookDocument = {
  hook:     STAGING_SMOKE_HOOK,
  standing: 'said-no',
  cause:    null,
  findings: [STAGING_SMOKE_FINDING],
  runs:     [
    {
      jobId: 'J40', launchedAt: '2026-11-12T11:00:00+00:00', outcome: 'could-not-run', cause: 'time-bound', findings: [], endedAt: '2026-11-12T11:10:00+00:00',
    },
    {
      jobId: 'J42', launchedAt: '2026-11-12T11:20:00+00:00', outcome: 'said-no', cause: null, findings: [STAGING_SMOKE_FINDING], endedAt: '2026-11-12T11:24:00+00:00',
    },
  ],
  movesByHand: [{
    kind: 'ticket-hook-run-again', by: 'User', reason: 'Staging was down for a deploy.', at: '2026-11-12T11:19:00+00:00',
  }],
  offers:       SAID_NO_MOVES,
  redsAccepted: [],
};

export const STAGING_SMOKE_WAIT: BoardTicketHookPointDocument = {
  hookPoint: 'after-approve-the-code', enteredAt: '2026-11-12T10:59:00+00:00', pipelineVersion: 3, hooks: [STAGING_SMOKE_SAID_NO],
};

/** The example ticket waiting at a hook point; a draft after the plan, accepted into the merge after Approve the code. */
export function hookWaitTicket(hookPoint: BoardTicketHookPointDocument = TEST_CRITERIA_WAIT, changes: Partial<BoardTicketDocument> = {}): BoardTicketDocument {
  return artifactsTicket({ status: hookPoint.hookPoint === 'after-the-plan' ? 'draft' : 'reviewed', hookPoint, ...changes });
}

const PLAN_OF_TODAY = exampleArtifactVersion('8c3d', ENTERED_AT, 'plan');

/** Its files after the plan: the plan of today not signed off yet, and Test criteria's file not delivered. */
function waitingAfterThePlan(file: BoardTicketArtifactDocument): BoardTicketArtifactDocument {
  switch (file.fileName) {
    case 'plan.md':
      return {
        ...file, currentVersion: PLAN_OF_TODAY, signOffs: [], stepStanding: 'at-its-step',
      };
    case 'test-criteria.md':
      return {
        ...file, deliveringRowId: null, standing: 'not-delivered-yet', currentVersion: null, signOffs: [], stepStanding: 'at-its-step',
      };
    case 'architecture-report.md':
      return { ...file, deliveringRowId: null, stepStanding: 'before-its-step' };
    default:
      return file;
  }
}

/** The list the artifacts page reads while the ticket waits at the hook point, standing there: by default, while Test criteria could not run. */
export function hookWaitArtifacts(hookWait: BoardTicketHookPointDocument = TEST_CRITERIA_WAIT): GaiaTicketArtifactsDocument {
  const building = ticketArtifactsOf('building');
  const atTheHookPoint = { ...building, currentStep: hookWait.hookPoint, pipeline: exampleTicketPipelineAt(hookWait.hookPoint) };
  if (building.listing.verdict !== 'listed') return atTheHookPoint;
  return { ...atTheHookPoint, listing: { verdict: 'listed', artifacts: building.listing.artifacts.map(waitingAfterThePlan) } };
}
