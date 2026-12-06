/**
 * The example ticket on Example Storefront waiting at "Approve the plan and test criteria" in each state its page draws: one of four files
 * signed off, a file changed while the screen stood open, every file signed off, and a file withdrawn; with the list its page reads, the
 * files' texts and what a painted screen shows opened. Stamps are of the pipeline fixture's day, before its clock. Test-only.
 */
import { PAGE_CONTRACT_VERSIONS }                                                           from '../../../src/shared/constants/PageContractVersions.ts';
import type { BoardApprovalFileDocument, BoardTicketApprovalDocument, BoardTicketDocument } from '../../@types/board/BoardTicketDocuments.ts';
import type {
  BoardArtifactSignOffDocument,
  BoardArtifactVersionDocument,
  BoardTicketArtifactDocument,
  GaiaTicketArtifactsDocument
} from '../../@types/board/TicketArtifactsDocuments.ts';
import type { PaintedTicketArtifacts } from '../views/ticket-artifacts/TicketArtifactsReads.ts';
import {
  ARTIFACTS_TICKET_FOLDER,
  ARTIFACTS_TICKET_ID,
  artifactsTicket,
  exampleArtifactVersion
} from './TicketArtifactsFixture.ts';
import { exampleTicketPipelineAt } from './TicketPipelineFixture.ts';

export type TicketApprovalFixtureName = 'waiting' | 'changed-while-open' | 'every-file-signed' | 'file-withdrawn';

const PLAN_APPROVAL = 'approve-the-plan-and-test-criteria';

const WAITING_SINCE = '2026-11-12T07:30:00+00:00';

const SPEC = exampleArtifactVersion('2b7e', '2026-11-11T15:42:00+00:00', 'spec');

const PLAN_FIRST = exampleArtifactVersion('3d10', '2026-11-12T06:05:00+00:00', 'plan');

const PLAN_EDITED = exampleArtifactVersion('4f1c', '2026-11-12T08:20:00+00:00', 'plan', 'person');

const ILLUSTRATION_ONE = exampleArtifactVersion('c3e8', '2026-11-12T06:05:00+00:00', 'plan');

const ILLUSTRATION_ONE_AGAIN = exampleArtifactVersion('d4f0', '2026-11-12T09:20:00+00:00', 'plan');

const ILLUSTRATION_TWO = exampleArtifactVersion('0b5d', '2026-11-12T06:05:00+00:00', 'plan');

const NOTES_RISKS = exampleArtifactVersion('5a71', '2026-11-12T06:05:00+00:00', 'plan');

const CRITERIA_FIRST = exampleArtifactVersion('51ab', '2026-11-12T06:27:00+00:00', 'hook-1');

const MAIN_LINE_COMMIT = '3e1b77'.padEnd(40, '0');

/** Test criteria read the spec and the edited plan, from the main line at 3e1b77. */
function madeFromSpecAndPlan(version: BoardArtifactVersionDocument): BoardArtifactVersionDocument {
  return {
    ...version,
    madeFrom: { files: [{ fileName: 'spec.md', version: SPEC.version }, { fileName: 'plan.md', version: PLAN_EDITED.version }], mainCommit: MAIN_LINE_COMMIT },
  };
}

const CRITERIA_AGAIN = madeFromSpecAndPlan(exampleArtifactVersion('7d02', '2026-11-12T08:27:00+00:00', 'hook-1'));

const CRITERIA_CHANGED_WHILE_OPEN = madeFromSpecAndPlan(exampleArtifactVersion('e4a7', '2026-11-12T09:28:00+00:00', 'hook-1'));

function signOff(version: BoardArtifactVersionDocument, at: string, approvalRowId = PLAN_APPROVAL): BoardArtifactSignOffDocument {
  return { version: version.version, approvalRowId, at };
}

/** A delivered file, each version numbered by its place as a forge numbers them. */
function delivered(
  fileName: string,
  deliveringRowId: BoardTicketArtifactDocument['deliveringRowId'],
  entryName: string,
  versions: readonly BoardArtifactVersionDocument[],
  changes: Partial<BoardTicketArtifactDocument> = {},
): BoardTicketArtifactDocument {
  const numbered = versions.map((version, index) => ({ ...version, number: index + 1 }));
  return {
    fileName,
    group:            'ticket',
    deliveringRowId,
    deliveringHookId: null,
    deliversEntry:    { fileName: entryName, expects: entryName.includes('*') ? { kind: 'any-number', atMost: null } : { kind: 'exactly-one' } },
    standing:         'delivered',
    currentVersion:   numbered.at(-1) ?? null,
    earlierVersions:  numbered.slice(0, -1),
    signOffs:         [],
    stepStanding:     'at-its-step',
    keptByForge:      false,
    lastWrittenAt:    null,
    session:          null,
    ...changes,
  };
}

