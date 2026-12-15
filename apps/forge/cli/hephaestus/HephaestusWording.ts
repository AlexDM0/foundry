/**
 * The words Hephaestus's DrivePass needs and services may not hold: a code-opened decision's question, and what a launched session is told.
 * The role prompts that replace the launch text come with the prompt templates later in the chain.
 */
import { readFileSync }                              from 'node:fs';
import type { RedHandoffFacts }                      from '../../src/adapters/red-handoff/RedHandoffIngestion.ts';
import { HookPointPhraseUtil }                       from '../../src/adapters/utils/HookPointPhraseUtil.ts';
import { UnreadableFileProblemWordingUtil }          from '../../src/adapters/utils/UnreadableFileProblemWordingUtil.ts';
import type { DecisionAnswer }                       from '../../src/domain/tracker-model/@types/Decision.ts';
import type { DocumentApprover, TicketDocumentKind } from '../../src/domain/tracker-model/@types/EditedDocument.ts';
import type { Incident }                             from '../../src/domain/tracker-model/@types/Incident.ts';
import type { Job, JobKind }                         from '../../src/domain/tracker-model/@types/Job.ts';
import type { DraftChange, PipelineDraftRecord }     from '../../src/domain/tracker-model/@types/Pipeline.ts';
import type { ResearchFinding, SetupQuestion }       from '../../src/domain/tracker-model/@types/PipelineSetup.ts';
import type { DecisionDraft, DecisionWording }       from '../../src/domain/tracker-model/@types/PlaybookStep.ts';
import type { NextGateStep }                         from '../../src/domain/tracker-model/utils/NextGateStepUtil.ts';
import { PipelineDefinitionUtil }                    from '../../src/domain/tracker-model/utils/PipelineDefinitionUtil.ts';
import type { AgentAdapter }                         from '../../src/lib/agent-launch/AgentAdapter.ts';
import { AgentBillingUtil }                          from '../../src/lib/agent-launch/utils/AgentBillingUtil.ts';
import { ALLOWED_MOVES_BY_INCIDENT_KIND }            from '../../src/services/control/constants/AllowedMovesByIncidentKind.ts';
import type {
  AirlockFacts,
  BringUpFacts,
  HandOverFacts,
  JobLaunchFacts,
  JobLaunchText,
  ReturnedWorkFacts,
  ReviewFindingsFacts,
  TargetCatchUpFacts
} from '../../src/services/hephaestus/@types/JobLaunchFacts.ts';
import type { AssistantFacts }                           from '../../src/services/hephaestus/AssistantBoot.ts';
import type { AssistantChatFacts }                       from '../../src/services/hephaestus/AssistantSession.ts';
import { filledTemplateOf, productNameTemplateValuesOf } from '../../src/shared/FilledTemplate.ts';
import { resourceFilePathOf }                            from '../../src/shared/ResourceFilePath.ts';
import { BOARD_CONSTITUTION_PATH }                       from '../../src/shared/constants/BoardDocuments.ts';
import { ASSISTANT_TURN_CALL_BUDGET }                    from '../../src/shared/constants/HephaestusLimits.ts';
import { PRODUCT_NAMES }                                 from '../../src/shared/constants/ProductNames.ts';
import { LINE_GRAMMAR_WORDING }                          from '../LineGrammarWording.ts';
import { PipelineAgentWording }                          from '../PipelineAgentWording.ts';
import {
  boardDocumentsInTheDraftSectionOf,
  constitutionSectionOf,
  documentBesideTheAgentSectionOf,
  labelledDataSectionOf
} from './ConstitutionText.ts';
import { deliveredFilesSentenceOf }       from './DeliveredFilesText.ts';
import { documentLaunchTextOf }           from './DocumentLaunchText.ts';
import { hookLaunchTextOf }               from './HookLaunchText.ts';
import { type GateClaims, NextGatesText } from './NextGatesText.ts';
import { runContextSectionOf }            from './RunContextText.ts';

function ticketsPhraseOf(ticketIds: readonly string[]): string {
  return ticketIds.length === 0 ? 'the board' : ticketIds.map((ticketId) => `#${ticketId}`).join(', ');
}

/** The adapter's billing and credentials, which the API billing decisions name. */
type BillingFactsOfAdapter = Pick<AgentAdapter, 'credentials' | 'billingOptions'>;

/** The variable the API way's key is read from; the API decisions open only for a vendor that bills that way. */
function apiKeyVariableNameOf(adapter: BillingFactsOfAdapter): string {
  return AgentBillingUtil.keyVariableNameOf(adapter.billingOptions, 'api') ?? 'the variable of the API key';
}

function apiKeyNotSetWordingOf(adapter: BillingFactsOfAdapter): DecisionWording {
  const billingKeyVariableName = apiKeyVariableNameOf(adapter);
  return {
    questions: [{
      question:    `The pipeline sets API billing, and the environment of Hephaestus has no ${billingKeyVariableName}. No agent starts until you set it.`,
      header:      'api-key-not-set',
      multiSelect: false,
      options:     [],
    }],
    context: `Set ${billingKeyVariableName} at OS level, never in a committed file, as the docs/cli.md section "API billing set-up" tells. `
      + 'Then stop Hephaestus with `stop` and start it again where the variable is set: each agent gets the key from the '
      + 'environment Hephaestus started with.',
  };
}

function apiAuthenticationFailedWordingOf(adapter: BillingFactsOfAdapter): DecisionWording {
  const billingKeyVariableName = apiKeyVariableNameOf(adapter);
  const { authenticationCheckSentence } = adapter.credentials;
  return {
    questions: [{
      question:    'The API refused the authentication of an agent session under API billing. No agent starts until you answer.',
      header:      'api-authentication-failed',
      multiSelect: false,
      options:     [],
    }],
    context: `Make sure that ${billingKeyVariableName} holds a valid key, and that ${authenticationCheckSentence}. Then answer: the stopped `
      + 'sessions resume.',
  };
}

