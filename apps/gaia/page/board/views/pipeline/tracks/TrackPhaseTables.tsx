/**
 * A proto-track's three phase tables, each gate with its mark against the board's, and the gate dialog of a row at the track's level. A
 * gate's edits go inside the track: the level scope around the page scopes them.
 */
import { useState } from 'react';

import type { BoardGateProfileRunDocument, BoardPipelineDefinitionDocument, BoardPipelineTrackGatesDocument } from '../../../../@types/board/BoardPipelineDocuments.ts';
import type { BoardGatePhase }                                                                                from '../../../../@types/board/BoardVocabulary.ts';
import { TitledBlock }                                                                                        from '../../../../lib/design-system/DesignSystemInterface.ts';
import { useProfileLogFollower }                                                                              from '../ProfileLogFollowerContext.ts';
import { GateDialog }                                                                                         from '../dialogs/GateDialog.tsx';
import type { GateDialogSubject }                                                                             from '../dialogs/GateDialogModel.ts';
import { usePipelineFlowEditSender }                                                                          from '../flow/PipelineFlowEditSender.ts';
import type { DraftEditTarget }                                                                               from '../flow/PipelineFlowModel.ts';
import { TrackGateMarkModel }                                                                                 from './TrackGateMarkModel.ts';

export interface TrackPhaseTablesProps {
  readonly epicKey:     string;
  readonly title:       string;
  /** The board's pipeline as the screen shows it: the open draft's, else the applied one. */
  readonly board:       BoardPipelineDefinitionDocument;
  readonly stored:      BoardPipelineTrackGatesDocument;
  /** The open draft's set of the track; `null` while the draft leaves it as stored. */
  readonly draft:       BoardPipelineTrackGatesDocument | null;
  readonly target:      DraftEditTarget | null;
  readonly setupId:     string | null;
  readonly profileRuns: readonly BoardGateProfileRunDocument[];
}

export function TrackPhaseTables({
  epicKey, title, board, stored, draft, target, setupId, profileRuns
}: TrackPhaseTablesProps) {
  const [subject, setSubject] = useState<GateDialogSubject | null>(null);
  const followLog = useProfileLogFollower();
  const editSender = usePipelineFlowEditSender(target, () => setSubject(null));
  const shown = draft ?? stored;
  const tables = TrackGateMarkModel.phaseTablesOf(board, stored, draft);
  const openGate = (name: string | null, phase: BoardGatePhase): void => setSubject({ rowKind: 'gate', name, phase });
  return (
    <div className="board-pipeline-track-phases">
      {tables.map((table) => (
        <TitledBlock key={table.phase} title={table.title} rule="above">
          <table className="board-pipeline-track-table">
            <tbody>
              {table.rows.map((row) => (
                <tr key={row.name} data-mark={row.mark}>
                  <td>
                    <button type="button" className="board-pipeline-track-gate" onClick={() => openGate(row.name, table.phase)}>{row.name}</button>
                  </td>
                  <td className="board-pipeline-track-run">{row.run}</td>
                  <td><span className="board-pipeline-track-mark" data-mark={row.mark}>{row.markText}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
          <button type="button" className="board-pipeline-track-add" onClick={() => openGate(null, table.phase)}>{`Add ${table.phase} gate`}</button>
        </TitledBlock>
      ))}
      {subject === null
        ? null
        : (
          <GateDialog
            key={JSON.stringify(subject)}
            subject={subject}
            draft={TrackGateMarkModel.trackDefinitionOf(board, shown)}
            mark="unchanged"
            profileRuns={profileRuns}
            setupId={setupId}
            editSender={editSender}
            onClose={() => setSubject(null)}
            trackContext={{ epicKey, title, boardGate: board.gates.find((gate) => gate.name === subject.name) ?? null }}
            {...(followLog === null ? {} : { followLog })}
          />
        )}
    </div>
  );
}
