/**
 * The markdown artifacts of the fixture's ticket `#004` in the states the editor draws: the spec drafted, with an edit proposed, typed on
 * in Split, and its agent asking User; read only past its step; and the hook Test criteria's file changed since it was signed off. Each
 * state is the ticket's artifacts Gaia's relay serves with each version's text, beside the agent's transcript. Test-only.
 */
import type { BoardDecisionDocument }                 from '../../@types/board/BoardDecisionDocuments.ts';
import type { BoardDocument }                         from '../../@types/board/BoardDocument.ts';
import type { BoardPipelineRecordDefinitionDocument } from '../../@types/board/BoardPipelineRecordDocuments.ts';
import type { BoardTicketDocument }                   from '../../@types/board/BoardTicketDocuments.ts';
import type { BoardTranscriptEntryDocument }          from '../../@types/board/ConversationDocument.ts';
import type {
  BoardArtifactDelivererDocument,
  BoardArtifactSessionDocument,
  BoardArtifactSignOffDocument,
  BoardArtifactStepStandingDocument,
  BoardArtifactVersionDocument,
  BoardTicketArtifactDocument,
  GaiaTicketArtifactsDocument
} from '../../@types/board/TicketArtifactsDocuments.ts';
import type { BoardCommentAnchorDocument, BoardDocumentMessageDocument, BoardDocumentProposalDocument } from '../../@types/board/TicketDocumentsDocument.ts';
import { ArtifactEditorModel, type EditedArtifact }                                                     from '../views/documents/ArtifactEditorModel.ts';
import { boardStateFixture, exampleTicket }                                                             from './BoardStateFixture.ts';
import { exampleRecordDefinition, pipelineVersionReadingOf }                                            from './PipelineFixture.ts';
import { exampleTicketPipeline }                                                                        from './TicketPipelineFixture.ts';
import { exampleTranscriptEntry }                                                                       from './TranscriptEntryFixture.ts';

export const DOCUMENTS_TICKET_ID = '004';

export const DOCUMENTS_PROJECT = 'Example Storefront';

export const SPEC_AGENT_JOB_ID = 'J31';

const OPEN_QUESTION = '- Does the saved choice (dashed in the diagram) exist yet, or does this ticket add it?';

export const SPEC_MARKDOWN = [
  '# Account pages dark mode',
  '',
  '> Ticket `#004` · Example Storefront · spec v4',
  '',
  '## 1 Problem',
  '',
  'The account pages ignore the system\'s dark setting. Everything else in the storefront follows it, so `/account` flashes white at night.',
  '',
  '## 2 Outcome',
  '',
  'Every page under `/account` follows the visitor\'s system colour scheme, with no white flash on load.',
  '',
  '## 3 Behaviour',
  '',
  'The theme resolves once, before the first paint, from the system setting. With no setting the page falls back to light.',
  '',
  '```mermaid Theme flow',
  'flowchart LR',
  '  System[System setting] --> Resolver[Theme resolver]',
  '  Stored[Saved choice] -.-> Resolver',
  '  Resolver --> Paint[First paint]',
  '  Paint --> Account[Account pages]',
  '```',
  '',
  '## 4 Acceptance',
  '',
  '- [ ] **A1** With the system set to dark, `/account` paints dark on its first frame.',
  '- [ ] **A2** Switching the system setting re-themes an open page within one frame.',
  '- [ ] **A3** Every account page passes 4.5:1 contrast in both themes.',
  '- [ ] **A4** Order history images keep their own colours.',
  '',
  '## 5 Out of scope',
  '',
  '- A theme toggle in the account menu (a later ticket).',
  '- Email templates.',
  '',
  '## 6 Open questions',
  '',
  OPEN_QUESTION,
].join('\n');

const A3_BEFORE = '- [ ] **A3** Every account page passes 4.5:1 contrast in both themes.';

const A3_AFTER = '- [ ] **A3** `bun run check:contrast` reports no text pair under 4.5:1 on any `/account` page, in light and in dark.';

export const SPEC_MARKDOWN_V6 = SPEC_MARKDOWN.replace(A3_BEFORE, A3_AFTER).replace('(a later ticket)', '(ticket #011)').replace('spec v4', 'spec v6');

