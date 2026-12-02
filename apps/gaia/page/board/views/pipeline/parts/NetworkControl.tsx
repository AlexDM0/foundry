/**
 * The network control of anything that can reach the network: the switch "Reaches the network" and, while it is on, the chips of the
 * domains it reaches with their inline add. A refusal, such as the switch on with no domain, is drawn under the chips as an alert.
 */
import { useId } from 'react';

import { ChipListField, Switch } from '../../../../lib/design-system/DesignSystemInterface.ts';

export interface NetworkControlProps {
  readonly reachesNetwork: boolean;
  readonly domains:        readonly string[];
  readonly onToggle:       () => void;
  readonly onAddDomain:    (domain: string) => void;
  readonly onRemoveDomain: (domain: string) => void;
  readonly refusal?:       string;
}

export function NetworkControl({
  reachesNetwork, domains, onToggle, onAddDomain, onRemoveDomain, refusal
}: NetworkControlProps) {
  const switchLabelElementId = useId();
  const refusalElementId = useId();
  return (
    <div className="board-pipeline-network">
      <div className="board-pipeline-network-switch-line">
        <Switch accessibleName="Reaches the network" labelledBy={switchLabelElementId} checked={reachesNetwork} onToggle={onToggle} />
        <span id={switchLabelElementId} className="board-pipeline-network-switch-label">Reaches the network</span>
      </div>
      {reachesNetwork
        ? (
          <ChipListField
            label="Domains it reaches"
            values={domains}
            onAdd={onAddDomain}
            onRemove={onRemoveDomain}
            addLabel="Add a domain"
            removeLabel={(domain) => `Remove ${domain}`}
            fieldLabel="Domain"
            {...(refusal === undefined ? {} : { describedBy: refusalElementId })}
          />
        )
        : null}
      {refusal === undefined ? null : <p id={refusalElementId} className="board-pipeline-network-refusal" role="alert">{refusal}</p>}
    </div>
  );
}
