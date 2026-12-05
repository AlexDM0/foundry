/**
 * The comparison of a frozen route against an observed one, by a planted case per claim: a lost, added or changed git call, point, status
 * or record fails; an added record or field passes; an amendment applies, a variant is renamed, a stale one fails, and a base changed after
 * it was taken fails.
 */
import { describe, expect, test } from 'bun:test';

import {
  appliedFrozenRouteOf,
  type FrozenRouteAmendment,
  type FrozenRoutePoint,
  type FrozenRouteRecord,
  type FrozenRouteTableFile,
  type ObservedRoutePoint,
  frozenRouteDigestOf,
  frozenRouteFailuresOf,
  gitCallTextOf
} from './FrozenRouteTable.ts';

const VARIANT = 'one ticket';
const STATUS_READ = '<repository> git rev-parse --verify --quiet HEAD^{tree} [hooks-off]';
const MERGE_PREDICTION = '<repository> git merge-tree --write-tree master ticket-001 [hooks-off]';
const JOB_LAUNCHED: FrozenRouteRecord = { kind: 'job-launched', fieldNames: ['kind', 'role', 'ticketIds'], closedValues: { kind: 'build', role: 'builder' } };
const MERGE_ACCEPTED: FrozenRouteRecord = { kind: 'merge-acceptance-set', fieldNames: ['state'], closedValues: { state: 'accepted' } };

const FROZEN_POINTS: readonly FrozenRoutePoint[] = [
  { status: 'committed', gitCalls: [], records: [{ kind: 'ticket-committed', fieldNames: [], closedValues: {} }] },
  { status: 'in-progress', gitCalls: [STATUS_READ], records: [JOB_LAUNCHED] },
  { status: 'in-review', gitCalls: [MERGE_PREDICTION, STATUS_READ], records: [MERGE_ACCEPTED] },
];

function withPoint(index: number, change: Partial<FrozenRoutePoint>): FrozenRoutePoint[] {
  return FROZEN_POINTS.map((point, pointIndex) => (pointIndex === index ? { ...point, ...change } : point));
}

function exampleFieldsOf(fieldNames: readonly string[]): Record<string, unknown> {
  return Object.fromEntries(fieldNames.map((name) => [name, 'example value']));
}

/** The points as observed: each record with every field, its closed values as frozen and the others an example value. */
function observedOf(points: readonly FrozenRoutePoint[]): ObservedRoutePoint[] {
  return points.map((point) => ({
    ...point,
    records: point.records.map((record) => ({ kind: record.kind, fields: { ...exampleFieldsOf(record.fieldNames), ...record.closedValues } })),
  }));
}

function tableOf(amendments: readonly FrozenRouteAmendment[]): FrozenRouteTableFile {
  const base = { [VARIANT]: FROZEN_POINTS };
  return {
    takenAt: 'abc1234', baseOfTheRun: 'feb77846d', retake: 'Example retake.', leftOut: [], baseDigest: frozenRouteDigestOf(base), base, amendments
  };
}

const EXAMPLE_AMENDMENT = {
  package: '2.C', decision: '[75]', reason: 'Example reason.', variants: [VARIANT], point: { number: 2, status: 'in-progress' }
} as const;

