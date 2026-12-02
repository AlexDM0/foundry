/**
 * Leaves a filed ticket with no row, as an older board stored a committed low ticket: no command makes one now that a ready ticket keeps its
 * row at every priority, so the scratch board's stored files are edited the way that board wrote them.
 */
import { readFileSync, writeFileSync } from 'node:fs';

import type { TrackerProgress }  from '../../src/domain/tracker-model/@types/TrackerProgress.ts';
import { localStoreLayoutOf }    from '../../src/services/tracker/LocalStoreLayout.ts';
import { ticketStateFilePathOf } from '../../src/services/tracker/TicketStore.ts';
import { workspacePathsFor }     from '../../src/services/tracker/Workspace.ts';

export function dropTicketRow(repositoryDirectory: string, ticketId: string): void {
  const workspace = workspacePathsFor(repositoryDirectory);
  const { progressRecordPath } = localStoreLayoutOf(workspace);
  const progress = JSON.parse(readFileSync(progressRecordPath, 'utf8')) as TrackerProgress;
  progress.tasks = progress.tasks.filter((task) => task.ticket !== ticketId);
  writeFileSync(progressRecordPath, `${JSON.stringify(progress, null, 2)}\n`);
  const ticketStatePath = ticketStateFilePathOf(workspace, ticketId);
  const ticketState = JSON.parse(readFileSync(ticketStatePath, 'utf8')) as Record<string, unknown>;
  writeFileSync(ticketStatePath, `${JSON.stringify({ ...ticketState, task: null }, null, 2)}\n`);
}
