/**
 * One read of Gaia's relay for the editor of a board document, read again whenever its key changes; a painted screen hands what it shows
 * as read already.
 */
import { useEffect, useRef, useState } from 'react';

import type { PipelineRecordRead } from '../../api/PipelineRecordClient.ts';

export const READ_FAILURE_SENTENCE = 'Gaia cannot read the board artifacts. Reload the page to read them again.';

export type Reading<Value> = { readonly state: 'reading' } | { readonly state: 'read'; readonly value: Value } | { readonly state: 'failed'; readonly sentence: string };

function readingOf<Value>(read: PipelineRecordRead<Value>): Reading<Value> {
  if (read.verdict === 'read') return { state: 'read', value: read.reading };
  return { state: 'failed', sentence: read.verdict === 'refused' ? read.refusal : READ_FAILURE_SENTENCE };
}

/** One read of the relay, again whenever `key` changes, which names what is read; `null` reads nothing, a painted value is read already. */
export function useRelayRead<Value>(key: string | null, painted: Value | undefined, read: () => Promise<PipelineRecordRead<Value>>): Reading<Value> {
  const [keyed, setKeyed] = useState<{ readonly key: string; readonly reading: Reading<Value> } | null>(null);
  const latestRead = useRef(read);
  useEffect(() => {
    latestRead.current = read;
  });
  useEffect(() => {
    if (key === null || painted !== undefined) return undefined;
    let isMounted = true;
    void latestRead.current().then((answer) => {
      if (isMounted) setKeyed({ key, reading: readingOf(answer) });
    });
    return () => {
      isMounted = false;
    };
  }, [key, painted]);
  if (painted !== undefined) return { state: 'read', value: painted };
  return keyed === null ? { state: 'reading' } : keyed.reading;
}
