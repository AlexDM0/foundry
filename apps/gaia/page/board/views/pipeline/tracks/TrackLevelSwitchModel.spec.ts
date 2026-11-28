/**
 * The level switch beside proto-tracks. What matters: a board with none shows no switch, the board leads and each proto-track follows by
 * its title, the shown level is current, and a track only the draft holds is named by its key.
 */
import { describe, expect, test } from 'bun:test';

import { PROTO_TRACK_FIXTURE_KEY, pipelineBoardStateOf, withPipelineFacts } from '../../../testing/PipelineFixture.ts';
import { TrackLevelSwitchModel }                                            from './TrackLevelSwitchModel.ts';

describe('the level switch', () => {
  test('a board with no proto-track shows none', () => {
    expect(TrackLevelSwitchModel.levelOptionsOf(pipelineBoardStateOf('A5'), null)).toEqual([]);
  });

  test('the board leads, each proto-track follows by its title, and the shown level is current', () => {
    const options = TrackLevelSwitchModel.levelOptionsOf(pipelineBoardStateOf('proto-track-live'), PROTO_TRACK_FIXTURE_KEY);
    expect(options.map((option) => [option.label, option.isProto, option.isCurrent])).toEqual([['Board', false, false], ['Example search track', true, true]]);
    expect(options[1]?.route).toEqual({ tab: 'pipeline', item: `track/${PROTO_TRACK_FIXTURE_KEY}` });
  });

  test('a track only the draft holds is named by its key', () => {
    const editing = pipelineBoardStateOf('proto-track-editing');
    const draftOnly = withPipelineFacts(editing, { applied: { readingVerdict: 'absent' } });
    expect(TrackLevelSwitchModel.levelOptionsOf(draftOnly, null).map((option) => option.label)).toEqual(['Board', PROTO_TRACK_FIXTURE_KEY]);
  });
});
