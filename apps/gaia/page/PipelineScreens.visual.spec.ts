/**
 * The visual pass's pipeline screens: the setup's steps, view and edit mode with their dialogs and panels, and a board document's editor,
 * each painted from its fixture as a whole document a browser opens, in both themes, each showing the state its artboard draws.
 */
import { describe, expect, test } from 'bun:test';

import { SCREEN_THEMES } from './testing/ArtboardScreens.tsx';
import { MarkupTree }    from './testing/MarkupTree.ts';
import {
  BOARD_DOCUMENT_SCREENS,
  boardDocumentScreenDocumentOf,
  boardDocumentScreenMarkupOf,
  PIPELINE_EDIT_SCREENS,
  PIPELINE_VIEW_SCREENS,
  pipelineViewScreenDocumentOf,
  pipelineViewScreenMarkupOf,
  setupScreenDocumentOf,
  setupScreenMarkupOf
} from './testing/PipelineArtboards.tsx';
import { COLOUR_VALUE, ScreenMarkupChecks } from './testing/ScreenMarkupChecks.ts';
import { SETUP_SCREENS }                    from './testing/SetupArtboards.ts';

const BOARD_DOCUMENT_SCREEN_STATES: Readonly<Record<string, readonly string[]>> = {
  ED1: [
    'Pipeline',
    'Builder',
    'Instructions',
    'forge/agents/builder.md',
    'Your copy',
    'e85a',
    'Draft saved',
    'Forge\'s default changed since you copied it.',
    'See what changed',
    'Back to forge\'s default',
    'Pipeline agent',
    'Ask first',
    'Auto-apply',
    'Done',
  ],
  ED2: ['Pipeline', 'Plan', '.forge/agents/planner.md', 'Forge\'s default', 'b61e', 'Read only', 'Back', 'Copy and change'],
  ED4: ['forge/agents/builder.md', 'Your copy', 'Draft saved', 'Pipeline agent', 'Conversation', 'Ask first', 'Auto-apply'],
  ED5: ['forge/agents/builder.md', 'How you work', 'Pipeline agent', 'Conversation', 'Ask first', 'Auto-apply'],
  ED6: ['.forge/agents/builder.md', 'Forge\'s default', 'c4d9', 'Read only', 'Changes since a71f', 'Forge\'s default changed since you copied it. +1, ~1', 'Back to your copy'],
  ED8: [
    'Pipeline',
    'Board artifacts',
    'Constitution',
    'forge/constitution.md',
    '9b3e',
    'Draft saved',
    'Pipeline agent',
    'Working',
    'Ask first',
    'Auto-apply',
    'C1 · line 9',
    'applied',
    'C2 · line 4',
    'answering',
    'Done',
  ],
};

describe('the board document screens', () => {
  test('ED1, ED2, ED4, ED5, ED6 and ED8 are each painted once, from their own artboard source', () => {
    expect(BOARD_DOCUMENT_SCREENS.map((screen) => [screen.artboard, screen.designFile])).toEqual([
      ['ED1', 'colour-PA-InstructionsEditor.dc.html'],
      ['ED2', 'colour-PA-InstructionsDefault.dc.html'],
      ['ED4', 'colour-PB-EditorCode.dc.html'],
      ['ED5', 'colour-PB-EditorSplit.dc.html'],
      ['ED6', 'colour-PB-InstructionsChanged.dc.html'],
      ['ED8', 'colour-PC-ConstitutionEditor.dc.html'],
    ]);
  });

  test('each screen shows the state its artboard draws, and only a document that can change has the agent beside it', () => {
    for (const screen of BOARD_DOCUMENT_SCREENS) {
      const tree = MarkupTree.parse(boardDocumentScreenMarkupOf(screen));
      const text = MarkupTree.textOf(tree);
      for (const shown of BOARD_DOCUMENT_SCREEN_STATES[screen.artboard] ?? []) expect([screen.artboard, shown, text.includes(shown)]).toEqual([screen.artboard, shown, true]);
      expect([screen.artboard, ScreenMarkupChecks.elementsLabelled(tree, 'Pipeline agent').length === 1]).toEqual([screen.artboard, !['ED2', 'ED6'].includes(screen.artboard)]);
    }
  });

  test('a screen holds no colour of its own, and its document names its theme and links the documents\' stylesheet', () => {
    for (const screen of BOARD_DOCUMENT_SCREENS) {
      for (const inlineStyle of ScreenMarkupChecks.inlineStylesOf(boardDocumentScreenMarkupOf(screen))) expect(inlineStyle).not.toMatch(COLOUR_VALUE);
      for (const theme of SCREEN_THEMES) {
        const screenDocument = boardDocumentScreenDocumentOf(screen, theme);
        expect([screenDocument.includes(`<html lang="en" data-theme="${theme}">`), screenDocument.includes('.board-document-page')]).toEqual([true, true]);
      }
    }
  });
});