/** A login that expired or was refused under the agent's own sign-in, where no key of forge's is at stake. */
const AGENT_SIGN_IN_FAILED_WORDING: DecisionWording = {
  questions: [{
    question:    'The agent program on this machine is not signed in, or its sign-in was refused, so its session stopped. No agent starts until you answer.',
    header:      'agent-sign-in-failed',
    multiSelect: false,
    options:     [],
  }],
  context: 'Sign the agent program in again on this machine. Then answer: the stopped sessions resume.',
};

/** The board's "no pipeline" question, which the setup answers: its Apply withdraws it, so User need not answer it by hand. */
const CHECKS_NOT_SET_WORDING: DecisionWording = {
  questions: [{
    question:    'No pipeline is set, so no ticket builds. Set up the pipeline on the Pipeline page, then press Apply.',
    header:      'checks-not-set',
    multiSelect: false,
    options:     [],
  }],
  context: 'Apply withdraws this question. A pipeline set by hand with '
    + `\`${PRODUCT_NAMES.PROGRAM} gate add\` or \`${PRODUCT_NAMES.PROGRAM} gate none\` leaves it open: answer it then with any text.`,
};

function budgetReachedWordingOf(draft: DecisionDraft): DecisionWording {
  return {
    questions: [{
      question:    `The session of ${ticketsPhraseOf(draft.ticketIds)} stopped at its API budget (billing.maxBudgetUsd). Its job ended.`,
      header:      'budget-reached',
      multiSelect: false,
      options:     [],
    }],
    context: 'Change billing.maxBudgetUsd in the pipeline, or not. Then answer: a fresh agent can then take the ticket.',
  };
}

/** `adapter` is the agent adapter, whose billing and credentials the API billing decisions name. */
function decisionWordingOf(draft: DecisionDraft, adapter: BillingFactsOfAdapter): DecisionWording {
  if (draft.kind === 'checks-not-set') return CHECKS_NOT_SET_WORDING;
  if (draft.kind === 'api-key-not-set') return apiKeyNotSetWordingOf(adapter);
  if (draft.kind === 'api-authentication-failed') return apiAuthenticationFailedWordingOf(adapter);
  if (draft.kind === 'agent-sign-in-failed') return AGENT_SIGN_IN_FAILED_WORDING;
  if (draft.kind === 'budget-reached') return budgetReachedWordingOf(draft);
  return {
    questions: [{
      question:    `Hephaestus needs a decision (${draft.kind}) about ${ticketsPhraseOf(draft.ticketIds)}.`,
      header:      draft.kind,
      multiSelect: false,
      options:     [],
    }],
    context: '',
  };
}

/** The review's last step while merge approval is on, so User accepts only a branch that merges cleanly and is green. */
function mergeApprovalStepOf(target: string, ticketBranch: string): string {
  return `- Merge approval is on. As the last step of your review, merge the target into the branch: \`git merge --no-edit ${target}\` `
    + `on \`${ticketBranch}\`. Resolve each conflict, commit the merge, and make each gate of this message pass on the result. User `
    + 'accepts the merge only when the branch merges cleanly and is green.';
}

/** Only a builder's report claims the gates it ran. */
function gateClaimsOf(job: Readonly<Job>): GateClaims {
  return job.kind === 'build' ? 'claims-each-gate' : 'claims-none';
}

/** What follows a resuming message: the gates of the next gate step after the job's run; nothing for a job that changes no code. */
function nextGatesLinesOf(job: Readonly<Job>, nextGateStep: Readonly<NextGateStep> | null): string {
  return NextGatesText.nextGatesLinesOf(nextGateStep, gateClaimsOf(job));
}

type PromptFills = AgentAdapter['promptFills'];

/** What a prompt claims of the session's limits: a refusal only where a sandbox enforces it, else a rule the session must keep itself. */
const CONFINEMENT_WORDING = {
  'confined': {
    sandboxRefusal:           'the sandbox refuses it, and ',
    pipelineAgentLimits:      'You may write only your Hatch folder, and you have no network.',
    productOwnerShellNetwork: 'Shell commands reach no network.',
    assistantNetwork:         'Hephaestus refuses each of these, and you have no network.',
  },
  'unconfined-by-design': {
    sandboxRefusal:           '',
    pipelineAgentLimits:      'Write only to your Hatch folder, and do not use the network. No sandbox runs on this machine: nothing stops a command that breaks this rule.',
    productOwnerShellNetwork: 'Do not use the network from a shell command.',
    assistantNetwork:         'Hephaestus refuses each of these. Do not use the network.',
  },
} as const satisfies Record<JobLaunchFacts['confinement'], Record<string, string>>;

/**
 * The first line runs the product-owner skill on User's request; a fresh session taking over a replaced one also reads the drafts filed so
 * far and the answers its predecessor's questions got, in the same message.
 */
function productOwnerTextOf(job: Readonly<Job>, intake: NonNullable<JobLaunchFacts['intake']>, instructions: string, confinement: JobLaunchFacts['confinement']): JobLaunchText {
  const draftLines = intake.drafts.map((draft) => `- #${draft.id} ${draft.title}`);
  const answerLines = intake.carriedAnswers.flatMap((answer) => Object.entries(answer).map(([question, answerText]) => `- ${question}\n  Answer: ${answerText}`));
  const takeover = draftLines.length === 0 && answerLines.length === 0 ? [] : [
    'An earlier product-owner session on this request was replaced; carry its intake on.',
    ...(draftLines.length === 0 ? [] : ['Drafts it filed:', ...draftLines]),
    ...(answerLines.length === 0 ? [] : ['Answers User gave its questions:', ...answerLines]),
  ];
  const fills = {
    jobId: job.id, program: PRODUCT_NAMES.PROGRAM, skill: PRODUCT_NAMES.PRODUCT_OWNER_SKILL, productOwnerShellNetwork: CONFINEMENT_WORDING[confinement].productOwnerShellNetwork,
  };
  const roleBrief = filledTemplateOf(instructions, fills);
  return { firstMessage: [intake.firstLine, ...(takeover.length === 0 ? [] : ['', ...takeover])].join('\n'), roleBrief };
}