describe('an observed route against the frozen one', () => {
  test('holds when the observed points equal the frozen ones', () => {
    expect(frozenRouteFailuresOf(VARIANT, FROZEN_POINTS, observedOf(FROZEN_POINTS))).toEqual([]);
  });

  test('fails on a lost git call, naming the variant, the point and the call', () => {
    expect(frozenRouteFailuresOf(VARIANT, FROZEN_POINTS, observedOf(withPoint(2, { gitCalls: [STATUS_READ] }))))
      .toEqual([`one ticket: point 3 (in-review): git call lost: ${MERGE_PREDICTION}`]);
  });

  test('fails on an added git call', () => {
    const added = '<repository> git update-ref refs/heads/master [hooks-off]';
    expect(frozenRouteFailuresOf(VARIANT, FROZEN_POINTS, observedOf(withPoint(1, { gitCalls: [STATUS_READ, added] }))))
      .toEqual([`one ticket: point 2 (in-progress): git call added: ${added}`]);
  });

  test('fails on a changed git call as one lost and one added', () => {
    const changed = '<repository> git rev-parse --verify HEAD^{tree} [hooks-off]';
    expect(frozenRouteFailuresOf(VARIANT, FROZEN_POINTS, observedOf(withPoint(1, { gitCalls: [changed] })))).toEqual([
      `one ticket: point 2 (in-progress): git call lost: ${STATUS_READ}`,
      `one ticket: point 2 (in-progress): git call added: ${changed}`,
    ]);
  });

  test('fails on a lost point and on an added point, counting both', () => {
    expect(frozenRouteFailuresOf(VARIANT, FROZEN_POINTS, observedOf(FROZEN_POINTS.slice(0, 2)))).toEqual(['one ticket: 3 points frozen, 2 observed']);
    const extraPoint = { status: 'delivered', gitCalls: [], records: [] };
    expect(frozenRouteFailuresOf(VARIANT, FROZEN_POINTS, observedOf([...FROZEN_POINTS, extraPoint]))).toEqual(['one ticket: 3 points frozen, 4 observed']);
  });

  test('fails on a renamed status', () => {
    expect(frozenRouteFailuresOf(VARIANT, FROZEN_POINTS, observedOf(withPoint(2, { status: 'reviewed' })))).toEqual(['one ticket: point 3 was "in-review", now "reviewed"']);
  });

  test('fails on a lost record', () => {
    expect(frozenRouteFailuresOf(VARIANT, FROZEN_POINTS, observedOf(withPoint(2, { records: [] }))))
      .toEqual(['one ticket: point 3 (in-review): record lost or changed: merge-acceptance-set {state: accepted}']);
  });

  test('fails on a record whose kind changed', () => {
    const renamedKind = { ...MERGE_ACCEPTED, kind: 'merge-signed-off' };
    expect(frozenRouteFailuresOf(VARIANT, FROZEN_POINTS, observedOf(withPoint(2, { records: [renamedKind] }))))
      .toEqual(['one ticket: point 3 (in-review): record lost or changed: merge-acceptance-set {state: accepted}']);
  });

  test('fails on a lost field and on a renamed field, naming the field', () => {
    const lostField = { ...JOB_LAUNCHED, fieldNames: ['role', 'ticketIds'], closedValues: { role: 'builder' } };
    expect(frozenRouteFailuresOf(VARIANT, FROZEN_POINTS, observedOf(withPoint(1, { records: [lostField] }))))
      .toEqual(['one ticket: point 2 (in-progress): record lost or changed: job-launched lacks the field kind']);
    const renamedField = { ...JOB_LAUNCHED, fieldNames: ['jobKind', 'role', 'ticketIds'], closedValues: { jobKind: 'build', role: 'builder' } };
    expect(frozenRouteFailuresOf(VARIANT, FROZEN_POINTS, observedOf(withPoint(1, { records: [renamedField] }))))
      .toEqual(['one ticket: point 2 (in-progress): record lost or changed: job-launched lacks the field kind']);
  });

  test('fails on a changed closed value', () => {
    const cleared = { ...MERGE_ACCEPTED, closedValues: { state: 'cleared' } };
    expect(frozenRouteFailuresOf(VARIANT, FROZEN_POINTS, observedOf(withPoint(2, { records: [cleared] }))))
      .toEqual(['one ticket: point 3 (in-review): record lost or changed: merge-acceptance-set {state: accepted}']);
  });

  test('fails on a record that moved to another point', () => {
    const moved = withPoint(2, { records: [] }).map((point, index) => (index === 1 ? { ...point, records: [...point.records, MERGE_ACCEPTED] } : point));
    expect(frozenRouteFailuresOf(VARIANT, FROZEN_POINTS, observedOf(moved)))
      .toEqual(['one ticket: point 3 (in-review): record lost or changed: merge-acceptance-set {state: accepted}']);
  });

  test('passes an added record, before, between or after the frozen ones', () => {
    const note = { kind: 'note', fieldNames: ['text'], closedValues: {} };
    expect(frozenRouteFailuresOf(VARIANT, FROZEN_POINTS, observedOf(withPoint(1, { records: [note, JOB_LAUNCHED, note] })))).toEqual([]);
  });

  test('passes an added field and an added closed value', () => {
    const widened = { ...JOB_LAUNCHED, fieldNames: [...JOB_LAUNCHED.fieldNames, 'pipelineVersion', 'step'], closedValues: { ...JOB_LAUNCHED.closedValues, step: 'build' } };
    expect(frozenRouteFailuresOf(VARIANT, FROZEN_POINTS, observedOf(withPoint(1, { records: [widened] })))).toEqual([]);
  });
});