/** What each screen of view mode shows, in the words the page draws, by its mark. */
const PIPELINE_VIEW_SCREEN_STATES: Readonly<Record<string, readonly string[]>> = {
  PV1: ['Your pipeline', 'Spec, then plan', 'You approve the code', 'Version 3 · applied 08:30 by you · a draft with 4 changes', 'Continue editing', 'lint'],
  PV2: ['Earlier versions', 'Version 2', 'Applied 10 November, 11:40', 'Version 1', 'Applied at setup, 3 November'],
  PV3: ['Artifacts', 'With the ticket', 'Delivered by Spec', 'Delivered by Plan', 'Delivered by Architecture check', 'Expects', 'Exactly one', 'Signed off at', 'Stored in: Files'],
  PV4: ['Gates', 'Last 30 runs', 'Prepare', 'install', 'Typical time: 12 s', 'lint', '6 red', 'e2e', 'playwright test', 'apps/web', 'All gates'],
  PV5: ['Version 2, applied 10 November. Read only.', 'Back to the current version', 'Roll back to this version'],
  PV6: ['Roll back to version 2? It is applied as version 4.', 'The 4 changes of your draft are discarded.', 'Cancel', 'Roll back'],
  PV7: ['Board artifacts', 'Constitution', 'constitution.md', 'Used by Spec, Plan, Builder, Reviewer, Re-review', 'Instructions', 'Your copy', 'Forge\'s default', 'This board\'s'],
  PV8: ['Help', 'The pipeline', 'Hook point', 'Marks', 'A ticket passes it by', 'Moving a hook', 'Put it back'],
  SU7: ['Your pipeline', 'Single ticket', 'Version 1 · applied just now', 'Edit pipeline'],
};

