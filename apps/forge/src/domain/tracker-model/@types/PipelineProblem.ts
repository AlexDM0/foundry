import type { HookPointName }                   from './HookPoint.ts';
import type { ApprovalEntry, InstructionEntry } from './Pipeline.ts';
import type { StoredRecordProblem }             from './StoredRecordProblem.ts';

type FieldProblem<Code extends string> = { readonly code: Code; readonly field: string };

/** Why a stored `pipeline.json`, a setup record's draft, a pipeline definition or the board settings is not one the board can run. */
export type PipelineProblem =
  | StoredRecordProblem
  /** `field` is the path of the record holding the key, absent at the top level. */
  | { readonly code: 'unknown-pipeline-key'; readonly field?: string; readonly key: string; readonly knownKeys: readonly string[] }
  | { readonly code: 'unknown-board-settings-key'; readonly key: string; readonly knownKeys: readonly string[] }
  | FieldProblem<'not-a-list-of-non-blank-texts'>
  | FieldProblem<'present-and-not-a-non-blank-text'>
  | FieldProblem<'has-no-name'>
  | FieldProblem<'not-a-non-blank-text'>
  | FieldProblem<'not-a-path-inside-the-repository'>
  | FieldProblem<'not-a-folder-inside-the-repository'>
  | FieldProblem<'has-no-run-line'>
  | FieldProblem<'present-and-not-true'>
  | FieldProblem<'holds-a-relative-folder'>
  | FieldProblem<'not-a-list-of-gate-names'>
  | FieldProblem<'not-a-known-model'>
  | FieldProblem<'not-a-known-effort'>
  | FieldProblem<'budget-with-subscription'>
  | FieldProblem<'not-a-billing-mode'>
  | FieldProblem<'not-a-positive-number'>
  | FieldProblem<'not-an-absolute-path'>
  | FieldProblem<'not-a-name'>
  | FieldProblem<'not-machine'>
  | FieldProblem<'neither-follows-nor-pinned'>
  | FieldProblem<'not-a-whole-number'>
  /** A commit or a blob as git names it: forty or sixty-four hex digits. */
  | FieldProblem<'not-a-git-object-name'>
  | { readonly code: 'not-a-repository-path'; readonly field: string; readonly path: string }
  | { readonly code: 'names-no-gate'; readonly field: string; readonly name: string }
  | { readonly code: 'gate-runs-in-no-phase'; readonly field: string; readonly gateName: string }
  | { readonly code: 'not-one-of'; readonly field: string; readonly choices: readonly string[] }
  | { readonly code: 'always-read-document'; readonly field: string; readonly rule: string; readonly role: string; readonly document: string }
  | { readonly code: 'lists-twice'; readonly field: string; readonly entry: InstructionEntry }
  | { readonly code: 'step-and-gate-share-a-name'; readonly name: string }
  | { readonly code: 'newer-format'; readonly field: 'version' | 'formatVersion'; readonly storedVersion: number; readonly readVersion: number }
  | FieldProblem<'has-no-command'>
  | FieldProblem<'under-one'>
  | FieldProblem<'reaches-no-domain'>
  /** `form` shows the identifier's shape, such as `gate-<number>`. */
  | { readonly code: 'not-an-identifier'; readonly field: string; readonly form: string }
  | { readonly code: 'holds-an-identifier-twice'; readonly field: string; readonly identifier: string }
  | { readonly code: 'identifier-not-issued'; readonly field: string; readonly identifier: string; readonly issuedNumber: number }
  | FieldProblem<'not-a-file-name'>
  /** The ticket's own document, the first Delivers entry of Spec or Ticket, is missing, expects more than one file or holds `*`. */
  | FieldProblem<'own-document-not-exactly-one'>
  | { readonly code: 'entry-never-matches'; readonly field: string; readonly fileName: string; readonly coveringFileName: string }
  | { readonly code: 'delivered-by-another-row'; readonly field: string; readonly fileName: string; readonly deliveringRowName: string | null }
  | {
    readonly code:            'delivered-by-two-rows';
    readonly field:           string;
    readonly fileName:        string;
    readonly otherFileName:   string;
    readonly otherRowName:    string | null;
    readonly exampleFileName: string;
  }
  | { readonly code: 'storage-not-installed'; readonly field: string; readonly adapterId: string; readonly installedAdapterIds: readonly string[] }
  | FieldProblem<'secret-to-an-agent-hook'>
  | FieldProblem<'secret-beside-code'>
  | { readonly code: 'not-a-variable-name'; readonly field: string; readonly name: string }
  | FieldProblem<'blocks-after-the-merge'>
  | FieldProblem<'returns-the-work-after-the-ticket'>
  | { readonly code: 'changes-code-at-this-hook-point'; readonly field: string; readonly hookPoint: HookPointName }
  | { readonly code: 'reads-the-code-before-it-exists'; readonly field: string; readonly hookPoint: HookPointName }
  /** The reader is a hook or an approval, named as its row is. */
  | { readonly code: 'reads-what-nothing-earlier-delivers'; readonly field: string; readonly readerName: string; readonly fileName: string }
  /** An approval, or a hook done by User, with nothing in "You must sign off"; Approve the code's fixed row, the code, counts. */
  | FieldProblem<'nothing-to-sign-off'>
  | FieldProblem<'constitution-to-sign-off'>
  | { readonly code: 'in-both-lists'; readonly field: string; readonly entry: ApprovalEntry }
  /** An edit that drops the only deliverer of a file an approval or a hook done by User names. */
  | { readonly code: 'delivery-still-read'; readonly field: string; readonly fileName: string; readonly readerName: string }
  /** A hook that returns the work reads nothing the rows of its phase before it deliver or change, so the work returned changes nothing it reads. */
  | { readonly code: 'returns-what-its-phase-cannot-change'; readonly field: string; readonly hookName: string }
  | {
    readonly code:         'moved-after-its-sign-off';
    readonly field:        string;
    readonly hookName:     string;
    /** What the hook changes of what is signed off: the Delivers entry that could name the file, or the code. */
    readonly changedEntry: ApprovalEntry;
    readonly approvalName: string;
  }
  | { readonly code: 'names-no-hook'; readonly field: string; readonly hookId: string; readonly hookIds: readonly string[] }
  | { readonly code: 'has-no-instructions'; readonly field: string; readonly hookName: string; readonly documentPath: string }
  | { readonly code: 'instructions-unreadable'; readonly field: string; readonly hookName: string; readonly documentPath: string };
