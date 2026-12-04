/**
 * What a line child's child may reach, as the neutral plan the `GateConfinement` port confines it by: gates and install lines run
 * worker-written code, and a script hook runs a board's program on a ticket's files. The board's stored cache paths are judged here, so only
 * the allowed ones cross into the port.
 */
import type { ConfinementPlan, GateConfinement as PortGateConfinement } from '../../lib/gate-confinement/GateConfinement.ts';
import { type CacheFolderStyle, GateCachePaths }                        from './GateCachePaths.ts';

export interface ProcessSandboxRequest {
  worktree:             string;
  /** The worktree's own `<common>/worktrees/<name>/`, whose index git refreshes; `null` for a main checkout. */
  worktreeAdminFolder:  string | null;
  homeDirectory:        string;
  temporaryDirectory:   string | null;
  /** The board's stored cache paths, as wire paths; one refused by `GateCachePaths` is left out. */
  cachePaths:           readonly string[];
  /** Hephaestus's `PATH` folders, none of which a cache path may be, sit in or hold. */
  executableSearchPath: readonly string[];
  cacheFolderStyle:     CacheFolderStyle;
  deniedWritableRoots:  readonly string[];
  /** A `*` in a path matches within one path segment. */
  deniedReadableRoots:  readonly string[];
  network:              boolean;
  /** Written below as `worktree` is: a script hook's folder for what it delivers; none for a gate or install line. */
  writableRoots?:       readonly string[];
}

function planOf(request: ProcessSandboxRequest, confinementFilePath: string): ConfinementPlan {
  return {
    worktree:            request.worktree,
    writableRoots:       request.writableRoots ?? [],
    worktreeAdminFolder: request.worktreeAdminFolder,
    temporaryDirectory:  request.temporaryDirectory,
    writableCachePaths:  GateCachePaths.writableCachePathsOf(request.cachePaths, request.homeDirectory, request.executableSearchPath, request.cacheFolderStyle),
    deniedWritableRoots: request.deniedWritableRoots,
    deniedReadableRoots: request.deniedReadableRoots,
    network:             request.network,
    confinementFilePath,
  };
}

/** The per-job ref denies are confinement's: a job only cannot have moved a target when both its session and its gate children ran confined. */
function refDeniesHoldUnder(confinement: PortGateConfinement): boolean {
  return confinement.availability().verdict === 'confined' && confinement.workerConfinement() === 'confined';
}

export const LineSandbox = Object.freeze({ planOf, refDeniesHoldUnder });