/** What each screen of edit mode shows, in the words the page draws, by its mark. */
const PIPELINE_EDIT_SCREEN_STATES: Readonly<Record<string, readonly string[]>> = {
  PE1:  ['Your pipeline', 'Draft · from version 3', 'Single ticket', 'Spec, then plan', 'You approve the code', 'Airlock only', 'Discard changes', 'Update pipeline'],
  PE8:  ['Artifacts', 'Delivered by Plan', 'plan.md', 'Used by', 'Builder', 'Stored in: Files', 'Change'],
  PD15: ['Where tickets\' artifacts are stored', 'Stored in', 'In use', 'Team database', 'Not reachable from this machine', 'Choose another place to save', 'Cancel', 'Save'],
  PD16: ['Store new tickets\' artifacts in Team database?', 'The change takes effect with Update pipeline.', 'Store in Team database', 'Keep Files'],
  PE2:  ['Draft · from version 1', 'Approve the ticket', 'Nothing changed yet', 'Discard changes', 'Update pipeline'],
  PE4:  ['Draft · from version 3', 'ReviewOff', 'Airlock merge', 'Done on main', 'Update pipeline'],
  PE7:  ['Discard 4 changes?', 'Keep editing', 'Discard'],
  PE3:  ['Single ticket', 'Dormant · after the plan · 1 hook kept', 'Show the kept hook', 'Test criteria', 'Add a hook'],
  PE5:  ['Test criteria can\'t go after the ticket', 'which signs off', 'Nothing was written.'],
  PE6:  ['Changelog note has no instructions yet', 'Not updated: 1 problem, at Changelog note', 'Write'],
  PE10: ['Move here', 'Architecture check', 'Post to #storefront'],
  PE11: ['Moving Architecture check. Up and Down to move, Enter to place, Escape to cancel.', 'Architecture check: after the review, 2 of 3', 'Move here'],
  PD1:  ['Edit hook', 'Runs after the build, before review', 'forge/agents/hook-2.md', 'Delivered by Plan', 'Delivers', 'Returns the work', 'Remove hook', 'Save'],
  PD2:  ['Add a hook', 'Runs after the build, before review', 'No instructions yet', 'Give it the code first', 'Give it a name', 'Add hook'],
  PD3:  ['Edit hook', 'Runs after Approve the code, before the merge', 'Reads', 'staging.example.com', 'Not for a hook that gets the code.', 'Halts for you'],
  PD25: ['Add a hook', 'Agent', 'Command', 'You', 'You must sign off', 'You also see', 'Show me', 'Choose at least one file to sign off'],
  PD26: ['Runs after the plan, before your approval', 'Delivered by Spec', 'Delivered by Plan', 'No code exists before the build.'],
  PD27: ['Runs after the merge, once the ticket is on main', 'Delivered by Spec', 'The ticket is on main; nothing after the merge holds it.'],
  PD28: ['Runs after the build, before review', 'hooks.slack.com', 'SLACK_WEBHOOK_URL', 'Add a secret'],
  PD29: ['worktree', 'May change the code', 'Its commits pass the gates again.'],
  PD10: [
    'Edit approval',
    'Ticket phase, after the plan',
    'Ask for this approval',
    'You must sign off',
    'plan.md',
    'test-criteria.md',
    'Delivered by Test criteria',
    'illustration-*.html',
    'Delivered by Plan · any number',
    'You also see',
    'notes-*.md',
    'What changed since the version you signed off',
    'The whole artifact',
  ],
  PD11: ['Choose an artifact', 'Delivered before this step', 'spec.md', 'In You also see', 'Moves it here', 'Delivered after this step', 'architecture-report.md'],
  PD21: ['Edit approval', 'Ticket phase, after the spec', 'spec.md', 'Delivered by Spec', 'You also see'],
  PD22: [
    'Edit approval',
    'Merge phase',
    'The code of the ticket',
    'Always',
    'Notes of earlier reviews',
    'Asked again after the merge',
    'when an agent\'s change at the merge is over',
    'For the artifacts only',
  ],
  PD4:  ['Edit step', 'Ticket phase, on the Spec, then plan route', 'How the plan is made', 'In a conversation with you', 'Delivered by Spec', 'Added by default', 'Delivers'],
  PD5:  ['Add context', 'Delivered before this step', 'constitution.md', 'Delivered after this step', 'test-criteria.md'],
  PD6:  ['spec.md is already delivered by Spec.', 'Change the refused file name to save'],
  PD7:  ['Edit step', 'Build phase', 'Delivered by Plan', 'Add an artifact', 'Bound'],
  PD17: ['Edit step', 'Ticket phase, on the Spec, then plan route', 'constitution.md', 'Added by default'],
  PD18: ['Edit step', 'Ticket phase, on the Single ticket route', 'constitution.md', 'Opus · high'],
  PD19: ['Edit step', 'Review phase', 'A snapshot of the code', 'Delivered by Plan'],
  PD20: ['Edit step', 'Review phase', 'Runs when', 'a fix is over', 'A snapshot of the code'],
  PD30: ['Over 200 turns the context may be full, and every turn spends many tokens.'],
  PE9:  ['Gates', 'Last 30 runs', 'Add a prepare step', '1m 02s', 'Define a new gate'],
  PE13: ['No runs yet', 'benchmark', 'audit', 'Runs in Build; no runs yet'],
  PE14: ['Board artifacts', 'Used by', 'Stored at', 'forge/constitution.md', 'Version', '9b3e', 'Open'],
  PE15: ['Board artifacts', 'Constitution', 'Builder', 'Your copy', 'Test criteria', 'This board\'s', 'Write'],
  PD8:  ['Edit step', 'Run build gates', 'Typical time here: 9 s', 'Add a gate', 'When a gate fails', 'Returns the work'],
  PD9:  ['Add a gate', 'Not in this step', 'e2e', 'Define a new gate'],
  PD12: ['Edit gate', 'apps/web/playwright.config.ts', 'Change in Airlock merge', 'Remove gate'],
  PD13: ['New gate', 'Runs in', 'Give it a name and a command', 'Add gate'],
  PD14: ['Edit prepare step', 'registry.npmjs.org', 'Remove prepare step'],
  PD23: ['Edit step', 'Review phase', 'Run review gates'],
  PD24: ['Edit step', 'Merge phase', 'Run merge gates', 'They run on the merged tree', 'Re-review after a conflict'],
  PD31: ['Name at least one domain', 'Name a domain to save'],
  PD32: ['Add a prepare step', 'Give it a name and a command', 'Add prepare step'],
  PD33: ['Run merge gates', 'Review is off for this board'],
  PE12: [
    'Merges main into the ticket\'s tree before the gates. A conflict goes to the builder.',
    'The builder\'s own session, resumed. Set on Builder.',
    'Returns the work, at most 2 times',
  ],
};