const META: BoardTicketArtifactDocument = {
  fileName:         'meta.json',
  group:            'ticket',
  deliveringRowId:  null,
  deliveringHookId: null,
  deliversEntry:    null,
  standing:         'delivered',
  currentVersion:   null,
  earlierVersions:  [],
  signOffs:         [],
  stepStanding:     null,
  keptByForge:      true,
  lastWrittenAt:    '2026-11-12T08:25:00+00:00',
  session:          null,
};

const PLAN_SIGNED_OFF = signOff(PLAN_EDITED, '2026-11-12T08:25:00+00:00');

const CRITERIA_SIGNED_OFF = signOff(CRITERIA_FIRST, '2026-11-12T07:50:00+00:00');

function criteriaVersionsOf(name: TicketApprovalFixtureName): readonly BoardArtifactVersionDocument[] {
  return name === 'changed-while-open' ? [CRITERIA_FIRST, CRITERIA_AGAIN, CRITERIA_CHANGED_WHILE_OPEN] : [CRITERIA_FIRST, CRITERIA_AGAIN];
}

const EVERY_FILE_SIGNED_AT = '2026-11-12T09:12:00+00:00';

function artifactListOf(name: TicketApprovalFixtureName): BoardTicketArtifactDocument[] {
  const everyFileSigned = name === 'every-file-signed';
  const withdrawn = name === 'file-withdrawn';
  const illustrationOneSignOffs = everyFileSigned ? [signOff(ILLUSTRATION_ONE, EVERY_FILE_SIGNED_AT)] : [];
  const criteriaSignOffs = everyFileSigned ? [CRITERIA_SIGNED_OFF, signOff(CRITERIA_AGAIN, '2026-11-12T09:10:00+00:00')] : [CRITERIA_SIGNED_OFF];
  const illustrationOneVersions = withdrawn ? [ILLUSTRATION_ONE, ILLUSTRATION_ONE_AGAIN] : [ILLUSTRATION_ONE];
  const specSignOffs = [signOff(SPEC, '2026-11-11T16:10:00+00:00', 'approve-the-spec')];
  return [
    delivered('spec.md', 'spec', 'spec.md', [SPEC], { signOffs: specSignOffs, stepStanding: 'past-its-step' }),
    META,
    delivered('plan.md', 'plan', 'plan.md', [PLAN_FIRST, PLAN_EDITED], { signOffs: [PLAN_SIGNED_OFF] }),
    delivered('illustration-1.html', 'plan', 'illustration-*.html', illustrationOneVersions, { signOffs: illustrationOneSignOffs }),
    delivered('illustration-2.html', 'plan', 'illustration-*.html', [ILLUSTRATION_TWO], {
      ...(withdrawn ? { standing: 'withdrawn' as const } : {}),
      signOffs: everyFileSigned ? [signOff(ILLUSTRATION_TWO, EVERY_FILE_SIGNED_AT)] : [],
    }),
    delivered('notes-risks.md', 'plan', 'notes-*.md', [NOTES_RISKS]),
    delivered('test-criteria.md', 'plan', 'test-criteria.md', criteriaVersionsOf(name), { signOffs: criteriaSignOffs }),
  ];
}

export function ticketApprovalArtifactsOf(name: TicketApprovalFixtureName): GaiaTicketArtifactsDocument {
  return {
    ticketArtifactsVersion: PAGE_CONTRACT_VERSIONS.gaiaTicketArtifacts,
    ticketId:               ARTIFACTS_TICKET_ID,
    storageAdapterId:       'files',
    folder:                 ARTIFACTS_TICKET_FOLDER,
    currentStep:            'approve-the-plan-and-test-criteria',
    pipeline:               exampleTicketPipelineAt('approve-the-plan-and-test-criteria'),
    listing:                { verdict: 'listed', artifacts: artifactListOf(name) },
  };
}

function approvalFile(fileName: string, current: BoardArtifactVersionDocument, signed: BoardArtifactVersionDocument | null): BoardApprovalFileDocument {
  let standing: BoardApprovalFileDocument['standing'] = 'to-sign-off';
  if (signed !== null) standing = signed.version === current.version ? 'signed-off' : 'asked-again';
  return {
    subject: { kind: 'artifact', fileName }, currentVersion: current.version, signedVersion: signed?.version ?? null, standing,
  };
}

