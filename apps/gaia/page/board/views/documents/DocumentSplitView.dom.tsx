/**
 * Split in a happy-dom document: the Preview beside Code draws the text User types before it is saved, the head names the caret's line and
 * the Preview marks its block alone and brings it to its middle once it is out of view. The changes since the version signed off stand as
 * signs in Code's gutter and as Preview's marks beside it, and leave both while User's text differs from the saved one.
 */
import {
  cleanup,
  fireEvent,
  screen,
  within
} from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import { fakeControls }                     from '../../testing/FakeControls.ts';
import { onBoard }                          from '../../testing/OnBoard.ts';
import { EDITED_SPECS, SPEC_MARKDOWN }      from '../../testing/TicketDocumentsFixture.ts';
import { LineChangesUtil }                  from '../../utils/LineChangesUtil.ts';
import { DiagramFrameAddressContext }       from './DiagramFrame.tsx';
import { DocumentSplitView, followCaretIn } from './DocumentSplitView.tsx';

afterEach(cleanup);

function renderSplitWithChanges() {
  const signedOff = SPEC_MARKDOWN.replace('(a later ticket)', '(no ticket yet)');
  fakeControls().render(onBoard(
    <DiagramFrameAddressContext value={null}>
      <DocumentSplitView
        place={{
          ticketId: '004', fileName: 'spec.md', document: 'spec', agentName: 'Spec agent'
        }}
        markdown={SPEC_MARKDOWN}
        versionNumber={4}
        messages={[]}
        readOnly={false}
        draft={null}
        onDraft={() => undefined}
        onTextChange={() => undefined}
        changes={LineChangesUtil.changesOf(signedOff, SPEC_MARKDOWN)}
      />
    </DiagramFrameAddressContext>,
  ));
}

describe('Split', () => {
  test('a change since the version signed off is a sign in Code\'s gutter and Preview\'s mark in the preview', () => {
    renderSplitWithChanges();
    const preview = screen.getByRole('region', { name: 'Live preview' });
    expect(within(preview).getByRole('list', { name: /^Changes at line / }).textContent).toContain('A theme toggle in the account menu (no ticket yet).');
    const source = screen.getByRole('region', { name: 'Markdown source' });
    expect(within(source).getByText('Changed, was: - A theme toggle in the account menu (no ticket yet).')).toBeTruthy();
  });

  test('the preview and Code\'s gutter drop the changes while User\'s text differs from the saved one', () => {
    renderSplitWithChanges();
    fireEvent.change(screen.getByRole('textbox', { name: 'spec.md markdown' }), { target: { value: `More.\n${SPEC_MARKDOWN}` } });
    expect(within(screen.getByRole('region', { name: 'Live preview' })).queryByRole('list', { name: /^Changes at line / })).toBeNull();
    expect(within(screen.getByRole('region', { name: 'Markdown source' })).queryByText(/^Changed, was: /)).toBeNull();
  });

  test('its Preview draws the unsaved text and its head names the caret\'s line', () => {
    const typed: string[] = [];
    const spec = EDITED_SPECS.specWorking.session;
    fakeControls().render(onBoard(
      <DiagramFrameAddressContext value={null}>
        <DocumentSplitView
          place={{
            ticketId: '004', fileName: 'spec.md', document: 'spec', agentName: 'Spec agent'
          }}
          markdown={SPEC_MARKDOWN}
          versionNumber={4}
          messages={spec.messages}
          readOnly={false}
          draft={null}
          onDraft={() => undefined}
          onTextChange={(text) => typed.push(text)}
        />
      </DiagramFrameAddressContext>,
    ));
    const editor = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'spec.md markdown' });
    const edited = SPEC_MARKDOWN.replace('(a later ticket)', '(ticket #011)');
    fireEvent.change(editor, { target: { value: edited } });
    const caret = edited.indexOf('#011');
    editor.setSelectionRange(caret, caret);
    fireEvent.select(editor);
    const preview = screen.getByRole('region', { name: 'Live preview' });
    expect(within(preview).getByText('A theme toggle in the account menu (ticket #011).')).toBeTruthy();
    expect(screen.getByText(`You are typing on line ${edited.slice(0, caret).split('\n').length}`)).toBeTruthy();
    expect(typed.at(-1)).toBe(edited);
    const caretBlocks = [...preview.querySelectorAll('[data-caret]')].filter((block) => block.querySelector('[data-caret]') === null);
    expect(caretBlocks.map((block) => block.textContent.trim())).toEqual(['A theme toggle in the account menu (ticket #011).']);
  });

  test('the Preview brings the caret\'s block to its middle once it is out of view, and stays still while it shows it whole', () => {
    const preview = document.createElement('section');
    document.body.append(preview);
    const scrollTopsAfter = (blockTop: number): number => {
      const list = document.createElement('ul');
      const item = document.createElement('li');
      list.dataset['caret'] = '';
      item.dataset['caret'] = '';
      item.textContent = 'The caret\'s block';
      list.append(item);
      preview.replaceChildren(list);
      preview.scrollTop = 0;
      preview.getBoundingClientRect = () => ({ top: 0, bottom: 400 }) as DOMRect;
      const block = preview.querySelector('li');
      if (block === null) throw new Error('no block');
      block.getBoundingClientRect = () => ({ top: blockTop, bottom: blockTop + 20 }) as DOMRect;
      let scrollTop = 0;
      Object.defineProperty(preview, 'scrollTop', { configurable: true, get: () => scrollTop, set: (value: number) => { scrollTop = value; } });
      followCaretIn(preview);
      return scrollTop;
    };
    const scrollTops = [scrollTopsAfter(100), scrollTopsAfter(900)];
    preview.remove();
    expect(scrollTops).toEqual([0, 710]);
  });
});
