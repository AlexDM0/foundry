/** The scope Customs judges a job by: absent for a tracker at its repository's root, so its subject stays as it always was. */
import type { AppliedPipeline } from '../../domain/tracker-model/@types/Pipeline.ts';
import type { ProjectScope }    from '../lifecycle/@types/CustomsSubject.ts';

/** A tracker in a project folder: the project's folder and the pipeline's `reach`, which a branch may change. */
function projectScopeOf(projectPrefix: string, pipeline: Readonly<AppliedPipeline> | null): ProjectScope | null {
  return projectPrefix === '' ? null : { projectPrefix, reach: pipeline?.boardSettings.reach ?? [] };
}

export const JobPipelines = Object.freeze({ projectScopeOf });