type LaunchTicket = JobLaunchFacts['tickets'][number];

function codeListOf(names: readonly string[]): string {
  return names.map((name) => `\`${name}\``).join(', ');
}

/** Where a session at the root of a folder tracker's worktree finds its project, since its ticket names paths from the project's folder. */
function projectFolderLinesOf(facts: JobLaunchFacts): string {
  if (facts.projectFolder === undefined) return '';
  return [
    `Your working directory is the root of this worktree. The project of this board is in the folder \`${facts.projectFolder}\` of`,
    'the worktree. A path in the ticket starts from that folder. A path that starts with `/` starts from the root of the worktree.',
    '',
    '',
  ].join('\n');
}

const DOCUMENT_TITLE: Readonly<Record<TicketDocumentKind, string>> = { spec: 'Spec', plan: 'Plan' };

const DOCUMENT_APPROVER_TEXT: Readonly<Record<DocumentApprover, string>> = { person: 'User', pipeline: 'the pipeline' };

/** The ticket's spec and plan as the role reads them, after the filled brief; nothing for a ticket without documents. */
function ticketDocumentsSectionOf(ticket: LaunchTicket): string {
  const documents = ticket.documents ?? [];
  if (documents.length === 0) return '';
  const documentParts = documents.map((reading) => [
    `### ${DOCUMENT_TITLE[reading.document]}, version ${reading.versionNumber}, approved by ${DOCUMENT_APPROVER_TEXT[reading.approvedBy]}`,
    '',
    reading.text.trim(),
  ].join('\n'));
  const section = filledTemplateOf(readFileSync(resourceFilePathOf('prompts', 'TicketDocumentsSection.md'), 'utf8'), { documents: documentParts.join('\n\n'), });
  return `\n\n${section.trim()}\n`;
}

/** What a track-merge ticket's builder is told first when the line merge conflicted: the main tip to merge in and the conflicted files. */
function lineMergeConflictLinesOf(ticketId: string, facts: JobLaunchFacts): string {
  const lineMergeConflict = facts.lineMergeConflict ?? null;
  if (lineMergeConflict === null) return '';
  const message = filledTemplateOf(promptOf('LineMergeConflictMessage.md'), {
    ticketId,
    mainLine:        lineMergeConflict.mainLine,
    mainTip:         lineMergeConflict.mainTip,
    trackBranch:     lineMergeConflict.trackBranch,
    conflictedFiles: codeListOf(lineMergeConflict.conflictedFiles),
  }).trim().replaceAll('\n', ' ');
  return `${message}\n\n`;
}

/** The file names a worker's step delivers, as one sentence a brief names inline. */
function workerDeliveredFilesSentenceOf(handOver: HandOverFacts | undefined): string {
  return deliveredFilesSentenceOf(handOver?.delivers ?? [], 'Your step delivers no file, so you hand over no file.', 'Your step delivers these files');
}

/**
 * A resumed session runs under a new job with a new folder, which holds its earlier folder's files: the first line names it. Nothing for a
 * step that delivers no file.
 */
function resumedFolderLinesOf(handOver: Readonly<HandOverFacts> | undefined): string {
  if (handOver === undefined || handOver.delivers.length === 0) return '';
  return `\n\nYour job folder is now \`${handOver.artifactFolder}\`; it holds the files of your earlier folder. Keep the files your step`
    + ` delivers there, and run \`${PRODUCT_NAMES.PROGRAM} artifact hand-over\` again before you end.`;
}

/** The fills of the hand-over a builder's and a reviewer's brief name. */
function handOverFillsOf(facts: JobLaunchFacts): Record<string, string> {
  return { deliveredFiles: workerDeliveredFilesSentenceOf(facts.handOver), artifactFolder: facts.handOver?.artifactFolder ?? '' };
}

/** A program's prompt with the product's names and the adapter's names of its tools and files, before the job's own fills. */
function programPromptOf(fileName: string, promptFills: PromptFills): string {
  return filledTemplateOf(promptOf(fileName), { ...productNameTemplateValuesOf(PRODUCT_NAMES), ...promptFills });
}

/**
 * A fixed agent's instructions, the program's own text, take the same names; a board's copy, a default or a hook's own is never filled, so a
 * placeholder written there reaches the agent as written.
 */
function fixedInstructionsOf(instructions: string, promptFills: PromptFills): string {
  return filledTemplateOf(instructions, { ...productNameTemplateValuesOf(PRODUCT_NAMES), ...promptFills });
}

/** The agent's instructions document is its role brief; a job no document speaks for is told its role in one line. */
function roleBriefOf(job: Readonly<Job>, facts: JobLaunchFacts): string {
  return facts.instructions.trim() === '' ? `You are the ${job.role ?? job.kind} of job ${job.id}.` : facts.instructions;
}

/** A builder's job: the build prompt filled for its ticket and attempt, then the constitution and the ticket's documents and files it reads. */
function builderJobMessageOf(job: Readonly<Job>, ticket: LaunchTicket, facts: JobLaunchFacts, promptFills: PromptFills): string {
  const buildPrompt = NextGatesText.instructionsNamingTheGatesOf(programPromptOf('BuildPrompt.md', promptFills));
  return lineMergeConflictLinesOf(ticket.id, facts) + projectFolderLinesOf(facts) + filledTemplateOf(buildPrompt, {
    ticketId:       ticket.id,
    ticketBranch:   ticket.branch,
    ticketTitle:    ticket.title,
    ticketBody:     ticket.body.trim(),
    jobId:          job.id,
    attempt:        String(job.attempt),
    target:         job.target ?? '',
    nextGates:      NextGatesText.nextGatesSectionOf(facts.nextGateStep, gateClaimsOf(job)),
    program:        PRODUCT_NAMES.PROGRAM,
    sandboxRefusal: CONFINEMENT_WORDING[facts.confinement].sandboxRefusal,
    ...handOverFillsOf(facts),
  }) + constitutionSectionOf(facts) + ticketDocumentsSectionOf(ticket) + runContextSectionOf(facts);
}