describe('the pipeline view screens', () => {
  test('PV1 to PV8 and SU7 are each painted once, from their own artboard source', () => {
    expect(PIPELINE_VIEW_SCREENS.map((screen) => [screen.mark, screen.designFile])).toEqual([
      ['PV1', 'colour-PG-LeftBar.dc.html'],
      ['PV2', 'colour-PA-EarlierVersions.dc.html'],
      ['PV3', 'colour-PA-ViewArtifacts.dc.html'],
      ['PV4', 'colour-PA-ViewGates.dc.html'],
      ['PV5', 'colour-PC-VersionOpened.dc.html'],
      ['PV6', 'colour-PC-RollbackConfirm.dc.html'],
      ['PV7', 'colour-PC-ViewBoardArtifacts.dc.html'],
      ['PV8', 'colour-PC-Help.dc.html'],
      ['SU7', 'colour-PO-8-Applied.dc.html'],
    ]);
  });

  test('each screen shows the state its artboard draws, in view mode', () => {
    for (const screen of PIPELINE_VIEW_SCREENS) {
      const tree = MarkupTree.parse(pipelineViewScreenMarkupOf(screen, 'light'));
      const text = MarkupTree.textOf(tree);
      for (const shown of PIPELINE_VIEW_SCREEN_STATES[screen.mark] ?? []) expect([screen.mark, shown, text.includes(shown)]).toEqual([screen.mark, shown, true]);
      expect([screen.mark, MarkupTree.elementsIn(tree, (element) => element.attributes['data-screen'] === 'view').length]).toEqual([screen.mark, 1]);
    }
  });

  test('an earlier version holds no note and no edit button, and only the rollback screen asks', () => {
    for (const screen of PIPELINE_VIEW_SCREENS) {
      const tree = MarkupTree.parse(pipelineViewScreenMarkupOf(screen, 'light'));
      const isEarlier = screen.boardRoute.item === 'version/2';
      expect([screen.mark, ScreenMarkupChecks.elementsLabelled(tree, 'An earlier version').length === 1]).toEqual([screen.mark, isEarlier]);
      expect([screen.mark, MarkupTree.elementsIn(tree, MarkupTree.withRole('alertdialog')).length]).toEqual([screen.mark, screen.mark === 'PV6' ? 1 : 0]);
    }
  });

  test('only PV8 paints the bar\'s "Help" expanded, as its help panel shows', () => {
    for (const screen of PIPELINE_VIEW_SCREENS) {
      const tree = MarkupTree.parse(pipelineViewScreenMarkupOf(screen, 'light'));
      const helpButtons = MarkupTree.elementsIn(tree, (element) => element.tag === 'button' && MarkupTree.textOf(element).trim() === 'Help');
      expect([screen.mark, helpButtons.map((button) => button.attributes['aria-expanded'])]).toEqual([screen.mark, [screen.mark === 'PV8' ? 'true' : 'false']]);
    }
  });

  test('a screen holds no colour of its own, its document names its theme, and both themes paint the same words', () => {
    for (const screen of PIPELINE_VIEW_SCREENS) {
      const texts = SCREEN_THEMES.map((theme) => {
        const markup = pipelineViewScreenMarkupOf(screen, theme);
        for (const inlineStyle of ScreenMarkupChecks.inlineStylesOf(markup)) expect(inlineStyle).not.toMatch(COLOUR_VALUE);
        expect([screen.mark, pipelineViewScreenDocumentOf(screen, theme).includes(`<html lang="en" data-theme="${theme}">`)]).toEqual([screen.mark, true]);
        return MarkupTree.textOf(MarkupTree.parse(markup)).replace(/Theme: \w+/, '');
      });
      expect([screen.mark, texts[0] === texts[1]]).toEqual([screen.mark, true]);
    }
  });
});

