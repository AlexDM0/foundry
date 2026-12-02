import type { JobRole } from '../../../domain/tracker-model/@types/Job.ts';

/** Who an Airlock agent is: its role, which its session and sandbox follow. */
export interface AirlockAgentScope {
  role: JobRole;
}
