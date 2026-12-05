/**
 * Forge's compatibility registry against forge's versions: the guard holds, every entry is a shipped endpoint still needed (7.8 keeps
 * nothing for a client of an earlier minor), each client is served its forge version's endpoint versions, the pipeline record's from 6.0, a
 * ticket's artifacts from 6.1 and its code change from 7.6, none for 7.7's setup, and the guard names an entry kept below the minimum, planted here.
 */
import { describe, expect, test } from 'bun:test';

import { CompatibilityRegistryUtil }                                  from 'system-versions/CompatibilityRegistryUtil';
import type { SystemVersion, VersionsDocument }                       from 'system-versions/VersionsDocument';
import { FORGE_COMPATIBILITY_REGISTRY, type ForgeCompatibilityEntry } from './ForgeCompatibilityRegistry.ts';
import { FORGE_SYSTEM_VERSIONS }                                      from './ForgeSystemVersions.ts';

const RESTARTING_FORGE: SystemVersion = { major: 4, minor: 0 };
const LAST_FORGE_WITH_ENTITIES: SystemVersion = { major: 5, minor: 0 };
const SINGLE_PIPELINE_FORGE: SystemVersion = { major: 6, minor: 0 };
const TICKET_ARTIFACTS_FORGE: SystemVersion = { major: 6, minor: 1 };
const HOOKS_IN_THE_RECORD_FORGE: SystemVersion = { major: 6, minor: 2 };
const HOOK_RUNS_FORGE: SystemVersion = { major: 6, minor: 3 };
const APPROVALS_IN_THE_RECORD_FORGE: SystemVersion = { major: 6, minor: 4 };
const EDIT_SESSION_FORGE: SystemVersion = { major: 7, minor: 0 };
const APPROVAL_WAITS_FORGE: SystemVersion = { major: 7, minor: 1 };
const CODE_APPROVAL_FORGE: SystemVersion = { major: 7, minor: 2 };
const STEPS_IN_THE_RECORD_FORGE: SystemVersion = { major: 7, minor: 3 };
const GATE_STATISTICS_FORGE: SystemVersion = { major: 7, minor: 4 };
const BOARD_DOCUMENTS_FORGE: SystemVersion = { major: 7, minor: 5 };
const TICKET_CODE_CHANGE_FORGE: SystemVersion = { major: 7, minor: 6 };
const SETUP_STEPS_FORGE: SystemVersion = { major: 7, minor: 7 };

/** Forge 7.8 serves none of the old pipeline facts and takes none of the retired kinds, so it keeps nothing for a client of an earlier minor. */
const RETIRED_FACTS_GONE_FORGE: SystemVersion = { major: 7, minor: 8 };
const NEXT_MINOR_FORGE: SystemVersion = { major: 7, minor: 8 };
const LAST_FORGE_BEFORE_RESTARTING: SystemVersion = { major: 3, minor: 0 };

const ENDPOINT_VERSIONS_OF_RESTARTING_FORGE: readonly (readonly [string, number])[] = [
  ['identity', 1],
  ['summary', 3],
  ['monitor', 5],
  ['monitor/events', 5],
  ['commands', 3],
  ['presence', 1],
  ['crash-log', 1],
  ['board', 6],
  ['events', 4],
  ['jobs/{jobId}/stream', 1],
  ['profiles/{profileRunId}/stream', 1],
  ['pictures', 1],
  ['pictures/{pictureId}', 1],
];

const ENDPOINTS_RESTARTING_FORGE_CHANGED = ['summary', 'monitor', 'monitor/events', 'events'];

const BOARD_ENDPOINT = 'board';

const TICKET_DOCUMENTS_ENDPOINT = 'tickets/{ticketId}/documents';

const PIPELINE_RECORD_ENDPOINTS = ['pipeline/versions', 'pipeline/versions/{versionNumber}', 'pipeline/draft'];

const ENDPOINT_VERSIONS_OF_SINGLE_PIPELINE_FORGE: readonly (readonly [string, number])[] = [
  ...ENDPOINT_VERSIONS_OF_RESTARTING_FORGE,
  ...PIPELINE_RECORD_ENDPOINTS.map((endpoint) => [endpoint, 1] as const),
];

const TICKET_ARTIFACTS_ENDPOINTS = ['tickets/{ticketId}/artifacts', 'tickets/{ticketId}/artifacts/{fileName}', 'artifact-storages'];

const ENDPOINT_VERSIONS_OF_TICKET_ARTIFACTS_FORGE: readonly (readonly [string, number])[] = [
  ...ENDPOINT_VERSIONS_OF_SINGLE_PIPELINE_FORGE,
  ...TICKET_ARTIFACTS_ENDPOINTS.map((endpoint) => [endpoint, 1] as const),
];