describe('the pipeline edit screens', () => {
  test('PE1 to PE15 and PD1 to PD33 are each painted once, from their own artboard source', () => {
    expect(PIPELINE_EDIT_SCREENS.map((screen) => [screen.mark, screen.designFile])).toEqual([
      ['PE1', 'colour-PG-LeftBarEdit.dc.html'],
      ['PE2', 'colour-PA-PipelineEmpty.dc.html'],
      ['PE4', 'colour-PG-ReviewOff.dc.html'],
      ['PE7', 'colour-PA-DiscardConfirm.dc.html'],
      ['PE8', 'colour-PG-Artifacts.dc.html'],
      ['PD15', 'colour-PA-Storage.dc.html'],
      ['PD16', 'colour-PA-StorageChange.dc.html'],
      ['PE3', 'colour-PG-SingleTicket.dc.html'],
      ['PE5', 'colour-PG-LeftBarMoveRefused.dc.html'],
      ['PE6', 'colour-PA-UpdateRefused.dc.html'],
      ['PE10', 'colour-PB-HookMoving.dc.html'],
      ['PE11', 'colour-PB-HookMovingKeyboard.dc.html'],
      ['PD1', 'colour-PG-LeftBarEditDialog.dc.html'],
      ['PD2', 'colour-PA-HookNew.dc.html'],
      ['PD3', 'colour-PA-HookScript.dc.html'],
      ['PD25', 'colour-PB-HookNewYou.dc.html'],
      ['PD26', 'colour-PB-HookTestCriteria.dc.html'],
      ['PD27', 'colour-PB-HookChangelog.dc.html'],
      ['PD28', 'colour-PB-HookPost.dc.html'],
      ['PD29', 'colour-PC-HookMayChangeCode.dc.html'],
      ['PD10', 'colour-PG-SignoffEdit.dc.html'],
      ['PD11', 'colour-PA-ApprovalChoose.dc.html'],
      ['PD21', 'colour-PB-ApprovalSpec.dc.html'],
      ['PD22', 'colour-PB-ApprovalCode.dc.html'],
      ['PD4', 'colour-PG-PlanStep.dc.html'],
      ['PD5', 'colour-PG-PlanStepAddContext.dc.html'],
      ['PD6', 'colour-PA-DeliversRefused.dc.html'],
      ['PD7', 'colour-PG-LeftBarEditStep.dc.html'],
      ['PD17', 'colour-PB-StepSpec.dc.html'],
      ['PD18', 'colour-PB-StepTicket.dc.html'],
      ['PD19', 'colour-PB-StepReviewer.dc.html'],
      ['PD20', 'colour-PB-StepReReview.dc.html'],
      ['PD30', 'colour-PC-BoundWarning.dc.html'],
      ['PE12', 'colour-PB-PipelineDetailsMerge.dc.html'],
      ['PE9', 'colour-PA-Gates.dc.html'],
      ['PE13', 'colour-PB-GatesNoRuns.dc.html'],
      ['PD8', 'colour-PG-GateEdit.dc.html'],
      ['PD9', 'colour-PA-GateAddMenu.dc.html'],
      ['PD12', 'colour-PA-GateEditDefinition.dc.html'],
      ['PD13', 'colour-PA-GateNew.dc.html'],
      ['PD14', 'colour-PA-PrepareEdit.dc.html'],
      ['PD23', 'colour-PB-GatesReview.dc.html'],
      ['PD24', 'colour-PB-AirlockMerge.dc.html'],
      ['PD31', 'colour-PC-NetworkRefused.dc.html'],
      ['PD32', 'colour-PC-PrepareNew.dc.html'],
      ['PD33', 'colour-PC-AirlockMergeReviewOff.dc.html'],
      ['PE14', 'colour-PB-ArtifactsBoardArtifact.dc.html'],
      ['PE15', 'colour-PC-BoardArtifacts.dc.html'],
    ]);
  });

  test('each screen shows the state its artboard draws, in edit mode', () => {
    for (const screen of PIPELINE_EDIT_SCREENS) {
      const tree = MarkupTree.parse(pipelineViewScreenMarkupOf(screen, 'light'));
      const text = MarkupTree.textOf(tree);
      for (const shown of PIPELINE_EDIT_SCREEN_STATES[screen.mark] ?? []) expect([screen.mark, shown, text.includes(shown)]).toEqual([screen.mark, shown, true]);
      expect([screen.mark, MarkupTree.elementsIn(tree, (element) => element.attributes['data-screen'] === 'edit').length]).toEqual([screen.mark, 1]);
    }
  });

  test('only PE7 asks to discard, and only PE2 says nothing changed yet', () => {
    for (const screen of PIPELINE_EDIT_SCREENS) {
      const tree = MarkupTree.parse(pipelineViewScreenMarkupOf(screen, 'light'));
      expect([screen.mark, MarkupTree.elementsIn(tree, MarkupTree.withRole('alertdialog')).length]).toEqual([screen.mark, screen.mark === 'PE7' ? 1 : 0]);
      expect([screen.mark, MarkupTree.textOf(tree).includes('Nothing changed yet')]).toEqual([screen.mark, screen.mark === 'PE2']);
    }
  });

  test('a screen holds no colour of its own, its document names its theme, and both themes paint the same words', () => {
    for (const screen of PIPELINE_EDIT_SCREENS) {
      const texts = SCREEN_THEMES.map((theme) => {
        const markup = pipelineViewScreenMarkupOf(screen, theme);
        for (const inlineStyle of ScreenMarkupChecks.inlineStylesOf(markup)) expect(inlineStyle).not.toMatch(COLOUR_VALUE);
        expect([screen.mark, pipelineViewScreenDocumentOf(screen, theme).includes(`<html lang="en" data-theme="${theme}">`)]).toEqual([screen.mark, true]);
        return MarkupTree.textOf(MarkupTree.parse(markup)).replace(/Theme: \w+/, '');
      });
      expect([screen.mark, texts[0] === texts[1]]).toEqual([screen.mark, true]);
    }
  });
});