/**
 * A reviewer's job: the review prompt filled for its ticket and round, then the constitution and the ticket's documents and files it reads;
 * `mergeApprovalStep` is empty where no approval step applies.
 */
function reviewerJobMessageOf(job: Readonly<Job>, ticket: LaunchTicket, facts: JobLaunchFacts, mergeApprovalStep: string, promptFills: PromptFills): string {
  if (facts.reviewWithoutTheCode !== undefined) return reviewerWithoutTheCodeMessageOf(job, ticket, facts, facts.reviewWithoutTheCode.headCommit, promptFills);
  const reviewPrompt = NextGatesText.instructionsNamingTheGatesOf(programPromptOf('ReviewPrompt.md', promptFills));
  return projectFolderLinesOf(facts) + filledTemplateOf(reviewPrompt, {
    ticketId:       ticket.id,
    ticketBranch:   ticket.branch,
    ticketTitle:    ticket.title,
    ticketBody:     ticket.body.trim(),
    jobId:          job.id,
    round:          String(job.attempt),
    nextGates:      NextGatesText.nextGatesSectionOf(facts.nextGateStep, gateClaimsOf(job)),
    program:        PRODUCT_NAMES.PROGRAM,
    mergeApprovalStep,
    sandboxRefusal: CONFINEMENT_WORDING[facts.confinement].sandboxRefusal,
    ...handOverFillsOf(facts),
  }) + constitutionSectionOf(facts) + ticketDocumentsSectionOf(ticket) + runContextSectionOf(facts);
}

/** A reviewer without the code is told no worktree and no gates, since it makes no fix; its report names the commit the builder handed over. */
function reviewerWithoutTheCodeMessageOf(job: Readonly<Job>, ticket: LaunchTicket, facts: JobLaunchFacts, headCommit: string, promptFills: PromptFills): string {
  return filledTemplateOf(programPromptOf('ReviewWithoutTheCodePrompt.md', promptFills), {
    ticketId:    ticket.id,
    ticketTitle: ticket.title,
    ticketBody:  ticket.body.trim(),
    jobId:       job.id,
    round:       String(job.attempt),
    headCommit,
    program:     PRODUCT_NAMES.PROGRAM,
    ...handOverFillsOf(facts),
  }) + constitutionSectionOf(facts) + ticketDocumentsSectionOf(ticket) + runContextSectionOf(facts);
}

/**
 * The ticket's builder or reviewer resumed into the Airlock is told the conflict or the red gate on the merged tree. A fresh agent in place of a
 * session that could not resume first reads its role's job and the ticket; a resumed session read them at its own launch.
 */
function airlockAgentMessageOf(job: Readonly<Job>, ticket: LaunchTicket, facts: JobLaunchFacts, airlock: AirlockFacts, promptFills: PromptFills): string {
  const role = job.role ?? job.kind;
  const task = airlock.phase === 'resolving' || airlock.redHandoff === null
    ? filledTemplateOf(readFileSync(resourceFilePathOf('prompts', 'AirlockConflictMessage.md'), 'utf8'), {
      ticketId:        ticket.id,
      role,
      jobId:           job.id,
      targetTip:       airlock.targetTip,
      branchTip:       airlock.branchTip,
      airlockWorktree: airlock.worktree,
      conflictedFiles: airlock.conflictedFiles.map((path) => `- ${path}`).join('\n'),
    }).trim()
    : `You are in the Airlock of #${ticket.id} as its ${role}, job ${job.id}. Hephaestus merged the target tip ${airlock.targetTip} into `
      + `your branch in the worktree ${airlock.worktree}, and ran the gates on the merged tree. ${redHandoffMessageOf(airlock.redHandoff, job.kind)}`;
  const reportTemplate = readFileSync(resourceFilePathOf('prompts', 'AirlockReportMessage.md'), 'utf8');
  const report = filledTemplateOf(reportTemplate, promptFills).trim();
  const takeoverLine = `The session of the earlier ${role} of #${ticket.id} could not be resumed, so you take over its work. Its ticket follows.`;
  if (airlock.resumesSession) return [`${task}${nextGatesLinesOf(job, facts.nextGateStep)}`, '', report].join('\n');
  const roleJob = (role === 'builder' ? builderJobMessageOf(job, ticket, facts, promptFills) : reviewerJobMessageOf(job, ticket, facts, '', promptFills)).trim();
  return [roleJob, '', takeoverLine, '', ticket.body.trim(), '', task, '', report].join('\n');
}

/** The agent that last had the code, resumed in its session to merge the main line into the branch and clear up what that breaks. */
function bringUpMessageOf(job: Readonly<Job>, ticket: LaunchTicket, facts: JobLaunchFacts, bringUp: BringUpFacts, promptFills: PromptFills): string {
  const task = filledTemplateOf(readFileSync(resourceFilePathOf('prompts', 'BringUpToDateMessage.md'), 'utf8'), {
    ...promptFills,
    role:           job.role ?? job.kind,
    ticketId:       ticket.id,
    jobId:          job.id,
    mainLineCommit: bringUp.mainLineCommit,
    branch:         bringUp.branch,
    worktree:       bringUp.worktree,
  }).trim();
  return task + nextGatesLinesOf(job, facts.nextGateStep);
}

/**
 * A conflict re-reviewer reads the reviewer's job, filled as a first review round's, and then what the Airlock asks of it: the merge it
 * re-reviews, with no question to User. Re-review's instructions are its role brief.
 */
