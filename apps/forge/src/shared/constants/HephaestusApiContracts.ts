/**
 * The versions of the Hephaestus API's documents, taken from `forge-contracts`. `GET /api/identity` carries `IDENTITY_VERSION` and lists
 * `SERVED_CONTRACT_VERSIONS` as `contracts`; a contract this program does not serve has no entry. A change of shape in a contract raises
 * its number in the package in the same change.
 */
import type { ForgeBoardCommand, ForgeTicketDocumentCommand } from 'forge-contracts/BoardCommand';
import type { ForgeControlCommand }                           from 'forge-contracts/ForgeControlCommand';
import { HEPHAESTUS_CONTRACT_VERSIONS }                       from 'forge-contracts/HephaestusContractVersions';
import type { ServedContractName }                            from 'forge-contracts/IdentityDocument';
import type { ForgePipelineRecordCommand }                    from 'forge-contracts/PipelineRecordDocuments';

export const IDENTITY_VERSION = HEPHAESTUS_CONTRACT_VERSIONS.identity;

export const SERVED_CONTRACT_VERSIONS = {
  summary: HEPHAESTUS_CONTRACT_VERSIONS.summary,
  monitor: HEPHAESTUS_CONTRACT_VERSIONS.monitor,
  control: HEPHAESTUS_CONTRACT_VERSIONS.control,
} as const satisfies Readonly<Record<ServedContractName, number>>;

export type ServedContract = keyof typeof SERVED_CONTRACT_VERSIONS;

/**
 * The kinds of the control contract: what a monitor may send to `POST /api/commands`, each body and answer pinned by
 * `cli/hephaestus/routes/CommandRoute.controlContract.spec.ts` against the package's `ForgeControlCommand`. A kind in neither this list nor
 * `BOARD_COMMAND_CONTRACT_KINDS` may change without raising the system version.
 */
export const CONTROL_CONTRACT_KINDS = [
  'hephaestus-pause',
  'hephaestus-unpause',
  'interrupted-work-resume',
  'hephaestus-stop',
  'hephaestus-restart',
  'talos-restart',
  'concurrency-set',
  'job-stop-all',
  'machine-agent-limit-set',
  'machine-agent-program-set',
] as const satisfies readonly ForgeControlCommand['kind'][];

/**
 * The board's kinds of the contract, under the same control version: what a view sends to `POST /api/commands`, each body the package's
 * `ForgeBoardCommand`, from forge 4.2 its `ForgeTicketDocumentCommand`, or from forge 6.0 its `ForgePipelineRecordCommand`, read and
 * mapped into forge's command by `src/adapters/board-commands/`, and pinned by `cli/hephaestus/routes/CommandRoute.boardContract.spec.ts`.
 */
export const BOARD_COMMAND_CONTRACT_KINDS = [
  'agent-look-again',
  'chart-range-set',
  'decision-answer',
  'gate-profile-start',
  'gate-profile-stop',
  'intake-close',
  'intake-start',
  'job-fresh',
  'job-message',
  'job-stop',
  'merge-accept',
  'merge-update',
  'pipeline-agent-advise',
  'pipeline-agent-set',
  'pipeline-apply',
  'pipeline-apply-cancel',
  'pipeline-assistant-set',
  'pipeline-check',
  'pipeline-constitution-edit',
  'pipeline-draft-discard',
  'pipeline-draft-edit',
  'pipeline-draft-undo',
  'pipeline-setup-agent',
  'pipeline-setup-answer',
  'pipeline-setup-billing',
  'pipeline-setup-resume',
  'pipeline-setup-start',
  'pipeline-setup-start-over',
  'pipeline-setup-step',
  'pipeline-tools-set',
  'pipeline-update-start',
  'pipeline-edit',
  'pipeline-edit-check',
  'pipeline-update',
  'pipeline-discard',
  'pipeline-rollback',
  'ticket-deliver-by-hand',
  'ticket-hold',
  'ticket-hook-move-past',
  'ticket-hook-run-again',
  'ticket-network',
  'ticket-park',
  'ticket-priority',
  'ticket-ready',
  'ticket-unhold',
  'tracker-clear',
  'ticket-track-set',
  'track-merge-to-main',
  'track-bring-main-in',
  'track-kind-set',
  'track-kind-switch-cancel',
  'ticket-document-save',
  'ticket-document-comment',
  'ticket-document-comment-withdraw',
  'ticket-document-proposal-apply',
  'ticket-document-proposal-discard',
  'ticket-document-mode-set',
  'ticket-document-approve',
  'ticket-document-effect-read',
  'ticket-document-turn-stop',
] as const satisfies readonly (ForgeBoardCommand | ForgeTicketDocumentCommand | ForgePipelineRecordCommand)['kind'][];
