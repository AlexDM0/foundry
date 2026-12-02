/** A version names the bytes and nothing else: the same bytes give the same version, any other bytes another, and its shape is checkable. */
import { expect, test } from 'bun:test';

import { ArtifactVersionUtil } from './ArtifactVersionUtil.ts';

test('the version of empty bytes is the SHA-256 of nothing', () => {
  expect(ArtifactVersionUtil.versionOf(new Uint8Array())).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
});

test('the version of a text is the version of its UTF-8 bytes', () => {
  expect(ArtifactVersionUtil.versionOfText('plan')).toBe(ArtifactVersionUtil.versionOf(new TextEncoder().encode('plan')));
  expect(ArtifactVersionUtil.versionOfText('plan')).not.toBe(ArtifactVersionUtil.versionOfText('plan\n'));
});

test('only 64 lower-case hex digits are a well-formed version', () => {
  expect(ArtifactVersionUtil.versionIsWellFormed(ArtifactVersionUtil.versionOfText('spec'))).toBe(true);
  for (const value of ['2b7e', 'E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855', `${'0'.repeat(63)}g`, 7, null]) {
    expect(ArtifactVersionUtil.versionIsWellFormed(value)).toBe(false);
  }
});
