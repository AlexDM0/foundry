/**
 * What every form of the detail panel draws with: the note line, the facts (one wrapping line, or the ticket form's grid with second lines),
 * a link that opens another detail over the tab the panel is on, worded parts, and the log lines.
 */
import { Fragment, type ReactNode } from 'react';
import { FactList, Stamp }          from '../../../lib/design-system/DesignSystemInterface.ts';

import { EpicChips }         from '../../chips/EpicChips.tsx';
import { useBoardHrefOf }    from '../../shared/routing/BoardRouteLinks.ts';
import { DetailRoute }       from '../../shared/routing/DetailRoute.ts';
import { useDetailRouting }  from '../../shared/routing/DetailRouting.ts';
import type {
  DetailFactModel,
  DetailLinkModel,
  LogLineModel,
  TrackLandingModel,
  TrackLandingRelationKind
} from './DetailFactsModel.ts';
import type { TextPartModel } from './TicketOverviewModel.ts';

export function DetailNote({ text }: { readonly text: string }) {
  return <p className="board-detail-note">{text}</p>;
}

export function DetailLinks({ links }: { readonly links: readonly DetailLinkModel[] }) {
  const { tab } = useDetailRouting();
  const hrefOf = useBoardHrefOf();
  return (
    <>
      {links.map((link, position) => (
        <Fragment key={link.text}>
          {position === 0 ? null : ', '}
          <a href={hrefOf({ tab, item: DetailRoute.itemTextOf(link.item) })}>{link.text}</a>
        </Fragment>
      ))}
    </>
  );
}

/** "merges track-x into main", "brings main into track-x", "lands on track-x" or "landed on track-x"; the delivery after it. */
function TrackLandingRelation({ trackLanding }: { readonly trackLanding: TrackLandingModel }) {
  const { relation, links } = trackLanding;
  if (relation === 'merge-to-main' || relation === 'bring-main-in') return null;
  if (links.length === 0) return <>delivered when the track merges to main</>;
  return <>delivered when <DetailLinks links={links} /> merges the track to main</>;
}

const TRACK_LANDING_LEADS: Readonly<Record<TrackLandingRelationKind, readonly [string, string]>> = {
  'lands-on-track':  ['lands on ', ''],
  'landed-on-track': ['landed on ', ''],
  'merge-to-main':   ['merges ', ' into main'],
  'bring-main-in':   ['brings main into ', ''],
};

/** The row form's one line: the relation around the branch, then when a ticket of the track is delivered. */
function InlineTrackLanding({ trackLanding }: { readonly trackLanding: TrackLandingModel }) {
  const [lead, tail] = TRACK_LANDING_LEADS[trackLanding.relation];
  const isMergeTicket = trackLanding.relation === 'merge-to-main' || trackLanding.relation === 'bring-main-in';
  return (
    <span className="board-track-landing">
      {lead}
      <span className="board-track-landing-branch">{trackLanding.branch}</span>
      {tail}
      {isMergeTicket ? null : <>; <TrackLandingRelation trackLanding={trackLanding} /></>}
    </span>
  );
}

/** The grid's second line under the branch: the relation in words. */
function TrackLandingSecondLine({ trackLanding }: { readonly trackLanding: TrackLandingModel }) {
  if (trackLanding.relation === 'merge-to-main') return <>merges the track into main</>;
  if (trackLanding.relation === 'bring-main-in') return <>brings main into the track</>;
  return <>{trackLanding.relation === 'landed-on-track' ? 'landed; ' : 'lands there; '}<TrackLandingRelation trackLanding={trackLanding} /></>;
}

type FactLayout = 'inline' | 'grid';

function FactValue({ fact, layout }: { readonly fact: DetailFactModel; readonly layout: FactLayout }) {
  switch (fact.kind) {
    case 'stamp':
      return <Stamp shortText={fact.stamp.shortText} fullText={fact.stamp.fullText} />;
    case 'links':
      return layout === 'grid' ? <span className="board-detail-figure"><DetailLinks links={fact.links} /></span> : <DetailLinks links={fact.links} />;
    case 'epics':
      return <EpicChips epics={fact.epics} />;
    case 'track-landing':
      return layout === 'grid' ? <span className="board-detail-figure">{fact.trackLanding.branch}</span> : <InlineTrackLanding trackLanding={fact.trackLanding} />;
    default:
      if (layout === 'grid' && fact.figure === true) return <span className="board-detail-figure" title={fact.title}>{fact.text}</span>;
      return fact.title === undefined ? <>{fact.text}</> : <span title={fact.title}>{fact.text}</span>;
  }
}

function secondaryOf(fact: DetailFactModel): ReactNode {
  if (fact.kind === 'track-landing') return <TrackLandingSecondLine trackLanding={fact.trackLanding} />;
  return fact.secondaryText;
}

/** `inline` the row and draft forms' wrapping line; `grid` the ticket form's two columns, each value with its second line under it. */
export function DetailFacts({ facts, layout = 'inline' }: { readonly facts: readonly DetailFactModel[]; readonly layout?: FactLayout }) {
  return (
    <FactList
      facts={facts.map((fact) => {
        const sub = layout === 'grid' ? secondaryOf(fact) : undefined;
        return { label: fact.label, value: <FactValue fact={fact} layout={layout} />, ...(sub === undefined ? {} : { sub }) };
      })}
      layout={layout}
    />
  );
}

/** Text with its figures in the mono face, its ticket id in bold and its ticket links opening their ticket form over the same tab. */
export function TextParts({ parts }: { readonly parts: readonly TextPartModel[] }) {
  return (
    <>
      {parts.map((part, index) => {
        const key = String(index);
        switch (part.kind) {
          case 'figure':
            return <span key={key} className="board-detail-figure">{part.text}</span>;
          case 'emphasis':
            return <b key={key} className="board-detail-figure">{part.text}</b>;
          case 'link':
            return <DetailLinks key={key} links={[part.link]} />;
          default:
            return <Fragment key={key}>{part.text}</Fragment>;
        }
      })}
    </>
  );
}

/** Log lines newest first, each its short stamp (full on hover) and its text; with none, the note saying so. */
export function LogLines({ lines, emptyNote }: { readonly lines: readonly LogLineModel[]; readonly emptyNote: string }) {
  if (lines.length === 0) return <DetailNote text={emptyNote} />;
  return (
    <ul className="board-detail-log">
      {lines.map((line) => (
        <li key={line.key}>
          <Stamp shortText={line.stamp.shortText} fullText={line.stamp.fullText} element="time" />
          <span>{line.text}</span>
        </li>
      ))}
    </ul>
  );
}
