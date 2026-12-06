/**
 * The Pipeline tab: the screen `PipelineViewModel.screenOf` picks, the setup's welcome, an open setup's step in its frame, view or edit
 * mode, or the forge's settings; the help panel opens over every screen.
 */
import { useEffect }                                   from 'react';
import type { BoardRoute }                             from '../../../shared/BoardRouter.ts';
import type { ProfileLogFollower, TranscriptFollower } from '../../@types/BoardServices.ts';
import type { PreferenceStore }                        from '../../preferences/PreferenceStore.ts';
import type { BoardClock }                             from '../../shared/BoardClock.ts';
import { BoardDocumentRoute }                          from '../../shared/routing/BoardDocumentRoute.ts';
import { useBoardNavigation }                          from '../../shared/routing/BoardRouteLinks.ts';

import { PipelinePreferencesContext }                                     from './PipelinePreferencesContext.ts';
import { usePaintedPipelineScreen }                                       from './PipelineRecordReading.ts';
import { PipelineViewModel, type PipelineScreen, type PipelineViewFacts } from './PipelineViewModel.ts';
import { ProfileLogFollowerContext }                                      from './ProfileLogFollowerContext.ts';
import { PipelineEditMode }                                               from './edit/PipelineEditMode.tsx';
import { ForgeSettings }                                                  from './live/ForgeSettings.tsx';
import type { SetupConstitutionEditorSlot }                               from './setup/ConstitutionStep.tsx';
import { SetupStepView }                                                  from './setup/SetupStepView.tsx';
import { SetupWelcome }                                                   from './setup/SetupWelcome.tsx';
import { PipelineHelpPanel, useHelpPanel }                                from './view/PipelineHelpPanel.tsx';
import { PipelineViewMode }                                               from './view/PipelineViewMode.tsx';

export interface PipelineViewProps {
  readonly facts:               PipelineViewFacts;
  readonly route:               BoardRoute;
  /** Follows the pipeline agent's transcript for its chat. */
  readonly followTranscript:    TranscriptFollower;
  /** Follows a gate profile's output on its stream route for the gate dialog's log. */
  readonly followProfileLog:    ProfileLogFollower;
  readonly clock:               BoardClock;
  /** Keeps User's choices on the pipeline pages; null keeps them only while a page is mounted. */
  readonly boardStore:          PreferenceStore | null;
  /** The editor of the setup's constitution, which the board's shell hands in, since the editor is the documents view's. */
  readonly constitutionEditor?: SetupConstitutionEditorSlot | null;
}

interface ScreenContentProps {
  readonly facts:              PipelineViewFacts;
  readonly route:              BoardRoute;
  readonly screen:             PipelineScreen;
  readonly followTranscript:   TranscriptFollower;
  readonly clock:              BoardClock;
  readonly constitutionEditor: SetupConstitutionEditorSlot | null;
}

function ScreenContent({
  facts, route, screen, followTranscript, clock, constitutionEditor
}: ScreenContentProps) {
  const pipelineReturn = BoardDocumentRoute.pipelineReturnOf(route.item);
  const { setup } = facts.pipeline;
  switch (screen.screen) {
    case 'setup-landing':
      return <SetupWelcome facts={facts} unreadable={screen.unreadable} />;
    case 'setup-step':
      return setup === null
        ? null
        : (
          <SetupStepView
            facts={facts}
            setup={setup}
            step={screen.step}
            followTranscript={followTranscript}
            clock={clock}
            pipelineReturn={pipelineReturn}
            constitutionEditor={constitutionEditor}
          />
        );
    case 'forge-settings':
      return <ForgeSettings facts={facts} />;
    case 'view':
      return (
        <PipelineViewMode
          facts={facts}
          earlierVersionNumber={screen.earlierVersionNumber}
          clock={clock}
          editRoute={PipelineViewModel.editRoute}
          boardArtifactsPanelIsOpen={pipelineReturn?.boardArtifactsPanelIsOpen === true}
        />
      );
    case 'edit':
      return <PipelineEditMode facts={facts} clock={clock} pipelineReturn={pipelineReturn} />;
  }
}

export function PipelineView({
  facts, route, followTranscript, followProfileLog, clock, boardStore, constitutionEditor = null
}: PipelineViewProps) {
  const screen = PipelineViewModel.screenOf(facts, route);
  const setupRouteIsLeft = PipelineViewModel.setupRouteIsLeftOf(screen, route);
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
            constitutionEditor={constitutionEditor}
          />
        </PipelinePreferencesContext.Provider>
      </ProfileLogFollowerContext.Provider>
      {help.state === 'closed' ? null : <PipelineHelpPanel isClosing={help.state === 'closing'} onClosed={help.onClosed} onClose={help.close} />}
    </section>
  );
}