const BOARD_DOCUMENTS_ENDPOINTS = [
  'pipeline/board-documents', 'pipeline/board-documents/{boardDocument}/versions', 'pipeline/board-documents/{boardDocument}/versions/{commit}'
];

const ENDPOINT_VERSIONS_OF_BOARD_DOCUMENTS_FORGE: readonly (readonly [string, number])[] = [
  ...ENDPOINT_VERSIONS_OF_TICKET_ARTIFACTS_FORGE,
  ...BOARD_DOCUMENTS_ENDPOINTS.map((endpoint) => [endpoint, 1] as const),
];

const TICKET_CODE_CHANGE_ENDPOINT = 'tickets/{ticketId}/code-change';

const ENDPOINT_VERSIONS_OF_TICKET_CODE_CHANGE_FORGE: readonly (readonly [string, number])[] = [
  ...ENDPOINT_VERSIONS_OF_BOARD_DOCUMENTS_FORGE,
  [TICKET_CODE_CHANGE_ENDPOINT, 1],
];

const CURRENT_ENDPOINT_LABELS = ENDPOINT_VERSIONS_OF_TICKET_CODE_CHANGE_FORGE.map(([endpoint, version]) => `endpoint ${endpoint} at v${version}`);

function endpointVersionsAt(endpoints: readonly string[], clientVersion: SystemVersion): (number | null)[] {
  return endpoints.map((endpoint) => CompatibilityRegistryUtil.endpointVersionAt(FORGE_COMPATIBILITY_REGISTRY, endpoint, clientVersion));
}

