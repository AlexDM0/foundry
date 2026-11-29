/**
 * A proto-track's level of the pipeline page, `#pipeline/track/<key>`: the level switch, the track's three phase tables marked against the
 * board's, the strip saying its merge to main runs the board's merge gates, the editing bar and the pipeline agent panel scoped to the
 * track. On a live board its first edit, or Edit gates, opens an update at the track.
 */
import type { ReactNode } from 'react';

import { PAGE_CONTRACT_VERSIONS } from '../../../../../src/shared/constants/PageContractVersions.ts';
import { ActionBar, Text }        from '../../../../lib/design-system/DesignSystemInterface.ts';
import { CommandButton }          from '../../../shared/commands/CommandButton.tsx';
import { FlowWorkspace }          from '../FlowWorkspace.tsx';
import type { PipelineViewFacts } from '../PipelineViewModel.ts';
import { MonorepoLevelContext }   from '../entities/MonorepoLevelContext.ts';
import { PipelineLevelModel }     from '../entities/PipelineLevelModel.ts';
import type { FlowSelection }     from '../flow/FlowSelection.ts';
import { MergeToMainGatesStrip }  from './MergeToMainGatesStrip.tsx';
import { TrackLevelSwitch }       from './TrackLevelSwitch.tsx';
import { TrackLevelSwitchModel }  from './TrackLevelSwitchModel.ts';
import { TrackPhaseTables }       from './TrackPhaseTables.tsx';

export interface TrackLevelPageProps {
  readonly facts:          PipelineViewFacts;
  readonly epicKey:        string;
  readonly selection:      FlowSelection;
  /** The board's level, where the settings the track shares with the board are set. */
  readonly boardLevelHref: string;
  /** The editing bar and the panel while an update is open; `null` on a live board. */
  readonly editing:        { readonly footer: ReactNode; readonly aside: ReactNode } | null;
  /** The activity panel on a live board, its pipeline agent scoped to the track. */
  readonly liveAside:      ReactNode;
}

function LiveTrackFooter({ epicKey }: { readonly epicKey: string }) {
  return (
    <ActionBar
      label="Track gates"
      start={<Text muted>The track runs this set until an Apply changes it.</Text>}
      end={(
        <CommandButton
          label="Edit gates"
          command={{
            boardCommandVersion: PAGE_CONTRACT_VERSIONS.gaiaBoardCommand, kind: 'pipeline-update-start', entity: null, track: epicKey
          }}
          primary
        />
      )}
    />
  );
}

export function TrackLevelPage({
  facts, epicKey, selection, boardLevelHref, editing, liveAside
}: TrackLevelPageProps) {
  const record = facts.pipeline.setup?.record ?? null;
  const { applied } = facts.pipeline;
  const appliedPipeline = applied.readingVerdict === 'readable' ? applied.pipeline : null;
  const board = record?.draft ?? appliedPipeline;
  const level = applied.readingVerdict === 'readable' ? applied.trackLevels.find((candidate) => candidate.epicKey === epicKey) : undefined;
  const draftTracks = record?.draft?.tracks ?? {};
  const draftSet = Object.hasOwn(draftTracks, epicKey) ? draftTracks[epicKey] ?? null : null;
  const stored = level?.gates ?? draftSet;
  const title = TrackLevelSwitchModel.titleOf(facts, epicKey);
  if (board === null || stored === null) return null;
  return (
    <MonorepoLevelContext.Provider value={{ level: PipelineLevelModel.trackLevelOf(epicKey), forgeLevelHref: boardLevelHref, wholeDraft: record?.draft ?? null }}>
      <FlowWorkspace
        facts={facts}
        selection={selection}
        title={title}
        lead="Its own gates, phase by phase; every other part of the pipeline is the board's."
        notice={<MergeToMainGatesStrip />}
        breadcrumb={<TrackLevelSwitch options={TrackLevelSwitchModel.levelOptionsOf(facts, epicKey)} />}
        aside={editing === null ? liveAside : editing.aside}
        footer={editing?.footer ?? <LiveTrackFooter epicKey={epicKey} />}
        levelPage={(
          <TrackPhaseTables
            epicKey={epicKey}
            title={title}
            board={board}
            stored={stored}
            draft={draftSet !== null && level !== undefined ? draftSet : null}
            target={record === null ? null : { setupId: record.setupId, draftRevision: record.draftRevision }}
            setupId={record?.setupId ?? null}
            profileRuns={facts.pipeline.profileRuns}
          />
        )}
      />
    </MonorepoLevelContext.Provider>
  );
}