function conflictReReviewMessageOf(job: Readonly<Job>, ticket: LaunchTicket, facts: JobLaunchFacts, airlock: AirlockFacts, promptFills: PromptFills): string {
  const instructions = reviewerJobMessageOf(job, ticket, facts, '', promptFills).trim();
  const task = filledTemplateOf(readFileSync(resourceFilePathOf('prompts', 'AirlockReReviewMessage.md'), 'utf8'), {
    ...promptFills,
    ticketId:        ticket.id,
    jobId:           job.id,
    targetTip:       airlock.targetTip,
    branchTip:       airlock.branchTip,
    airlockWorktree: airlock.worktree,
    conflictedFiles: airlock.conflictedFiles.map((path) => `- ${path}`).join('\n'),
  }).trim();
  return [instructions, '', task].join('\n');
}

function incidentTextOf(incident: Readonly<Incident>): string {
  const tickets = incident.ticketIds.length === 0 ? '' : ` on #${incident.ticketIds.join(', #')}`;
  const job     = incident.jobId === null ? '' : `, job ${incident.jobId}`;
  return [
    `${incident.id} ${incident.kind}${tickets}${job}`,
    ...Object.entries(UnreadableFileProblemWordingUtil.wordedIncidentFactsOf(incident)).map(([fact, value]) => `  ${fact}: ${value}`),
    `  moves: ${ALLOWED_MOVES_BY_INCIDENT_KIND[incident.kind].join(', ')}; default ${incident.defaultMove}`,
  ].join('\n');
}

function incidentsTextOf(incidents: readonly Readonly<Incident>[]): string {
  return incidents.length === 0 ? 'No incident is open.' : incidents.map(incidentTextOf).join('\n\n');
}

/** One numbered chat delivering incidents; the turn it opens ends with its `result`, and what is still open then takes its default. */
function assistantChatTextOf(facts: AssistantChatFacts): string {
  return `Chat ${facts.sequence}: settle these incidents in this turn, each with one of its moves and \`--incident <I>\`.\n\n${incidentsTextOf(facts.incidents)}`;
}

