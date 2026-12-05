/**
 * The Pipeline tab: the screen `PipelineViewModel.screenOf` picks from the board's pipeline facts and the route, drawn as a setup step or
 * the Focus layout of the flow. One modal dialog is open at a time, and an Apply sent from this view shows its toast once the facts carry
 * the version it made. The help panel opens over every screen.
 */
import { useEffect, useState } from 'react';
import {
  ActionBar,
  Button,
  Tag,
  Text,
  Toast
} from '../../../lib/design-system/DesignSystemInterface.ts';
import type { BoardRoute }                             from '../../../shared/BoardRouter.ts';
import type { ProfileLogFollower, TranscriptFollower } from '../../@types/BoardServices.ts';
import type { PreferenceStore }                        from '../../preferences/PreferenceStore.ts';
import { type BoardClock, useTickingNow }              from '../../shared/BoardClock.ts';
import { CommandButton }                               from '../../shared/commands/CommandButton.tsx';
import { BoardDocumentRoute }                          from '../../shared/routing/BoardDocumentRoute.ts';
import { useBoardNavigation }                          from '../../shared/routing/BoardRouteLinks.ts';
import { TimeUtil }                                    from '../../utils/TimeUtil.ts';

import { FlowWorkspace }                                                  from './FlowWorkspace.tsx';
import { PipelinePreferencesContext }                                     from './PipelinePreferencesContext.ts';
import { usePaintedPipelineScreen }                                       from './PipelineRecordReading.ts';
import { PipelineViewModel, type PipelineScreen, type PipelineViewFacts } from './PipelineViewModel.ts';
import { ProfileLogFollowerContext }                                      from './ProfileLogFollowerContext.ts';
import { ApplyChangesDialog }                                             from './apply/ApplyChangesDialog.tsx';
import { ApplyChangesDialogModel }                                        from './apply/ApplyChangesDialogModel.ts';
import { PipelineEditMode }                                               from './edit/PipelineEditMode.tsx';
import { EditingAside }                                                   from './editing/EditingAside.tsx';
import { PipelineEditingModel }                                           from './editing/PipelineEditingModel.ts';
import { useFlowSelection }                                               from './flow/FlowSelection.ts';
import { PipelineFlowModel }                                              from './flow/PipelineFlowModel.ts';
import { FlowActivityPanel }                                              from './live/FlowActivityPanel.tsx';
import type { StampFormat }                                               from './live/FlowActivityPanelModel.ts';
import { ForgeSettings }                                                  from './live/ForgeSettings.tsx';
import { LiveFooter }                                                     from './live/LiveFooter.tsx';
import { LivePipelineModel, type LiveToastView }                          from './live/LivePipelineModel.ts';
import { MinimalPipelineNote }                                            from './live/MinimalPipelineNote.tsx';
import { MinimalPipelineNoteModel }                                       from './live/MinimalPipelineNoteModel.ts';
import { AgentStep }                                                      from './setup/AgentStep.tsx';
import { BillingStep }                                                    from './setup/BillingStep.tsx';
import { ConstitutionStep }                                               from './setup/ConstitutionStep.tsx';
import { DesignStep }                                                     from './setup/DesignStep.tsx';
import { ResearchStep }                                                   from './setup/ResearchStep.tsx';
import { ResumeSummary }                                                  from './setup/ResumeSummary.tsx';
import { SetupWelcome }                                                   from './setup/SetupWelcome.tsx';
import { PipelineHelpPanel, useHelpPanel }                                from './view/PipelineHelpPanel.tsx';
import { PipelineViewMode }                                               from './view/PipelineViewMode.tsx';

export interface PipelineViewProps {
  readonly facts:            PipelineViewFacts;
  readonly route:            BoardRoute;
  /** Follows the pipeline agent's transcript for its chat. */
  readonly followTranscript: TranscriptFollower;
  /** Follows a gate profile's output on its stream route for the gate dialog's log. */
  readonly followProfileLog: ProfileLogFollower;
  readonly clock:            BoardClock;
  /** Keeps User's choices on the pipeline pages; null keeps them only while a page is mounted. */
  readonly boardStore:       PreferenceStore | null;
}

interface FlowScreenProps {
  readonly facts:            PipelineViewFacts;
  readonly followTranscript: TranscriptFollower;
  readonly clock:            BoardClock;
  readonly onApplySent:      (resumesBoard: boolean) => void;
}

interface EditingFooterProps {
  readonly facts:        PipelineViewFacts;
  readonly setupId:      string;
  /** The smallest pipeline names its removed steps and offers Apply changes. */
  readonly minimal:      boolean;
  readonly applyIsAsked: boolean;
  readonly onApplyAsked: () => void;
}

