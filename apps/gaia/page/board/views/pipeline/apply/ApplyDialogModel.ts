/**
 * The first Apply's model, pure: the "Resume the board" line, the constitution note and the `pipeline-apply` command. The refusal an
 * Apply meets is the one the forge serves, in its sentence; nothing is predicted here.
 */
import { PAGE_CONTRACT_VERSIONS }         from '../../../../../src/shared/constants/PageContractVersions.ts';
import type { BoardCommandDocument }      from '../../../../@types/board/BoardCommandDocument.ts';
import type { BoardSetupRecordDocument }  from '../../../../@types/board/BoardPipelineDocuments.ts';
import type { BoardForgeRefusalDocument } from '../../../../@types/board/BoardRelayDocuments.ts';
import type { BoardRoute }                from '../../../../shared/BoardRouter.ts';
import { DetailRoute }                    from '../../../shared/routing/DetailRoute.ts';

export interface TicketLinkView {
  readonly ticketId: string;
  readonly text:     string;
  readonly route:    BoardRoute;
}

/** The refusal the forge serves for an Apply now, before Apply is pressed: its sentence, a link to each ticket it names, and why Apply waits. */
export interface ApplyRefusalView {
  readonly title:          string;
  readonly text:           string;
  readonly ticketLinks:    readonly TicketLinkView[];
  readonly disabledReason: string;
}

const CONSTITUTION_NOTE = 'Apply commits forge/constitution.md to main, then stores the pipeline.';

const DESCRIPTION = 'The board starts using it as shown on the flow.';

const TICKETS_TAB = 'tickets' as const;

const APPLY_REFUSED_TITLE = 'Apply is refused';

/** "The 3 committed tickets start building, 2 at a time." */
function resumeTextOf(pendingTicketCount: number, concurrencyLimit: number | null): string {
  const paceText = concurrencyLimit === null ? '' : `, ${concurrencyLimit} at a time`;
  if (pendingTicketCount === 0) return `No ticket is committed yet. New tickets start building${paceText}.`;
  if (pendingTicketCount === 1) return `The committed ticket starts building${paceText}.`;
  return `The ${pendingTicketCount} committed tickets start building${paceText}.`;
}

/** Shown while the draft holds a constitution, which Apply commits to main before it stores the pipeline. */
function constitutionNoteOf(record: BoardSetupRecordDocument): string | null {
  return record.constitution === null ? null : CONSTITUTION_NOTE;
}

function ticketLinkOf(ticketId: string): TicketLinkView {
  return {
    ticketId,
    text:  `Open ${ticketId}`,
    route: { tab: TICKETS_TAB, item: DetailRoute.itemTextOf({ form: 'ticket', ticketId }) },
  };
}

/** The tickets a served refusal names in its facts, such as the tickets in flight that refuse an Apply. */
function ticketIdsOf(refusal: BoardForgeRefusalDocument): string[] {
  const { ticketIds } = refusal.fields;
  return Array.isArray(ticketIds) ? ticketIds.filter((ticketId): ticketId is string => typeof ticketId === 'string') : [];
}

/** The refusal an Apply of the draft meets now, as the forge serves it; `null` while it would proceed. */
function applyRefusalOf(applyRefusal: BoardForgeRefusalDocument | null): ApplyRefusalView | null {
  if (applyRefusal === null) return null;
  return {
    title:          APPLY_REFUSED_TITLE,
    text:           applyRefusal.text,
    ticketLinks:    ticketIdsOf(applyRefusal).map(ticketLinkOf),
    disabledReason: applyRefusal.text,
  };
}

function applyCommandOf(record: BoardSetupRecordDocument, resumesBoard: boolean): BoardCommandDocument {
  return {
    boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'pipeline-apply', setupId: record.setupId, draftRevision: record.draftRevision, resumesBoard,
  };
}

export const ApplyDialogModel = Object.freeze({
  resumeTextOf,
  constitutionNoteOf,
  applyCommandOf,
  description: DESCRIPTION,
  applyRefusalOf,
});
