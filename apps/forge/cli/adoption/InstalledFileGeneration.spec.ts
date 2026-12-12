/**
 * The texts `init` and `update` install, computed before anything is written: names filled, no placeholder left for a launch, no retired
 * verb, hook, file or Claude-only tool named, and with Claude Code's adapter the frozen install's texts.
 */
import { readFileSync } from 'node:fs';
import { join }         from 'node:path';

import { describe, expect, test } from 'bun:test';

import { PRODUCT_NAMES }                                  from '../../src/shared/constants/ProductNames.ts';
import { agentAdapterOfThisProcess }                      from '../CommandContext.ts';
import { installedFileTextsFor, installedSkillFileTexts } from './InstalledFileGeneration.ts';
import { AGENT_INSTALL, INSTALLED_SKILL_NAMES }           from './constants/AgentInstall.ts';

const TEXTS = installedFileTextsFor(agentAdapterOfThisProcess().promptFills);

const CHECKOUT_DIRECTORY = join(import.meta.dir, '..', '..');

const CLAUDE_ONLY_TOOL_NAMES = ['Workflow(', 'AskUserQuestion', 'Monitor', 'subagent_type', 'the Agent tool'];

/** What install version 17 retired, which no text it installs may send a session to. */
const RETIRED_NAMES = ['dispatcher', 'agent-brief.md', 'builder-brief.md', 'review-brief.md', 'subagent-stop', 'post-tool-use', 'ticket claim', '--tokens'];

/** Taken from the implementation before a bundle's invocation was the adapter's; `TrackerRefresh.claudeInstall.spec.ts` says how to retake it. */
const FROZEN_INSTALL_TABLE_PATH = join(import.meta.dir, 'FrozenClaudeInstall.json');

const PLANTED_PROMPT_FILLS = {
  askUserTool:             'example-ask',
  webFetchTool:            'example-fetch',
  webSearchTool:           'example-search',
  instructionFile:         'EXAMPLE.md',
  agentConfigurationPaths: '`.example/`',
};

const PLANTED_BUNDLE_LINES = { instructionBundleLineOf: (bundleName: string, argumentsText: string) => `run bundle ${bundleName}${argumentsText}` };

describe('the installed texts', () => {
  test('every file is generated, and none keeps a placeholder: forge fills nothing in an instructions document at launch', () => {
    expect(Object.keys(TEXTS).sort()).toEqual([
      'builderInstructions',
      'constitutionDefault',
      'planInstructions',
      'reReviewInstructions',
      'reference',
      'reviewerInstructions',
      'sessionInstructions',
      'specInstructions',
      'ticketInstructions',
    ]);
    for (const [name, text] of Object.entries(TEXTS)) expect(text, name).not.toContain('{{');
    expect(TEXTS.sessionInstructions).toContain(`\`${PRODUCT_NAMES.PROGRAM} status --json\``);
    expect(TEXTS.sessionInstructions).toContain(`\`${PRODUCT_NAMES.DATA_FOLDER}/reference.md\``);
  });

  test('the installed texts name the agent\'s files by the adapter\'s fills, and leave none of them for a launch', () => {
    const texts = installedFileTextsFor(PLANTED_PROMPT_FILLS);

    expect(texts.constitutionDefault).toContain('Its `EXAMPLE.md`, its `CONTRIBUTING.md`');
    for (const [name, text] of Object.entries(texts)) {
      expect(text, name).not.toMatch(/\{\{(?:askUserTool|webFetchTool|webSearchTool|instructionFile|agentConfigurationPaths)\}\}/);
    }
  });

  test('neither the session instructions nor a default names a retired verb, hook or file', () => {
    for (const [name, text] of Object.entries(TEXTS)) {
      if (name === 'reference') continue;
      for (const retiredName of RETIRED_NAMES) expect(text, `${name} names ${retiredName}`).not.toContain(retiredName);
    }
  });

  test('the session instructions are the last brief, the one whose presence marks the files installed', () => {
    const briefs = AGENT_INSTALL.parts.find((part) => part.writing === 'briefs');
    expect(briefs?.writing === 'briefs' ? briefs.files.at(-1)?.name : null).toBe('sessionInstructions');
  });

  test('neither skill nor the reference names a Claude-only tool', () => {
    const filePaths = ['skills/forge-po/SKILL.md', 'resources/templates/Reference.md', 'skills/forge-pipeline/SKILL.md'];
    for (const filePath of filePaths) {
      const text = readFileSync(join(CHECKOUT_DIRECTORY, filePath), 'utf8');
      for (const claudeOnlyToolName of CLAUDE_ONLY_TOOL_NAMES) expect(text, `${filePath} names ${claudeOnlyToolName}`).not.toContain(claudeOnlyToolName);
    }
  });
});

describe('the installed bundles', () => {
  test('a bundle\'s text quotes the adapter\'s line for running each bundle, never a line of its own', () => {
    const texts = installedSkillFileTexts(PLANTED_BUNDLE_LINES);

    expect(texts[PRODUCT_NAMES.PRODUCT_OWNER_SKILL]?.get('SKILL.md')).toContain(`says "run bundle ${PRODUCT_NAMES.PRODUCT_OWNER_SKILL}".`);
    for (const installedName of Object.values(INSTALLED_SKILL_NAMES)) {
      for (const [pathInFolder, text] of texts[installedName] ?? new Map<string, string>()) expect(text, `${installedName}/${pathInFolder}`).not.toMatch(/\{\{\w+\}\}/);
    }
  });

  test('with the shipped adapter\'s line, each bundle file is byte for byte the frozen install\'s', () => {
    const frozenTexts = (JSON.parse(readFileSync(FROZEN_INSTALL_TABLE_PATH, 'utf8')) as { texts: Record<string, string> }).texts;
    const adapter     = agentAdapterOfThisProcess();
    const texts       = installedSkillFileTexts(adapter);

    for (const installedName of Object.values(INSTALLED_SKILL_NAMES)) {
      const bundleFolder = adapter.installer.instructionBundleFolderOf(installedName);
      for (const [pathInFolder, text] of texts[installedName] ?? new Map<string, string>()) {
        expect(text, `${bundleFolder}/${pathInFolder}`).toBe(frozenTexts[`${bundleFolder}/${pathInFolder}`] ?? '');
      }
    }
  });
});
