/**
 * The board's documents as a client is shown them: each agent reads its copy, else forge's default, in run order, the other route last;
 * the draft side reads the draft's text; a copy only in the draft learns the default changed; a hook with no instructions has no version;
 * an unreadable main line names the path; versions name a removal and who applied each, a commit no version made by its author and time,
 * and a commit git cannot tell the author of reads as an unreadable main line. Git and the install answer fixed readings.
 */
import { describe, expect, test } from 'bun:test';

import type { AgentHook, CopyableAgentStep, PipelineDefinition } from '../../domain/tracker-model/@types/Pipeline.ts';
import type { MainConstitutionReading }                          from '../../domain/tracker-model/@types/PipelineSetup.ts';
import { PipelineDefinitionUtil }                                from '../../domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import { pipelineDraftFixture, pipelineVersionFixture }          from '../../testing/BoardFixtures.ts';
import type { BoardDocumentVersionsReading }                     from './BoardDocumentVersions.ts';
import { BoardDocumentsReading, type BoardDocumentReads }        from './BoardDocumentsReading.ts';
import { InstructionFiles }                                      from './InstructionFiles.ts';

const CONSTITUTION = '# Example Agency\n\n- Name things in full.\n';
const BUILDER_DEFAULT = '# Builder\n\n- Compose before you add a part.\n';
const BUILDER_DEFAULT_AFTER_AN_UPDATE = `${BUILDER_DEFAULT}- Keep each file to one purpose.\n`;
const PLANNER_DEFAULT = '# Planner\n\n## What you deliver\n\n`plan.md` and `notes-*.md`.\n';
const REVIEWER_COPY = '# Reviewer\n\n## What you deliver\n\n`review-notes.md`\n';
const HOOK_INSTRUCTIONS = '# Example check\n';
const UPDATE_COMMIT = '2'.repeat(40);
const PULLED_COMMIT = '1'.repeat(40);
const REMOVAL_COMMIT = '3'.repeat(40);
const COMMITTED_AT = '2026-11-30T09:15:00+01:00';
const EXAMPLE_AUTHOR = { name: 'Alex Example', email: 'alex@example.com' };

function appliedByCommit(commit: string): { by: 'commit'; commit: string; author: typeof EXAMPLE_AUTHOR; at: string } {
  return {
    by: 'commit', commit, author: EXAMPLE_AUTHOR, at: COMMITTED_AT
  };
}

const EXAMPLE_CHECK: AgentHook = { ...PipelineDefinitionUtil.newHookFieldsOf('agent', 'Example check'), hookId: 'hook-1', context: [{ kind: 'constitution' }] };

const NEW_CHECK: AgentHook = { ...PipelineDefinitionUtil.newHookFieldsOf('agent', 'New check'), hookId: 'hook-2' };

function definitionWithHooks(...hooks: AgentHook[]): PipelineDefinition {
  const definition = PipelineDefinitionUtil.defaultDefinitionOf();
  definition.hookPoints['after-the-build'] = hooks;
  return definition;
}

function readingOf(markdown: string | undefined): MainConstitutionReading {
  return markdown === undefined ? { verdict: 'absent' } : { verdict: 'read', constitution: { path: '', markdown, blob: 'b'.repeat(40) } };
}

interface ExampleMainLine {
  files:           Readonly<Record<string, string>>;
  commits?:        Readonly<Record<string, readonly string[]>>;
  atCommit?:       Readonly<Record<string, Readonly<Record<string, string>>>>;
  unreadable?:     string;
  authorUnknown?:  string;
  defaults?:       Partial<Readonly<Record<CopyableAgentStep, string>>>;
  missingDefault?: CopyableAgentStep;
}

