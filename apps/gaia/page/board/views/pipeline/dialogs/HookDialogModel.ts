/**
 * A hook dialog's model, pure: the form a placed or a new hook starts with, the hook it saves, what the dialog refuses in place by itself,
 * where a refusal of the forge falls in it, why its primary waits, and the files its Context or Reads may add, before and after it.
 */
import type {
  BoardAgentStepKeyDocument,
  BoardContextEntryDocument,
  BoardDeliversEntryDocument,
  BoardDeliversExpectationDocument,
  BoardHookDocument,
  BoardHookFieldsDocument,
  BoardHookIdDocument,
  BoardHookPointNameDocument,
  BoardHookRulesDocument,
  BoardKeptByForgeFileDocument,
  BoardPipelineRecordDefinitionDocument,
  BoardShowMeDocument,
  BoardSignOffHookEntryDocument,
  BoardWhenItSaysNoDocument
} from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import type { BoardAgentEffort, BoardAgentModel }           from '../../../../@types/board/BoardVocabulary.ts';
import { HOOK_POINTS_IN_RUN_ORDER, HookPointNameUtil }      from '../../../utils/HookPointNameUtil.ts';
import { CONSTITUTION_FILE_NAME, KEPT_BY_FORGE_FILE_NAMES } from '../constants/ArtifactFileNames.ts';
import type { DeliveredFile }                               from '../parts/DeliversField.tsx';
import type { SaysNoChoice }                                from '../parts/WhenItSaysNo.tsx';

/** Who does a hook's work. */
export type HookWork = 'agent' | 'script' | 'you';

export interface HookForm {
  readonly name:           string;
  readonly workDoneBy:     HookWork;
  readonly model:          BoardAgentModel;
  readonly effort:         BoardAgentEffort;
  readonly context:        readonly BoardContextEntryDocument[];
  readonly command:        string;
  readonly reads:          readonly BoardContextEntryDocument[];
  /** "A snapshot of the code". */
  readonly getsTheCode:    boolean;
  /** "May change the code": an agent hook in the ticket's worktree. */
  readonly changesTheCode: boolean;
  readonly delivers:       readonly DeliveredFile[];
  readonly reachesNetwork: boolean;
  readonly domains:        readonly string[];
  readonly boundTurns:     number;
  readonly boundMinutes:   number;
  readonly secrets:        readonly string[];
  readonly saysNo:         SaysNoChoice;
  readonly returnCount:    number;
  /** A hook done by User's lists and "Show me", as an approval's. */
  readonly mustSignOff:    readonly BoardSignOffHookEntryDocument[];
  readonly alsoSee:        readonly BoardSignOffHookEntryDocument[];
  readonly showMe:         BoardShowMeDocument;
}

/** The parts of the form a refusal falls under; `hook` is the hook as a whole. */
export type HookFormField =
  | 'name' | 'workDoneBy' | 'command' | 'context' | 'reads' | 'codeAccess' | 'delivers' | 'network' | 'bound' | 'secrets' | 'whenItSaysNo'
  | 'mustSignOff' | 'alsoSee' | 'showMe' | 'hook';

/** A refusal of the forge in the dialog: the field it falls under, the entry of a list, and the forge's sentence. */
export interface HookFieldRefusal {
  readonly field: HookFormField;
  readonly index: number | null;
  readonly text:  string;
}

/** What the dialog refuses by itself, before it sends anything. */
export interface HookLocalRefusals {
  readonly name?:    string;
  readonly command?: string;
  readonly network?: string;
  /** Per Delivers entry, its refusal, `undefined` where it stands. */
  readonly delivers: readonly (string | undefined)[];
}

/** A file a hook's or an approval's menu names, with who delivers it and, for a Delivers entry, how many it expects. */
export interface ListedFile {
  readonly fileName: string;
  readonly source:   string;
  readonly expects?: BoardDeliversExpectationDocument['kind'];
}

export const ADDED_BY_DEFAULT = 'Added by default';

const KEPT_BY_FORGE = 'Kept by forge';

const FILE_NAME_PATTERN = /^[A-Za-z0-9._*-]+$/;

const FILE_NAME_RULE = 'A file name holds letters, digits, ., -, _ and *, and no /.';

/** The bound above which an agent's context may fill, as the quiet line under the field says. */
export const MANY_TURNS = 200;

