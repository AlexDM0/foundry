/** The strip above the composer of the file's agent: Flint's slot, the habitat of the agent's file, and what the agent does now. */
import { FlintSlotHabitat }                  from '../../flint/FlintSlotHabitat.tsx';
import { FLINT_SLOT_HABITATS }               from '../../flint/FlintSlotHabitats.ts';
import { STRIP_FLINT_SLOT }                  from '../../flint/FlintStripSlot.ts';
import { useCoveringPanelHoldsTheFlintSlot } from '../../shared/CoveringPanel.ts';
import type { DocumentAgentStripModel }      from './DocumentAgentStripModel.ts';
import type { DocumentPlace }                from './TicketDocumentCommands.ts';

export function DocumentAgentStrip({ place, strip }: { readonly place: DocumentPlace; readonly strip: DocumentAgentStripModel }) {
  // The plan's habitat stands for the plan agent alone; every other file's agent takes the spec agent's.
  const habitat = place.document === 'plan' ? FLINT_SLOT_HABITATS.planAgent : FLINT_SLOT_HABITATS.specAgent;
  const flintSlotIsCovered = useCoveringPanelHoldsTheFlintSlot();
  return (
    <div className="board-document-agent-strip" aria-label="Agent status">
      {flintSlotIsCovered
        ? null
        : (
          <FlintSlotHabitat
            key={place.fileName}
            habitat={habitat}
            cue={strip.cue}
            label={`Flint, the ${strip.agentName.toLowerCase()}`}
            size={STRIP_FLINT_SLOT.SIZE}
            ground="page"
          />
        )}
      <span className="board-document-agent-status">{strip.status}</span>
    </div>
  );
}
