import assert from 'node:assert/strict';
import test from 'node:test';
import { HEAVY, HIT_TARGET } from '../src/encounters/difficulty.js';
import { TTK_BAND, balanceReport, printReport } from '../test-support/enemy-balance.js';

const report = balanceReport();
if (process.env.BALANCE_TABLE) printReport(report);

test('a basic hit takes the share of a starting hero set for its land (heavy hitters x1.5)', () => {
  for (const land of report) {
    for (const enemy of land.enemies) {
      const target = HIT_TARGET[land.land] * (enemy.heavy ? HEAVY : 1);
      assert.ok(Math.abs(enemy.pct / target - 1) < .12, `${enemy.id}: ${(enemy.pct * 100).toFixed(1)}% vs ${(target * 100).toFixed(1)}%`);
      // Armor and resist spread the classes, but nobody takes less than 60% or more than 1.6x the target.
      assert.ok(enemy.pctMin > target * .6 && enemy.pctMax < target * 1.6, enemy.id + ' class spread');
      assert.ok(enemy.hits >= 3, enemy.id + ' needs at least three hits to kill the most fragile hero');
    }
  }
});

test('a group takes 15-25 s to kill in danger 1-2 and 25-35 s in danger 3-4 with the starting weapon', () => {
  for (const land of report) {
    const [low, high] = land.danger <= 2 ? TTK_BAND.low : TTK_BAND.high;
    const mean = land.groups.reduce((sum, group) => sum + group.mean, 0) / land.groups.length;
    assert.ok(mean >= low && mean <= high, `${land.land} mean ${mean.toFixed(1)}s not in ${low}-${high}`);
    for (const group of land.groups.filter(entry => entry.ids.length > 1)) {
      assert.ok(group.mean >= low * .5 && group.mean <= high * 1.5, `${land.land} ${group.room} ${group.ids} ${group.mean.toFixed(1)}s`);
    }
  }
});

test('health rises with the land: the late rosters are tougher than the early ones', () => {
  const average = name => {
    const land = report.find(entry => entry.land === name);
    return land.enemies.reduce((sum, enemy) => sum + enemy.hp, 0) / land.enemies.length;
  };
  assert.ok(average('cellars') > average('meadows') * 1.5);
  assert.ok(average('gallowmere') > average('whisperwood'));
});
