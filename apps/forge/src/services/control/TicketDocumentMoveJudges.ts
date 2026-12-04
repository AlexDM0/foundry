/**
 * What the Board's document moves read through their caller: a body's readiness gaps, read from markdown, the words of the board's
 * message that tells an agent its edit conflicted, and a version's bytes and SHA-256.
 */
import { readFileSync } from 'node:fs';

import { TicketAcceptanceUtil }    from '../../adapters/tickets/utils/TicketAcceptanceUtil.ts';
import type { DocumentProposal }   from '../../domain/tracker-model/@types/ArtifactSession.ts';
import type { TicketDocumentKind } from '../../domain/tracker-model/@types/EditedDocument.ts';
import type { DocumentMoveJudges } from '../../domain/tracker-model/TicketDocuments.ts';
import { filledTemplateOf }        from '../../shared/FilledTemplate.ts';
import { resourceFilePathOf }      from '../../shared/ResourceFilePath.ts';
import { ArtifactVersionUtil }     from '../../shared/utils/ArtifactVersionUtil.ts';

function conflictNoticeOf(document: TicketDocumentKind, proposal: Readonly<DocumentProposal>): string {
  return filledTemplateOf(readFileSync(resourceFilePathOf('prompts', 'DocumentConflictNotice.md'), 'utf8'), {
    proposalId: proposal.proposalId,
    document,
    baseNumber: proposal.baseNumber === null ? 'none' : String(proposal.baseNumber),
  }).trim();
}

/** The judges of one document's moves: its name goes into the conflict notice. */
export function ticketDocumentMoveJudgesOf(document: TicketDocumentKind): DocumentMoveJudges {
  return {
    bodyGapsOf:       TicketAcceptanceUtil.readinessGapsOf,
    conflictNoticeOf: (proposal) => conflictNoticeOf(document, proposal),
    versionOfText:    (text) => {
      const content = new TextEncoder().encode(text);
      return { contentHash: ArtifactVersionUtil.versionOf(content), content };
    },
  };
}
