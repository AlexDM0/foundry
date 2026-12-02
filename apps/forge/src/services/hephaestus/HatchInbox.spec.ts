/** The Hatch inbox: a request whose bytes are not UTF-8 is refused rather than read again on every pass. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname }                  from 'node:path';
import { expect, test }             from 'bun:test';

import { hatchRequestFilePathOf }                         from '../../adapters/hatch/HatchFolder.ts';
import { createScratchDirectory, removeScratchDirectory } from '../../testing/ScratchWorkspace.ts';
import { documentAgentJobFixture }                        from '../../testing/TicketDocumentFixtures.ts';
import { HatchInbox }                                     from './HatchInbox.ts';

test('a request whose bytes are not UTF-8 is pending as refused malformed-hatch-request, so it is answered', () => {
  const repositoryRoot = createScratchDirectory('hatch-inbox-not-utf8');
  try {
    const job = documentAgentJobFixture('004', 'spec');
    const requestFilePath = hatchRequestFilePathOf(HatchInbox.hatchDirectoryOf(repositoryRoot, job.id), 'R1');
    mkdirSync(dirname(requestFilePath), { recursive: true });
    writeFileSync(requestFilePath, new Uint8Array([0x7b, 0xff, 0x7d]));
    expect(HatchInbox.pendingRequestsOf(repositoryRoot, [job], repositoryRoot)).toEqual([
      { jobId: job.id, requestId: 'R1', reading: { verdict: 'refused', reason: 'malformed-hatch-request' } },
    ]);
  } finally {
    removeScratchDirectory(repositoryRoot);
  }
});