function EditingFooter({
  facts, setupId, minimal, applyIsAsked, onApplyAsked
}: EditingFooterProps) {
  const navigateTo = useBoardNavigation();
  const changeList = facts.pipeline.flow?.changeList ?? [];
  const appliedRevision = ApplyChangesDialogModel.appliedRevisionOf(facts.pipeline.applied);
  const summaryText = minimal ? PipelineFlowModel.removedStepsTextOf(changeList) : PipelineEditingModel.footerSummaryOf(changeList.length, appliedRevision);
  return (
    <ActionBar
      label="Pipeline changes"
      start={(
        <>
          <Tag text="Editing" tone="warn" />
          {summaryText === null ? null : <Text bold>{summaryText}</Text>}
          <Text muted>{PipelineEditingModel.boardNoteOf(appliedRevision)}</Text>
        </>
      )}
      end={(
        <>
          <CommandButton
            label="Discard"
            command={PipelineEditingModel.discardCommandOf(setupId)}
            onApplied={() => navigateTo(PipelineViewModel.liveRoute)}
          />
          <Button
            label={minimal ? 'Apply changes' : ApplyChangesDialogModel.applyLabelOf(changeList.length)}
            emphasis="primary"
            expanded={applyIsAsked}
            onPress={onApplyAsked}
          />
        </>
      )}
    />
  );
}

/** The page's stamp slices with the viewer's day; null on a board whose page carries none. */
function stampFormatOf(facts: PipelineViewFacts, now: Date): StampFormat {
  return { todayCalendarDate: TimeUtil.calendarDateOf(now.getTime()), slices: facts.limits };
}

function FlowScreen({
  facts, followTranscript, clock, onApplySent
}: FlowScreenProps) {
  const now = useTickingNow(clock, false);
  const { setup } = facts.pipeline;
  const selection = useFlowSelection(setup?.applyState === null || setup === null ? null : setup.record.setupId);
  const applyChangesIsAsked = setup !== null && selection.applyIsAskedFor(setup.record.setupId);
  const { flow } = facts.pipeline;
  if (flow === null) return null;
  const minimal = MinimalPipelineNoteModel.noteIsShownFor(flow);
  const words = PipelineViewModel.flowPageWordsOf(flow.toolbarStage, flow, ApplyChangesDialogModel.appliedRevisionOf(facts.pipeline.applied));
  const minimalNote = minimal ? <MinimalPipelineNote flow={flow} /> : null;
  if (flow.toolbarStage === 'live') {
    const stampFormat = stampFormatOf(facts, now);
    const footer = LivePipelineModel.footerOf(facts.pipeline.applied, stampFormat);
    return (
      <FlowWorkspace
        facts={facts}
        selection={selection}
        title={words.title}
        lead={words.lead}
        aside={<FlowActivityPanel facts={facts} stampFormat={stampFormat} clock={clock} />}
        footer={footer === null ? null : <LiveFooter footer={footer} />}
      />
    );
  }
  if (flow.toolbarStage !== 'editing' || setup === null) {
    return <FlowWorkspace facts={facts} selection={selection} title={words.title} lead={words.lead} aside={minimalNote} footer={null} />;
  }
  return (
    <>
      <FlowWorkspace
        facts={facts}
        selection={selection}
        title={words.title}
        lead={words.lead}
        aside={minimalNote ?? (
          <EditingAside
            facts={facts}
            setup={setup}
            followTranscript={followTranscript}
            clock={clock}
          />
        )}
        footer={(
          <EditingFooter
            facts={facts}
            setupId={setup.record.setupId}
            minimal={minimal}
            applyIsAsked={applyChangesIsAsked}
            onApplyAsked={() => selection.askApply(setup.record.setupId)}
          />
        )}
      />
      {applyChangesIsAsked
        ? (
          <ApplyChangesDialog
            setup={setup}
            flow={flow}
            pipeline={facts.pipeline.applied}
            onClose={selection.closeApply}
            onApplySent={() => onApplySent(false)}
          />
        )
        : null}
    </>
  );
}

interface ScreenContentProps {
  readonly facts:            PipelineViewFacts;
  readonly route:            BoardRoute;
  readonly screen:           PipelineScreen;
  readonly followTranscript: TranscriptFollower;
  readonly clock:            BoardClock;
  readonly onApplySent:      (resumesBoard: boolean) => void;
}