export const PLAN_MARKDOWN = [
  '# Plan · Account pages dark mode',
  '',
  '## Approach',
  '',
  'We resolve the theme before the first paint with a small script in the document head, so no account page renders light first. '
    + 'The pages stop hard-coding colours and read the design tokens.',
  '',
  '## Changes',
  '',
  '- Add a `ThemeResolver.ts` next to the other theme code in `src/theme/`. It reads `prefers-color-scheme` and sets `data-theme` on the root.',
  '- Add a few functions to `utils/networkUtil.ts` to read and store the saved choice: `fetchThemeChoice`, `storeThemeChoice`.',
  '- Modify the profile contract and bump it to v2 with this data model:',
  '',
  '  ```ts',
  '  interface ProfileV2 {',
  '    id: string;',
  '    themeChoice: \'system\' | \'light\' | \'dark\';',
  '  }',
  '  ```',
  '',
  '- Each page under `pages/account/` drops its hard-coded colours.',
  '- Remove `light-only.css`; the tokens replace it.',
  '- Put the theme switch on the settings page, hidden until the toggle ticket ships.',
  '',
  '## Order',
  '',
  '1. Contract v2, so the network functions have a type to return.',
  '2. Resolver, then the pages; A1 and A2 can be checked after this step.',
  '3. Remove the stylesheet last.',
].join('\n');

/** The line, from 1, that holds the text first. */
export function lineOf(markdown: string, text: string): number {
  return markdown.split('\n').findIndex((line) => line.includes(text)) + 1;
}

function lines(from: number, to: number = from) {
  return { from, to };
}

function previewAnchor(versionNumber: number, line: number, sectionPath: readonly string[], quote: string): BoardCommentAnchorDocument {
  return {
    view: 'preview', versionNumber, lines: lines(line), columns: null, sectionPath, quote, surroundingLines: lines(Math.max(1, line - 2), line + 2), diagram: null,
  };
}

type MessageFields = Partial<BoardDocumentMessageDocument> & Pick<BoardDocumentMessageDocument, 'messageId' | 'text'>;

function message(fields: MessageFields): BoardDocumentMessageDocument {
  return {
    commentNumber:  null,
    decisionId:     null,
    answer:         null,
    anchor:         null,
    placement:      null,
    orphaned:       false,
    from:           'person',
    state:          'sent',
    queuedAt:       '2026-11-24T12:40:00',
    deliveryNumber: null,
    agentTurn:      null,
    ...fields,
  };
}

const C1_LINE = lineOf(SPEC_MARKDOWN, 'With no setting the page falls back to light.');

const A3_LINE = lineOf(SPEC_MARKDOWN, '**A3**');

const REQUEST = message({
  messageId: 'M1', text: 'Spec for dark mode on the account pages. Follow the system setting; a toggle can come later.', agentTurn: 1, deliveryNumber: 1
});

const C1 = message({
  messageId:      'M2',
  commentNumber:  1,
  anchor:         previewAnchor(3, C1_LINE, ['3 Behaviour'], 'With no setting the page falls back to light.'),
  placement:      lines(C1_LINE),
  text:           'And someone who picked dark on the old site?',
  state:          'applied',
  agentTurn:      2,
  deliveryNumber: 2,
});

const C2_ANCHOR = previewAnchor(4, A3_LINE, ['4 Acceptance', 'A3'], 'Every account page passes 4.5:1 contrast in both themes.');

const C2 = message({
  messageId: 'M3', commentNumber: 2, anchor: C2_ANCHOR, placement: lines(A3_LINE), text: 'How would a reviewer check this? Name the check.', agentTurn: 3, deliveryNumber: 3,
});

function proposal(fields: Partial<BoardDocumentProposalDocument> & Pick<BoardDocumentProposalDocument, 'proposalId' | 'edits'>): BoardDocumentProposalDocument {
  return {
    jobId:            SPEC_AGENT_JOB_ID,
    baseNumber:       null,
    summary:          '',
    answersMessageId: null,
    forSpecNumber:    null,
    state:            'applied',
    appliedNumber:    null,
    at:               '2026-11-24T12:30:00',
    headLines:        null,
    ...fields,
  };
}

const FIRST_DRAFT = proposal({
  proposalId:       'P1',
  answersMessageId: 'M1',
  appliedNumber:    1,
  edits:            [{
    fromLine: 1, toLine: 0, originalLines: [], replacementLines: SPEC_MARKDOWN.split('\n').slice(0, 35)
  }],
});

