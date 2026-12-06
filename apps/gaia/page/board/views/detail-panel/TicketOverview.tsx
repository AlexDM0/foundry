/**
 * The ticket form's Overview: the state card with its Flint slot, the newest open incident, the likely action, the live job's controls,
 * Next, the hook points, Other moves, Facts, and the ticket's spec and plan. Watch is a link, so a stream that is down never disables it.
 */

import { useState } from 'react';

import { PAGE_CONTRACT_VERSIONS } from '../../../../src/shared/constants/PageContractVersions.ts';
import {
  Button,
  MonoId,
  Row,
  Stamp,
  StateDot,
  Text,
  TitledBlock,
  View
} from '../../../lib/design-system/DesignSystemInterface.ts';
import { BoardRouter }                       from '../../../shared/BoardRouter.ts';
import { FlintSlotHabitat }                  from '../../flint/FlintSlotHabitat.tsx';
import { FLINT_SLOT_HABITATS }               from '../../flint/FlintSlotHabitats.ts';
import { useQuestionPanelHoldsTheFlintSlot } from '../../shared/CoveringPanel.ts';
import { CommandButton }                     from '../../shared/commands/CommandButton.tsx';
import { useBoardHrefOf }                    from '../../shared/routing/BoardRouteLinks.ts';
import { StateToneUtil }                     from '../../utils/StateToneUtil.ts';
import { DetailFacts, TextParts }            from './DetailParts.tsx';
import { JobStopMenu }                       from './JobStopMenu.tsx';
import { TicketAnswers }                     from './TicketAnswers.tsx';
import { TicketHooks }                       from './TicketHooks.tsx';
import { TicketMoves, MoveButton }           from './TicketMoves.tsx';
import type {
  LeadActionModel,
  NextStepModel,
  NowCardModel,
  OpenIncidentLineModel,
  TicketDocumentsModel,
  TicketJobControlsModel,
  TicketOverviewModel
} from './TicketOverviewModel.ts';
import { WhereItLands } from './WhereItLands.tsx';

/** The state card: Flint's slot on the strip ground beside what the ticket's job does now, or why nothing works on it. */
function NowCard({ now }: { readonly now: NowCardModel }) {
  const { job } = now;
  const flintSlotIsCovered = useQuestionPanelHoldsTheFlintSlot();
  return (
    <section className="board-detail-state-card" data-state={now.stateToken} data-state-tone={StateToneUtil.toneOf(now.stateToken)}>
      {flintSlotIsCovered ? null : <FlintSlotHabitat habitat={FLINT_SLOT_HABITATS.ticketDetail} cue={now.flintCue} label={null} ground="strip" />}
      <View grow centerY gap="four" paddingVertical="ten" paddingHorizontal="fourteen">
        <Row centerY gap="eight">
          <StateDot {...StateToneUtil.dotOf(now.stateToken)} />
          <Text typeRole="lead" bold element="h3">{now.heading}</Text>
        </Row>
        {job === null ? null : (
          <>
            <Text element="p" muted>
              <span className="board-detail-figure">{job.jobId}</span>
              {`, ${job.roleText}, attempt `}
              <span className="board-detail-figure">{job.attempt}</span>
              {job.since === null ? null : (
                <>
                  {', since '}
                  <Stamp shortText={job.since.shortText} fullText={job.since.fullText} />
                  {job.elapsedText === null ? null : <>{' ('}<span className="board-detail-figure">{job.elapsedText}</span>)</>}
                </>
              )}
            </Text>
            <Text element="p" muted>
              <span className="board-detail-figure">{job.callsText}</span>
              {` calls · ${job.lastToolText}`}
            </Text>
          </>
        )}
        {job === null && now.note !== null ? <Text element="p" muted>{now.note}</Text> : null}
      </View>
    </section>
  );
}

function LeadButton({ ticketId, lead }: { readonly ticketId: string; readonly lead: LeadActionModel }) {
  const hrefOf = useBoardHrefOf();
  switch (lead.kind) {
    case 'watch-job':
      return <Button label={`Watch ${lead.jobId}`} href={hrefOf({ tab: 'agents', item: lead.jobId })} emphasis="primary" />;
    case 'open-approval':
      return <Button label={lead.label} href={hrefOf(lead.route)} emphasis="primary" />;
    default:
      return <MoveButton ticketId={ticketId} move={lead.move} primary />;
  }
}

function LeadAction({ ticketId, lead }: { readonly ticketId: string; readonly lead: LeadActionModel }) {
  const effect = lead.kind === 'move' ? lead.move.effect : lead.effect;
  return (
    <div className="board-detail-lead">
      <LeadButton ticketId={ticketId} lead={lead} />
      <p className="board-detail-effect"><TextParts parts={effect} /></p>
    </div>
  );
}

function OpenIncidentLine({ incident }: { readonly incident: OpenIncidentLineModel }) {
  return (
    <p className="board-detail-incident">
      {'Open incident '}
      <MonoId text={incident.incidentId} />
      {' on this ticket: '}
      <span className="board-detail-figure">{incident.kind}</span>
      {', default '}
      <span className="board-detail-figure">{incident.defaultMove}</span>
      .
    </p>
  );
}

