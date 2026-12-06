/**
 * The frozen route of a board with the plan off and no hook: per variant, its points, each a status with its distinct git calls and records.
 * The base is taken once and amended in order, a variant renamed among them; a lost, added or changed call, point, status or record fails, an
 * added record or field passes.
 */
import { createHash } from 'node:crypto';

import type { LoggedGitCall } from './GitCallLog.ts';

/** A logged record as the table holds it: its kind, the names of its fields as logged, and the values of its closed fields. */
export interface FrozenRouteRecord {
  readonly kind:         string;
  readonly fieldNames:   readonly string[];
  readonly closedValues: Readonly<Record<string, unknown>>;
}

export interface FrozenRoutePoint {
  readonly status:   string;
  /** Each distinct git call of the point, as `gitCallTextOf` writes it, in the order of its text. */
  readonly gitCalls: readonly string[];
  readonly records:  readonly FrozenRouteRecord[];
}

/** A logged record as observed now: its kind and every field with its value, whatever shape the schema gives the field today. */
export interface ObservedRouteRecord {
  readonly kind:   string;
  readonly fields: Readonly<Record<string, unknown>>;
}

export interface ObservedRoutePoint {
  readonly status:   string;
  readonly gitCalls: readonly string[];
  readonly records:  readonly ObservedRouteRecord[];
}

export type FrozenRouteVariants = Readonly<Record<string, readonly FrozenRoutePoint[]>>;

export type FrozenRoutePointAmendmentEntry = 'git call' | 'record' | 'status' | 'point';

/** A later package's change to what the table holds, by a decision; `before` absent adds the entry, `after` absent removes it. */
export interface FrozenRoutePointAmendment {
  readonly package:  string;
  readonly decision: string;
  readonly reason:   string;
  readonly variants: readonly string[];
  readonly point:    { readonly number: number; readonly status: string };
  readonly entry:    FrozenRoutePointAmendmentEntry;
  readonly before?:  unknown;
  readonly after?:   unknown;
}

/** A variant named anew where a decision retired the move it was named for; its points stay as the amendments before left them. */
export interface FrozenRouteVariantRenaming {
  readonly package:  string;
  readonly decision: string;
  readonly reason:   string;
  readonly entry:    'variant name';
  readonly before:   string;
  readonly after:    string;
}

export type FrozenRouteAmendment = FrozenRoutePointAmendment | FrozenRouteVariantRenaming;

export interface FrozenRouteLeftOut {
  readonly move:     string;
  readonly how:      'notDriven' | 'notHeld' | 'notFrozen';
  readonly decision: string;
  readonly harness?: string;
}

export interface FrozenRouteTableFile {
  readonly takenAt:      string;
  readonly baseOfTheRun: string;
  readonly retake:       string;
  readonly leftOut:      readonly FrozenRouteLeftOut[];
  readonly baseDigest:   string;
  readonly base:         FrozenRouteVariants;
  readonly amendments:   readonly FrozenRouteAmendment[];
}

export interface AppliedFrozenRoute {
  readonly variants: FrozenRouteVariants;
  readonly failures: readonly string[];
}

const PLAIN_ARGUMENT_PATTERN = /^[\w@%+=:,./<>^{}~-]+$/;

/** One git call as one line: the folder, the arguments (quoted when not plain), the hook policy, and the standard input and ceiling when set. */
export function gitCallTextOf(call: LoggedGitCall): string {
  const gitArguments = call.gitArguments.map((argument) => (PLAIN_ARGUMENT_PATTERN.test(argument) ? argument : JSON.stringify(argument))).join(' ');
  const standardInput = call.standardInput === null ? '' : ` <<< ${JSON.stringify(call.standardInput)}`;
  const ceiling = call.ceiling === null ? '' : ` (ceiling ${call.ceiling})`;
  return `${call.folder} git ${gitArguments} [${call.hookPolicy}]${standardInput}${ceiling}`;
}