const SAVED_CHOICE_EDIT = proposal({
  proposalId:       'P2',
  baseNumber:       3,
  answersMessageId: 'M2',
  appliedNumber:    4,
  edits:            [
    {
      fromLine: 20, toLine: 19, originalLines: [], replacementLines: ['  Stored[Saved choice] -.-> Resolver']
    },
    {
      fromLine: 37, toLine: 36, originalLines: [], replacementLines: ['## 6 Open questions', '', OPEN_QUESTION]
    },
  ],
});

const CONTRAST_EDIT_PROPOSED = proposal({
  proposalId:       'P3',
  baseNumber:       4,
  answersMessageId: 'M3',
  state:            'proposed',
  summary:          'A3 names the contrast check.',
  headLines:        lines(A3_LINE),
  edits:            [{
    fromLine: A3_LINE, toLine: A3_LINE, originalLines: [A3_BEFORE], replacementLines: [A3_AFTER]
  }],
});

/** A file of the ticket as the editor reads it: the ticket's artifacts, the file's name, and each version's text by its SHA-256. */
export interface EditedFileFixture {
  readonly artifacts: GaiaTicketArtifactsDocument;
  readonly fileName:  string;
  readonly texts:     Readonly<Record<string, string>>;
}

/** A SHA-256 in the list's form whose first four digits, the ones a view shows, are the given ones. */
export function versionHashOf(digits: string): string {
  return digits.padEnd(64, '0');
}

const SPEC_RUN = 'run-spec-1';

function specDeliverer(by: 'agent' | 'person'): BoardArtifactDelivererDocument {
  return by === 'agent' ? {
    kind: 'agent', rowId: 'spec', runIdentity: SPEC_RUN, jobId: SPEC_AGENT_JOB_ID
  } : { kind: 'person', rowId: 'spec' };
}

function artifactVersion(number: number, digits: string, at: string, deliveredBy: BoardArtifactDelivererDocument): BoardArtifactVersionDocument {
  return {
    number, version: versionHashOf(digits), byteCount: 2048, at, deliveredBy, madeFrom: null
  };
}

interface SpecFields {
  readonly headNumber?:   number;
  readonly headBy?:       'agent' | 'person';
  readonly headAt?:       string;
  readonly markdown?:     string;
  readonly messages?:     readonly BoardDocumentMessageDocument[];
  readonly proposals?:    readonly BoardDocumentProposalDocument[];
  readonly signOffs?:     readonly BoardArtifactSignOffDocument[];
  readonly stepStanding?: BoardArtifactStepStandingDocument;
  readonly freshStart?:   BoardArtifactSessionDocument['freshStart'];
}

/** The spec's version `n` is shown as `5e0n`. */
function specDigitsOf(number: number): string {
  return `5e0${number}`;
}

const NOT_DELIVERED_PLAN: BoardTicketArtifactDocument = {
  fileName:         'plan.md',
  group:            'ticket',
  deliveringRowId:  'plan',
  deliveringHookId: null,
  deliversEntry:    { fileName: 'plan.md', expects: { kind: 'exactly-one' } },
  standing:         'not-delivered-yet',
  currentVersion:   null,
  earlierVersions:  [],
  signOffs:         [],
  stepStanding:     'before-its-step',
  keptByForge:      false,
  lastWrittenAt:    null,
  session:          null,
};

function artifactsOf(artifacts: readonly BoardTicketArtifactDocument[]): GaiaTicketArtifactsDocument {
  return {
    ticketArtifactsVersion: 1,
    ticketId:               DOCUMENTS_TICKET_ID,
    storageAdapterId:       'files',
    folder:                 null,
    currentStep:            'spec',
    pipeline:               exampleTicketPipeline(),
    listing:                { verdict: 'listed', artifacts },
  };
}