/** What each Tickets screen shows, in the words the page draws, by its title. */
const SETUP_SCREEN_STATES: Readonly<Record<string, readonly string[]>> = {
  'SU0': [
    'Not set up yet',
    '~/development/example-storefront',
    'Set up Example Storefront\'s pipeline',
    'Every answer is saved as you go',
    'Start with the agent',
    '4 tickets wait for a pipeline; none of them builds yet.',
  ],
  'SU1': [
    'Setting up · step 1 of 5',
    'How are your agents paid for?',
    'Found',
    'Subscription',
    'Default',
    'Cap per launch',
    'Not started',
    'It starts when you continue.',
    'Continue to research',
  ],
  'SU1b': ['No agent program found', 'Install Example Agent to continue'],
  'SU1c': ['Not set', 'Set it and restart Hephaestus.', 'Set the API key to continue'],
  'SU1d': ['Enter an amount above 0, such as 5 or 2.50.', 'Fix the cap to continue'],
  'SU2':  [
    'Setting up · step 2 of 5',
    'Did the agent read your repository right?',
    'What the agent found',
    'Can be a gate',
    'Needs network',
    'Not right',
    'Proposal ready',
    'I read 23 files and ran nothing.',
  ],
  'SU2b': ['Still reading', 'Working', 'The agent is still reading'],
  'SU2c': ['About browser-tests'],
  'SU4':  [
    'Are these the rules every agent works by?',
    'forge/constitution.md',
    '1 question for you',
    'Are prices whole cents in the admin app too?',
    'Recommended',
    'Answer 1 question to continue',
  ],
  'SU4b': ['Drafting', 'Writing the first draft', 'The agent is still writing'],
  'SU4c': ['You left off here on 10 November.'],
  'SU5':  [
    'Is this how every ticket should travel?',
    'Proposed',
    'Board artifacts',
    '2 questions for you',
    'e2e',
    'Architecture check',
    'Answer 2 questions to continue',
    'Continue to apply',
  ],
  'SU5-proposing': ['Working', 'The agent is still proposing'],
  'SU5b':          ['Gates', 'Build, benchmark: 9 s', 'Pipeline agent'],
  'SU5c':          ['Failed', 'It ended before it finished the proposal.', 'What it proposed so far is kept in the draft.', 'Start again', 'Start the agent again to continue'],
  'SU5d':          ['1 question for you', 'a Yes, at merge only', 'e2e now runs in Airlock merge only.', 'Answer 1 question to continue'],
  'SU5e':          ['Proposal ready', 'Architecture check returns the work at most 2 times.'],
  'SU5f':          ['Artifacts', 'Delivered by Plan', 'Stored in: Files'],
  'SU6':           ['Apply this pipeline?', '3 files, as one commit to main', 'forge/agents/reviewer.md', 'Becomes version 1', 'Stored in', 'Apply pipeline'],
  'SU6b':          ['Where tickets\' artifacts are stored', 'Save'],
  'SU6c':          ['Pipeline setup S1 was not applied: forge/constitution.md already exists on the main line', 'Apply pipeline'],
  'SU6d':          ['Applying'],
};

