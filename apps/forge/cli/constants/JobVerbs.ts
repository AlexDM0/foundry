import type { ControlCommandKind } from '../../src/shared/@types/ControlCommand.ts';

/**
 * The verbs a session under a job runs directly: none takes the lock or writes the data folder. Every other verb relays, when it is the
 * verb of a control command, or is refused; `cli/HatchUnderJob.spec.ts` holds both lists exact.
 */
export const READ_ONLY_VERBS_UNDER_A_JOB: readonly string[] = [
  'help',
  'status',
  'usage',
  'review-stats',
  'ticket show',
  'ticket list',
  'epic show',
  'epic list',
  'track show',
  'track list',
  'draft show',
  'draft list',
  'hook bash-domains',
  'hook session-start',
  'version',
  'decisions',
  'incidents',
  'merges',
  'jobs',
  'job show',
  'job attach',
  'gate list',
  'pipeline versions',
];

/**
 * Verbs that build a kind whose own verb is named below: `job wind-down` is a `job-stop` of mode `wind-down`, `pipeline open` a
 * `pipeline-setup-step` of move `open`.
 */
export const OTHER_VERBS_OF_CONTROL_KIND: Readonly<Partial<Record<ControlCommandKind, readonly string[]>>> = {
  'job-stop':            ['job wind-down'],
  'pipeline-setup-step': ['pipeline open'],
};

/**
 * Kinds only User sends: a client holding the token, or the verb outside a job. Under a job the verb is refused
 * before it runs, never relayed.
 */
export const UNRELAYED_VERB_OF_CONTROL_KIND = {
  'chart-range-set':                  'range',
  'tracker-clear':                    'clear',
  // A ticket's file changes by User's edit or by its step's hand-over, never by another session's verb.
  'artifact-edit':                    'artifact edit',
  'ticket-deliver-by-hand':           'ticket deliver --by-hand',
  // Every sign-off is User's, never a session's, and so is each move at Approve the code.
  'ticket-sign-off':                  'ticket sign-off',
  'code-approve':                     'code approve',
  'code-bring-up':                    'code bring-up',
  'code-review-as-it-is':             'code review-as-it-is',
  'code-bring-up-abandon':            'code bring-up-abandon',
  'talos-restart':                    'talos-restart',
  // The agent's program and the tools are User's choice of what runs on the machine, never a session's; a setup starts with that choice.
  'machine-agent-program-set':        'machine agent',
  'pipeline-setup-start':             'pipeline setup',
  'pipeline-setup-agent':             'pipeline agent',
  'pipeline-agent-set':               'gate agent',
  'pipeline-tools-set':               'gate tools',
  'agent-look-again':                 'gate look-again',
  // The pipeline's draft and its versions are User's: a session never edits, applies or rolls back the pipeline, nor runs a verb that does.
  'pipeline-edit':                    'pipeline edit',
  'pipeline-update':                  'pipeline update',
  'pipeline-discard':                 'pipeline discard',
  'pipeline-rollback':                'pipeline rollback',
  'pipeline-prepare-step-set':        'gate prepare',
  'pipeline-gate-add':                'gate add',
  'pipeline-gate-order':              'gate order',
  'pipeline-gates-none':              'gate none',
  'pipeline-gate-remove':             'gate remove',
  'pipeline-approval-set':            'gate approval',
  // The pipeline agent beside a board document is User's helper in the editor: a session never starts, answers or decides for it.
  'pipeline-document-agent-start':    'pipeline document-agent',
  'pipeline-document-agent-message':  'pipeline document-agent-message',
  'pipeline-document-agent-writes':   'pipeline document-agent-writes',
  'pipeline-document-agent-proposal': 'pipeline document-agent-proposal',
  // A track's merge, its main brought in and its kind are User's calls on what reaches main and which gates run, never a session's.
  'track-merge-to-main':              'track merge',
  'track-bring-main-in':              'track bring-main-in',
  'track-kind-set':                   'track kind',
  'track-kind-switch-cancel':         'track cancel-switch',
} as const satisfies Partial<Record<ControlCommandKind, string>>;

/**
 * Kinds of the verbs User runs by hand outside a job, which once wrote the board in place: never relayed from a job, never accepted by
 * `POST /api/commands`.
 */
export const BY_HAND_VERB_OF_CONTROL_KIND = {
  'task-add':             'task',
  'task-move':            'task',
  'task-correct':         'task',
  'task-remove':          'task',
  'log-note':             'log',
  'namespace-set':        'namespace',
  'ticket-link':          'ticket link',
  'ticket-size':          'ticket size',
  'ticket-agent':         'ticket agent',
  'ticket-introduced-by': 'ticket introduced-by',
  'ticket-rereview':      'ticket rereview',
  'ticket-reopen':        'ticket reopen',
  'ticket-status-set':    'ticket status',
  'ticket-unready':       'ticket unready',
  'epic-edit':            'epic edit',
  'epic-remove':          'epic remove',
} as const satisfies Partial<Record<ControlCommandKind, string>>;

export type ByHandControlCommandKind = keyof typeof BY_HAND_VERB_OF_CONTROL_KIND;

export const BY_HAND_COMMAND_KINDS = Object.freeze(Object.keys(BY_HAND_VERB_OF_CONTROL_KIND)) as readonly ByHandControlCommandKind[];

/**
 * Kinds only a client sends, which no verb builds: User's moves on a ticket's documents and on any markdown file's edit session, a dialog's
 * check of a draft edit, and the retired kinds of the update record and of the setup record's own draft, whose verbs the one draft took
 * over. Never relayed from a job.
 */
