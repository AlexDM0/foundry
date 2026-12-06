/**
 * The names read from an instructions document. The cases that matter: only the "What you deliver" section counts, at any heading level and
 * up to the next heading of its level or higher; a nested heading stays inside it; a span that is no Delivers name (a path with `/`, a
 * sentence) is left out; a repeated name counts once; a document without the section names nothing and says so.
 */
import { describe, expect, test } from 'bun:test';

import { InstructionNamesUtil } from './InstructionNamesUtil.ts';

describe('the names of the "What you deliver" section', () => {
  test('takes each code span of the section in the order written, and none outside it', () => {
    const markdown = [
      '# Planner',
      '',
      'Read `constitution.md` and `package.json` first.',
      '',
      '## What you deliver',
      '',
      '- `plan.md`, the plan.',
      '- `illustration-*.html` and `notes-*.md`.',
      '',
      '## How you work',
      '',
      'Never write `other.md`.',
    ].join('\n');

    expect(InstructionNamesUtil.deliveredNamesOf(markdown)).toEqual(['plan.md', 'illustration-*.html', 'notes-*.md']);
  });

  test('keeps a nested heading inside the section and ends at a heading of a higher level', () => {
    const markdown = ['### What you deliver', '`risks.md`', '#### Each file', '`summary.md`', '## Next', '`later.md`'].join('\n');

    expect(InstructionNamesUtil.deliveredNamesOf(markdown)).toEqual(['risks.md', 'summary.md']);
  });

  test('reads the heading at the first level too, and with closing hashes', () => {
    expect(InstructionNamesUtil.deliveredNamesOf('# What you deliver #\n`spec.md`\n')).toEqual(['spec.md']);
  });

  test('leaves out a span with a `/` or with words, and counts a repeated name once', () => {
    const markdown = '## What you deliver\n`docs/plan.md`, `plan.md`, `run the tests`, `plan.md` again.\n';

    expect(InstructionNamesUtil.deliveredNamesOf(markdown)).toEqual(['plan.md']);
  });

  test('reads no heading and no span inside a fenced code block', () => {
    const markdown = ['```', '## What you deliver', '`fenced.md`', '```', '## What you deliver', '```md', '`also-fenced.md`', '```', '`kept.md`'].join('\n');

    expect(InstructionNamesUtil.deliveredNamesOf(markdown)).toEqual(['kept.md']);
  });

  test('a document without the section names nothing and says it has none; an empty section names nothing but has one', () => {
    expect(InstructionNamesUtil.deliveredNamesOf('# Builder\n\nWrite `report.md`.\n')).toEqual([]);
    expect(InstructionNamesUtil.namesItsDeliveries('# Builder\n\nWrite `report.md`.\n')).toBe(false);
    expect(InstructionNamesUtil.deliveredNamesOf('## What you deliver\n\n## Next\n')).toEqual([]);
    expect(InstructionNamesUtil.namesItsDeliveries('## What you deliver\n\n## Next\n')).toBe(true);
  });
});