/** What the setup leaves out: the bar's status line and controls, the running versions, the not-launched banners and the question panel. */
const LEFT_OUT_OF_SETUP = ['wait on you', 'Pause', 'Open in new tab', 'Restart Hephaestus', 'is not launched', 'saved as you go ·', 'Draft · from version', 'Update pipeline'];

/** The step the forge bar's indicator marks current, by its label; `null` with no indicator in the bar. */
function currentSetupStepOf(markup: string): string | null {
  const forgeBar = MarkupTree.onlyElementIn(MarkupTree.parse(markup), (element) => element.attributes['class'] === 'gaia-forge-frame-bar');
  const [stepper] = ScreenMarkupChecks.elementsLabelled(forgeBar, 'Setup steps');
  if (stepper === undefined) return null;
  const [currentStep] = MarkupTree.elementsIn(stepper, (element) => element.attributes['aria-current'] === 'step');
  return currentStep === undefined ? '' : MarkupTree.textOf(currentStep);
}

/** The step each setup screen's frame shows, by its mark; the welcome shows none. */
const SHOWN_STEP_OF_SETUP_SCREEN: Readonly<Record<string, string | null>> = {
  SU0: null, SU1: 'Billing', SU2: 'Research', SU4: 'Constitution', SU5: 'Pipeline', SU6: 'Apply',
};

