import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { PANEL_IDS } from '../src/constants.ts';
import { COMMAND_CENTER, SYSTEM_SCREENS, darkShot } from '../src/content/system.ts';
import { wave } from '../src/three/screenData.ts';

// The room has four TVs on the video wall, five monitors on the desk and one tablet. A screen added or removed
// without moving the room would leave an empty slot or a screen with no place, so this guards the count.
describe('System page screens', () => {
  const count = (group: string) => SYSTEM_SCREENS.filter((screen) => screen.group === group).length;

  it('fill the room exactly', () => {
    assert.deepEqual([count('wall'), count('desk'), count('tablet')], [4, 5, 1]);
  });

  // Each row of "Systems on watch" is a button that zooms to a screen, so none may point at a screen that is not there.
  it('are each the target of at most one row of Systems on watch, and every row has a screen', () => {
    const ids = new Set(SYSTEM_SCREENS.map((screen) => screen.id));
    const targets = COMMAND_CENTER.watch.map((row) => row.screen);
    assert.ok(targets.every((id) => ids.has(id)), targets.join());
    assert.equal(new Set(targets).size, targets.length);
  });

  it('have unique ids, names and complete text', () => {
    assert.equal(new Set(SYSTEM_SCREENS.map((screen) => screen.id)).size, SYSTEM_SCREENS.length);
    assert.equal(new Set(SYSTEM_SCREENS.map((screen) => screen.name)).size, SYSTEM_SCREENS.length);
    for (const screen of SYSTEM_SCREENS) {
      assert.ok(screen.tools && screen.summary && screen.points.length >= 2, screen.id);
    }
  });

  // A path with no file would leave its monitor on the drawn picture, and nothing would say so.
  it('show screenshots that exist in light and dark, each on one monitor only', () => {
    const shots = SYSTEM_SCREENS.flatMap((screen) => screen.images ?? []);
    assert.ok(shots.length > 0);
    assert.equal(new Set(shots).size, shots.length);
    for (const path of shots.flatMap((s) => [s, darkShot(s)])) assert.ok(existsSync(new URL(`../public${path}`, import.meta.url)), path);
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