describe('forge\'s compatibility registry', () => {
  test('agrees with forge\'s versions: nothing is kept below the minimum supported, and no entry contradicts itself or another', () => {
    expect(CompatibilityRegistryUtil.inconsistenciesOf(FORGE_COMPATIBILITY_REGISTRY, FORGE_SYSTEM_VERSIONS)).toEqual([]);
  });

  test('forge 7.8 is current, and its minimum supported: it serves no old pipeline fact and takes no retired kind an earlier client sent', () => {
    expect(FORGE_SYSTEM_VERSIONS).toEqual({ current: RETIRED_FACTS_GONE_FORGE, minimumSupported: RETIRED_FACTS_GONE_FORGE });
  });

  test('holds endpoints only, each shipped and still needed, with no compatibility path', () => {
    expect(FORGE_COMPATIBILITY_REGISTRY.map(CompatibilityRegistryUtil.labelOf)).toEqual(CURRENT_ENDPOINT_LABELS);
    const isKeptEndpoint = (entry: ForgeCompatibilityEntry): boolean => entry.kind === 'endpoint' && entry.source === 'shipped' && entry.lastNeededBy === null;
    expect(FORGE_COMPATIBILITY_REGISTRY.filter((entry) => !isKeptEndpoint(entry))).toEqual([]);
  });

  test('a client built for 7.7 calls each endpoint at the listed version, a ticket\'s artifacts, the board documents and a ticket\'s code change included', () => {
    const currentEndpoints = ENDPOINT_VERSIONS_OF_TICKET_CODE_CHANGE_FORGE.map(([endpoint]) => endpoint);
    expect(endpointVersionsAt(currentEndpoints, FORGE_SYSTEM_VERSIONS.current))
      .toEqual(ENDPOINT_VERSIONS_OF_TICKET_CODE_CHANGE_FORGE.map(([, version]) => version));
  });

  test('a ticket\'s code change is dated 7.6, so a client built for 7.5 is served none of it', () => {
    const entry = FORGE_COMPATIBILITY_REGISTRY.find((candidate) => candidate.kind === 'endpoint' && candidate.endpoint === TICKET_CODE_CHANGE_ENDPOINT);
    expect(entry?.introducedIn).toEqual(TICKET_CODE_CHANGE_FORGE);
    expect(endpointVersionsAt([TICKET_CODE_CHANGE_ENDPOINT], BOARD_DOCUMENTS_FORGE)).toEqual([null]);
  });

  test('the board documents\' endpoints are dated 7.5, so a client built for 7.4 is served none of them', () => {
    const entries = FORGE_COMPATIBILITY_REGISTRY.filter((entry) => entry.kind === 'endpoint' && BOARD_DOCUMENTS_ENDPOINTS.includes(entry.endpoint));
    expect(entries.map((entry) => entry.introducedIn)).toEqual(BOARD_DOCUMENTS_ENDPOINTS.map(() => BOARD_DOCUMENTS_FORGE));
    expect(endpointVersionsAt(BOARD_DOCUMENTS_ENDPOINTS, GATE_STATISTICS_FORGE)).toEqual(BOARD_DOCUMENTS_ENDPOINTS.map(() => null));
  });

  test('a ticket\'s artifacts and the installed storages are dated 6.1, so a client built for 6.0 is served none of them', () => {
    const entries = FORGE_COMPATIBILITY_REGISTRY.filter((entry) => entry.kind === 'endpoint' && TICKET_ARTIFACTS_ENDPOINTS.includes(entry.endpoint));
    expect(entries.map((entry) => entry.introducedIn)).toEqual(TICKET_ARTIFACTS_ENDPOINTS.map(() => TICKET_ARTIFACTS_FORGE));
    expect(endpointVersionsAt(TICKET_ARTIFACTS_ENDPOINTS, SINGLE_PIPELINE_FORGE)).toEqual(TICKET_ARTIFACTS_ENDPOINTS.map(() => null));
  });

  test('hooks in the pipeline record add no endpoint, so a client built for 6.1 calls every endpoint at the version 6.2 serves', () => {
    const currentEndpoints = ENDPOINT_VERSIONS_OF_TICKET_ARTIFACTS_FORGE.map(([endpoint]) => endpoint);
    expect(endpointVersionsAt(currentEndpoints, TICKET_ARTIFACTS_FORGE)).toEqual(endpointVersionsAt(currentEndpoints, HOOKS_IN_THE_RECORD_FORGE));
  });

  test('a ticket\'s hook runs and the wait at a hook add no endpoint, so a client built for 6.2 calls every endpoint at the version 6.3 serves', () => {
    const currentEndpoints = ENDPOINT_VERSIONS_OF_TICKET_ARTIFACTS_FORGE.map(([endpoint]) => endpoint);
    expect(endpointVersionsAt(currentEndpoints, HOOKS_IN_THE_RECORD_FORGE)).toEqual(endpointVersionsAt(currentEndpoints, HOOK_RUNS_FORGE));
  });

  test('the approvals\' lists, a hook done by User and the files forge keeps add no endpoint, so a client built for 6.3 calls every endpoint at the version 6.4 serves', () => {
    const currentEndpoints = ENDPOINT_VERSIONS_OF_TICKET_ARTIFACTS_FORGE.map(([endpoint]) => endpoint);
    expect(endpointVersionsAt(currentEndpoints, HOOK_RUNS_FORGE)).toEqual(endpointVersionsAt(currentEndpoints, APPROVALS_IN_THE_RECORD_FORGE));
  });

  test('a ticket at an approval and its sign-off add no endpoint, so a client built for 7.0 calls every endpoint at the version 7.1 serves', () => {
    const currentEndpoints = ENDPOINT_VERSIONS_OF_TICKET_ARTIFACTS_FORGE.map(([endpoint]) => endpoint);
    expect(endpointVersionsAt(currentEndpoints, EDIT_SESSION_FORGE)).toEqual(endpointVersionsAt(currentEndpoints, APPROVAL_WAITS_FORGE));
  });

  test('the approval of the code, its commands and the moves by hand add no endpoint, so a client built for 7.1 calls every endpoint at 7.2\'s', () => {
    const currentEndpoints = ENDPOINT_VERSIONS_OF_TICKET_ARTIFACTS_FORGE.map(([endpoint]) => endpoint);
    expect(endpointVersionsAt(currentEndpoints, APPROVAL_WAITS_FORGE)).toEqual(endpointVersionsAt(currentEndpoints, CODE_APPROVAL_FORGE));
  });

  test('the steps\' and gate steps\' fields in the record and their edits add no endpoint, so a client built for 7.2 calls every endpoint at 7.3\'s', () => {
    const currentEndpoints = ENDPOINT_VERSIONS_OF_TICKET_ARTIFACTS_FORGE.map(([endpoint]) => endpoint);
    expect(endpointVersionsAt(currentEndpoints, CODE_APPROVAL_FORGE)).toEqual(endpointVersionsAt(currentEndpoints, STEPS_IN_THE_RECORD_FORGE));
  });

  test('the gates\' statistics, when the prepare steps run and a profile\'s gate id add no endpoint, so a client built for 7.3 calls every endpoint at 7.4\'s', () => {
    const currentEndpoints = ENDPOINT_VERSIONS_OF_TICKET_ARTIFACTS_FORGE.map(([endpoint]) => endpoint);
    expect(endpointVersionsAt(currentEndpoints, STEPS_IN_THE_RECORD_FORGE)).toEqual(endpointVersionsAt(currentEndpoints, GATE_STATISTICS_FORGE));
  });

  test('the setup\'s five steps, the monitor\'s pipeline and the agent beside a board document add no endpoint, so a client built for 7.6 calls every endpoint at 7.7\'s', () => {
    const currentEndpoints = ENDPOINT_VERSIONS_OF_TICKET_CODE_CHANGE_FORGE.map(([endpoint]) => endpoint);
    expect(endpointVersionsAt(currentEndpoints, TICKET_CODE_CHANGE_FORGE)).toEqual(endpointVersionsAt(currentEndpoints, SETUP_STEPS_FORGE));
  });

  test('the pipeline\'s versions and its draft are dated 6.0, so a client built for forge 5 is served none of them', () => {
    const entries = FORGE_COMPATIBILITY_REGISTRY.filter((entry) => entry.kind === 'endpoint' && PIPELINE_RECORD_ENDPOINTS.includes(entry.endpoint));
    expect(entries.map((entry) => entry.introducedIn)).toEqual(PIPELINE_RECORD_ENDPOINTS.map(() => SINGLE_PIPELINE_FORGE));
    expect(endpointVersionsAt(PIPELINE_RECORD_ENDPOINTS, LAST_FORGE_WITH_ENTITIES)).toEqual(PIPELINE_RECORD_ENDPOINTS.map(() => null));
  });

  test('a ticket\'s documents are served at no version: the edit session reads a ticket\'s artifacts', () => {
    expect(FORGE_COMPATIBILITY_REGISTRY.filter((entry) => entry.kind === 'endpoint' && entry.endpoint === TICKET_DOCUMENTS_ENDPOINT)).toEqual([]);
    expect(endpointVersionsAt([TICKET_DOCUMENTS_ENDPOINT], APPROVALS_IN_THE_RECORD_FORGE)).toEqual([null]);
  });

  test('the board is dated 6.0, so a client built for forge 5 is served no board', () => {
    const entry = FORGE_COMPATIBILITY_REGISTRY.find((candidate) => candidate.kind === 'endpoint' && candidate.endpoint === BOARD_ENDPOINT);
    expect(entry?.introducedIn).toEqual(SINGLE_PIPELINE_FORGE);
    expect(endpointVersionsAt([BOARD_ENDPOINT], LAST_FORGE_WITH_ENTITIES)).toEqual([null]);
  });

  test('the summary, the monitor, its stream and the board\'s event stream are dated 4.0, so a client built for forge 3 is served none of them', () => {
    const entries = FORGE_COMPATIBILITY_REGISTRY.filter((entry) => entry.kind === 'endpoint' && ENDPOINTS_RESTARTING_FORGE_CHANGED.includes(entry.endpoint));
    expect(entries.map((entry) => entry.introducedIn)).toEqual(ENDPOINTS_RESTARTING_FORGE_CHANGED.map(() => RESTARTING_FORGE));
    expect(endpointVersionsAt(ENDPOINTS_RESTARTING_FORGE_CHANGED, LAST_FORGE_BEFORE_RESTARTING)).toEqual(ENDPOINTS_RESTARTING_FORGE_CHANGED.map(() => null));
  });

  test('nothing is removable at the minimum 7.0, nor at a raise of the minimum to the next minor, which keeps every endpoint', () => {
    expect(CompatibilityRegistryUtil.removableAt(FORGE_COMPATIBILITY_REGISTRY, FORGE_SYSTEM_VERSIONS.minimumSupported)).toEqual([]);
    const afterNextMinor: VersionsDocument = { ...FORGE_SYSTEM_VERSIONS, current: NEXT_MINOR_FORGE };
    const report = CompatibilityRegistryUtil.raiseReportOf(FORGE_COMPATIBILITY_REGISTRY, afterNextMinor, NEXT_MINOR_FORGE);
    expect(report.removable).toEqual([]);
    expect(report.kept.map(CompatibilityRegistryUtil.labelOf)).toEqual(CURRENT_ENDPOINT_LABELS);
  });

  test('the guard names an entry kept for a client of forge 3, planted, until it is removed', () => {
    const keptForForgeThree: ForgeCompatibilityEntry = {
      kind:         'compatibility-path',
      name:         'an example path kept for a client of forge 3',
      introducedIn: { major: 1, minor: 0 },
      lastNeededBy: LAST_FORGE_BEFORE_RESTARTING,
      source:       'shipped',
    };
    expect(CompatibilityRegistryUtil.inconsistenciesOf([...FORGE_COMPATIBILITY_REGISTRY, keptForForgeThree], FORGE_SYSTEM_VERSIONS))
      .toEqual(['an example path kept for a client of forge 3 is last needed by 3.0, below the minimum supported 7.8: remove it and what it keeps']);
  });
});