const FORGE_FIELDS: Readonly<Record<string, HookFormField>> = {
  name:         'name',
  workDoneBy:   'workDoneBy',
  mustSignOff:  'mustSignOff',
  alsoSee:      'alsoSee',
  showMe:       'showMe',
  command:      'command',
  context:      'context',
  reads:        'reads',
  codeAccess:   'codeAccess',
  delivers:     'delivers',
  network:      'network',
  boundTurns:   'bound',
  boundMinutes: 'bound',
  secrets:      'secrets',
  whenItSaysNo: 'whenItSaysNo',
};

const REFUSED_FIELD_REASONS: Readonly<Record<HookFormField, string>> = {
  name:         'Change the refused name to save',
  workDoneBy:   'Change who does the work to save',
  mustSignOff:  'Change the refused file to save',
  alsoSee:      'Change the refused file to save',
  showMe:       'Change the refused choice to save',
  command:      'Change the refused command to save',
  context:      'Change the refused context to save',
  reads:        'Change the refused file to save',
  codeAccess:   'Change the refused access to the code to save',
  delivers:     'Change the refused file name to save',
  network:      'Change the refused network to save',
  bound:        'Change the refused bound to save',
  secrets:      'Change the refused secrets to save',
  whenItSaysNo: 'Change the refused choice to save',
  hook:         'Change the hook to save',
};

function deliveredFileOf(entry: BoardDeliversEntryDocument): DeliveredFile {
  const { expects } = entry;
  if (expects.kind === 'exactly-one' || expects.atMost === null) return { fileName: entry.fileName, expects: expects.kind };
  return { fileName: entry.fileName, expects: expects.kind, atMost: expects.atMost };
}

function deliversEntryOf(file: DeliveredFile): BoardDeliversEntryDocument {
  if (file.expects === 'exactly-one') return { fileName: file.fileName, expects: { kind: 'exactly-one' } };
  return { fileName: file.fileName, expects: { kind: file.expects, atMost: file.atMost ?? null } };
}

/** The form of a placed hook, or of a new one from the forge's rules, its name empty. Every kind of work keeps its own fields. */
function formOf(hook: BoardHookFieldsDocument | null, rules: BoardHookRulesDocument): HookForm {
  const agent = hook?.workDoneBy === 'agent' ? hook : { ...rules.newAgentHook, name: hook?.name ?? '' };
  const script = hook?.workDoneBy === 'script' ? hook : { ...rules.newScriptHook, name: hook?.name ?? '' };
  const signOff = hook?.workDoneBy === 'you' ? hook : rules.newSignOffHook;
  // A hook done by User has none of the fields of work, so its form starts them as a new agent hook does.
  const shared = hook === null || hook.workDoneBy === 'you' ? rules.newAgentHook : hook;
  const { whenItSaysNo, network } = shared;
  return {
    name:           hook?.name ?? '',
    workDoneBy:     hook?.workDoneBy ?? 'agent',
    model:          agent.model,
    effort:         agent.effort,
    context:        agent.context,
    command:        script.command,
    reads:          script.reads,
    getsTheCode:    shared.codeAccess !== 'none',
    changesTheCode: shared.codeAccess === 'worktree',
    delivers:       shared.delivers.map(deliveredFileOf),
    reachesNetwork: network.kind === 'reaches',
    domains:        network.kind === 'reaches' ? network.domains : [],
    boundTurns:     agent.boundTurns,
    boundMinutes:   script.boundMinutes,
    secrets:        script.secrets,
    saysNo:         whenItSaysNo.kind,
    returnCount:    whenItSaysNo.kind === 'returns-the-work' ? whenItSaysNo.atMostTimes : rules.returnCount,
    mustSignOff:    signOff.mustSignOff,
    alsoSee:        signOff.alsoSee,
    showMe:         signOff.showMe,
  };
}

function whenItSaysNoOf(form: HookForm): BoardWhenItSaysNoDocument {
  return form.saysNo === 'returns-the-work' ? { kind: 'returns-the-work', atMostTimes: form.returnCount } : { kind: form.saysNo };
}

