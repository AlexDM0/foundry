/** Where each file the tool installs into a tracked repository lives. */
import { join } from 'node:path';

import { CONSTITUTION_DEFAULT_PATH, defaultInstructionsPathOf } from '../src/services/hephaestus/InstructionFiles.ts';
import { PRODUCT_NAMES }                                        from '../src/shared/constants/ProductNames.ts';

const INSTALL_MANIFEST_FILE_NAME = 'version.json';

const REFERENCE_FILE_NAME = 'reference.md';

const SESSION_INSTRUCTIONS_FILE_NAME = 'session-instructions.md';

export interface InstalledFilePaths {
  /** The file formats, the moves and the exit codes, which the skills cite for a session to read on demand. */
  reference:            string;
  /** The constitution an agent gets where the main line holds none. */
  constitutionDefault:  string;
  /** Forge's default instructions of the six steps a board may copy, replaced at each update. */
  specInstructions:     string;
  ticketInstructions:   string;
  planInstructions:     string;
  builderInstructions:  string;
  reviewerInstructions: string;
  reReviewInstructions: string;
  /** What the agent's session-start entry prints to each session User opens; its presence marks the files installed. */
  sessionInstructions:  string;
  installManifest:      string;
}

export function installedFilePathsIn(rootDirectory: string): InstalledFilePaths {
  return {
    reference:            join(rootDirectory, PRODUCT_NAMES.DATA_FOLDER, REFERENCE_FILE_NAME),
    constitutionDefault:  join(rootDirectory, CONSTITUTION_DEFAULT_PATH),
    specInstructions:     join(rootDirectory, defaultInstructionsPathOf('spec')),
    ticketInstructions:   join(rootDirectory, defaultInstructionsPathOf('ticket')),
    planInstructions:     join(rootDirectory, defaultInstructionsPathOf('plan')),
    builderInstructions:  join(rootDirectory, defaultInstructionsPathOf('builder')),
    reviewerInstructions: join(rootDirectory, defaultInstructionsPathOf('reviewer')),
    reReviewInstructions: join(rootDirectory, defaultInstructionsPathOf('re-review')),
    sessionInstructions:  join(rootDirectory, PRODUCT_NAMES.DATA_FOLDER, SESSION_INSTRUCTIONS_FILE_NAME),
    installManifest:      join(rootDirectory, PRODUCT_NAMES.DATA_FOLDER, INSTALL_MANIFEST_FILE_NAME),
  };
}