function ScreenContent({
  facts, route, screen, followTranscript, clock, onApplySent
}: ScreenContentProps) {
  const pipelineReturn = BoardDocumentRoute.pipelineReturnOf(route.item);
  const { setup } = facts.pipeline;
  if (screen.screen === 'setup-landing') return <SetupWelcome facts={facts} unreadable={screen.unreadable} />;
  if (screen.screen === 'setup-start') return <AgentStep facts={facts} setup={null} replacesUnreadablePipeline={screen.unreadable !== null} />;
  if (screen.screen === 'setup-agent' && setup !== null) return <AgentStep facts={facts} setup={setup} replacesUnreadablePipeline={false} />;
  if (screen.screen === 'setup-step' && screen.step === 'billing' && setup !== null) return <BillingStep facts={facts} setup={setup} />;
  if (screen.screen === 'setup-step' && screen.step === 'research' && setup !== null) {
    return <ResearchStep facts={facts} setup={setup} followTranscript={followTranscript} clock={clock} />;
  }
  const constitutionIsShown = (screen.screen === 'setup-step' && screen.step === 'constitution') || screen.screen === 'constitution-edit';
  if (constitutionIsShown && setup !== null) return <ConstitutionStep facts={facts} setup={setup} followTranscript={followTranscript} clock={clock} />;
  if (screen.screen === 'setup-resume' && setup !== null) return <ResumeSummary setup={setup} jobs={facts.jobs} />;
  if (screen.screen === 'forge-settings') return <ForgeSettings facts={facts} />;
  if (screen.screen === 'view') {
    return (
      <PipelineViewMode
        facts={facts}
        earlierVersionNumber={screen.earlierVersionNumber}
        clock={clock}
        editRoute={PipelineViewModel.editRoute}
        boardArtifactsPanelIsOpen={pipelineReturn?.boardArtifactsPanelIsOpen === true}
      />
    );
  }
  if (screen.screen === 'edit') return <PipelineEditMode facts={facts} clock={clock} pipelineReturn={pipelineReturn} />;
  // The Pipeline step draws today's design step until the setup's own frame routes its five steps.
  if (screen.screen === 'setup-step' && screen.step === 'pipeline' && setup !== null) {
    return (
      <DesignStep facts={facts} setup={setup} followTranscript={followTranscript} clock={clock} onApplySent={onApplySent} />
    );
  }
  if (screen.screen !== 'flow') return <h2 className="board-pipeline-title">{PipelineViewModel.screenTitleOf(screen)}</h2>;
  return <FlowScreen facts={facts} followTranscript={followTranscript} clock={clock} onApplySent={onApplySent} />;
}

/** An Apply this view sent: the applied version before it, and whether it resumes the board. */
interface AwaitedApply {
  readonly revisionBefore: number | null;
  readonly resumesBoard:   boolean;
}

/** The toast after an Apply this view sent, shown once the facts carry the newer applied version. */
function useAppliedToast(facts: PipelineViewFacts): { toast: LiveToastView | null; awaitApply: (resumesBoard: boolean) => void; dismiss: () => void } {
  const [awaitedApply, setAwaitedApply] = useState<AwaitedApply | null>(null);
  const [toast, setToast] = useState<LiveToastView | null>(null);
  const landedRevision = awaitedApply === null ? null : LivePipelineModel.landedRevisionOf(awaitedApply.revisionBefore, facts.pipeline.applied);
  // The facts of this render carry the landing: the state moves here, as React's adjusting-state-on-new-props pattern does.
  if (awaitedApply !== null && landedRevision !== null) {
    setToast(LivePipelineModel.toastOf(awaitedApply.resumesBoard, landedRevision));
    setAwaitedApply(null);
  }
  const revisionBefore = ApplyChangesDialogModel.appliedRevisionOf(facts.pipeline.applied);
  return {
    toast,
    awaitApply: (resumesBoard) => setAwaitedApply({ revisionBefore, resumesBoard }),
    dismiss:    () => setToast(null),
  };
}

export function PipelineView({
  facts, route, followTranscript, followProfileLog, clock, boardStore
}: PipelineViewProps) {
  const screen = PipelineViewModel.screenOf(facts, route);
  const setupRouteIsLeft = PipelineViewModel.setupRouteIsLeftOf(screen, route);
  const appliedToast = useAppliedToast(facts);
  const help = useHelpPanel(usePaintedPipelineScreen().helpIsOpen ?? false);
  const navigateTo = useBoardNavigation();
  useEffect(() => {
    if (setupRouteIsLeft) navigateTo(PipelineViewModel.liveRoute);
  }, [setupRouteIsLeft, navigateTo]);
  return (
    <section className="board-pipeline" aria-label={PipelineViewModel.screenTitleOf(screen)} data-screen={screen.screen}>
      <ProfileLogFollowerContext.Provider value={followProfileLog}>
        <PipelinePreferencesContext.Provider value={boardStore}>
          <ScreenContent
            facts={facts}
            route={route}
            screen={screen}
            followTranscript={followTranscript}
            clock={clock}
            onApplySent={appliedToast.awaitApply}
          />
        </PipelinePreferencesContext.Provider>
      </ProfileLogFollowerContext.Provider>
      {help.state === 'closed' ? null : <PipelineHelpPanel isClosing={help.state === 'closing'} onClosed={help.onClosed} onClose={help.close} />}
      {appliedToast.toast === null
        ? null
        : (
          <div className="board-pipeline-toast">
            <Toast title={appliedToast.toast.title} text={appliedToast.toast.text} glyph="check" onExpired={appliedToast.dismiss} />
          </div>
        )}
    </section>
  );
}