function readsOf(mainLine: ExampleMainLine): BoardDocumentReads {
  const unreadable = (path: string): boolean => path === mainLine.unreadable;
  return {
    mainLineDocumentOf: (path) => (unreadable(path) ? { verdict: 'unreadable', problem: { code: 'main-line-unresolved', mainLine: 'main' } } : readingOf(mainLine.files[path])),
    commitsOf:          (path): BoardDocumentVersionsReading => (unreadable(path)
      ? { verdict: 'unreadable', problem: { code: 'git-not-started', gitArguments: ['rev-list'] } }
      : { verdict: 'read', commits: mainLine.commits?.[path] ?? [] }),
    documentAt:   (commit, path) => readingOf(mainLine.atCommit?.[commit]?.[path]),
    authorshipOf: (commit) => (commit === mainLine.authorUnknown
      ? { verdict: 'unreadable', problem: { code: 'git-not-started', gitArguments: ['log'] } }
      : { verdict: 'read', authorship: { authorName: EXAMPLE_AUTHOR.name, authorEmail: EXAMPLE_AUTHOR.email, committedAt: COMMITTED_AT } }),
    defaultOf: (agentStep) => {
      const path = `.forge/agents/${agentStep}.md`;
      if (agentStep === mainLine.missingDefault) return { verdict: 'instructions-missing', path };
      const markdown = mainLine.defaults?.[agentStep] ?? (agentStep === 'plan' ? PLANNER_DEFAULT : BUILDER_DEFAULT);
      return {
        verdict: 'read', source: { kind: 'default', agentStep }, path, markdown, contentHash: InstructionFiles.contentHashOf(markdown)
      };
    },
  };
}

const APPLIED = pipelineVersionFixture({
  versionNumber: 2, application: 'update-pipeline', boardDocumentsCommit: UPDATE_COMMIT, definition: definitionWithHooks(EXAMPLE_CHECK)
});

const MAIN_LINE: ExampleMainLine = {
  files:   { 'forge/constitution.md': CONSTITUTION, 'forge/agents/reviewer.md': REVIEWER_COPY, 'forge/agents/copied-from/reviewer.md': BUILDER_DEFAULT },
  commits: { 'forge/constitution.md': [UPDATE_COMMIT], 'forge/agents/reviewer.md': [PULLED_COMMIT] },
};

function documentsOf(source: Partial<Parameters<typeof BoardDocumentsReading.boardDocumentsOf>[0]>, mainLine: ExampleMainLine = MAIN_LINE) {
  const reading = BoardDocumentsReading.boardDocumentsOf({
    appliedVersion: APPLIED, versions: [pipelineVersionFixture(), APPLIED], draft: null, reads: readsOf(mainLine), ...source,
  });
  if (reading.verdict !== 'read') throw new Error(`The board's documents were not read: ${reading.path}`);
  return reading.documents;
}

