/** The version of a ticket's artifact: the hex SHA-256 of its bytes, computed here because the model stays plain script and compares strings. */
import { createHash } from 'node:crypto';

const ARTIFACT_VERSION_PATTERN = /^[0-9a-f]{64}$/;

function versionOf(content: Uint8Array): string {
  return createHash('sha256').update(content).digest('hex');
}

function versionOfText(text: string): string {
  return versionOf(new TextEncoder().encode(text));
}

function versionIsWellFormed(value: unknown): value is string {
  return typeof value === 'string' && ARTIFACT_VERSION_PATTERN.test(value);
}

export const ArtifactVersionUtil = {
  versionOf,
  versionOfText,
  versionIsWellFormed,
} as const;
