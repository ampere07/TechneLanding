import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PANEL_IDS } from '../src/constants.ts';
import { SYSTEM_SCREENS } from '../src/content/system.ts';

// The room has six places on the video wall, five on the desk and one tablet. A screen added or removed
// without moving the room would leave an empty slot or a screen with no place, so this guards the count.
describe('System page screens', () => {
  const count = (group: string) => SYSTEM_SCREENS.filter((screen) => screen.group === group).length;

  it('fill the room exactly', () => {
    assert.deepEqual([count('wall'), count('desk'), count('tablet')], [6, 5, 1]);
  });

  it('have unique ids, names and complete text', () => {
    assert.equal(new Set(SYSTEM_SCREENS.map((screen) => screen.id)).size, SYSTEM_SCREENS.length);
    assert.equal(new Set(SYSTEM_SCREENS.map((screen) => screen.name)).size, SYSTEM_SCREENS.length);
    for (const screen of SYSTEM_SCREENS) {
      assert.ok(screen.tools && screen.summary && screen.points.length >= 2, screen.id);
    }
  });

  it('link only to pages that exist', () => {
    for (const screen of SYSTEM_SCREENS) {
      if (screen.more) assert.ok(screen.more.page in PANEL_IDS, screen.id);
    }
  });
});