/** The hook the form saves, of the kind of work picked. */
function fieldsOf(form: HookForm): BoardHookFieldsDocument {
  const network = form.reachesNetwork ? { kind: 'reaches', domains: form.domains } as const : { kind: 'does-not-reach' } as const;
  const delivers = form.delivers.map(deliversEntryOf);
  const name = form.name.trim();
  if (form.workDoneBy === 'agent') {
    const codeAccess = form.changesTheCode ? 'worktree' : form.getsTheCode ? 'snapshot' : 'none';
    return {
      name,
      workDoneBy:   'agent',
      model:        form.model,
      effort:       form.effort,
      context:      form.context,
      codeAccess,
      delivers,
      network,
      boundTurns:   form.boundTurns,
      whenItSaysNo: whenItSaysNoOf(form),
    };
  }
  if (form.workDoneBy === 'script') {
    return {
      name,
      workDoneBy:   'script',
      command:      form.command.trim(),
      reads:        form.reads,
      codeAccess:   form.getsTheCode ? 'snapshot' : 'none',
      delivers,
      network,
      boundMinutes: form.boundMinutes,
      secrets:      form.secrets,
      whenItSaysNo: whenItSaysNoOf(form),
    };
  }
  return {
    name, workDoneBy: 'you', mustSignOff: form.mustSignOff, alsoSee: form.alsoSee, showMe: form.showMe,
  };
}

/** Where a refusal of the forge falls: `delivers[2]` under the third Delivers entry, `null` or an unknown field at the hook itself. */
function fieldRefusalOf(text: string, forgeField: string | null): HookFieldRefusal {
  const [, fieldName = '', indexText] = /^([A-Za-z]+)(?:\[(\d+)\])?$/.exec(forgeField ?? '') ?? [];
  const field = Object.hasOwn(FORGE_FIELDS, fieldName) ? FORGE_FIELDS[fieldName] ?? 'hook' : 'hook';
  return { field, index: indexText === undefined ? null : Number(indexText), text };
}

/** The rows a list's menu stands at: a hook point, with the hook the dialog edits there, or an agent step. */
export type ListPlace =
  | { readonly kind: 'hook-point'; readonly hookPoint: BoardHookPointNameDocument; readonly ownHookId: string | null }
  | { readonly kind: 'step'; readonly stepKey: BoardAgentStepKeyDocument };

/** The agent steps by their keys, in the order a ticket passes them on either route. */
function agentStepsOf(definition: BoardPipelineRecordDefinitionDocument): readonly (PlacedDeliverer & { readonly stepKey: BoardAgentStepKeyDocument })[] {
  const { ticketPhase, buildPhase, reviewPhase } = definition;
  return [
    { ...ticketPhase.spec, stepKey: 'spec' },
    { ...ticketPhase.plan, stepKey: 'plan' },
    { ...ticketPhase.ticket, stepKey: 'ticket' },
    { ...buildPhase.builder, stepKey: 'builder' },
    { ...reviewPhase.reviewer, stepKey: 'reviewer' },
    { ...reviewPhase.reReview, stepKey: 're-review' },
  ];
}

/** Who delivers each file of the pipeline but the row a dialog edits, by the exact text of its Delivers entry. */
function deliverersOf(
  definition: BoardPipelineRecordDefinitionDocument,
  ownHookId: string | null,
  ownStepKey: BoardAgentStepKeyDocument | null = null,
): ReadonlyMap<string, string> {
  const deliverers = new Map<string, string>();
  for (const step of agentStepsOf(definition)) {
    if (step.stepKey !== ownStepKey) for (const entry of step.delivers) deliverers.set(entry.fileName, step.name);
  }
  for (const hook of HOOK_POINTS_IN_RUN_ORDER.flatMap((hookPoint) => definition.hookPoints[hookPoint])) {
    if (hook.hookId !== ownHookId && hook.workDoneBy !== 'you') for (const entry of hook.delivers) deliverers.set(entry.fileName, hook.name);
  }
  return deliverers;
}

/** A Delivers entry's refusal in its dialog: a name the rule refuses, one another row delivers, or one listed twice. */
function deliversRefusalOf(file: DeliveredFile, index: number, delivers: readonly DeliveredFile[], deliverers: ReadonlyMap<string, string>): string | undefined {
  const { fileName } = file;
  if (!FILE_NAME_PATTERN.test(fileName)) return FILE_NAME_RULE;
  const deliverer = deliverers.get(fileName);
  if (deliverer !== undefined) return `${fileName} is already delivered by ${deliverer}.`;
  const earlier = delivers.slice(0, index).find((other) => other.fileName === fileName);
  return earlier === undefined ? undefined : `${fileName} is listed twice.`;
}

