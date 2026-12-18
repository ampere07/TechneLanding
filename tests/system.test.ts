import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PANEL_IDS } from '../src/constants.ts';
import { SYSTEM_SCREENS } from '../src/content/system.ts';
import { wave } from '../src/three/screenData.ts';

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

// The numbers on the monitors are simulated, so they have to stay readable as charts: always inside the plot,
// the same on every call, and never a jump from one moment to the next.
describe('System page screen data', () => {
  it('stays in range, repeats, and moves smoothly', () => {
    for (let seed = 0; seed < 6; seed++) {
      for (let x = 0; x < 300; x += 0.05) {
        const v = wave(seed, x);
        assert.ok(v >= 0.18 && v <= 0.9, `${seed} ${x}`);
        assert.equal(v, wave(seed, x));
        assert.ok(Math.abs(wave(seed, x + 0.02) - v) < 0.05, `${seed} ${x}`);
      }
    }
  });
});