describe('the setup screens', () => {
  test('SU0 to SU6d are each painted once, from their own artboard source, SU3 not built and SU7 a screen of view mode', () => {
    expect(SETUP_SCREENS.map((screen) => [screen.mark, screen.designFile])).toEqual([
      ['SU0', 'onboarding/Main.dc.html'],
      ['SU1', 'colour-PO-1-Billing.dc.html'],
      ['SU1b', 'colour-PB-BillingNoAgent.dc.html'],
      ['SU1c', 'colour-PB-BillingKeyMissing.dc.html'],
      ['SU1d', 'colour-PB-BillingCapInvalid.dc.html'],
      ['SU2', 'colour-PO-2-Research.dc.html'],
      ['SU2b', 'colour-PO-2b-ResearchRunning.dc.html'],
      ['SU2c', 'colour-PB-ResearchNotRight.dc.html'],
      ['SU4', 'colour-PO-4-Constitution.dc.html'],
      ['SU4b', 'colour-PO-4b-ConstitutionDrafting.dc.html'],
      ['SU4c', 'colour-PC-SetupResume.dc.html'],
      ['SU5', 'colour-PO-6-Pipeline.dc.html'],
      ['SU5-proposing', null],
      ['SU5b', 'colour-PO-6b-PipelineGates.dc.html'],
      ['SU5c', 'colour-PO-6c-PipelineAgentFailed.dc.html'],
      ['SU5d', 'colour-PB-PipelineAnswered.dc.html'],
      ['SU5e', 'colour-PB-PipelineAllAnswered.dc.html'],
      ['SU5f', 'colour-PB-SetupArtifacts.dc.html'],
      ['SU6', 'colour-PO-7-Apply.dc.html'],
      ['SU6b', 'colour-PO-7b-ApplyStorage.dc.html'],
      ['SU6c', 'colour-PO-7c-ApplyRefused.dc.html'],
      ['SU6d', 'colour-PB-Applying.dc.html'],
    ]);
  });

  test('each screen shows the state its artboard draws, and nothing of the forge but the setup', () => {
    for (const screen of SETUP_SCREENS) {
      const markup = setupScreenMarkupOf(screen, 'light');
      const text = MarkupTree.textOf(MarkupTree.parse(markup));
      for (const shown of SETUP_SCREEN_STATES[screen.mark] ?? []) expect([screen.mark, shown, text.includes(shown)]).toEqual([screen.mark, shown, true]);
      for (const leftOut of LEFT_OUT_OF_SETUP) expect([screen.mark, leftOut, text.includes(leftOut)]).toEqual([screen.mark, leftOut, false]);
      expect([screen.mark, markup.includes('class="board-header"'), markup.includes('gaia-forge-frame-bar-status'), markup.includes('board-question-panel')])
        .toEqual([screen.mark, false, false, false]);
    }
  });

  test('the indicator marks the step the frame shows, none on the welcome, and the agent\'s panel stands beside each step but Apply or a side panel', () => {
    for (const screen of SETUP_SCREENS) {
      const markup = setupScreenMarkupOf(screen, 'light');
      const tree = MarkupTree.parse(markup);
      const shownStep = SHOWN_STEP_OF_SETUP_SCREEN[screen.mark];
      if (shownStep !== undefined) expect([screen.mark, currentSetupStepOf(markup)]).toEqual([screen.mark, shownStep]);
      const frameStep = MarkupTree.elementsIn(tree, (element) => element.attributes['data-setup-frame-step'] !== undefined)[0]?.attributes['data-setup-frame-step'] ?? null;
      const panelIsShown = ScreenMarkupChecks.elementsLabelled(tree, 'Pipeline agent').length > 0;
      const sidePanelIsOpen = screen.painted.gatesPanel !== undefined || screen.painted.artifactsPanel !== undefined;
      expect([screen.mark, panelIsShown]).toEqual([screen.mark, frameStep !== null && frameStep !== 'apply' && !sidePanelIsOpen]);
    }
  });

  test('a screen holds no colour of its own, its document names its theme, and both themes paint the same words', () => {
    for (const screen of SETUP_SCREENS) {
      const texts = SCREEN_THEMES.map((theme) => {
        const markup = setupScreenMarkupOf(screen, theme);
        for (const inlineStyle of ScreenMarkupChecks.inlineStylesOf(markup)) expect(inlineStyle).not.toMatch(COLOUR_VALUE);
        expect([screen.mark, setupScreenDocumentOf(screen, theme).includes(`<html lang="en" data-theme="${theme}">`)]).toEqual([screen.mark, true]);
        return MarkupTree.textOf(MarkupTree.parse(markup)).replace(/Theme: \w+/, '');
      });
      expect([screen.mark, texts[0] === texts[1]]).toEqual([screen.mark, true]);
    }
  });
});

/** What each Tracks artboard shows, in the words the page draws, by its mark. */
