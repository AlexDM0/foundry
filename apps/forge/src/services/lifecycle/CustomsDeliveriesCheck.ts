/** The run delivered what its step expects: every entry of its Delivers holds its files, and none of them was too large to store. */
import { ExpectedArtifactsUtil } from '../../domain/tracker-model/utils/ExpectedArtifactsUtil.ts';

import type { CustomsSubject }     from './@types/CustomsSubject.ts';
import type { CheckVerdict }       from './@types/CustomsVerdict.ts';
import { CustomsReadings, PASSED } from './CustomsReadings.ts';

/** Absent, the run's step expects nothing, and the check passes. */
function expectedArtifactsDelivered(subject: CustomsSubject): CheckVerdict {
  const shortfall = subject.artifactShortfall;
  if (shortfall === undefined || ExpectedArtifactsUtil.shortfallIsNone(shortfall)) return PASSED;
  return CustomsReadings.refused('expected-artifact-missing', [...shortfall.missing, ...shortfall.tooLarge]);
}

export const CustomsDeliveriesCheck = Object.freeze({ expectedArtifactsDelivered });
