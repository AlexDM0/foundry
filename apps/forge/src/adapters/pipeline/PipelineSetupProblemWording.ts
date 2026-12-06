import type { PipelineSetupProblem } from '../../domain/tracker-model/@types/PipelineSetupProblem.ts';
import { PipelineProblemWording }    from './PipelineProblemWording.ts';

function sentenceOf(problem: PipelineSetupProblem): string {
  switch (problem.code) {
    case 'neither-null-nor-a-text': return `${problem.field} is neither null nor a text`;
    case 'not-a-list-of-texts':     return `${problem.field} is not a list of texts`;
    case 'not-a-setup-id':
      return `${problem.field} is ${JSON.stringify(problem.storedValue) ?? 'missing'}, and it has to be a setup id such as S1`;
    default:                        return PipelineProblemWording.sentenceOf(problem);
  }
}

export const PipelineSetupProblemWording = Object.freeze({ sentenceOf });