function canonicalJsonOf(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJsonOf).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([key, entryValue]) => `${JSON.stringify(key)}:${canonicalJsonOf(entryValue)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

/** The sha-256 of the base's canonical JSON, so a base edited by hand after it was taken is found. */
export function frozenRouteDigestOf(base: FrozenRouteVariants): string {
  return createHash('sha256').update(canonicalJsonOf(base)).digest('hex');
}

function sameValue(first: unknown, second: unknown): boolean {
  return canonicalJsonOf(first) === canonicalJsonOf(second);
}

function closedValuesText(record: FrozenRouteRecord): string {
  const values = Object.entries(record.closedValues).map(([name, value]) => `${name}: ${typeof value === 'string' ? value : JSON.stringify(value)}`);
  return values.length === 0 ? record.kind : `${record.kind} {${values.join(', ')}}`;
}

function amendedPoint(point: FrozenRoutePoint, amendment: FrozenRoutePointAmendment): FrozenRoutePoint | string {
  const { before, after } = amendment;
  if (amendment.entry === 'git call') {
    if (before !== undefined && !point.gitCalls.includes(String(before))) return `holds no git call ${String(before)}`;
    const kept = point.gitCalls.filter((call) => before === undefined || call !== String(before));
    const gitCalls = after === undefined ? kept : [...kept, String(after)].sort((a, b) => a.localeCompare(b));
    return { ...point, gitCalls };
  }
  if (amendment.entry === 'record') {
    const index = before === undefined ? point.records.length : point.records.findIndex((record) => sameValue(record, before));
    if (index < 0) return `holds no record ${closedValuesText(before as FrozenRouteRecord)}`;
    const records = [...point.records];
    records.splice(index, before === undefined ? 0 : 1, ...(after === undefined ? [] : [after as FrozenRouteRecord]));
    return { ...point, records };
  }
  if (point.status !== String(before)) return `holds the status "${point.status}", not "${String(before)}"`;
  return { ...point, status: String(after) };
}

function amendedVariant(points: readonly FrozenRoutePoint[], amendment: FrozenRoutePointAmendment): readonly FrozenRoutePoint[] | string {
  const index = amendment.point.number - 1;
  if (!Number.isInteger(index) || index < 0) return `has no place for a point ${amendment.point.number}`;
  const point = points[index];
  if (amendment.entry === 'point') {
    if (amendment.before === undefined) {
      if (index > points.length) return `has no place for a point ${amendment.point.number}`;
      return [...points.slice(0, index), amendment.after as FrozenRoutePoint, ...points.slice(index)];
    }
    if (point === undefined || !sameValue(point, amendment.before)) return 'holds another point there';
    return [...points.slice(0, index), ...(amendment.after === undefined ? [] : [amendment.after as FrozenRoutePoint]), ...points.slice(index + 1)];
  }
  if (point === undefined || point.status !== amendment.point.status) return 'holds no such point';
  const amended = amendedPoint(point, amendment);
  if (typeof amended === 'string') return amended;
  return [...points.slice(0, index), amended, ...points.slice(index + 1)];
}

function renamingFailureOf(variants: FrozenRouteVariants, renaming: FrozenRouteVariantRenaming): string | null {
  if (!Object.hasOwn(variants, renaming.before)) return `${renaming.before} is no variant of the table`;
  if (Object.hasOwn(variants, renaming.after)) return `${renaming.after} is a variant of the table already`;
  return null;
}

/** The base with every amendment applied in order, and a failure for a changed base and for each amendment that no longer applies. */
export function appliedFrozenRouteOf(table: FrozenRouteTableFile, tableName: string): AppliedFrozenRoute {
  const failures: string[] = [];
  if (frozenRouteDigestOf(table.base) !== table.baseDigest) {
    failures.push(`the base of ${tableName} changed: it is taken once, at ${table.takenAt}; add an amendment instead (its digest is now ${frozenRouteDigestOf(table.base)})`);
  }
  const variants: Record<string, readonly FrozenRoutePoint[]> = { ...table.base };
  table.amendments.forEach((amendment, index) => {
    if (amendment.entry === 'variant name') {
      const renamingFailure = renamingFailureOf(variants, amendment);
      if (renamingFailure !== null) {
        failures.push(`amendment ${index + 1} (${amendment.package}, ${amendment.decision}) no longer applies: ${renamingFailure}`);
        return;
      }
      variants[amendment.after] = variants[amendment.before] ?? [];
      delete variants[amendment.before];
      return;
    }
    for (const variant of amendment.variants) {
      const points = Object.hasOwn(variants, variant) ? variants[variant] ?? [] : null;
      const where = `${variant}, point ${amendment.point.number} (${amendment.point.status})`;
      const amended = points === null ? 'is no variant of the table' : amendedVariant(points, amendment);
      if (typeof amended === 'string') {
        failures.push(`amendment ${index + 1} (${amendment.package}, ${amendment.decision}) no longer applies: ${where} ${amended}`);
      } else {
        variants[variant] = amended;
      }
    }
  });
  return { variants, failures };
}

function recordMatches(observed: ObservedRouteRecord, frozen: FrozenRouteRecord): boolean {
  return observed.kind === frozen.kind
    && frozen.fieldNames.every((name) => Object.hasOwn(observed.fields, name))
    && Object.entries(frozen.closedValues).every(([name, value]) => Object.hasOwn(observed.fields, name) && sameValue(observed.fields[name], value));
}

/** Each frozen record found in the observed ones in order; an observed record the table lacks is an added one and passes. */
function recordFailuresOf(frozenRecords: readonly FrozenRouteRecord[], observedRecords: readonly ObservedRouteRecord[]): string[] {
  const failures: string[] = [];
  let cursor = 0;
  for (const frozen of frozenRecords) {
    const foundAt = observedRecords.findIndex((observed, index) => index >= cursor && recordMatches(observed, frozen));
    if (foundAt >= 0) {
      cursor = foundAt + 1;
      continue;
    }
    const sameKind = observedRecords.find((observed, index) => index >= cursor && observed.kind === frozen.kind);
    const lostField = sameKind === undefined ? undefined : frozen.fieldNames.find((name) => !Object.hasOwn(sameKind.fields, name));
    failures.push(lostField === undefined ? `record lost or changed: ${closedValuesText(frozen)}` : `record lost or changed: ${frozen.kind} lacks the field ${lostField}`);
  }
  return failures;
}

/** Every way the observed points of `variant` differ from the frozen ones that the table forbids; empty when they hold. */
export function frozenRouteFailuresOf(variant: string, frozenPoints: readonly FrozenRoutePoint[], observedPoints: readonly ObservedRoutePoint[]): string[] {
  const failures: string[] = [];
  if (frozenPoints.length !== observedPoints.length) failures.push(`${variant}: ${frozenPoints.length} points frozen, ${observedPoints.length} observed`);
  frozenPoints.forEach((frozen, index) => {
    const observed = observedPoints[index];
    if (observed !== undefined && observed.status !== frozen.status) failures.push(`${variant}: point ${index + 1} was "${frozen.status}", now "${observed.status}"`);
  });
  if (failures.length > 0) return failures;
  frozenPoints.forEach((frozen, index) => {
    const observed = observedPoints[index];
    if (observed === undefined) return;
    const where = `${variant}: point ${index + 1} (${frozen.status})`;
    for (const call of frozen.gitCalls.filter((frozenCall) => !observed.gitCalls.includes(frozenCall))) failures.push(`${where}: git call lost: ${call}`);
    for (const call of observed.gitCalls.filter((observedCall) => !frozen.gitCalls.includes(observedCall))) failures.push(`${where}: git call added: ${call}`);
    for (const failure of recordFailuresOf(frozen.records, observed.records)) failures.push(`${where}: ${failure}`);
  });
  return failures;
}