function approvalFilesOf(name: TicketApprovalFixtureName): BoardApprovalFileDocument[] {
  const plan = approvalFile('plan.md', PLAN_EDITED, PLAN_EDITED);
  if (name === 'every-file-signed') {
    return [
      plan,
      approvalFile('test-criteria.md', CRITERIA_AGAIN, CRITERIA_AGAIN),
      approvalFile('illustration-1.html', ILLUSTRATION_ONE, ILLUSTRATION_ONE),
      approvalFile('illustration-2.html', ILLUSTRATION_TWO, ILLUSTRATION_TWO),
    ];
  }
  const criteria = approvalFile('test-criteria.md', name === 'changed-while-open' ? CRITERIA_CHANGED_WHILE_OPEN : CRITERIA_AGAIN, CRITERIA_FIRST);
  if (name === 'file-withdrawn') return [plan, criteria, approvalFile('illustration-1.html', ILLUSTRATION_ONE_AGAIN, null)];
  return [plan, criteria, approvalFile('illustration-1.html', ILLUSTRATION_ONE, null), approvalFile('illustration-2.html', ILLUSTRATION_TWO, null)];
}

export function ticketApprovalOf(name: TicketApprovalFixtureName): BoardTicketApprovalDocument {
  return {
    approvalRowId: PLAN_APPROVAL, waitingSince: WAITING_SINCE, files: approvalFilesOf(name), movePastOffered: false,
  };
}

/** The example ticket as the board holds it while it waits at the approval. */
export function approvalTicketOf(name: TicketApprovalFixtureName, changes: Partial<BoardTicketDocument> = {}): BoardTicketDocument {
  return artifactsTicket({ status: 'draft', approval: ticketApprovalOf(name), ...changes });
}

const CRITERIA_TEXT_FIRST = '# Test criteria\n\n- Retries stop after 3 attempts\n- A failed delivery is logged\n';

const CRITERIA_TEXT_AGAIN = [
  '# Test criteria',
  '',
  '- Retries stop after 5 attempts',
  '- The retry delay doubles, capped at 10 minutes',
  '- A delivery retried 5 times is parked, not dropped',
  '- A failed delivery is logged',
  '',
].join('\n');

const CRITERIA_TEXT_CHANGED_WHILE_OPEN = CRITERIA_TEXT_AGAIN.replace('- A failed delivery is logged', '- A failed delivery is logged with its endpoint');

const ILLUSTRATION_TEXT = '<!doctype html><h1>Retry schedule for a failed delivery</h1><p>Attempt 1 after 1 min, then doubling to 10 min.</p>';

/** Each file's text by `<file name>@<version>`, as the relay serves its bytes. */
export const TICKET_APPROVAL_FILE_TEXTS: Readonly<Record<string, string>> = {
  [`test-criteria.md@${CRITERIA_FIRST.version}`]:              CRITERIA_TEXT_FIRST,
  [`test-criteria.md@${CRITERIA_AGAIN.version}`]:              CRITERIA_TEXT_AGAIN,
  [`test-criteria.md@${CRITERIA_CHANGED_WHILE_OPEN.version}`]: CRITERIA_TEXT_CHANGED_WHILE_OPEN,
  [`plan.md@${PLAN_EDITED.version}`]:                          '# Plan\n\nRetry with a doubling delay, capped at 10 minutes.\n',
  [`illustration-1.html@${ILLUSTRATION_ONE.version}`]:         ILLUSTRATION_TEXT,
  [`illustration-1.html@${ILLUSTRATION_ONE_AGAIN.version}`]:   ILLUSTRATION_TEXT,
  [`illustration-2.html@${ILLUSTRATION_TWO.version}`]:         '<!doctype html><h1>Parked deliveries</h1>',
  [`notes-risks.md@${NOTES_RISKS.version}`]:                   '# Risks\n\n- A burst of failures to one endpoint can hold its deliveries for 10 minutes.\n',
};

/** What each painted screen shows read and opened; each preview stays folded, since a server render draws no frame. */
export function paintedTicketApprovalOf(name: TicketApprovalFixtureName): PaintedTicketArtifacts {
  return {
    artifacts:     ticketApprovalArtifactsOf(name),
    fileTexts:     TICKET_APPROVAL_FILE_TEXTS,
    openedChanges: ['test-criteria.md'],
    shownVersions: name === 'changed-while-open' ? { 'test-criteria.md': CRITERIA_AGAIN.version } : {},
  };
}

export const TICKET_APPROVAL_VERSIONS = Object.freeze({
  criteriaFirst:            CRITERIA_FIRST.version,
  criteriaAgain:            CRITERIA_AGAIN.version,
  criteriaChangedWhileOpen: CRITERIA_CHANGED_WHILE_OPEN.version,
  illustrationOne:          ILLUSTRATION_ONE.version,
});