function specState({
  headNumber = 4, headBy = 'agent', headAt = '2026-11-24T13:05:00', markdown = SPEC_MARKDOWN, messages = [REQUEST, C1, C2],
  proposals = [FIRST_DRAFT, SAVED_CHOICE_EDIT], signOffs = [], stepStanding = 'at-its-step', freshStart = null
}: SpecFields): EditedFileFixture {
  const head = artifactVersion(headNumber, specDigitsOf(headNumber), headAt, specDeliverer(headBy));
  const earlier = Array.from({ length: headNumber - 1 }, (_version, i) => artifactVersion(i + 1, specDigitsOf(i + 1), '2026-11-24T12:30:00', specDeliverer('agent')));
  const spec: BoardTicketArtifactDocument = {
    fileName:         'spec.md',
    group:            'ticket',
    deliveringRowId:  'spec',
    deliveringHookId: null,
    deliversEntry:    { fileName: 'spec.md', expects: { kind: 'exactly-one' } },
    standing:         'delivered',
    currentVersion:   head,
    earlierVersions:  earlier,
    signOffs,
    stepStanding,
    keptByForge:      false,
    lastWrittenAt:    null,
    session:          {
      proposalMode:  'ask-first',
      readyAtNumber: null,
      freshStart,
      agentJobId:    SPEC_AGENT_JOB_ID,
      messages,
      proposals:     proposals.map((proposal) => ({ ...proposal, offer: null })),
    },
  };
  return { artifacts: artifactsOf([spec, NOT_DELIVERED_PLAN]), fileName: 'spec.md', texts: { [head.version]: markdown } };
}

/** The file as the editor holds it, under the example pipeline, and the text of its version signed off where it differs from the head. */
export function editedFileOf(
  fixture: EditedFileFixture,
  definition: BoardPipelineRecordDefinitionDocument | null = exampleRecordDefinition(),
): { readonly artifact: EditedArtifact; readonly signedOffText: string | null } {
  const listed = fixture.artifacts.listing.verdict === 'listed' ? fixture.artifacts.listing.artifacts : [];
  const artifact = listed.find((candidate) => candidate.fileName === fixture.fileName);
  if (artifact?.currentVersion === undefined || artifact.currentVersion === null) throw new Error(`The fixture lists no ${fixture.fileName} with a version.`);
  const signedOffVersion = artifact.signOffs.at(-1)?.version ?? null;
  return {
    artifact: ArtifactEditorModel.editedArtifactOf({
      ticketId: DOCUMENTS_TICKET_ID, artifact, markdown: fixture.texts[artifact.currentVersion.version] ?? '', definition
    }),
    signedOffText: signedOffVersion === null || signedOffVersion === artifact.currentVersion.version ? null : fixture.texts[signedOffVersion] ?? null,
  };
}

function entry(cursor: number, role: string, text: string, fields: Partial<BoardTranscriptEntryDocument> = {}): BoardTranscriptEntryDocument {
  return exampleTranscriptEntry({
    cursor: `1.${cursor}`, role, text, ...fields
  });
}

/** The spec agent's first three turns: the first draft, the saved choice for `C1`, and `C2` begun, reading `package.json`. */
export const SPEC_TRANSCRIPT_WORKING: readonly BoardTranscriptEntryDocument[] = [
  entry(1, 'user', 'Write the spec.'),
  entry(2, 'assistant', 'Drafted v1: problem, outcome, behaviour with a theme-flow diagram, four acceptance checks and what stays out.'),
  entry(3, 'turn-end', ''),
  entry(4, 'user', '{"comment":"C1"}'),
  entry(5, 'assistant', 'The repo has no saved theme choice yet. I added **Saved choice** to the diagram, dashed, and listed it as an open question.'),
  entry(6, 'turn-end', ''),
  entry(7, 'user', '{"comment":"C2"}'),
  entry(8, 'tool-call', '{"file_path":"package.json"}', { toolName: 'Read', toolUseId: 'T1' }),
];

/** The first two turns: the draft and the saved choice for `C1`, the agent idle before `C2`. */
export const SPEC_TRANSCRIPT_AFTER_C1: readonly BoardTranscriptEntryDocument[] = SPEC_TRANSCRIPT_WORKING.slice(0, 6);

/** The same, with `C2`'s turn ended on the proposed edit. */
export const SPEC_TRANSCRIPT_IDLE: readonly BoardTranscriptEntryDocument[] = [
  ...SPEC_TRANSCRIPT_WORKING,
  entry(9, 'tool-result', '{"scripts":{"check:contrast":"bun scripts/contrast.ts"}}', { toolUseId: 'T1' }),
  entry(
    10,
    'assistant',
    'The repo has `check:contrast` in `package.json`; it already scans routes by glob. A3 now names it, so a reviewer runs one command instead of judging by eye.',
  ),
  entry(11, 'turn-end', ''),
];

const C3_SPLIT = message({
  messageId:     'M4',
  commentNumber: 3,
  anchor:        {
    view: 'code', versionNumber: 5, lines: lines(17, 23), columns: null, sectionPath: ['3 Behaviour', 'Theme flow'], quote: null, surroundingLines: lines(15, 25), diagram: null,
  },
  placement:      lines(17, 23),
  text:           'Server-rendered pages paint before the resolver runs. Put the server path in the flow.',
  agentTurn:      4,
  deliveryNumber: 4,
});

