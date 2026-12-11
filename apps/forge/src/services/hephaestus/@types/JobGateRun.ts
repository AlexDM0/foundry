import type { GatePhase }       from '../../../domain/tracker-model/@types/GatePhase.ts';
import type { GateId }          from '../../../domain/tracker-model/@types/Pipeline.ts';
import type { GateConfinement } from '../../lifecycle/GateRun.ts';

/** One line child of a job's gate run: one prepare step, or one gate. */
export interface GateStep {
  kind:        'prepare' | 'gate';
  name:        string;
  /** The step's own name in its pipeline, as its `pipeline-step-ran` record keeps it. */
  stepName:    string;
  /** A gate's id, as its manifest fixed it; a prepare step has none. */
  gateId?:     GateId;
  line:        string;
  folder:      string;
  in:          string | null;
  confinement: GateConfinement;
}

/** Which gate run of a job: its own run in one child instance, or a review's catch-up run before its reviewer. */
export interface GateRunPlace {
  phase:         GatePhase;
  childInstance: number;
  folderPrefix:  string;
  /** The run follows a merge of the main line into the worktree, so the prepare steps run again before its first gate. */
  preparesFirst: boolean;
}
