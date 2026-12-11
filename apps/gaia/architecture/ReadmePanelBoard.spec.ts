/**
 * The root README's board panels paint on today's Kanban: the panel scripts' Example Storefront board builds Gaia's Kanban model, its
 * drafts sit on no lane and no group is a Drafts group, and the Kanban panel's alt text tells the lanes the model gives.
 */
import { readFileSync }           from 'node:fs';
import { join }                   from 'node:path';
import { describe, expect, test } from 'bun:test';

import type { BoardDocument }                        from '../page/@types/board/BoardDocument.ts';
import { EXAMPLE_SURROUNDINGS_SHOWING_ALL_FINISHED } from '../page/board/testing/KanbanBoardFixture.ts';
import { DEFAULT_KANBAN_LAYOUT, KanbanModel }        from '../page/board/views/kanban/KanbanModel.ts';
import type { KanbanViewModel }                      from '../page/board/views/kanban/KanbanModel.ts';

const REPOSITORY_ROOT = join(import.meta.dir, '..', '..', '..');
const STOREFRONT_TRACKER_ID = 'example-storefront-7c41';
const COUNT_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];

// The panel scripts are painted and never type-checked, so the board is loaded through a path the type checker does not follow. It loads
// before the tests because its fixtures' imports register test hooks.
const storefrontBoardPath = join(REPOSITORY_ROOT, '.readme-graphics', 'StorefrontBoard.ts');
const storefrontBoardModule = await import(storefrontBoardPath) as { richStorefrontBoard: (trackerId: string) => BoardDocument };

function panelBoard(): BoardDocument {
  return storefrontBoardModule.richStorefrontBoard(STOREFRONT_TRACKER_ID);
}

function panelKanban(): KanbanViewModel {
  const board = panelBoard();
  const filters = KanbanModel.kanbanFilterModelOf(board, [], 'filed');
  return KanbanModel.kanbanModelOf(board, filters, DEFAULT_KANBAN_LAYOUT, EXAMPLE_SURROUNDINGS_SHOWING_ALL_FINISHED);
}

function kanbanPanelAltText(): string {
  const readme = readFileSync(join(REPOSITORY_ROOT, 'README.md'), 'utf8');
  return /<img src="docs\/images\/forge-kanban\.png"[^>]* alt="([^"]*)"/.exec(readme)?.[1] ?? '';
}

describe('the README panels\' board', () => {
  test('builds today\'s Kanban, with each ticket in the lane its status gives', () => {
    const kanban = panelKanban();
    const cardIdsByLane = Object.fromEntries(kanban.lanes.map((lane) => [lane.key, lane.cards.map((card) => card.idText)]));
    expect(cardIdsByLane).toEqual({
      'ready':       ['#016', '#017', '#018'],
      'building':    ['#014', '#012', '#013'],
      'in-review':   ['#011', '#006'],
      'merge-queue': ['#004'],
      'done':        ['#010', '#009', '#008'],
      'abandoned':   [],
    });
  });

  test('puts its drafts on no lane and heads no group as Drafts', () => {
    const board = panelBoard();
    const draftIdTexts = board.page.tickets.filter((ticket) => ticket.status === 'draft').map((ticket) => `#${ticket.id}`);
    expect(draftIdTexts).toEqual(['#015', '#019']);
    const kanban = panelKanban();
    const shownIdTexts = kanban.lanes.flatMap((lane) => lane.cards.map((card) => card.idText));
    expect(shownIdTexts.filter((idText) => draftIdTexts.includes(idText))).toEqual([]);
    const groupTitles = kanban.lanes.flatMap((lane) => lane.groups.flatMap((group) => ('title' in group ? [group.title] : [])));
    expect(groupTitles.filter((title) => /draft/i.test(title))).toEqual([]);
  });

  test('is told in the Kanban panel\'s alt text with the Ready count the model gives and no draft in Ready', () => {
    const kanban = panelKanban();
    const readyCount = kanban.lanes.find((lane) => lane.key === 'ready')?.count ?? 0;
    const altText = kanbanPanelAltText();
    expect(altText).toContain(`${COUNT_WORDS[readyCount] ?? String(readyCount)} tickets Ready`);
    expect(altText).not.toMatch(/Ready with [a-z]+ draft/);
  });
});
