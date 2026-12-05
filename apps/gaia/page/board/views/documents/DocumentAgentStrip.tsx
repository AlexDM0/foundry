/** The strip above the composer of the file's agent: Flint's slot, the habitat of the agent's file, and what the agent does now. */
import { FlintSlotHabitat }                                          from '../../flint/FlintSlotHabitat.tsx';
import { STRIP_FLINT_SLOT }                                          from '../../flint/FlintStripSlot.ts';
import { useCoveringPanelHoldsTheFlintSlot }                         from '../../shared/CoveringPanel.ts';
import { type DocumentAgentStripModel, DocumentAgentStripModelUtil } from './DocumentAgentStripModel.ts';
import type { DocumentPlace }                                        from './TicketDocumentCommands.ts';

export function DocumentAgentStrip({ place, strip }: { readonly place: DocumentPlace; readonly strip: DocumentAgentStripModel }) {
  const habitat = DocumentAgentStripModelUtil.habitatOf(place);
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