describe('the board\'s documents', () => {
  test('hold the constitution as the main line has it, applied by the version whose update committed it', () => {
    expect(documentsOf({}).constitution).toEqual({
      path:       'forge/constitution.md',
      onMainLine: {
        text:    { markdown: CONSTITUTION, contentHash: InstructionFiles.contentHashOf(CONSTITUTION) },
        applier: {
          by: 'version', versionNumber: 2, appliedBy: 'USER', appliedAt: APPLIED.appliedAt, commit: UPDATE_COMMIT
        },
      },
      inDraft: null,
    });
  });

  test('list each agent of the applied version in run order, its copy or forge\'s default, and the other route\'s steps last, not in use', () => {
    const { applied } = documentsOf({});
    expect(applied?.instructions.map(({ agent, inUse, source }) => [agent, inUse, source])).toEqual([
      [{ kind: 'step', stepKey: 'ticket' }, true, 'forge-default'],
      [{ kind: 'step', stepKey: 'builder' }, true, 'forge-default'],
      [{ kind: 'hook', hookId: 'hook-1' }, true, 'hook-own'],
      [{ kind: 'step', stepKey: 'reviewer' }, false, 'board-copy'],
      [{ kind: 'step', stepKey: 're-review' }, false, 'forge-default'],
      [{ kind: 'step', stepKey: 'spec' }, false, 'forge-default'],
      [{ kind: 'step', stepKey: 'plan' }, false, 'forge-default'],
    ]);
    expect(applied?.constitutionUsedBy).toEqual([{ kind: 'step', stepKey: 'ticket' }, { kind: 'step', stepKey: 'builder' }, { kind: 'hook', hookId: 'hook-1' }]);
  });

  test('read the names a document delivers, none for one with no such section, and a copy at its stored path', () => {
    const instructions = documentsOf({}).applied?.instructions ?? [];
    const reviewer = instructions.find(({ agent }) => agent.kind === 'step' && agent.stepKey === 'reviewer');
    const plan = instructions.find(({ agent }) => agent.kind === 'step' && agent.stepKey === 'plan');
    const builder = instructions.find(({ agent }) => agent.kind === 'step' && agent.stepKey === 'builder');
    expect([reviewer?.path, reviewer?.deliveredNames]).toEqual(['forge/agents/reviewer.md', ['review-notes.md']]);
    expect([plan?.path, plan?.deliveredNames]).toEqual(['.forge/agents/plan.md', ['plan.md', 'notes-*.md']]);
    expect(builder?.deliveredNames).toBeNull();
  });

  test('keep the path of a default the install lacks, with no version, no names and no text', () => {
    const documents = documentsOf({}, { ...MAIN_LINE, missingDefault: 'builder' });
    const builder = documents.applied?.instructions.find(({ agent }) => agent.kind === 'step' && agent.stepKey === 'builder');
    expect(builder).toMatchObject({
      source: 'forge-default', path: '.forge/agents/builder.md', contentHash: null, deliveredNames: null
    });
    expect(documents.stepInstructions.find(({ agentStep }) => agentStep === 'builder')?.forgeDefault).toEqual({ path: '.forge/agents/builder.md', text: null });
  });

  test('name the commit, its author and its time as the applier of a copy no version made, as a pull brings one', () => {
    const reviewer = documentsOf({}).stepInstructions.find(({ agentStep }) => agentStep === 'reviewer');
    expect(reviewer?.copy.onMainLine?.applier).toEqual(appliedByCommit(PULLED_COMMIT));
    expect(reviewer?.origin).toEqual({ from: 'main-line', text: { markdown: BUILDER_DEFAULT, contentHash: InstructionFiles.contentHashOf(BUILDER_DEFAULT) } });
  });

  test('read the draft\'s copy on the draft\'s side, with its origin, and learn the default changed since it was copied', () => {
    const draft = pipelineDraftFixture({
      definition:           definitionWithHooks(EXAMPLE_CHECK, NEW_CHECK),
      boardDocumentChanges: [{
        document: { kind: 'instructions-copy', agentStep: 'builder' },
        change:   {
          kind: 'copy-from-default', markdown: BUILDER_DEFAULT, copiedFromDefaultMarkdown: BUILDER_DEFAULT, copiedFromDefaultHash: InstructionFiles.contentHashOf(BUILDER_DEFAULT)
        },
        mainBlobWhenStarted: null,
      }],
    });
    const documents = documentsOf({ draft }, { ...MAIN_LINE, defaults: { builder: BUILDER_DEFAULT_AFTER_AN_UPDATE } });
    const builder = documents.stepInstructions.find(({ agentStep }) => agentStep === 'builder');
    expect([builder?.copy.onMainLine, builder?.copy.inDraft?.change, builder?.origin.from, builder?.defaultChangedSinceCopied]).toEqual([null, 'copy-from-default', 'draft', true]);
    const sourceOf = (side: typeof documents.applied) => side?.instructions.find(({ agent }) => agent.kind === 'step' && agent.stepKey === 'builder')?.source;
    expect([sourceOf(documents.applied), sourceOf(documents.draft)]).toEqual(['forge-default', 'board-copy']);
  });

  test('hold a hook of the draft alone with no instructions yet, which has no version', () => {
    const withTheFirstHooksFile = { ...MAIN_LINE, files: { ...MAIN_LINE.files, 'forge/agents/hook-1.md': HOOK_INSTRUCTIONS } };
    const documents = documentsOf({ draft: pipelineDraftFixture({ definition: definitionWithHooks(EXAMPLE_CHECK, NEW_CHECK) }) }, withTheFirstHooksFile);
    expect(documents.hookInstructions.map(({ hookId, document }) => [hookId, document.onMainLine?.text.markdown ?? null])).toEqual([
      ['hook-1', HOOK_INSTRUCTIONS], ['hook-2', null],
    ]);
    const newCheck = documents.draft?.instructions.find(({ agent }) => agent.kind === 'hook' && agent.hookId === 'hook-2');
    expect([newCheck?.path, newCheck?.contentHash]).toEqual(['forge/agents/hook-2.md', null]);
    expect(documents.applied?.instructions.some(({ agent }) => agent.kind === 'hook' && agent.hookId === 'hook-2')).toBe(false);
  });

  test('name the path of a document a main line git cannot read, never reading it as absent', () => {
    const reading = BoardDocumentsReading.boardDocumentsOf({
      appliedVersion: APPLIED, versions: [APPLIED], draft: null, reads: readsOf({ ...MAIN_LINE, unreadable: 'forge/agents/builder.md' }),
    });
    expect(reading).toEqual({ verdict: 'main-line-unreadable', path: 'forge/agents/builder.md' });
  });

  test('name the path of a document whose newest commit git cannot tell the author of, never leaving the author out', () => {
    const reading = BoardDocumentsReading.boardDocumentsOf({
      appliedVersion: APPLIED, versions: [APPLIED], draft: null, reads: readsOf({ ...MAIN_LINE, authorUnknown: PULLED_COMMIT }),
    });
    expect(reading).toEqual({ verdict: 'main-line-unreadable', path: 'forge/agents/reviewer.md' });
  });

  test('hold no Board artifacts of a definition the board does not hold', () => {
    const documents = documentsOf({ appliedVersion: null, versions: [] });
    expect([documents.applied, documents.draft]).toEqual([null, null]);
  });
});

