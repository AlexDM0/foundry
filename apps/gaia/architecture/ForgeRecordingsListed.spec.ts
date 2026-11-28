/**
 * The rules' list of forge recordings taken at the supported forge names each of them, so a forge bump re-records them all: every
 * forge recording stamped with the newest install version among them is named in `.claude/rules/gaia.md`.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join }                      from 'node:path';
import { expect, test }              from 'bun:test';

interface RecordingStamp {
  readonly recordingName:  string;
  readonly system:         string;
  readonly systemVersion?: string;
}

const RECORDINGS_FOLDER = join(import.meta.dir, '..', 'src', 'testing', 'recordings');
const GAIA_RULES_PATH   = join(import.meta.dir, '..', '..', '..', '.claude', 'rules', 'gaia.md');

function forgeRecordingStamps(): RecordingStamp[] {
  return readdirSync(RECORDINGS_FOLDER).flatMap((operatingSystem) => readdirSync(join(RECORDINGS_FOLDER, operatingSystem))
    .filter((fileName) => fileName.endsWith('.json'))
    .map((fileName) => (JSON.parse(readFileSync(join(RECORDINGS_FOLDER, operatingSystem, fileName), 'utf8')) as { stamp: RecordingStamp }).stamp)
    .filter((stamp) => stamp.system === 'forge'));
}

function installVersionOf(stamp: RecordingStamp): number {
  const installVersion = /^install version (\d+)/.exec(stamp.systemVersion ?? '')?.[1];
  return installVersion === undefined ? 0 : Number(installVersion);
}

test('every forge recording taken at the newest forge is named in the rules\' list of recordings', () => {
  const stamps             = forgeRecordingStamps();
  const newestVersion      = Math.max(...stamps.map(installVersionOf));
  const newestRecordings   = stamps.filter((stamp) => installVersionOf(stamp) === newestVersion).map((stamp) => stamp.recordingName);
  const rulesText          = readFileSync(GAIA_RULES_PATH, 'utf8');
  const unlistedRecordings = [...new Set(newestRecordings)].filter((recordingName) => !rulesText.includes(`\`${recordingName}\``));

  expect(newestRecordings).toContain('hephaestus-fetch-board');
  expect(unlistedRecordings).toEqual([]);
});
