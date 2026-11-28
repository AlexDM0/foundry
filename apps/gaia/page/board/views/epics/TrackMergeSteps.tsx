/** A track's Merge to main as three steps, each standing where the merge ticket is, with the two merge commands as the forge offers them. */
import { PAGE_CONTRACT_VERSIONS } from '../../../../src/shared/constants/PageContractVersions.ts';
import { Stepper, TitledBlock }   from '../../../lib/design-system/DesignSystemInterface.ts';

import { TrackOfferButton }         from './TrackCard.tsx';
import type { TrackCardModel }      from './TrackCardModel.ts';
import type { TrackMergeStepModel } from './TrackMergeStepsModel.ts';

const COMMAND_VERSION = PAGE_CONTRACT_VERSIONS.gaiaBoardCommand;

export interface TrackMergeStepsProps {
  readonly card:  TrackCardModel;
  readonly steps: readonly TrackMergeStepModel[];
}

export function TrackMergeSteps({ card, steps }: TrackMergeStepsProps) {
  return (
    <TitledBlock title="Merge to main" rule="above">
      <Stepper
        label={`Merge ${card.branch} to main`}
        orientation="vertical"
        steps={steps.map((step) => ({
          key: step.key, label: step.title, status: step.status, detail: step.text
        }))}
      />
      <div className="board-track-card-actions">
        <TrackOfferButton
          offer={card.mergeToMain}
          label="Merge to main"
          command={{ boardCommandVersion: COMMAND_VERSION, kind: 'track-merge-to-main', epicKey: card.key }}
          primary
        />
        <TrackOfferButton
          offer={card.bringMainIn}
          label="Bring main in"
          command={{ boardCommandVersion: COMMAND_VERSION, kind: 'track-bring-main-in', epicKey: card.key }}
        />
      </div>
    </TitledBlock>
  );
}