describe('the table with its amendments', () => {
  test('applies an amendment that changes a git call, so the changed call holds and the old one fails', () => {
    const changed = '<repository> git rev-parse --verify --quiet ticket-001^{tree} [hooks-off]';
    const amended = appliedFrozenRouteOf(tableOf([{
      ...EXAMPLE_AMENDMENT, entry: 'git call', before: STATUS_READ, after: changed
    }]), 'Example.json');
    expect(amended.failures).toEqual([]);
    const frozenPoints = amended.variants[VARIANT] ?? [];
    expect(frozenRouteFailuresOf(VARIANT, frozenPoints, observedOf(withPoint(1, { gitCalls: [changed] })))).toEqual([]);
    expect(frozenRouteFailuresOf(VARIANT, frozenPoints, observedOf(FROZEN_POINTS))).toEqual([
      `one ticket: point 2 (in-progress): git call lost: ${changed}`,
      `one ticket: point 2 (in-progress): git call added: ${STATUS_READ}`,
    ]);
  });

  test('applies amendments of a record, a status and a whole point in order', () => {
    const relabelled = { ...JOB_LAUNCHED, closedValues: { kind: 'build', role: 'builder', step: 'build' } };
    const addedPoint = { status: 'delivered', gitCalls: [], records: [] };
    const amended = appliedFrozenRouteOf(tableOf([
      {
        ...EXAMPLE_AMENDMENT, entry: 'record', before: JOB_LAUNCHED, after: relabelled
      },
      {
        ...EXAMPLE_AMENDMENT, point: { number: 3, status: 'in-review' }, entry: 'status', before: 'in-review', after: 'reviewed'
      },
      {
        ...EXAMPLE_AMENDMENT, point: { number: 4, status: 'delivered' }, entry: 'point', after: addedPoint
      },
    ]), 'Example.json');
    expect(amended.failures).toEqual([]);
    expect(amended.variants[VARIANT]?.map((point) => point.status)).toEqual(['committed', 'in-progress', 'reviewed', 'delivered']);
    expect(amended.variants[VARIANT]?.[1]?.records).toEqual([relabelled]);
  });

  test('fails a stale amendment whose before is not where it says, naming it', () => {
    const stale = {
      ...EXAMPLE_AMENDMENT, entry: 'git call', before: MERGE_PREDICTION, after: STATUS_READ
    } as const;
    expect(appliedFrozenRouteOf(tableOf([stale]), 'Example.json').failures)
      .toEqual([`amendment 1 (2.C, [75]) no longer applies: one ticket, point 2 (in-progress) holds no git call ${MERGE_PREDICTION}`]);
  });

  test('fails an amendment of a variant the table does not hold', () => {
    const elsewhere = {
      ...EXAMPLE_AMENDMENT, variants: ['no such variant'], entry: 'status', before: 'in-progress', after: 'reviewed'
    } as const;
    expect(appliedFrozenRouteOf(tableOf([elsewhere]), 'Example.json').failures)
      .toEqual(['amendment 1 (2.C, [75]) no longer applies: no such variant, point 2 (in-progress) is no variant of the table']);
  });

  test('fails a point amendment at a number below one', () => {
    const misplaced = {
      ...EXAMPLE_AMENDMENT, point: { number: 0, status: 'delivered' }, entry: 'point', after: { status: 'delivered', gitCalls: [], records: [] }
    } as const;
    expect(appliedFrozenRouteOf(tableOf([misplaced]), 'Example.json').failures)
      .toEqual(['amendment 1 (2.C, [75]) no longer applies: one ticket, point 0 (delivered) has no place for a point 0']);
  });

  test('renames a variant, so the amendments after it name it by its new name and the old name is no variant', () => {
    const renaming = {
      package: '9.N', decision: '[129]', reason: 'Example reason.', entry: 'variant name', before: VARIANT, after: 'one ticket, renamed'
    } as const;
    const amended = appliedFrozenRouteOf(tableOf([
      renaming,
      {
        ...EXAMPLE_AMENDMENT, variants: ['one ticket, renamed'], point: { number: 3, status: 'in-review' }, entry: 'status', before: 'in-review', after: 'reviewed'
      },
    ]), 'Example.json');
    expect(amended.failures).toEqual([]);
    expect(Object.keys(amended.variants)).toEqual(['one ticket, renamed']);
    expect(amended.variants['one ticket, renamed']?.map((point) => point.status)).toEqual(['committed', 'in-progress', 'reviewed']);
  });

  test('fails a renaming of a variant the table does not hold, and one onto a name it holds', () => {
    const renamingOf = (before: string, after: string): FrozenRouteAmendment => ({
      package: '9.N', decision: '[129]', reason: 'Example reason.', entry: 'variant name', before, after
    });
    expect(appliedFrozenRouteOf(tableOf([renamingOf('no such variant', 'example')]), 'Example.json').failures)
      .toEqual(['amendment 1 (9.N, [129]) no longer applies: no such variant is no variant of the table']);
    expect(appliedFrozenRouteOf(tableOf([renamingOf(VARIANT, VARIANT)]), 'Example.json').failures)
      .toEqual(['amendment 1 (9.N, [129]) no longer applies: one ticket is a variant of the table already']);
  });

  test('fails a base changed after it was taken', () => {
    const table = tableOf([]);
    const changedBase = { ...table, base: { [VARIANT]: withPoint(0, { status: 'draft' }) } };
    expect(appliedFrozenRouteOf(changedBase, 'Example.json').failures)
      .toEqual([`the base of Example.json changed: it is taken once, at abc1234; add an amendment instead (its digest is now ${frozenRouteDigestOf(changedBase.base)})`]);
  });
});

describe('a git call as one line', () => {
  test('quotes an argument that is not plain, and names the standard input and the ceiling when set', () => {
    const call = {
      folder: '<repository>', gitArguments: ['commit', '-m', 'Review round 1'], hookPolicy: 'hooks-off', standardInput: 'a\n', ceiling: '<scratch root>'
    };
    expect(gitCallTextOf(call)).toBe('<repository> git commit -m "Review round 1" [hooks-off] <<< "a\\n" (ceiling <scratch root>)');
  });
});