/** A message to the job while it takes one, then More; a stopping job shows `Stopping.` alone. */
function JobControls({ ticketId, controls }: { readonly ticketId: string; readonly controls: TicketJobControlsModel }) {
  const [message, setMessage] = useState('');
  if (controls.stopping) return <p className="board-detail-note">Stopping.</p>;
  const trimmedMessage = message.trim();
  const messageLabel = `Message ${controls.jobId}`;
  return (
    <div className="board-detail-job-controls" role="group" aria-label={controls.label}>
      {controls.messages
        ? (
          <>
            <input className="board-detail-input" aria-label={messageLabel} placeholder={messageLabel} value={message} onChange={(event) => setMessage(event.target.value)} />
            <CommandButton
              label="Send message"
              command={trimmedMessage === '' ? null : {
                boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'job-message', jobId: controls.jobId, text: trimmedMessage, pictures: [], incidentId: null
              }}
              onApplied={() => setMessage('')}
            />
          </>
        )
        : null}
      <JobStopMenu ticketId={ticketId} controls={controls} />
    </div>
  );
}

function TicketDocumentRows({ documents }: { readonly documents: TicketDocumentsModel }) {
  const hrefOf = useBoardHrefOf();
  return (
    <>
      <ul className="board-detail-documents" aria-label="Ticket documents">
        {documents.rows.map((row) => (
          <li key={row.document} className="board-detail-document">
            <Text bold>{row.title}</Text>
            <Text muted>{row.standingText}</Text>
            <a className="board-detail-document-link" href={hrefOf(row.route)}>{`Open the ${row.title.toLowerCase()}`}</a>
          </li>
        ))}
      </ul>
      {documents.buildHeldText === null ? null : <p className="board-detail-note">{documents.buildHeldText}</p>}
    </>
  );
}

/** The ticket's files, from its own document to what a hook after the merge delivers, on their own page, which asks for a sign-off that waits. */
function ArtifactsLink({ ticketId, waitsForSignOff }: { readonly ticketId: string; readonly waitsForSignOff: boolean }) {
  const hrefOf = useBoardHrefOf();
  return <a className="board-detail-document-link" href={hrefOf(BoardRouter.artifactsRouteOf(ticketId))}>{waitsForSignOff ? 'Sign off the files' : 'Open the artifacts'}</a>;
}

/** Every move User made by hand on the ticket, with who, why and when. */
function MovesByHand({ moves }: { readonly moves: TicketOverviewModel['movesByHand'] }) {
  return (
    <ul className="board-detail-documents" aria-label="Moves by hand">
      {moves.map((move) => (
        <li key={move.key} className="board-detail-document">
          <Text bold>{move.text}</Text>
          <Text muted>{move.reason}</Text>
          <Text muted>
            <Stamp shortText={move.at.shortText} fullText={move.at.fullText} />
            {move.commitDigits === null ? null : <>{' · at '}<span className="board-detail-figure">{move.commitDigits}</span></>}
          </Text>
        </li>
      ))}
    </ul>
  );
}

function NumberedSteps({ steps }: { readonly steps: readonly NextStepModel[] }) {
  return (
    <ol className="board-detail-steps">
      {steps.map((step) => (
        <li key={step.key} data-current={step.current ? '' : undefined} aria-current={step.current ? 'step' : undefined}>
          <TextParts parts={step.parts} />
        </li>
      ))}
    </ol>
  );
}

export function TicketOverview({ ticketId, model }: { readonly ticketId: string; readonly model: TicketOverviewModel }) {
  return (
    <>
      <NowCard now={model.now} />
      {model.openIncident === null ? null : <OpenIncidentLine incident={model.openIncident} />}
      {model.lead === null ? null : <LeadAction ticketId={ticketId} lead={model.lead} />}
      {/* Keyed by ticket, so a typed message never carries over to the next ticket opened. */}
      {model.jobControls === null ? null : <JobControls key={ticketId} ticketId={ticketId} controls={model.jobControls} />}
      {model.conflictedFiles.length === 0 ? null : (
        <ul className="board-detail-conflicts" aria-label="Conflicted files">
          {model.conflictedFiles.map((file) => <li key={file}>{file}</li>)}
        </ul>
      )}
      {model.documents === null ? null : <TitledBlock title="Documents" rule="above"><TicketDocumentRows documents={model.documents} /></TitledBlock>}
      <TitledBlock title="Artifacts" rule="above"><ArtifactsLink ticketId={ticketId} waitsForSignOff={model.waitsForSignOff} /></TitledBlock>
      <TicketAnswers answers={model.answers} />
      {model.whereItLands === null ? null : <WhereItLands key={ticketId} ticketId={ticketId} model={model.whereItLands} />}
      {model.nextSteps === null ? null : <TitledBlock title="Next" rule="above"><NumberedSteps steps={model.nextSteps} /></TitledBlock>}
      {model.hookPoints.length === 0 ? null : <TitledBlock title="Hooks" rule="above"><TicketHooks hookPoints={model.hookPoints} /></TitledBlock>}
      {model.movesByHand.length === 0 ? null : <TitledBlock title="Moves by hand" rule="above"><MovesByHand moves={model.movesByHand} /></TitledBlock>}
      {model.otherMoves.length === 0 ? null : (
        <TitledBlock title="Other moves" rule="above">
          <TicketMoves key={ticketId} ticketId={ticketId} moves={model.otherMoves} />
        </TitledBlock>
      )}
      <TitledBlock title="Facts" rule="above">
        <DetailFacts facts={model.facts} layout="grid" />
      </TitledBlock>
    </>
  );
}