export const CLIENT_ONLY_CONTROL_KINDS = [
  'pipeline-edit-check',
  'pipeline-dialog-leave',
  'pipeline-dialog-drop',
  'pipeline-update-start',
  'pipeline-constitution-edit',
  'pipeline-draft-edit',
  'pipeline-draft-undo',
  'pipeline-draft-discard',
  'ticket-document-save',
  'ticket-document-comment',
  'ticket-document-comment-withdraw',
  'ticket-document-proposal-apply',
  'ticket-document-proposal-discard',
  'ticket-document-mode-set',
  'ticket-document-approve',
  'ticket-document-effect-read',
  'ticket-document-turn-stop',
  'artifact-session-save',
  'artifact-session-comment',
  'artifact-session-comment-withdraw',
  'artifact-session-proposal-apply',
  'artifact-session-proposal-discard',
  'artifact-session-mode-set',
  'artifact-session-turn-stop',
  'artifact-session-compact',
  'artifact-session-clear',
  'artifact-findings-send',
] as const satisfies readonly ControlCommandKind[];

export type ClientOnlyControlCommandKind = (typeof CLIENT_ONLY_CONTROL_KINDS)[number];

/** Kinds whose verb is gone, kept while the contract's mappers name them: the service refuses each, and no verb builds it. */
export const RETIRED_CONTROL_KINDS = ['merge-accept', 'merge-update'] as const satisfies readonly ControlCommandKind[];

export type RetiredControlCommandKind = (typeof RETIRED_CONTROL_KINDS)[number];

export type RelayedControlCommandKind = Exclude<
  ControlCommandKind,
  keyof typeof UNRELAYED_VERB_OF_CONTROL_KIND | ByHandControlCommandKind | ClientOnlyControlCommandKind | RetiredControlCommandKind
>;

/** The verb each relayed control command is typed as; under a job the verb parses its arguments as usual and relays the command it built. */
export const RELAYED_VERB_OF_CONTROL_KIND: Readonly<Record<RelayedControlCommandKind, string>> = {
  'ticket-add':                    'ticket add',
  'ticket-edit':                   'ticket edit',
  'artifact-hand-over':            'artifact hand-over',
  'ticket-depends':                'ticket depends',
  'ticket-priority':               'ticket priority',
  'ticket-epic':                   'ticket epic',
  'ticket-abandon':                'ticket abandon',
  'ticket-ready':                  'ticket ready',
  'ticket-submit':                 'ticket submit',
  'ticket-park':                   'ticket park',
  'incident-answer':               'incident answer',
  'incident-note':                 'incident note',
  'incident-escalate':             'incident escalate',
  'ticket-network':                'ticket network',
  'ticket-track-set':              'ticket track',
  'ticket-hold':                   'ticket hold',
  'ticket-unhold':                 'ticket unhold',
  'ticket-hook-run-again':         'ticket rerun-hook',
  'ticket-hook-move-past':         'ticket move-past-hook',
  'ticket-hook-red-accept':        'ticket accept-red',
  'ticket-approval-move-past':     'ticket move-past-approval',
  'epic-add':                      'epic add',
  'draft-open':                    'draft open',
  'draft-claim':                   'draft claim',
  'draft-release':                 'draft release',
  'draft-note':                    'draft note',
  'draft-ask':                     'draft ask',
  'draft-answer':                  'draft answer',
  'draft-drop':                    'draft drop',
  'draft-close':                   'draft close',
  'draft-abandon':                 'draft abandon',
  'decision-answer':               'decide',
  'job-stop':                      'job stop',
  'job-fresh':                     'job fresh',
  'job-stop-all':                  'job stop',
  'job-message':                   'job message',
  'worktree-repair':               'worktree repair',
  'gate-retry':                    'gate retry',
  'intake-start':                  'intake',
  'pipeline-agent-advise':         'advise',
  'intake-close':                  'intake close',
  'intake-title':                  'intake title',
  'question-options':              'question options',
  'hephaestus-pause':              'pause',
  'hephaestus-unpause':            'unpause',
  'interrupted-work-resume':       'resume',
  'hephaestus-stop':               'stop',
  'hephaestus-restart':            'restart',
  'concurrency-set':               'concurrency',
  'machine-agent-limit-set':       'machine limit',
  'pipeline-assistant-set':        'gate assistant',
  'pipeline-reach-set':            'gate reach',
  'pipeline-setup-billing':        'pipeline billing',
  'pipeline-setup-step':           'pipeline continue',
  'pipeline-setup-start-over':     'pipeline start-over',
  'pipeline-setup-resume':         'pipeline resume',
  'pipeline-setup-answer':         'pipeline answer',
  'gate-profile-start':            'pipeline profile',
  'gate-profile-stop':             'pipeline profile-stop',
  'pipeline-apply':                'pipeline apply',
  'pipeline-apply-cancel':         'pipeline apply-cancel',
  'pipeline-check':                'pipeline check',
  'pipeline-finding-record':       'pipeline finding',
  'pipeline-question-ask':         'pipeline ask',
  'pipeline-constitution-draft':   'pipeline draft-constitution',
  'pipeline-draft-propose':        'pipeline propose',
  'pipeline-step-ready':           'pipeline ready',
  'pipeline-board-document-write': 'pipeline write',
  'ticket-document-agent-propose': 'document propose',
  'ticket-document-agent-ready':   'document ready',
  'ticket-document-agent-ask':     'document ask',
};
