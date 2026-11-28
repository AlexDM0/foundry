/**
 * Which detail the hash route opens in place over a board tab: `#<place>/<form>/<id>`, keeping its tab, and `#<tab>/ticket/<id>/<section>`
 * for a ticket's section, which is where the form stands, never which item it is. An epic is a place on the Epics tab, `#epics/epic/<key>`;
 * a track's page is `#epics/track/<key>`, and a detail opened over it keeps it: `#epics/track/<key>/ticket/<id>`.
 */
import type { BoardRoute, BoardTab } from '../../../shared/BoardRouter.ts';

export const DETAIL_TABS = ['tickets', 'kanban', 'waves', 'gantt', 'epics'] as const;

export type DetailTab = typeof DETAIL_TABS[number];

export const TICKET_SECTIONS = ['overview', 'timeline', 'activity', 'description'] as const;

export type TicketSection = typeof TICKET_SECTIONS[number];

export const DEFAULT_TICKET_SECTION: TicketSection = 'overview';

/**
 * The detail panel's forms: `ticket` (its sections Overview, Timeline, Activity and Description; Overview without `section`) from a
 * Kanban or wave card; the row form (Task, Phases, Ticket, Log) from a Gantt row, `task-row` by the row's id, or from a ticket-table line,
 * `ticket-row` by the ticket whose own row it shows; `draft` a filing draft, read-only.
 */
export type DetailItem =
  | { readonly form: 'ticket'; readonly ticketId: string; readonly section?: TicketSection }
  | { readonly form: 'task-row'; readonly taskId: number }
  | { readonly form: 'ticket-row'; readonly ticketId: string }
  | { readonly form: 'draft'; readonly draftId: string };

export type DetailForm = DetailItem['form'];

const EPIC_ITEM_FORM = 'epic';

export const TRACK_ITEM_FORM = 'track';

const TASK_ID_PATTERN = /^\d+$/;

function isDetailTab(tab: BoardTab): tab is DetailTab {
  return (DETAIL_TABS as readonly string[]).includes(tab);
}

function isTicketSection(text: string): text is TicketSection {
  return (TICKET_SECTIONS as readonly string[]).includes(text);
}

/** The item's identity, which a section never changes: what an opener toggles and what the panel cross-fades on. */
function itemTextOf(item: DetailItem): string {
  switch (item.form) {
    case 'ticket':
    case 'ticket-row':
      return `${item.form}/${item.ticketId}`;
    case 'task-row':
      return `${item.form}/${String(item.taskId)}`;
    case 'draft':
      return `${item.form}/${item.draftId}`;
    default:
      return '';
  }
}

/** The route's item text: the identity, then a ticket form's section unless it is Overview. */
function routeItemTextOf(item: DetailItem): string {
  if (item.form !== 'ticket' || item.section === undefined || item.section === DEFAULT_TICKET_SECTION) return itemTextOf(item);
  return `${itemTextOf(item)}/${item.section}`;
}

/** A detail's item text under the page it opens over, so closing it goes back to that page; over the tab itself, the detail's own. */
function itemOnPageOf(pageItem: string | null, detailItemText: string | null): string | null {
  if (pageItem === null) return detailItemText;
  return detailItemText === null ? pageItem : `${pageItem}/${detailItemText}`;
}

/** The route a section tab of the ticket form links to, over the tab and page the panel is on. */
function sectionRouteOf(tab: DetailTab, ticketId: string, section: TicketSection, pageItem: string | null = null): BoardRoute {
  return { tab, item: itemOnPageOf(pageItem, routeItemTextOf({ form: 'ticket', ticketId, section })) };
}

/** An unknown or empty section reads as Overview, so a stale link still opens the ticket; a further segment opens nothing. */
function ticketItemOf(identifier: string): DetailItem | null {
  const [ticketId = '', sectionText, ...further] = identifier.split('/');
  if (ticketId === '' || further.length > 0) return null;
  if (sectionText === undefined || !isTicketSection(sectionText) || sectionText === DEFAULT_TICKET_SECTION) return { form: 'ticket', ticketId };
  return { form: 'ticket', ticketId, section: sectionText };
}

/** The detail a route's item names, or `null` for none, an unknown form or an id that cannot be the form's. */
function detailItemOf(itemText: string | null): DetailItem | null {
  if (itemText === null) return null;
  const separator = itemText.indexOf('/');
  if (separator < 0) return null;
  const form = itemText.slice(0, separator);
  const identifier = itemText.slice(separator + 1);
  if (identifier === '') return null;
  if (form === 'ticket') return ticketItemOf(identifier);
  if (form === 'ticket-row') return { form, ticketId: identifier };
  if (form === 'draft') return { form, draftId: identifier };
  if (form === 'task-row' && TASK_ID_PATTERN.test(identifier)) return { form, taskId: Number(identifier) };
  return null;
}

/** The detail open over a board tab or a track's page; a board-only tab's item (`#agents/J12`, `#kanban/merge-queue`) is never one. */
function openDetailOf(route: BoardRoute): DetailItem | null {
  if (!isDetailTab(route.tab)) return null;
  const pageItem = pageItemOf(route);
  if (pageItem === null) return detailItemOf(route.item);
  return route.item === null || route.item === pageItem ? null : detailItemOf(route.item.slice(pageItem.length + 1));
}

/** The same item, whatever section each stands on. */
function detailItemsAreEqual(first: DetailItem | null, second: DetailItem): boolean {
  return first !== null && itemTextOf(first) === itemTextOf(second);
}

/** The route that opens `item` over `tab` and its page; the same route with the panel closed when `item` is the one already open there. */
function openerRouteOf(tab: DetailTab, openItem: DetailItem | null, item: DetailItem, pageItem: string | null = null): BoardRoute {
  return { tab, item: itemOnPageOf(pageItem, detailItemsAreEqual(openItem, item) ? null : itemTextOf(item)) };
}

function epicItemTextOf(epicKey: string): string {
  return `${EPIC_ITEM_FORM}/${epicKey}`;
}

/** The epic a route on the Epics tab points at, or `null`. */
function pointedEpicKeyOf(route: BoardRoute): string | null {
  if (route.tab !== 'epics' || route.item === null || !route.item.startsWith(`${EPIC_ITEM_FORM}/`)) return null;
  const epicKey = route.item.slice(EPIC_ITEM_FORM.length + 1);
  return epicKey === '' ? null : epicKey;
}

function trackItemTextOf(epicKey: string): string {
  return `${TRACK_ITEM_FORM}/${epicKey}`;
}

/** The track whose page a route on the Epics tab opens, with or without a detail open over it, or `null`. */
function trackKeyOfRoute(route: BoardRoute): string | null {
  if (route.tab !== 'epics' || route.item === null || !route.item.startsWith(`${TRACK_ITEM_FORM}/`)) return null;
  const [epicKey = ''] = route.item.slice(TRACK_ITEM_FORM.length + 1).split('/');
  return epicKey === '' ? null : epicKey;
}

/** The page a route's detail opens over and keeps, a track's page (`track/<key>`); `null` over the tab itself. */
function pageItemOf(route: BoardRoute): string | null {
  const epicKey = trackKeyOfRoute(route);
  return epicKey === null ? null : trackItemTextOf(epicKey);
}

export const DetailRoute = Object.freeze({
  isDetailTab,
  itemTextOf,
  routeItemTextOf,
  sectionRouteOf,
  detailItemOf,
  openDetailOf,
  detailItemsAreEqual,
  openerRouteOf,
  epicItemTextOf,
  pointedEpicKeyOf,
  trackItemTextOf,
  trackKeyOfRoute,
  pageItemOf,
});
