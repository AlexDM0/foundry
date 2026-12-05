/**
 * The setup frame's footer: "Back" to the step before (none on Billing), "Draft saved", and the one primary with the words of what holds it
 * back. "Back" and Continue each send their move and then show the step it opened; Apply hands its own primary, and the Pipeline step a
 * notice of an edit forge refused.
 */
import type { ReactNode } from 'react';

import type { BoardPipelineSetupDocument }         from '../../../../@types/board/BoardPipelineDocuments.ts';
import type { BoardSetupStep }                     from '../../../../@types/board/BoardVocabulary.ts';
import { ActionBar, Text }                         from '../../../../lib/design-system/DesignSystemInterface.ts';
import { CommandButton }                           from '../../../shared/commands/CommandButton.tsx';
import { useBoardNavigation }                      from '../../../shared/routing/BoardRouteLinks.ts';
import { SetupFrameModel, type SetupStepContinue } from './SetupFrameModel.ts';

export const DRAFT_SAVED_TEXT = 'Draft saved';

export interface SetupFooterProps {
  readonly setup:            BoardPipelineSetupDocument;
  readonly shownStep:        BoardSetupStep;
  /** The agent's display name, which a missing program's hold names. */
  readonly agentDisplayName: string;
  /** What the step adds to its Continue; `null` leaves Continue to forge's hold alone. */
  readonly stepContinue?:    SetupStepContinue | null;
  /** The step's own primary in place of Continue, as Apply's "Apply pipeline". */
  readonly primary?:         ReactNode;
  /** The step holds "Back" for its own reason beside an Apply under way. */
  readonly backIsHeld?:      boolean;
  /** Whether the step's draft stands saved; the Pipeline step says nothing before its draft is read. */
  readonly draftIsSaved?:    boolean;
  /** A line before the hold's words, as forge's sentence of an edit it refused. */
  readonly notice?:          ReactNode;
}

export function SetupFooter({
  setup, shownStep, agentDisplayName, stepContinue = null, primary, backIsHeld = false, draftIsSaved = true, notice = null
}: SetupFooterProps) {
  const navigateTo = useBoardNavigation();
  const back = SetupFrameModel.backMoveOf(setup, shownStep);
  const continuePrimary = SetupFrameModel.continuePrimaryOf(setup, shownStep, agentDisplayName, stepContinue);
  const ownPrimary = primary ?? null;
  return (
    <ActionBar
      label="Setup actions"
      start={(
        <>
          {back === null ? null : (
            <CommandButton
              label="Back"
              command={backIsHeld || SetupFrameModel.backIsHeld(setup) ? null : back.commands}
              onApplied={() => navigateTo(back.route)}
            />
          )}
          {draftIsSaved ? <span role="status"><Text muted>{DRAFT_SAVED_TEXT}</Text></span> : null}
        </>
      )}
      end={ownPrimary ?? (continuePrimary === null ? null : (
        <>
          {notice}
          {continuePrimary.holdText === null ? null : <Text muted>{continuePrimary.holdText}</Text>}
          <CommandButton
            label={continuePrimary.label}
            command={continuePrimary.move === null ? null : continuePrimary.move.commands}
            primary
            onApplied={() => {
              if (continuePrimary.move !== null) navigateTo(continuePrimary.move.route);
            }}
          />
        </>
      ))}
    />
  );
}
