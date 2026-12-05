/**
 * The page sees the fleet only through this mapper: each internal fixture maps to exactly its page fixture, the version is stamped, a key
 * the contract does not name never reaches the page, an unreported value stays `null`, and a sentence that names a command reaches the page
 * in Gaia's words; an attention entry's monitor route reaches it as its board route.
 */
import { describe, expect, test } from 'bun:test';

import type { MonitorAttentionEntryDocument, MonitorSnapshotDocument } from 'forge-contracts/MonitorSnapshotDocument';

import { FLEET_AT_LIMIT }                                    from '../../../page/testing/fixtures/fleet-at-limit.ts';
import { FLEET_DEGRADED }                                    from '../../../page/testing/fixtures/fleet-degraded.ts';
import { FLEET_EMPTY }                                       from '../../../page/testing/fixtures/fleet-empty.ts';
import { FLEET_FIVE_FORGES }                                 from '../../../page/testing/fixtures/fleet-five-forges.ts';
import { FLEET_VERSIONS, FLEET_VERSIONS_STATING_NO_VERSION } from '../../../page/testing/fixtures/fleet-versions.ts';
import type { FleetSnapshot }                                from '../../shared/@types/FleetSnapshot.ts';
import { PAGE_CONTRACT_VERSIONS }                            from '../../shared/constants/PageContractVersions.ts';

import type { ForgeIdentity }                                                                   from '../forge-api/@types/ForgeDocumentReading.ts';
import { EXAMPLE_READ_STAMP, recordedDocumentOf, registryFactsOf }                              from '../forge-api/testing/ExampleForgeDocuments.ts';
import { ForgeReadingMapUtil }                                                                  from '../forge-api/utils/ForgeReadingMapUtil.ts';
import { FleetDocumentMapUtil }                                                                 from './FleetDocumentMapUtil.ts';
import { FLEET_SNAPSHOT_AT_LIMIT }                                                              from './testing/fleet-snapshot-at-limit.ts';
import { FLEET_SNAPSHOT_DEGRADED }                                                              from './testing/fleet-snapshot-degraded.ts';
import { FLEET_SNAPSHOT_EMPTY }                                                                 from './testing/fleet-snapshot-empty.ts';
import { FLEET_SNAPSHOT_FIVE_FORGES, FLEET_SNAPSHOT_FIVE_FORGES_READINGS, servingFleetForgeOf } from './testing/fleet-snapshot-five-forges.ts';
import { FLEET_SNAPSHOT_VERSIONS, FLEET_SNAPSHOT_VERSIONS_STATING_NO_VERSION }                  from './testing/fleet-snapshot-versions.ts';

