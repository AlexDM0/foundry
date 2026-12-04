/**
 * Example Storefront's hooks as version 3 of its pipeline holds them: Test criteria after the plan, Architecture check and Post to
 * #storefront after the build, Staging smoke after Approve the code and Changelog note after the merge. Test-only.
 */
import type {
  BoardAgentHookFieldsDocument,
  BoardHookDocument,
  BoardHookPointListsDocument,
  BoardScriptHookFieldsDocument
} from '../../@types/board/BoardPipelineRecordDocuments.ts';

function agentHook(hookId: BoardHookDocument['hookId'], changes: Partial<BoardAgentHookFieldsDocument> & Pick<BoardAgentHookFieldsDocument, 'name'>): BoardHookDocument {
  return {
    hookId,
    workDoneBy:   'agent',
    model:        'sonnet',
    effort:       'medium',
    context:      [],
    codeAccess:   'none',
    delivers:     [],
    network:      { kind: 'does-not-reach' },
    boundTurns:   20,
    whenItSaysNo: { kind: 'never-blocks' },
    ...changes,
  };
}

type ScriptHookChanges = Partial<BoardScriptHookFieldsDocument> & Pick<BoardScriptHookFieldsDocument, 'name' | 'command'>;

function scriptHook(hookId: BoardHookDocument['hookId'], changes: ScriptHookChanges): BoardHookDocument {
  return {
    hookId,
    workDoneBy:   'script',
    reads:        [],
    codeAccess:   'none',
    delivers:     [],
    network:      { kind: 'does-not-reach' },
    boundMinutes: 1,
    secrets:      [],
    whenItSaysNo: { kind: 'never-blocks' },
    ...changes,
  };
}

export const TEST_CRITERIA_HOOK = agentHook('hook-1', {
  name:     'Test criteria',
  context:  [{ kind: 'delivered-file', fileName: 'spec.md' }, { kind: 'delivered-file', fileName: 'plan.md' }],
  delivers: [{ fileName: 'test-criteria.md', expects: { kind: 'exactly-one' } }],
});

export const ARCHITECTURE_CHECK_HOOK = agentHook('hook-2', {
  name:         'Architecture check',
  context:      [{ kind: 'delivered-file', fileName: 'plan.md' }],
  codeAccess:   'snapshot',
  delivers:     [{ fileName: 'architecture-report.md', expects: { kind: 'exactly-one' } }],
  whenItSaysNo: { kind: 'returns-the-work', atMostTimes: 2 },
});

export const STAGING_SMOKE_HOOK = scriptHook('hook-3', {
  name:         'Staging smoke',
  command:      'bun run smoke:staging',
  codeAccess:   'snapshot',
  network:      { kind: 'reaches', domains: ['staging.example.com'] },
  boundMinutes: 10,
  whenItSaysNo: { kind: 'halts-for-you' },
});

export const CHANGELOG_NOTE_HOOK = agentHook('hook-4', {
  name:       'Changelog note',
  effort:     'low',
  context:    [{ kind: 'delivered-file', fileName: 'spec.md' }],
  delivers:   [{ fileName: 'changelog-note.md', expects: { kind: 'exactly-one' } }],
  boundTurns: 10,
});

export const POST_TO_STOREFRONT_HOOK = scriptHook('hook-5', {
  name:    'Post to #storefront',
  command: 'bun scripts/post-to-slack.ts',
  network: { kind: 'reaches', domains: ['hooks.slack.com'] },
  secrets: ['SLACK_WEBHOOK_URL'],
});

/** Version 3's hooks. */
export const EXAMPLE_HOOK_POINTS: BoardHookPointListsDocument = {
  'after-the-spec-or-ticket-step': [],
  'after-the-plan':                [TEST_CRITERIA_HOOK],
  'after-the-ticket':              [],
  'after-the-build':               [ARCHITECTURE_CHECK_HOOK, POST_TO_STOREFRONT_HOOK],
  'after-the-review':              [],
  'after-approve-the-code':        [STAGING_SMOKE_HOOK],
  'after-the-merge':               [CHANGELOG_NOTE_HOOK],
};

/** Version 2's hooks: no Changelog note yet. */
export const VERSION_TWO_HOOK_POINTS: BoardHookPointListsDocument = { ...EXAMPLE_HOOK_POINTS, 'after-the-merge': [] };