const C4_QUEUED = message({
  messageId:     'M5',
  commentNumber: 4,
  anchor:        previewAnchor(6, 39, ['6 Open questions'], 'Does the saved choice (dashed in the diagram) exist yet, or does this ticket add it?'),
  placement:     lines(39),
  text:          'Check the repo for a saved theme before asking me.',
  state:         'queued',
});

/** `C3` in Split: the agent reads the server's render for `C3` while User types on line 34. */
export const SPEC_TRANSCRIPT_SPLIT: readonly BoardTranscriptEntryDocument[] = [
  ...SPEC_TRANSCRIPT_IDLE,
  entry(12, 'user', '{"comment":"C3"}'),
  entry(13, 'tool-call', '{"file_path":"apps/storefront/server/render.ts"}', { toolName: 'Read', toolUseId: 'T2' }),
];

export const DOCUMENT_STATES = {
  /** The agent answers `C2`, reading `package.json`. */
  specWorking:     specState({}),
  /** The agent idle after `C1`, before `C2`. */
  specIdleAfterC1: specState({ messages: [REQUEST, C1] }),
  /** The agent waiting on User with its edit for `C2` proposed. */
  specIdle:        specState({ proposals: [FIRST_DRAFT, SAVED_CHOICE_EDIT, CONTRAST_EDIT_PROPOSED] }),
  /** Spec v6 with `C2` applied, the agent on `C3` started on v5, `C4` queued. */
  specSplit:       specState({
    headNumber: 6,
    headBy:     'person',
    headAt:     '2026-11-24T15:01:00',
    markdown:   SPEC_MARKDOWN_V6,
    messages:   [REQUEST, C1, { ...C2, state: 'applied', placement: lines(A3_LINE) }, C3_SPLIT, C4_QUEUED],
    proposals:  [FIRST_DRAFT, SAVED_CHOICE_EDIT, { ...CONTRAST_EDIT_PROPOSED, state: 'applied', appliedNumber: 5 }],
  }),
  /** The spec signed off at v4 and past its step: read only, with no comment and no agent. */
  specPastItsStep: specState({
    signOffs:     [{ version: versionHashOf(specDigitsOf(4)), approvalRowId: 'approve-the-spec', at: '2026-11-24T13:40:00' }],
    stepStanding: 'past-its-step',
  }),
  /** The spec agent's context cleared by User: its next start reads the spec as it is now. */
  specCleared: specState({ freshStart: 'clear' }),
} as const;

/** The same spec states as the editor holds them. */
export const EDITED_SPECS = {
  specWorking:     editedFileOf(DOCUMENT_STATES.specWorking).artifact,
  specIdleAfterC1: editedFileOf(DOCUMENT_STATES.specIdleAfterC1).artifact,
  specIdle:        editedFileOf(DOCUMENT_STATES.specIdle).artifact,
  specSplit:       editedFileOf(DOCUMENT_STATES.specSplit).artifact,
} as const;

export const SPEC_ANCHOR_OF_C2 = C2_ANCHOR;

/** Artboard 11's spec v4: the Behaviour's fallback on a line of its own, which the spec agent asks on, and its Open questions left to Gaia. */
export const SPEC_MARKDOWN_ASKS = SPEC_MARKDOWN
  .replace('from the system setting. With no setting', 'from the system setting.\nWith no setting')
  .replace(`\n\n${OPEN_QUESTION}`, '');

export const FALLBACK_LINE = lineOf(SPEC_MARKDOWN_ASKS, 'With no setting the page falls back to light.');

const IMAGES_LINE = lineOf(SPEC_MARKDOWN_ASKS, '**A4**');

/** A line anchor as forge makes one for its agent's question: in Code, its section path from the title down, no quote. */
function questionAnchor(line: number, sectionPath: readonly string[]): BoardCommentAnchorDocument {
  return {
    view: 'code', versionNumber: 4, lines: lines(line), columns: null, sectionPath, quote: null, surroundingLines: lines(line - 2, line + 2), diagram: null,
  };
}