describe('the fleet document mapper', () => {
  test('maps the five-forges model to the fleet-five-forges document', () => {
    expect(FleetDocumentMapUtil.fleetDocumentOf(FLEET_SNAPSHOT_FIVE_FORGES)).toStrictEqual(FLEET_FIVE_FORGES);
  });

  test('maps the at-limit, degraded and empty models to their documents', () => {
    expect(FleetDocumentMapUtil.fleetDocumentOf(FLEET_SNAPSHOT_AT_LIMIT)).toStrictEqual(FLEET_AT_LIMIT);
    expect(FleetDocumentMapUtil.fleetDocumentOf(FLEET_SNAPSHOT_DEGRADED)).toStrictEqual(FLEET_DEGRADED);
    expect(FleetDocumentMapUtil.fleetDocumentOf(FLEET_SNAPSHOT_EMPTY)).toStrictEqual(FLEET_EMPTY);
  });

  test('maps the Versions boards\' models, a forge at each verdict and one that states no version, to their documents', () => {
    expect(FleetDocumentMapUtil.fleetDocumentOf(FLEET_SNAPSHOT_VERSIONS)).toStrictEqual(FLEET_VERSIONS);
    expect(FleetDocumentMapUtil.fleetDocumentOf(FLEET_SNAPSHOT_VERSIONS_STATING_NO_VERSION)).toStrictEqual(FLEET_VERSIONS_STATING_NO_VERSION);
  });

  test('an attention entry\'s monitor target becomes its board route', async () => {
    const storefront = FLEET_SNAPSHOT_FIVE_FORGES_READINGS.exampleStorefront;
    const storefrontFacts = registryFactsOf(storefront);
    const [item] = storefront.attention;
    if (item === undefined) throw new Error('the five-forges snapshot shows Example Storefront with nothing waiting');
    const { boardRoute: _boardRoute, ...entryFields } = item;
    const monitorEntries: MonitorAttentionEntryDocument[] = [
      { ...entryFields, target: { subject: 'ticket', id: '001' } } as MonitorAttentionEntryDocument,
      { ...entryFields, key: 'decision:E2', target: { subject: 'decision', id: 'E2' } } as MonitorAttentionEntryDocument,
    ];
    const recordedSnapshot = await recordedDocumentOf('serving-every-contract', 'monitor', storefrontFacts.hephaestusUrl) as MonitorSnapshotDocument;
    const storefrontIdentity: ForgeIdentity = {
      trackerId:      storefront.trackerId,
      project:        storefront.project,
      codeVersion:    'example-code',
      installVersion: 42,
      processId:      storefrontFacts.hephaestusProcessId,
      contracts:      null,
    };
    const reading = ForgeReadingMapUtil.fullReadingOf({ ...recordedSnapshot, attention: monitorEntries }, storefrontFacts, storefrontIdentity, EXAMPLE_READ_STAMP);
    const fleetDocument = FleetDocumentMapUtil.fleetDocumentOf({ ...FLEET_SNAPSHOT_FIVE_FORGES, forges: [servingFleetForgeOf(reading)] });
    expect(fleetDocument.forges[0]?.attention.map(({ boardRoute }) => boardRoute)).toEqual([{ tab: 'tickets', item: 'ticket/001' }, { tab: 'questions', item: 'E2' }]);
  });

  test('stamps the fleet contract version it was built for', () => {
    expect(FleetDocumentMapUtil.fleetDocumentOf(FLEET_SNAPSHOT_EMPTY).fleetVersion).toBe(PAGE_CONTRACT_VERSIONS.gaiaFleetDocument);
    expect(PAGE_CONTRACT_VERSIONS.gaiaFleetDocument).toBe(12);
  });

  test('leaves out a key of the internal model that the contract does not name', () => {
    const forgeWithAnInternalKey = { ...FLEET_SNAPSHOT_FIVE_FORGES.forges[0], tokenPath: '/Users/alexexample/.forge-monitor/private/token' };
    const snapshotWithAnInternalKey = { ...FLEET_SNAPSHOT_FIVE_FORGES, forges: [forgeWithAnInternalKey], internalOnly: true } as FleetSnapshot;
    const document = FleetDocumentMapUtil.fleetDocumentOf(snapshotWithAnInternalKey);
    expect(Object.hasOwn(document, 'internalOnly')).toBe(false);
    expect(JSON.stringify(document)).not.toContain('tokenPath');
  });

  test('carries a forge\'s system versions and their verdict to the page as the watch read them', () => {
    const [storefront] = FLEET_SNAPSHOT_FIVE_FORGES.forges;
    if (storefront === undefined) throw new Error('The five-forges model holds no forge.');
    const versions = { verdict: 'ahead', current: { major: 1, minor: 3 }, minimumSupported: { major: 1, minor: 0 } } as const;
    const document = FleetDocumentMapUtil.fleetDocumentOf({ ...FLEET_SNAPSHOT_FIVE_FORGES, forges: [{ ...storefront, versions }] });
    expect(document.forges[0]?.versions).toEqual(versions);
  });

  test('carries a forge\'s pipeline as its monitor read it, a setup at its step of five and one with no setup, and none for a forge not read in full', () => {
    const [storefront] = FLEET_SNAPSHOT_FIVE_FORGES.forges;
    if (storefront === undefined) throw new Error('The five-forges model holds no forge.');
    const atResearch = { readingVerdict: 'absent', setup: { mode: 'setup', currentStep: 'research', stepCount: 5 } } as const;
    const unreadable = { readingVerdict: 'malformed', setup: null } as const;
    const forges = [{ ...storefront, pipeline: atResearch }, { ...storefront, pipeline: unreadable }, { ...storefront, pipeline: null }];
    const document = FleetDocumentMapUtil.fleetDocumentOf({ ...FLEET_SNAPSHOT_FIVE_FORGES, forges });
    expect(document.forges.map((forge) => forge.pipeline)).toEqual([atResearch, unreadable, null]);
  });

  test('carries a forge that serves no versions as older with neither version, and one read without its versions as none', () => {
    const [storefront] = FLEET_SNAPSHOT_FIVE_FORGES.forges;
    if (storefront === undefined) throw new Error('The five-forges model holds no forge.');
    const noVersionsServed = { verdict: 'older', current: null, minimumSupported: null } as const;
    const forges = [{ ...storefront, versions: noVersionsServed }, { ...storefront, versions: null }];
    const document = FleetDocumentMapUtil.fleetDocumentOf({ ...FLEET_SNAPSHOT_FIVE_FORGES, forges });
    expect(document.forges.map((forge) => forge.versions)).toEqual([noVersionsServed, null]);
  });

  test('keeps what a counts-only forge does not report as null, not zero', () => {
    const document  = FleetDocumentMapUtil.fleetDocumentOf(FLEET_SNAPSHOT_DEGRADED);
    const countsOnly = document.forges.find((forge) => forge.fidelity === 'counts-only');
    expect(countsOnly?.concurrency).toBeNull();
    expect(countsOnly?.today).toBeNull();
    expect(countsOnly?.attentionCount).toBe(1);
    expect(countsOnly?.agents[0]?.calls).toBeNull();
    expect(countsOnly?.agents[0]?.callBudget).toBeNull();
    expect(countsOnly?.agents[0]?.quiet).toBeNull();
  });

  test('words a notice or a warning whose sentence names a command in Gaia\'s words, and passes the others through', () => {
    const [storefront] = FLEET_SNAPSHOT_FIVE_FORGES.forges;
    if (storefront === undefined) throw new Error('The five-forges model holds no forge.');
    const talosNotice = { kind: 'talos-endpoint-does-not-fit', text: 'job J1 is not launched: this platform cannot bind the Talos endpoint' };
    const forge = {
      ...storefront,
      notices:  [{ kind: 'new-code', text: 'new code: run `forge update`' }, talosNotice],
      warnings: [{ kind: 'forge-warning', text: 'The restart failed: run `forge restart`.' }],
    };
    const [document] = FleetDocumentMapUtil.fleetDocumentOf({ ...FLEET_SNAPSHOT_FIVE_FORGES, forges: [forge] }).forges;
    expect(document?.notices).toEqual([{ kind: 'new-code', text: 'New code is on disk. Hephaestus runs the code it started with until it restarts.' }, talosNotice]);
    expect(document?.warnings).toEqual([{ kind: 'forge-warning', text: 'This forge reports a warning that Gaia does not word yet.' }]);
  });

  test('words an Assistant that cannot come up in Gaia\'s words, and passes a failed restart that names no command through with its kind', () => {
    const [storefront] = FLEET_SNAPSHOT_FIVE_FORGES.forges;
    if (storefront === undefined) throw new Error('The five-forges model holds no forge.');
    const restartFailed = { kind: 'restart-failed', text: 'the restart to code example-code failed at preflight: Example error; this Hephaestus keeps driving' };
    const forge = {
      ...storefront,
      notices:  [{ kind: 'assistant-down', text: 'no Assistant can come up: open incidents take their defaults' }],
      warnings: [restartFailed],
    };
    const [document] = FleetDocumentMapUtil.fleetDocumentOf({ ...FLEET_SNAPSHOT_FIVE_FORGES, forges: [forge] }).forges;
    expect(document?.notices).toEqual([{ kind: 'assistant-down', text: 'This forge\'s Assistant cannot come up, so its open incidents take their defaults.' }]);
    expect(document?.warnings).toEqual([restartFailed]);
  });

  test('carries the current usage window and its reset beside the limit hit', () => {
    const [storefront] = FLEET_SNAPSHOT_FIVE_FORGES.forges;
    expect(FleetDocumentMapUtil.fleetDocumentOf(FLEET_SNAPSHOT_FIVE_FORGES).forges[0]?.usage).toEqual(storefront?.usage);
    expect(storefront?.usage?.currentWindowResetsAt).toBe('2026-11-12T16:00:00.000Z');
  });

  test('words an activity entry that names a command in Gaia\'s words', () => {
    const [storefront] = FLEET_SNAPSHOT_FIVE_FORGES.forges;
    if (storefront === undefined) throw new Error('The five-forges model holds no forge.');
    const entryOf = (text: string) => ({
      logPosition: 461, at: '2026-11-12T13:19:00.000Z', category: 'forge', text, boardRoute: null,
    } as const);
    const forge = { ...storefront, activity: [entryOf('The restart failed: run `forge restart`.')] };
    const document = FleetDocumentMapUtil.fleetDocumentOf({
      ...FLEET_SNAPSHOT_FIVE_FORGES,
      forges:   [forge],
      activity: [{ ...entryOf('An agent ended after `forge stop`'), trackerId: storefront.trackerId }],
    });
    expect(document.activity.map((entry) => entry.text)).toEqual(['This forge logged an entry that Gaia does not word yet.']);
    expect(document.forges[0]?.activity.map((entry) => entry.text)).toEqual(['This forge logged an entry that Gaia does not word yet.']);
  });

  test('shares no array or object with the snapshot it was built from', () => {
    const document = FleetDocumentMapUtil.fleetDocumentOf(FLEET_SNAPSHOT_FIVE_FORGES);
    expect(document.forges[0]?.attention[0]?.ticketIds).not.toBe(FLEET_SNAPSHOT_FIVE_FORGES.forges[0]?.attention[0]?.ticketIds);
    expect(document.forges[0]?.contracts).not.toBe(FLEET_SNAPSHOT_FIVE_FORGES.forges[0]?.contracts);
    expect(document.settings.notifications.kinds).not.toBe(FLEET_SNAPSHOT_FIVE_FORGES.settings.notifications.kinds);
    expect(document.figures.incompleteFor).not.toBe(FLEET_SNAPSHOT_FIVE_FORGES.figures.incompleteFor);
  });
});
