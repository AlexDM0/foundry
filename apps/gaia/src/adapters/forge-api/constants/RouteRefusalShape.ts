/** The refusal a forge's read route answers with its 404, which carries no control version, its sentence the command line's. */
import type { ShapeOf }   from '../../../lib/json-value/DocumentShapeUtil.ts';
import type { JsonValue } from '../../../lib/json-value/JsonValueUtil.ts';

export interface ForgeRouteRefusalAnswer {
  readonly refusal: string;
  readonly fields:  Readonly<Record<string, JsonValue>>;
  readonly text:    string;
}

export const ROUTE_REFUSAL_SHAPE = {
  refusal: 'text',
  fields:  { recordOf: 'json' },
  text:    'text',
} as const satisfies ShapeOf<ForgeRouteRefusalAnswer>;