/** `E7`, open: does the ticket add the saved theme choice, asked on the Behaviour's fallback line. */
export const SAVED_CHOICE_QUESTION: BoardDecisionDocument = {
  id:        'E7',
  kind:      'agent-question',
  ticketIds: [DOCUMENTS_TICKET_ID],
  jobId:     SPEC_AGENT_JOB_ID,
  askedBy:   'spec-agent',
  questions: [{
    question:    'Does this ticket add the saved theme choice?',
    header:      'spec',
    multiSelect: false,
    options:     [
      {
        letter:           'a',
        label:            'Yes, add it here',
        description:      '',
        recommended:      true,
        touches:          ['src/theme/resolveTheme.ts', 'src/account/settingsStore.ts'],
        tradeOff:         null,
        acceptanceEffect: 'Adds A5: a saved choice wins over the system setting. Size M stays.',
      },
      {
        letter:           'b',
        label:            'No, follow the system only',
        description:      '',
        recommended:      false,
        touches:          ['src/theme/resolveTheme.ts'],
        tradeOff:         null,
        acceptanceEffect: 'The saved-choice box leaves the diagram; A1 to A4 stay as they are.',
      },
      {
        letter:           'c',
        label:            'Read the old cookie once',
        description:      '',
        recommended:      false,
        touches:          ['src/account/legacyCookie.ts'],
        tradeOff:         null,
        acceptanceEffect: 'Adds A5 for the old dark setting; widens the ticket to L.',
      },
    ],
  }],
  context:   'The repo stores no theme choice today. The old site\'s dark mode lived in a cookie that the new storefront never reads.',
  openedAt:  '2026-11-24T13:05:00',
  document:  'spec',
  anchor:    questionAnchor(FALLBACK_LINE, ['Account pages dark mode', '3 Behaviour']),
  placement: lines(FALLBACK_LINE),
};

/** `E8`, answered: the forge's message to the agent, the question's line, the chosen label and User's note, and those parts apart. */
const IMAGES_ANSWER = message({
  messageId:  'M2',
  decisionId: 'E8',
  answer:     {
    question: 'Do product images in order history get a dark variant?',
    choice:   'Keep their colours, as A4 says',
    note:     'Product photos are the merchant\'s; we do not touch them.',
  },
  anchor:         questionAnchor(IMAGES_LINE, ['Account pages dark mode', '4 Acceptance']),
  placement:      lines(IMAGES_LINE),
  text:           'Do product images in order history get a dark variant?\nKeep their colours, as A4 says\n\nProduct photos are the merchant\'s; we do not touch them.',
  agentTurn:      2,
  deliveryNumber: 2,
});

/** The spec agent's first draft, where it asks `E7` and `E8`, then its turn on User's answer to `E8`. */
export const SPEC_TRANSCRIPT_ASKS: readonly BoardTranscriptEntryDocument[] = [
  entry(1, 'user', 'Write the spec.'),
  entry(
    2,
    'assistant',
    'The repo leaves two things open that change the Acceptance. I asked each one on the line it changes; the spec waits for your answers before you can approve it.',
  ),
  entry(3, 'turn-end', ''),
  entry(4, 'user', '{"answer":"E8"}'),
  entry(5, 'assistant', 'Keeping the images as they are: A4 already says so, so the spec needs no edit for `E8`.'),
  entry(6, 'turn-end', ''),
];

/** Spec v4 with `E7` open and `E8` answered. */
export const SPEC_ASKS_DOCUMENTS: EditedFileFixture = specState({ markdown: SPEC_MARKDOWN_ASKS, messages: [REQUEST, IMAGES_ANSWER], proposals: [FIRST_DRAFT] });

export const SPEC_ASKS_EDITED = editedFileOf(SPEC_ASKS_DOCUMENTS).artifact;

const TEST_CRITERIA_SIGNED_OFF = [
  '# Test criteria',
  '',
  '1. A failed delivery is retried five times.',
  '2. Each retry is logged with its attempt number.',
  '3. A delivery that fails for an hour is given up.',
  '',
].join('\n');

export const TEST_CRITERIA_MARKDOWN = [
  '# Test criteria',
  '',
  '1. A failed delivery is retried three times, with a doubling wait.',
  '2. Each retry is logged with its attempt number.',
  '3. A delivery that fails for an hour is given up.',
  '4. A given-up delivery alerts the webhook\'s owner.',
  '5. The payload of a given-up delivery is kept for a week.',
  '',
].join('\n');

const TEST_CRITERIA_RUN = 'run-hook-1-2';

