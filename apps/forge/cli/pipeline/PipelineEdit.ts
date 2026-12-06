/**
 * `pipeline edit --revision <n> (-- <json> | --file <path>|-)`: User's edits of the pipeline's one draft, one change, made on the revision
 * User read. The payload is one edit or a list of edits, each a kind with its closed shape; the draft opens on the applied version when none
 * is open.
 */
import { DraftEditPayloadSchemas }     from '../../src/adapters/pipeline-setup/DraftEditPayloadSchemas.ts';
import type { DraftEdit }              from '../../src/domain/tracker-model/@types/PipelineDraftEdit.ts';
import { refuseMalformedSetupCommand } from '../../src/services/control/PipelineSetupControls.ts';
import type { CommandContext }         from '../CommandContext.ts';
import { refuseUsage }                 from '../RecordedIncidentMove.ts';
import type { ArgumentParser }         from '../arguments/ArgumentParser.ts';
import { payloadTextOf }               from './AgentCommandLine.ts';
import { applyDraftCommand }           from './DraftCommandLine.ts';
import { revisionFrom }                from './SetupCommandLine.ts';
import { PIPELINE_USAGE }              from './constants/PipelineUsage.ts';

const VERB_WORD_COUNT = 1;

/** A misshapen edit is refused as the forge refuses it, naming the field, before anything is written. */
function editsOf(payload: unknown, usage: string): DraftEdit[] {
  const written = Array.isArray(payload) ? payload : [payload];
  if (written.length === 0) refuseUsage('Write at least one edit, as {"kind": "set-review-phase", "enabled": true}.', usage);
  return written.map((edit: unknown, index) => {
    const reading = DraftEditPayloadSchemas.anyDraftEditReadingOf(edit, index);
    if (reading.verdict === 'malformed') refuseMalformedSetupCommand('pipeline-edit', reading.field);
    return reading.value;
  });
}

export async function editPipelineDraft(commandArguments: ArgumentParser, context: CommandContext): Promise<void> {
  const usage = PIPELINE_USAGE.edit;
  commandArguments.rejectUnknownOptions(['revision', 'file', 'json'], usage);
  const revision = revisionFrom(commandArguments, usage);
  const text = await payloadTextOf(commandArguments, context, VERB_WORD_COUNT, usage);
  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch {
    return refuseUsage('The edits are not JSON.', usage);
  }
  await applyDraftCommand(commandArguments, context, { kind: 'pipeline-edit', revision, edits: editsOf(payload, usage) });
}