function localRefusalsOf(form: HookForm, definition: BoardPipelineRecordDefinitionDocument, ownHookId: string | null, isNew: boolean): HookLocalRefusals {
  const deliverers = deliverersOf(definition, ownHookId);
  const nameIsEmpty = form.name.trim() === '' && !isNew;
  const commandIsEmpty = form.workDoneBy === 'script' && form.command.trim() === '' && !isNew;
  const networkIsRefused = form.workDoneBy !== 'you' && form.reachesNetwork && form.domains.length === 0;
  return {
    ...(nameIsEmpty ? { name: 'A name is needed.' } : {}),
    ...(commandIsEmpty ? { command: 'A command is needed.' } : {}),
    ...(networkIsRefused ? { network: 'Name at least one domain' } : {}),
    delivers: form.workDoneBy === 'you' ? [] : form.delivers.map((file, index) => deliversRefusalOf(file, index, form.delivers, deliverers)),
  };
}

/** Why the primary waits, in the words before "Cancel"; `undefined` while it may save. */
function primaryReasonOf(form: HookForm, local: HookLocalRefusals, forgeRefusal: HookFieldRefusal | null): string | undefined {
  const nameIsEmpty = form.name.trim() === '';
  if (form.workDoneBy === 'you') {
    if (form.mustSignOff.length === 0) return 'Choose at least one file to sign off';
    if (nameIsEmpty) return 'Give it a name';
    return forgeRefusal === null ? undefined : REFUSED_FIELD_REASONS[forgeRefusal.field];
  }
  const commandIsEmpty = form.workDoneBy === 'script' && form.command.trim() === '';
  if (nameIsEmpty && commandIsEmpty) return 'Give it a name and a command';
  if (nameIsEmpty) return 'Give it a name';
  if (commandIsEmpty) return 'Give it a command';
  if (local.network !== undefined) return 'Name a domain to save';
  const deliversIsRefused = local.delivers.some((refusal) => refusal !== undefined) || form.delivers.some((file) => file.refusedAtMostText !== undefined);
  if (deliversIsRefused) return REFUSED_FIELD_REASONS.delivers;
  return forgeRefusal === null ? undefined : REFUSED_FIELD_REASONS[forgeRefusal.field];
}

interface PlacedDeliverer {
  readonly name:     string;
  readonly delivers: readonly BoardDeliversEntryDocument[];
  readonly stepKey?: BoardAgentStepKeyDocument;
}

/** The deliverers a ticket passes on this route, with the hook points between them, in run order; a dormant hook point delivers nothing. */
function runOrderOf(definition: BoardPipelineRecordDefinitionDocument): readonly (PlacedDeliverer | BoardHookPointNameDocument)[] {
  const { reviewPhase } = definition;
  const [spec, plan, ticket, builder, reviewer, reReview] = agentStepsOf(definition);
  const ticketSteps: (PlacedDeliverer | BoardHookPointNameDocument | undefined)[] = definition.ticketPhase.route === 'single-ticket'
    ? [ticket, 'after-the-spec-or-ticket-step', 'after-the-plan']
    : [spec, 'after-the-spec-or-ticket-step', plan, 'after-the-plan'];
  const reviewSteps = reviewPhase.enabled ? [reviewer, reReview] : [];
  const order: (PlacedDeliverer | BoardHookPointNameDocument | undefined)[] = [
    ...ticketSteps, 'after-the-ticket', builder, 'after-the-build', ...reviewSteps, 'after-the-review', 'after-approve-the-code', 'after-the-merge',
  ];
  return order.filter((item) => item !== undefined);
}

/**
 * The files a list may add, delivered before its place, with the constitution added by default, and those delivered after it, shown and not
 * offered. A new hook is placed last at its hook point; a step's own files are neither.
 */