function testCriteriaState(session: Partial<BoardArtifactSessionDocument>): EditedFileFixture {
  const signedOff = artifactVersion(1, '51ab', '2026-11-24T10:20:00', {
    kind: 'agent', rowId: 'hook-1', runIdentity: 'run-hook-1-1', jobId: 'J40'
  });
  const head = artifactVersion(2, '7d02', '2026-11-24T10:27:00', {
    kind: 'agent', rowId: 'hook-1', runIdentity: TEST_CRITERIA_RUN, jobId: 'J41'
  });
  const testCriteria: BoardTicketArtifactDocument = {
    fileName:         'test-criteria.md',
    group:            'ticket',
    deliveringRowId:  null,
    deliveringHookId: 'hook-1',
    deliversEntry:    { fileName: 'test-criteria.md', expects: { kind: 'exactly-one' } },
    standing:         'delivered',
    currentVersion:   head,
    earlierVersions:  [signedOff],
    signOffs:         [{ version: signedOff.version, approvalRowId: 'approve-the-plan-and-test-criteria', at: '2026-11-24T10:25:00' }],
    stepStanding:     'at-its-step',
    keptByForge:      false,
    lastWrittenAt:    null,
    session:          {
      proposalMode: 'ask-first', readyAtNumber: null, freshStart: null, agentJobId: null, messages: [], proposals: [], ...session
    },
  };
  return {
    artifacts: artifactsOf([testCriteria]),
    fileName:  'test-criteria.md',
    texts:     { [signedOff.version]: TEST_CRITERIA_SIGNED_OFF, [head.version]: TEST_CRITERIA_MARKDOWN },
  };
}

const GIVE_UP_LINE = lineOf(TEST_CRITERIA_MARKDOWN, 'given up.');

const GIVE_UP_COMMENT = message({
  messageId:     'M1',
  commentNumber: 1,
  anchor:        previewAnchor(2, GIVE_UP_LINE, ['Test criteria'], 'A delivery that fails for an hour is given up.'),
  placement:     lines(GIVE_UP_LINE),
  text:          'An hour from the first try, or from the last?',
});

const RETRY_LINE = lineOf(TEST_CRITERIA_MARKDOWN, 'retried three times');

/** The editing agent's edit of line 3, waiting on User. */
const RETRY_EDIT: BoardDocumentProposalDocument = {
  proposalId: 'P1',
  jobId:      'J42',
  baseNumber: 2,
  edits:      [{
    fromLine:         RETRY_LINE,
    toLine:           RETRY_LINE,
    originalLines:    ['1. A failed delivery is retried three times, with a doubling wait.'],
    replacementLines: ['1. A failed delivery is retried three times, waiting 1, 2 and 4 minutes.'],
  }],
  summary:          'Names the waits.',
  answersMessageId: null,
  forSpecNumber:    null,
  state:            'proposed',
  appliedNumber:    null,
  at:               '2026-11-24T10:31:00',
  headLines:        lines(RETRY_LINE),
};

/** The hook Test criteria's file, changed since User signed it off: one comment open, then an edit of the editing agent waiting. */
export const TEST_CRITERIA_STATES = {
  changed:       testCriteriaState({ messages: [GIVE_UP_COMMENT] }),
  proposalReady: testCriteriaState({ messages: [GIVE_UP_COMMENT], proposals: [{ ...RETRY_EDIT, offer: null }] }),
} as const;

export function documentsTicketOf(status: BoardTicketDocument['status'] = 'draft', buildHeld = false): BoardTicketDocument {
  return exampleTicket({
    id:        DOCUMENTS_TICKET_ID,
    title:     'Account pages dark mode',
    status,
    documents: {
      spec: { standing: 'drafting', headNumber: 4, approvedNumber: null },
      plan: { standing: 'unwritten', headNumber: null, approvedNumber: null },
      buildHeld,
    },
  });
}

/** The board with the ticket, under Example Storefront's applied pipeline, whose approvals ask User to sign off the spec and the test criteria. */
export function documentsBoardOf(ticket: BoardTicketDocument = documentsTicketOf()): BoardDocument {
  const board = boardStateFixture({ project: DOCUMENTS_PROJECT });
  const { pipeline } = board;
  return {
    ...board,
    page:     { ...board.page, tickets: [...board.page.tickets, ticket] },
    pipeline: { ...pipeline, record: { ...pipeline.record, appliedVersion: pipelineVersionReadingOf(3) } },
  };
}
