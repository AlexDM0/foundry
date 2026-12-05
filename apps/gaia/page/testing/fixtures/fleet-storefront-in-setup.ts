/**
 * The example data of the onboarding screens: the five forges' fleet with Example Storefront live but with no pipeline yet, its monitor
 * reading where its first setup stands, and Research Wiki with no pipeline and no setup. Of Example Storefront only its "no pipeline"
 * question (`checks-not-set`) waits, which no list counts, and no agent of it runs. Test-only.
 */
import type { FleetDocument, FleetDocumentAttentionItem } from '../../@types/FleetDocument.ts';
import type { BoardSetupStep }                            from '../../@types/board/BoardVocabulary.ts';

import { SETUP_STEPS }                                      from '../../shared/constants/SetupSteps.ts';
import { FLEET_FIVE_FORGES, FLEET_FIVE_FORGES_TRACKER_IDS } from './fleet-five-forges.ts';

const STOREFRONT_TRACKER_ID = FLEET_FIVE_FORGES_TRACKER_IDS.exampleStorefront;

const NOT_SET_UP_TRACKER_ID = FLEET_FIVE_FORGES_TRACKER_IDS.researchWiki;

const STOREFRONT_NO_PIPELINE_QUESTION: FleetDocumentAttentionItem = {
  key:                     'decision:E1',
  kind:                    'question',
  idText:                  'E1',
  ticketIds:               [],
  subject:                 'No pipeline is set for this board',
  jobId:                   null,
  askedBy:                 null,
  decisionKind:            'checks-not-set',
  escalatedFromIncidentId: null,
  metaText:                null,
  stamp:                   '2026-11-12T11:00:00.000Z',
  stampWord:               'opened',
  actionLabel:             'Answer',
  boardRoute:              { tab: 'questions', item: 'E1' },
};

const OTHER_FORGES_ATTENTION = FLEET_FIVE_FORGES.attention.filter((item) => item.trackerId !== STOREFRONT_TRACKER_ID);

const OTHER_FORGES_AGENTS = FLEET_FIVE_FORGES.agents.filter((row) => row.trackerId !== STOREFRONT_TRACKER_ID);

/** The fleet with Example Storefront's first setup standing at the step given, or opened by none yet with `null`. */
export function fleetStorefrontInSetupAt(currentStep: BoardSetupStep | null): FleetDocument {
  const storefrontSetup = currentStep === null ? null : { mode: 'setup', currentStep, stepCount: SETUP_STEPS.length } as const;
  return {
    ...FLEET_FIVE_FORGES,
    forges: FLEET_FIVE_FORGES.forges.map((forge) => {
      if (forge.trackerId === STOREFRONT_TRACKER_ID) {
        return {
          ...forge, attention: [STOREFRONT_NO_PIPELINE_QUESTION], agents: [], pipeline: { readingVerdict: 'absent', setup: storefrontSetup },
        };
      }
      return forge.trackerId === NOT_SET_UP_TRACKER_ID ? { ...forge, pipeline: { readingVerdict: 'absent', setup: null } } : forge;
    }),
    attention: [...OTHER_FORGES_ATTENTION, { ...STOREFRONT_NO_PIPELINE_QUESTION, trackerId: STOREFRONT_TRACKER_ID }],
    agents:    OTHER_FORGES_AGENTS,
    figures:   {
      ...FLEET_FIVE_FORGES.figures,
      waitingOnUser:  OTHER_FORGES_ATTENTION.length + 1,
      agentsInFlight: OTHER_FORGES_AGENTS.length,
    },
  };
}

/** The fleet with Example Storefront's first setup at its research. */
export const FLEET_STOREFRONT_IN_SETUP: FleetDocument = fleetStorefrontInSetupAt('research');
