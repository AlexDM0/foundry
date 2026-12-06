/**
 * The help channel between the brand bar and a view's help panel: a press of "Help" reaches every view that follows the asks, the panel
 * is offered only while a view follows them, and the panel's state reaches the bar only when it changes, so the bar redraws once per change.
 */
import { describe, expect, test } from 'bun:test';

import { helpPanelChannelOf } from './HelpPanelChannel.ts';

describe('the help panel channel', () => {
  test('an ask reaches each view that follows it, and none after it stopped following', () => {
    const channel = helpPanelChannelOf();
    const asks: string[] = [];
    const stopFollowing = channel.followAsks(() => asks.push('asked'));
    channel.ask();
    stopFollowing();
    channel.ask();
    expect(asks).toEqual(['asked']);
  });

  test('the panel reads closed until the view says it is open, and the bar hears each change once', () => {
    const channel = helpPanelChannelOf();
    const heard: boolean[] = [];
    channel.followPanel(() => heard.push(channel.panelIsOpen()));
    expect(channel.panelIsOpen()).toBe(false);
    channel.showPanelIsOpen(true);
    channel.showPanelIsOpen(true);
    channel.showPanelIsOpen(false);
    expect(heard).toEqual([true, false]);
  });

  test('the panel is offered while a view follows the asks, and the bar hears when that begins and ends', () => {
    const channel = helpPanelChannelOf();
    const heard: boolean[] = [];
    channel.followPanel(() => heard.push(channel.panelIsOffered()));
    expect(channel.panelIsOffered()).toBe(false);
    const stopFollowing = channel.followAsks(() => undefined);
    const stopFollowingToo = channel.followAsks(() => undefined);
    stopFollowing();
    stopFollowingToo();
    expect(heard).toEqual([true, false]);
  });
});
