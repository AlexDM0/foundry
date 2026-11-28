/**
 * The level a pipeline screen shows in monorepo mode or beside a proto-track, pure, held in the route ahead of the screen's own item so
 * every screen opens at the level the owner was on. An entity or a track takes two segments because a key may be any word, `forge` too.
 */
import type { BoardDraftEditDocument }  from '../../../../@types/board/BoardPipelineDocuments.ts';
import type { BoardRoute }              from '../../../../shared/BoardRouter.ts';
import { TRACK_PIPELINE_LEVEL_SEGMENT } from '../../../shared/routing/BoardRouteLinks.ts';

/** The forge's own level: its kind is a value of the route and of this union, never the program's name. */
export interface ForgeLevel {
  readonly kind: 'forge';
}

/** A proto-track's own gate set; a level only on a forge without entities. */
export interface TrackLevel {
  readonly kind: 'track';
  readonly key:  string;
}

export type PipelineLevel = ForgeLevel | { readonly kind: 'entity'; readonly key: string } | TrackLevel;

/** A route item read as its level and the screen's own item under it; `level` is `null` on a single-mode route. */
export interface LeveledItem {
  readonly level: PipelineLevel | null;
  readonly item:  string | null;
}

export const FORGE_LEVEL: PipelineLevel = Object.freeze({ kind: 'forge' });

const FORGE_SEGMENT = 'forge';

const ENTITY_SEGMENT = 'entity';

const ENTITY_FIELD_PREFIX = 'entity:';

export const TRACK_FIELD_PREFIX = 'track:';

/** The word the rail, the breadcrumb and the chat's head name the forge level by. */
const FORGE_LEVEL_NAME = 'Forge';

function isForgeLevel(level: PipelineLevel): level is ForgeLevel {
  return level.kind === 'forge';
}

function entityLevelOf(key: string): PipelineLevel {
  return { kind: 'entity', key };
}

function trackLevelOf(key: string): TrackLevel {
  return { kind: 'track', key };
}

function itemOfSegments(segments: readonly string[]): string | null {
  return segments.length === 0 ? null : segments.join('/');
}

function leveledItemOf(item: string | null): LeveledItem {
  if (item === null) return { level: null, item: null };
  const [first, second, ...rest] = item.split('/');
  if (first === FORGE_SEGMENT) return { level: FORGE_LEVEL, item: itemOfSegments(second === undefined ? [] : [second, ...rest]) };
  if (first === ENTITY_SEGMENT && second !== undefined && second !== '') return { level: entityLevelOf(second), item: itemOfSegments(rest) };
  if (first === TRACK_PIPELINE_LEVEL_SEGMENT && second !== undefined && second !== '') return { level: trackLevelOf(second), item: itemOfSegments(rest) };
  return { level: null, item };
}

/** The screen's own item under the route's level, as single mode would route it. */
function itemWithinLevelOf(item: string | null): string | null {
  return leveledItemOf(item).item;
}

function levelItemOf(level: PipelineLevel): string {
  switch (level.kind) {
    case 'forge':
      return FORGE_SEGMENT;
    case 'entity':
      return `${ENTITY_SEGMENT}/${level.key}`;
    default:
      return `${TRACK_PIPELINE_LEVEL_SEGMENT}/${level.key}`;
  }
}

function itemAtLevel(level: PipelineLevel, item: string | null): string {
  const levelItem = levelItemOf(level);
  return item === null ? levelItem : `${levelItem}/${item}`;
}

function routeAtLevel(level: PipelineLevel, item: string | null): BoardRoute {
  return { tab: 'pipeline', item: itemAtLevel(level, item) };
}

/** The same screen at another level: a rail row and a breadcrumb keep the screen and change only the level. */
function routeMovedTo(route: BoardRoute, level: PipelineLevel): BoardRoute {
  return routeAtLevel(level, itemWithinLevelOf(route.item));
}

function levelsAreEqual(first: PipelineLevel, second: PipelineLevel): boolean {
  if (first.kind === 'forge' || second.kind === 'forge') return first.kind === second.kind;
  return first.kind === second.kind && first.key === second.key;
}

function levelNameOf(level: PipelineLevel): string {
  return level.kind === 'forge' ? FORGE_LEVEL_NAME : level.key;
}

function scopeKeyOf(field: string, prefix: string): string {
  const scope = field.slice(prefix.length);
  const separatorIndex = scope.indexOf('/');
  return separatorIndex === -1 ? scope : scope.slice(0, separatorIndex);
}

/** `entity:web/gate:lint` and `entity:web` are web's, `track:search/gate:lint` the search track's; every unscoped field is the forge's. */
function levelOfField(field: string): PipelineLevel {
  if (field.startsWith(ENTITY_FIELD_PREFIX)) return entityLevelOf(scopeKeyOf(field, ENTITY_FIELD_PREFIX));
  if (field.startsWith(TRACK_FIELD_PREFIX)) return trackLevelOf(scopeKeyOf(field, TRACK_FIELD_PREFIX));
  return FORGE_LEVEL;
}

/** The field inside its entity or track, `gate:lint` for `entity:web/gate:lint`; `null` for an entity's definition; a forge field as it is. */
function fieldWithinEntityOf(field: string): string | null {
  if (!field.startsWith(ENTITY_FIELD_PREFIX) && !field.startsWith(TRACK_FIELD_PREFIX)) return field;
  const separatorIndex = field.indexOf('/');
  return separatorIndex === -1 ? null : field.slice(separatorIndex + 1);
}

/** A gate or phase-order edit at a proto-track goes inside the track, the only fields its set holds; every other edit stays as it is. */
function editsScopedToTrack(edits: readonly BoardDraftEditDocument[], epicKey: string): BoardDraftEditDocument[] {
  return edits.map((edit) => (edit.target === 'gate' || edit.target === 'phase-order' ? { target: 'within-track', epicKey, edit } : edit));
}

/** An entity's summary as the first sentence of a page's lead: research words it as a phrase, "Next.js storefront", so it gains its stop. */
function summarySentenceOf(summary: string): string {
  const trimmed = summary.trim();
  return /[.!?]$/u.test(trimmed) ? trimmed : `${trimmed}.`;
}

export const PipelineLevelModel = Object.freeze({
  isForgeLevel,
  entityLevelOf,
  trackLevelOf,
  leveledItemOf,
  itemWithinLevelOf,
  itemAtLevel,
  routeAtLevel,
  routeMovedTo,
  levelsAreEqual,
  levelNameOf,
  levelOfField,
  fieldWithinEntityOf,
  editsScopedToTrack,
  summarySentenceOf,
});
