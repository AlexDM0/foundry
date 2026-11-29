import type { TaskStatus }                    from './Task.ts';
import type { TrackMergeKind, TrackProposal } from './Track.ts';

export type TicketType     = 'ticket' | 'bug' | 'research';
export type RetiredTicketType = 'change' | 'feature';
/**
 * The task ladder without the two states only a row reaches, behind `draft` and `ready-for-review`: a filed ticket not yet ready, and a
 * closed draft that waits for User's ticket review. Neither has a row.
 */
export type TicketStatus   = 'draft' | 'ready-for-review' | Exclude<TaskStatus, 'paused' | 're-review'>;
/** Every ticket status a row can share, which is all of them but `draft` and `ready-for-review`. */
export type RowedTicketStatus = Exclude<TicketStatus, 'draft' | 'ready-for-review'>;
export type TicketPriority = 'low' | 'normal' | 'high';
/** The expected change in code lines, comments and docs not counted: XS ≤ 20, S ≤ 100, M ≤ 300, L ≤ 750, XL ≤ 1500, XXL beyond. */
export type TicketSize     = 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL';
export type LineEnding    = '\n' | '\r\n';

/** The tiers an agent adapter maps to its own models, as an agent working a ticket runs on. */
export type AgentModel  = 'haiku' | 'sonnet' | 'opus' | 'fable';
export type AgentEffort = 'low' | 'medium' | 'high' | 'xhigh' | 'max';

/** A ticket's agents with the defaults resolved, as they actually run. */
export interface AgentPair {
  model:  AgentModel;
  effort: AgentEffort;
}

export interface TicketFrontmatter {
  id:             string;
  title:          string;
  type:           TicketType;
  /** Absent on every ticket filed before priorities existed, and on one filed without a priority; absent reads as `normal`. */
  priority?:      TicketPriority;
  /** Absent unless the filer sized it; it only feeds the page's statistics. */
  size?:          TicketSize;
  /** Absent unless somebody named one; absent reads as the default for builders and reviewers. */
  model?:         AgentModel;
  effort?:        AgentEffort;
  /** Present while a hold holds the ticket, holding its reason, empty when none was given; absent means not held. */
  hold?:          string;
  status:         TicketStatus;
  filed:          string;
  updated:        string;
  started:        string | null;
  finished:       string | null;
  delivered:      string | null;
  abandonedAt:    string | null;
  /** A filer's proposed new track, present only on a ticket not yet committed; realised at its move to committed. */
  trackProposal?: TrackProposal;
  /** Present only on a ticket a track's Merge to main or Bring main in filed. */
  trackMerge?:    TrackMergeKind;
  branch?:        string;
  commit?:        string;
  reason?:        string;
  /** Padded ids of the tickets this one waits on, in the order written; absent when it waits on none. */
  dependsOn?:     string[];
  /** The keys of the epics the ticket belongs to, its primary epic first; absent when it belongs to none. */
  epics?:         string[];
  /** The public domains the ticket's agents may reach, lower case, in the order written; absent when its work needs no network. */
  network?:       string[];
  /** The key of the entity whose pipeline builds the ticket in a forge with entities; absent until the product owner assigns one. */
  entity?:        string;
  /** The keys of the whitelisted packages intake expects the ticket to cross into, in the order written; a forecast only. */
  crosses?:       string[];
  /** On a bug only: the padded id of the delivered ticket whose change introduced it; absent when none was named. */
  introducedBy?:  string;
  /** The padded id of the ticket whose review found this one; absent on a ticket no review filed. */
  foundInReview?: string;
  /** The job that filed the ticket through its Hatch, stamped from the Hatch folder's job record; absent on a ticket no job filed. */
  filedByJob?:    string;
  /** The hash of the title and body kept at the commit, moved by forge's own records; none on a draft. */
  contentHash?:   string;
  task:           number | null;
  /** Every frontmatter line the model does not own, in original order, so a status change does not eat it. */
  extra:          Array<[key: string, rawValue: string]>;
}

export interface Ticket {
  frontmatter: TicketFrontmatter;
  body:        string;
  /** The frontmatter's line ending as read, which a rewrite keeps; absent for a ticket not read from a file, which is written with `\n`. */
  lineEnding?: LineEnding;
  /** A retired type the file holds, which reads as `ticket` and every rewrite keeps; absent on a ticket stored with a current type. */
  storedType?: RetiredTicketType;
}

/** Who assigned a ticket's entity: a product owner's job through its Hatch, or User's own command. */
export type EntityAssigner = 'product-owner' | 'user';

/**
 * What keeps a draft from being readied: no numbered Acceptance item, or no `## Brief` with a non-blank line. In the spec-then-plan route
 * the product owner's ticket needs its `## Report` and `## Wanted`, and a ticket with documents needs both approved, the plan on the spec's
 * approved version.
 */
export type ReadinessGap =
  | 'acceptance-unnumbered'
  | 'brief-missing'
  | 'report-missing'
  | 'wanted-missing'
  | 'spec-unapproved'
  | 'plan-unapproved'
  | 'plan-out-of-date';

export interface IncompleteTicket {
  ticketId: string;
  gaps:     readonly ReadinessGap[];
}

/** A ready ticket with its priority and agents resolved to their defaults where the ticket names none. */
export interface ReadyTicket {
  id:       string;
  priority: TicketPriority;
  model:    AgentModel;
  effort:   AgentEffort;
  /** The epic key of the ticket's track; absent on the main line. */
  track?:   string;
  /** Present, and true, only on a held ticket. */
  held?:    true;
}