describe('a board document\'s versions', () => {
  const versionsMainLine: ExampleMainLine = {
    ...MAIN_LINE,
    commits:  { 'forge/agents/builder.md': [REMOVAL_COMMIT, UPDATE_COMMIT, PULLED_COMMIT] },
    atCommit: { [UPDATE_COMMIT]: { 'forge/agents/builder.md': BUILDER_DEFAULT }, [PULLED_COMMIT]: { 'forge/agents/builder.md': BUILDER_DEFAULT_AFTER_AN_UPDATE } },
  };
  const builderCopy = { kind: 'instructions-copy', agentStep: 'builder' } as const;

  test('are its file\'s commits newest first, each with its text\'s version, a removal with none, and who applied each', () => {
    expect(BoardDocumentsReading.versionsOfDocument(readsOf(versionsMainLine), builderCopy, [APPLIED])).toEqual({
      verdict:  'read',
      path:     'forge/agents/builder.md',
      versions: [
        { commit: REMOVAL_COMMIT, contentHash: null, applier: appliedByCommit(REMOVAL_COMMIT) },
        {
          commit:      UPDATE_COMMIT,
          contentHash: InstructionFiles.contentHashOf(BUILDER_DEFAULT),
          applier:     {
            by: 'version', versionNumber: 2, appliedBy: 'USER', appliedAt: APPLIED.appliedAt, commit: UPDATE_COMMIT
          }
        },
        { commit: PULLED_COMMIT, contentHash: InstructionFiles.contentHashOf(BUILDER_DEFAULT_AFTER_AN_UPDATE), applier: appliedByCommit(PULLED_COMMIT) },
      ],
    });
  });

  test('give an earlier version\'s text, and nothing for a commit of no version or the one that removed the file', () => {
    const reads = readsOf(versionsMainLine);
    expect(BoardDocumentsReading.versionOfDocument(reads, builderCopy, PULLED_COMMIT)).toEqual({
      verdict: 'read',
      path:    'forge/agents/builder.md',
      commit:  PULLED_COMMIT,
      text:    { markdown: BUILDER_DEFAULT_AFTER_AN_UPDATE, contentHash: InstructionFiles.contentHashOf(BUILDER_DEFAULT_AFTER_AN_UPDATE) },
    });
    expect(BoardDocumentsReading.versionOfDocument(reads, builderCopy, REMOVAL_COMMIT)).toEqual({ verdict: 'not-a-version' });
    expect(BoardDocumentsReading.versionOfDocument(reads, { kind: 'constitution' }, PULLED_COMMIT)).toEqual({ verdict: 'not-a-version' });
  });

  test('of a main line git cannot read name the path', () => {
    const reads = readsOf({ ...versionsMainLine, unreadable: 'forge/constitution.md' });
    expect(BoardDocumentsReading.versionsOfDocument(reads, { kind: 'constitution' }, [])).toEqual({ verdict: 'main-line-unreadable', path: 'forge/constitution.md' });
  });
});
