/** The CLI's composition root of the store port: the board of the current directory, reached through the local-files adapter. */
import { installedArtifactStoragesFor }     from '../src/services/artifact-storage/InstalledArtifactStorages.ts';
import type { BoardStore, StoreReadFace }   from '../src/services/store/BoardStore.ts';
import { createLocalFilesBoardStore }       from '../src/services/store/LocalFilesBoardStore.ts';
import { requireWorkspace, type Workspace } from '../src/services/tracker/Workspace.ts';
import type { CommandContext }              from './CommandContext.ts';
import { loggingLockTakerOf }               from './StaleLockWording.ts';

/** The store of a board whose workspace the command already resolved. */
export function boardStoreIn(context: Pick<CommandContext, 'now' | 'platformPorts' | 'standardError'>, workspace: Workspace): BoardStore {
  const lockTaker = loggingLockTakerOf(context.platformPorts.processSupervision, context.standardError);
  return createLocalFilesBoardStore({
    workspace, now: context.now, lockTaker, artifactStorages: installedArtifactStoragesFor(workspace)
  });
}

export function boardStoreOf(context: CommandContext): { workspace: Workspace; store: BoardStore } {
  const workspace = requireWorkspace(context.currentDirectory);
  return { workspace, store: boardStoreIn(context, workspace) };
}

/** The lock-free read side of the current directory's board, for a verb that changes nothing. */
export function boardReadsOf(context: CommandContext): StoreReadFace {
  return boardStoreOf(context).store.reads;
}