/** The Assistant's brief and its first message, chat 1: its open incidents, the newest incident records and a board summary. */
function assistantTextOf(job: Readonly<Job>, assistant: AssistantFacts, instructions: string, confinement: JobLaunchFacts['confinement']): JobLaunchText {
  const { summary } = assistant;
  const statusCounts = Object.entries(summary.ticketCountByStatus).map(([status, count]) => `${status} ${count}`).join(', ');
  const jobLines = summary.liveJobs.map((live) => `- ${live.id} ${live.kind} ${live.state}${live.ticketIds.length === 0 ? '' : ` #${live.ticketIds.join(', #')}`}`);
  const historyLines = assistant.history.map((record) => `- ${record.at} ${record.kind} ${record.incidentId} ${record.fields}`);
  const firstMessage = [
    `Chat 1: you are job ${job.id}, the Assistant of this board, booted fresh. Settle the open incidents below in this turn.`,
    '',
    '## Open incidents',
    incidentsTextOf(assistant.incidents),
    '',
    '## Newest incident records',
    ...(historyLines.length === 0 ? ['None.'] : historyLines),
    '',
    '## Board',
    `Tickets: ${statusCounts === '' ? 'none' : statusCounts}. Open decisions for User: ${summary.openDecisionCount}.`,
    ...(jobLines.length === 0 ? ['No job is live.'] : ['Live jobs:', ...jobLines]),
  ].join('\n');
  const fills = {
    jobId: job.id, program: PRODUCT_NAMES.PROGRAM, callBudget: String(ASSISTANT_TURN_CALL_BUDGET), assistantNetwork: CONFINEMENT_WORDING[confinement].assistantNetwork,
  };
  const roleBrief = filledTemplateOf(instructions, fills);
  return { firstMessage, roleBrief };
}

/**
 * The first line of a builder's session resumed because its branch could not be brought up to the target before the reviewer: a conflicted
 * merge, or a red gate on the merged tree, worded as a red handoff.
 */
function targetCatchUpMessageOf(ticketId: string, facts: Readonly<TargetCatchUpFacts>): string {
  const { handover } = facts;
  if (handover?.kind === 'conflict') {
    return filledTemplateOf(readFileSync(resourceFilePathOf('prompts', 'TargetConflictMessage.md'), 'utf8'), {
      ticketId,
      targetTip:       handover.targetTip,
      conflictedFiles: handover.conflictedFiles.map((path) => `- ${path}`).join('\n'),
      resume:          String(facts.resume),
      resumesAllowed:  String(facts.resumesAllowed),
    }).trim();
  }
  if (handover?.kind === 'gate-red') {
    return `Before the review of #${ticketId}, Hephaestus merged the target's tip into your branch and ran the gates on the merged tree. `
      + redHandoffMessageOf({ ...handover.redHandoff, resume: facts.resume, resumesAllowed: facts.resumesAllowed }, 'build');
  }
  return `Your session on #${ticketId} is resumed (resume ${facts.resume} of ${facts.resumesAllowed}). Carry on with the work, commit, and end with your report again.`;
}

/**
 * The first line of a builder's or reviewer's session that a blocking hook's no returned the work to: the hook, where the ticket waited and
 * its findings. The agent corrects them and reports again; its commits pass the gates of its next gate step and every later hook point.
 */
function returnedWorkMessageOf(ticketId: string, job: Readonly<Job>, returned: Readonly<ReturnedWorkFacts>): string {
  const report = job.kind === 'review' ? 'your review report' : 'your report';
  const findings = returned.findings.length === 0
    ? ['', 'The hook gave no findings. Its command stopped with an exit status that is not zero.']
    : ['', 'The findings of the hook:', ...returned.findings.map((finding) => `- ${finding}`)];
  return [
    `The hook "${returned.hookName}" said no while #${ticketId} waited ${HookPointPhraseUtil.hookPointTextOf(returned.hookPoint)}. It returned the`
    + ` work to you, and your session continues. Correct each finding, commit, and end with ${report} again.`,
    ...findings,
  ].join('\n');
}

function findingLineOfReview(finding: Readonly<ReviewFindingsFacts['findings'][number]>): string {
  const outcome = finding.outcome === 'fixed' ? `fixed in ${finding.commit}` : `filed as #${finding.filedTicketId.replace(/^#/, '')}`;
  return `- ${finding.class} in ${finding.file}: ${finding.summary} (${outcome})`;
}

/**
 * The first line of a reviewer's session resumed because its own review did not hold: the items that do not hold and its findings, from its
 * review record. It fixes them itself; its commits pass the review's gates again.
 */
function reviewFixMessageOf(ticketId: string, facts: Readonly<ReviewFindingsFacts>): string {
  const items = facts.itemsNotHolding.length === 0 ? '' : ` These Acceptance items do not hold: ${facts.itemsNotHolding.join(', ')}.`;
  return [
    `Your review of #${ticketId}, round ${facts.round}, does not hold, so your session is resumed to fix it yourself`
    + ` (resume ${facts.resume} of ${facts.resumesAllowed}).${items} Fix what does not hold, commit, and end with your review report again.`,
    ...(facts.findings.length === 0 ? [] : ['', 'Your findings:', ...facts.findings.map(findingLineOfReview)]),
  ].join('\n');
}

/**
 * The first line of a builder's session resumed because the review of a reviewer without the code did not hold: that reviewer makes no fix,
 * so the builder fixes what does not hold; its commits pass the gates of its next gate step.
 */
function returnedReviewMessageOf(ticketId: string, facts: Readonly<ReviewFindingsFacts>): string {
  const items = facts.itemsNotHolding.length === 0 ? '' : ` These Acceptance items do not hold: ${facts.itemsNotHolding.join(', ')}.`;
  return [
    `The review of #${ticketId}, round ${facts.round}, does not hold. The reviewer had no snapshot of the code and makes no fix, so the work`
    + ` returns to you and your session continues (resume ${facts.resume} of ${facts.resumesAllowed}).${items} Fix what does not hold,`
    + ' commit, and end with your report again.',
    ...(facts.findings.length === 0 ? [] : ['', 'The findings of the review:', ...facts.findings.map(findingLineOfReview)]),
  ].join('\n');
}

/** User's answers to questions an earlier agent of the ticket asked and did not stay for, after the first message; nothing with none. */
function outlivedAnswersLinesOf(answers: readonly DecisionAnswer[] | undefined): string {
  const answerLines = (answers ?? []).flatMap((answer) => Object.entries(answer).map(([question, answerText]) => `Question: ${question}\nAnswer: ${answerText}`));
  if (answerLines.length === 0) return '';
  return `\n\nAn earlier agent of this ticket asked questions and ended before User answered them. User's answers:\n\n${answerLines.join('\n\n')}`;
}

type SessionConfinement = JobLaunchFacts['confinement'];

type PipelineAgentFacts = NonNullable<JobLaunchFacts['pipelineAgent']>;

function promptOf(fileName: string): string {
  return readFileSync(resourceFilePathOf('prompts', fileName), 'utf8');
}

function findingLineOf(finding: Readonly<ResearchFinding>): string {
  const value  = finding.value === null ? '' : `: ${finding.value}`;
  const script = finding.script === null
    ? ''
    : `; script \`${finding.script.name}\` runs \`${finding.script.run}\`: ${finding.script.meaning} (${finding.script.gateCandidate}`
      + `${finding.script.needs.length === 0 ? '' : `, needs ${finding.script.needs.join(', ')}`})`;
  const paths   = finding.sourcePaths.length === 0 ? '' : ` [${finding.sourcePaths.join(', ')}]`;
  const recheck = finding.needsRecheck ? ' Needs a recheck.' : '';
  return `- ${finding.findingId} ${finding.topic}, ${finding.label}${value}${script}${paths}${recheck}`;
}

function questionLinesOf(question: Readonly<SetupQuestion>): string[] {
  const subject = question.subject === null ? '' : `, ${question.subject.kind} ${question.subject.reference}`;
  const options = question.options.map((option) => `  ${option.letter}) ${option.text}${question.recommended.includes(option.letter) ? ' (recommended)' : ''}`);
  const { answer } = question;
  const answerLine = answer === null
    ? '  Open.'
    : `  Answer: ${'letters' in answer ? answer.letters.join(', ') : answer.text}`;
  return [`- ${question.questionId} (${question.step}${subject}${question.multiple ? ', several options' : ''}): ${question.question}`, ...options, answerLine];
}

/** The setup draft's constitution as the agent reads it: the text its change holds, or none yet. */
function constitutionLinesOf(draft: Readonly<PipelineDraftRecord> | null): string[] {
  const held = draft?.boardDocumentChanges.find((change) => change.document.kind === 'constitution') ?? null;
  if (held === null || held.change.kind === 'remove') return [`The draft does not change ${BOARD_CONSTITUTION_PATH} yet.`];
  return [PipelineAgentWording.fencedBlockOf(held.change.markdown, 'markdown')];
}

function definitionBlockOf(draft: Readonly<PipelineDraftRecord>): string {
  return PipelineAgentWording.fencedBlockOf(JSON.stringify(draft.definition, null, 2), 'json');
}

/** The ids forge gives the next new gate, prepare step and hook, which a proposal may name in the same edits. */
function nextIdentifiersSentenceOf(draft: Readonly<PipelineDraftRecord>): string {
  const { identifiersIssued } = draft;
  const nextGate        = PipelineDefinitionUtil.nextIdentifierOf(identifiersIssued, 'gates').identifier;
  const nextPrepareStep = PipelineDefinitionUtil.nextIdentifierOf(identifiersIssued, 'prepareSteps').identifier;
  const nextHook        = PipelineDefinitionUtil.nextIdentifierOf(identifiersIssued, 'hooks').identifier;
  return `The next new gate gets the id \`${nextGate}\`, the next prepare step \`${nextPrepareStep}\` and the next hook \`${nextHook}\`.`;
}

function changeLineOf(change: Readonly<DraftChange>): string {
  return `- Change ${change.changeNumber} by ${change.by}: ${change.editKinds.join(', ')}`;
}

/** The record and its draft as the agent reads them in its first message: a fresh session in place of a replaced one starts from them. */
function setupFactsTextOf(facts: PipelineAgentFacts): string {
  const { setup, setupDraft } = facts;
  if (setup === null) return 'No setup record names this job.';
  const stepStates = Object.entries(setup.stepStates).map(([step, state]) => `${step} ${state}`).join(', ');
  const sections = [
    `Setup ${setup.setupId}. The current step is ${setup.currentStep}. Steps: ${stepStates}.`,
    `### Findings\n\n${setup.findings.length === 0 ? 'None yet.' : setup.findings.map(findingLineOf).join('\n')}`,
    `### Questions\n\n${setup.questions.length === 0 ? 'None yet.' : setup.questions.flatMap(questionLinesOf).join('\n')}`,
    `### Constitution\n\n${constitutionLinesOf(setupDraft).join('\n\n')}`,
    `### Draft pipeline\n\n${setupDraft === null ? 'No draft.' : `Revision ${setupDraft.revision}. ${nextIdentifiersSentenceOf(setupDraft)}\n\n${definitionBlockOf(setupDraft)}`}`,
    `### Changes\n\n${setupDraft === null || setupDraft.changes.length === 0 ? 'None yet.' : setupDraft.changes.map(changeLineOf).join('\n')}`,
  ];
  if (facts.installedConstitution !== null) {
    sections.push(`### The installed default constitution\n\n${PipelineAgentWording.fencedBlockOf(facts.installedConstitution, 'markdown')}`);
  }
  return sections.join('\n\n');
}

/**
 * The first line runs the pipeline setup skill, which holds the procedure; the current step's block and the record's facts follow, and with
 * no record a first setup reads the research block. Beside a board document the agent does no setup step, so it reads its own prompt.
 */
function pipelineAgentTextOf(
  job: Readonly<Job>,
  facts: PipelineAgentFacts,
  instructions: string,
  confinement: SessionConfinement,
  promptFills: PromptFills,
  constitutionFacts: Readonly<Pick<JobLaunchFacts, 'constitution'>>,
): JobLaunchText {
  const fills = { jobId: job.id, program: PRODUCT_NAMES.PROGRAM };
  const sharedFills = { ...fills, skill: PRODUCT_NAMES.PIPELINE_SETUP_SKILL, pipelineAgentLimits: CONFINEMENT_WORDING[confinement].pipelineAgentLimits };
  const procedure = facts.besideDocument === undefined
    ? filledTemplateOf(promptOf('PipelineAgentPrompt.md'), {
      ...sharedFills,
      lineGrammar:      LINE_GRAMMAR_WORDING[facts.lineGrammar],
      setupFacts:       setupFactsTextOf(facts),
      stepInstructions: PipelineAgentWording.stepInstructionsOf(facts.setup?.currentStep ?? 'research', promptFills),
    })
    : filledTemplateOf(promptOf('PipelineAgentDocumentPrompt.md'), sharedFills);
  const labelledData = constitutionSectionOf(constitutionFacts) + boardDocumentsInTheDraftSectionOf({ pipelineAgent: facts })
    + documentBesideTheAgentSectionOf({ pipelineAgent: facts });
  return { firstMessage: `${facts.firstLine}\n\n${procedure}${labelledData}`, roleBrief: filledTemplateOf(instructions, fills) };
}

/**
 * Every agent's instructions document is its role brief, and no first message holds it. A builder's and a reviewer's first message is the
 * program's job prompt with its ticket, the gates of its next gate step and the constitution as data; an Airlock agent's is its merge prompt.
 * The job prompts take the adapter's names before the job's own fills, so a ticket's text is never filled in turn.
 */
function launchTextOf(job: Readonly<Job>, facts: JobLaunchFacts, promptFills: PromptFills): JobLaunchText {
  if (facts.intake !== null) return productOwnerTextOf(job, facts.intake, fixedInstructionsOf(facts.instructions, promptFills), facts.confinement);
  if (facts.pipelineAgent !== undefined && facts.pipelineAgent !== null) {
    return pipelineAgentTextOf(job, facts.pipelineAgent, fixedInstructionsOf(facts.instructions, promptFills), facts.confinement, promptFills, facts);
  }
  const documentLaunchText = documentLaunchTextOf(job, facts) ?? hookLaunchTextOf(job, facts);
  if (documentLaunchText !== null) return documentLaunchText;
  if (facts.assistant !== null) return assistantTextOf(job, facts.assistant, fixedInstructionsOf(facts.instructions, promptFills), facts.confinement);
  const subject = ticketsPhraseOf(job.ticketIds);
  const roleBrief = roleBriefOf(job, facts);
  const [ticket] = facts.tickets;
  if (job.kind === 'merge-agent' && ticket !== undefined && facts.airlock?.phase === 're-reviewing') {
    return { firstMessage: conflictReReviewMessageOf(job, ticket, facts, facts.airlock, promptFills), roleBrief };
  }
  if (job.kind === 'merge-agent' && ticket !== undefined && facts.airlock !== null) {
    return { firstMessage: airlockAgentMessageOf(job, ticket, facts, facts.airlock, promptFills), roleBrief };
  }
  if (job.kind === 'bring-up' && ticket !== undefined && facts.bringUp !== undefined) {
    return { firstMessage: bringUpMessageOf(job, ticket, facts, facts.bringUp, promptFills), roleBrief };
  }
  const answers = outlivedAnswersLinesOf(facts.outlivedAnswers);
  const returnedWork = facts.returnedWork ?? null;
  if ((job.kind === 'review' || job.kind === 'build') && ticket !== undefined && returnedWork !== null) {
    const gates = nextGatesLinesOf(job, facts.nextGateStep);
    return { firstMessage: returnedWorkMessageOf(ticket.id, job, returnedWork) + gates + resumedFolderLinesOf(facts.handOver) + answers, roleBrief };
  }
  if (job.kind === 'review' && ticket !== undefined) {
    const reviewFindings = facts.reviewFindings ?? null;
    if (reviewFindings !== null) {
      const gates = nextGatesLinesOf(job, facts.nextGateStep);
      return { firstMessage: reviewFixMessageOf(ticket.id, reviewFindings) + gates + resumedFolderLinesOf(facts.handOver) + answers, roleBrief };
    }
    const mergeApprovalStep = facts.mergeApprovalIsOn === true && job.target !== null ? mergeApprovalStepOf(job.target, ticket.branch) : '';
    return { firstMessage: reviewerJobMessageOf(job, ticket, facts, mergeApprovalStep, promptFills) + answers, roleBrief };
  }
  if (job.kind !== 'build' || ticket === undefined) return { firstMessage: `Job ${job.id}: work as the ${job.role ?? job.kind} on ${subject}, attempt ${job.attempt}.`, roleBrief };
  const returnedReview = facts.returnedReview ?? null;
  if (returnedReview !== null) {
    const gates = nextGatesLinesOf(job, facts.nextGateStep);
    return { firstMessage: returnedReviewMessageOf(ticket.id, returnedReview) + gates + resumedFolderLinesOf(facts.handOver) + answers, roleBrief };
  }
  const targetCatchUp = facts.targetCatchUp ?? null;
  if (targetCatchUp !== null) {
    const gates = nextGatesLinesOf(job, facts.nextGateStep);
    return { firstMessage: targetCatchUpMessageOf(ticket.id, targetCatchUp) + gates + resumedFolderLinesOf(facts.handOver) + answers, roleBrief };
  }
  return { firstMessage: builderJobMessageOf(job, ticket, facts, promptFills) + answers, roleBrief };
}

function windDownMessage(): string {
  return readFileSync(resourceFilePathOf('prompts', 'WindDownMessage.md'), 'utf8').trim().replaceAll('\n', ' ');
}

function resumeMessage(): string {
  return readFileSync(resourceFilePathOf('prompts', 'ResumeMessage.md'), 'utf8').trim().replaceAll('\n', ' ');
}

/** The first line of a session resumed after its question was answered: each question with User's answer, in the agent's own words. */
function answerMessageOf(answer: Readonly<Record<string, string>>): string {
  const answerLines = Object.entries(answer).map(([question, answerText]) => `Question: ${question}\nAnswer: ${answerText}`);
  return `You were interrupted while waiting for the answer to your question; carry on with it.\n\n${answerLines.join('\n\n')}`;
}

/**
 * The first line of a session resumed to fix its red gate or Customs check, which points it to the restart and says what its job's last
 * red handoff ends. A new job that resumes an ended session names its folder.
 */
function redHandoffMessageOf(facts: Readonly<RedHandoffFacts>, jobKind: JobKind, handOver?: Readonly<HandOverFacts>): string {
  return redHandoffLinesOf(facts, jobKind) + resumedFolderLinesOf(handOver);
}

const RED_HANDOFF_SUBJECT_OF_KIND: Readonly<Record<RedHandoffFacts['kind'], (name: string) => string>> = {
  gate:    (name) => `the \`${name}\` gate`,
  customs: (name) => `Customs check ${name}`,
};

const PARKED_AFTER_THE_LAST_RESUME = 'A red handoff after the last resume parks the ticket for User.';

/** A build, a review or a merge parks the ticket; a hook's run and a bring-up end in their own way. */
function afterTheLastResumeOf(jobKind: JobKind): string {
  if (jobKind === 'agent-hook') return 'A red handoff after the last resume stops this hook run. Then the hook could not run, and the ticket waits at its hook point.';
  if (jobKind === 'bring-up') return 'A red handoff after the last resume abandons the bring-up.';
  return PARKED_AFTER_THE_LAST_RESUME;
}

function redHandoffLinesOf(facts: Readonly<RedHandoffFacts>, jobKind: JobKind): string {
  return filledTemplateOf(readFileSync(resourceFilePathOf('prompts', 'RedHandoffMessage.md'), 'utf8'), {
    what:                RED_HANDOFF_SUBJECT_OF_KIND[facts.kind](facts.name),
    commit:              facts.commit,
    exitCode:            facts.exitCode === null ? '' : ` with exit code ${facts.exitCode}`,
    gateFailureNotePath: facts.gateFailureNotePath,
    resume:              String(facts.resume),
    resumesAllowed:      String(facts.resumesAllowed),
    afterTheLastResume:  afterTheLastResumeOf(jobKind),
  }).trim().replaceAll('\n', ' ');
}

const EARLIER_SESSION_NOTE = 'An earlier session was interrupted; uncommitted changes are its work.';

/**
 * A fresh job after a `replaced` one inherits its worktree, and is told so before anything else; one taking over a red handoff the
 * replaced session could not be resumed for opens with that handoff's message.
 */
/** `promptFills` are the agent adapter's names of its tools and files, which the prompts a session reads at launch are filled with. */
function launchTextWithEarlierSessionNoteOf(job: Readonly<Job>, facts: JobLaunchFacts, promptFills: PromptFills): JobLaunchText {
  const text = { ...launchTextOf(job, facts, promptFills), labelledData: labelledDataSectionOf(facts) };
  if (!facts.earlierSessionReplaced) return text;
  const redHandoff = facts.redHandoff ?? null;
  const opening = redHandoff === null ? EARLIER_SESSION_NOTE : `${EARLIER_SESSION_NOTE} ${redHandoffMessageOf(redHandoff, job.kind)}`;
  return { ...text, firstMessage: `${opening}\n\n${text.firstMessage}` };
}

export const HephaestusWording = Object.freeze({
  decisionWordingOf,
  launchTextOf: launchTextWithEarlierSessionNoteOf,
  assistantChatTextOf,
  windDownMessage,
  resumeMessage,
  redHandoffMessageOf,
  answerMessageOf,
  nextGatesLinesOf,
});