function listedFilesAt(
  definition: BoardPipelineRecordDefinitionDocument,
  place: ListPlace,
): { readonly before: readonly ListedFile[]; readonly after: readonly ListedFile[] } {
  const before: ListedFile[] = [{ fileName: CONSTITUTION_FILE_NAME, source: ADDED_BY_DEFAULT }];
  const after: ListedFile[] = [];
  let isPast = false;
  const add = (deliverer: PlacedDeliverer) => {
    for (const entry of deliverer.delivers) (isPast ? after : before).push({ fileName: entry.fileName, source: deliverer.name, expects: entry.expects.kind });
  };
  for (const item of runOrderOf(definition)) {
    if (typeof item !== 'string') {
      if (place.kind === 'step' && item.stepKey === place.stepKey) isPast = true;
      else add(item);
      continue;
    }
    const isOwn = place.kind === 'hook-point' && item === place.hookPoint;
    if (HookPointNameUtil.hookPointIsDormant(item, definition) && !isOwn) continue;
    for (const hook of definition.hookPoints[item]) {
      if (place.kind === 'hook-point' && hook.hookId === place.ownHookId) isPast = true;
      else if (hook.workDoneBy !== 'you') add(hook);
    }
    if (isOwn) isPast = true;
  }
  return { before, after };
}

/** The files a hook's or an approval's lists may add at a hook point, and those delivered after it. */
function listedFilesOf(
  definition: BoardPipelineRecordDefinitionDocument,
  hookPoint: BoardHookPointNameDocument,
  ownHookId: string | null,
): { readonly before: readonly ListedFile[]; readonly after: readonly ListedFile[] } {
  return listedFilesAt(definition, { kind: 'hook-point', hookPoint, ownHookId });
}

/** "Delivered by Plan", or the constitution's "Added by default", for an entry of a hook's list. */
function sourceLineOf(entry: BoardContextEntryDocument, definition: BoardPipelineRecordDefinitionDocument): string {
  if (entry.kind === 'constitution') return ADDED_BY_DEFAULT;
  if (entry.kind === 'kept-by-forge') return KEPT_BY_FORGE;
  const deliverer = deliverersOf(definition, null).get(entry.fileName);
  return deliverer === undefined ? 'Delivered by nothing on this route' : `Delivered by ${deliverer}`;
}

/** The files the forge keeps that a hook's menu ends with at its hook point, by the names the menu shows them. */
function keptByForgeFilesOf(keptByForgeFiles: readonly BoardKeptByForgeFileDocument[]): ListedFile[] {
  return keptByForgeFiles.map((file) => ({ fileName: KEPT_BY_FORGE_FILE_NAMES[file], source: KEPT_BY_FORGE }));
}

/** The entry a picked name adds: a file the forge keeps where the hook point offers it, the constitution, or a delivered file. */
function contextEntryOf(fileName: string, keptByForgeFiles: readonly BoardKeptByForgeFileDocument[] = []): BoardContextEntryDocument {
  const keptFile = keptByForgeFiles.find((file) => KEPT_BY_FORGE_FILE_NAMES[file] === fileName);
  if (keptFile !== undefined) return { kind: 'kept-by-forge', file: keptFile };
  return fileName === CONSTITUTION_FILE_NAME ? { kind: 'constitution' } : { kind: 'delivered-file', fileName };
}

function fileNameOfEntry(entry: BoardContextEntryDocument): string {
  if (entry.kind === 'kept-by-forge') return KEPT_BY_FORGE_FILE_NAMES[entry.file];
  return entry.kind === 'constitution' ? CONSTITUTION_FILE_NAME : entry.fileName;
}

/** The edit the primary sends: a new hook appended at its hook point, or the placed hook whole. */
/** A new hook is added under the id a left "Add a hook" reserved, so the instructions written on the way belong to it. */
function saveEditOf(
  fields: BoardHookFieldsDocument,
  hookPoint: BoardHookPointNameDocument,
  placed: BoardHookDocument | null,
  reservedHookId: BoardHookIdDocument | null = null,
) {
  if (placed !== null) return { kind: 'save-hook', hookId: placed.hookId, hook: fields } as const;
  return reservedHookId === null ? { kind: 'add-hook', hookPoint, hook: fields } as const : {
    kind: 'add-hook', hookPoint, hook: fields, reservedHookId
  } as const;
}

export const HookDialogModel = Object.freeze({
  formOf,
  fieldsOf,
  fieldRefusalOf,
  localRefusalsOf,
  primaryReasonOf,
  listedFilesOf,
  listedFilesAt,
  deliverersOf,
  deliversRefusalOf,
  deliveredFileOf,
  deliversEntryOf,
  keptByForgeFilesOf,
  sourceLineOf,
  contextEntryOf,
  fileNameOfEntry,
  saveEditOf,
});
