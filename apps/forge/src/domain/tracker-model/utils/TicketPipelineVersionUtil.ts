/**
 * Which pipeline version a ticket runs on, and the pipeline its gates run: the version it was filed under, else the lowest that exists,
 * which a ticket filed before any version runs under; its definition with the board settings as applied.
 */
import type { AppliedPipeline, PipelineVersionRecord } from '../@types/Pipeline.ts';

/** `null` while no version exists. `versions` are lowest number first. */
function versionOfTicketOf(versions: readonly PipelineVersionRecord[], filedUnder: number | null | undefined): PipelineVersionRecord | null {
  return versions.find((version) => version.versionNumber === filedUnder) ?? versions[0] ?? null;
}

/** `null` while no pipeline is applied, which reads as no gates set. */
function pipelineOfTicketOf(
  applied: Readonly<AppliedPipeline> | null, versions: readonly PipelineVersionRecord[], filedUnder: number | null | undefined
): AppliedPipeline | null {
  if (applied === null) return null;
  return { definition: versionOfTicketOf(versions, filedUnder)?.definition ?? applied.definition, boardSettings: applied.boardSettings };
}

export const TicketPipelineVersionUtil = Object.freeze({
  versionOfTicketOf,
  pipelineOfTicketOf,
});
