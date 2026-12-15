import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, STEP } from '../src/engine/game.js';
import { iconPaths } from '../src/cards/icons.js';
import { abilityDetails, cooldownState } from '../src/presentation/hud-details.js';
import { buildPortrait } from '../src/world/scene/portrait.js';
import { abilityValues } from '../src/heroes/ability-ranks.js';

test('clockwise cooldown moves from dark to clear, caps its angle, and flashes once on ready', () => {
  assert.deepEqual(cooldownState(6, 5), { cooling: true, becameReady: false, elapsed: 0, label: '6.0' });
  assert.deepEqual(cooldownState(2.5, 5), { cooling: true, becameReady: false, elapsed: 180, label: '2.5' });
  assert.deepEqual(cooldownState(.01, 5), { cooling: true, becameReady: false, elapsed: 359, label: '0.1' });
  assert.deepEqual(cooldownState(0, 5, .01), { cooling: false, becameReady: true, elapsed: 360, label: '' });
  assert.equal(cooldownState(0, 5, 0).becameReady, false);
});

test('each ability tooltip at every rank contains its combat values and the next rank changes', () => {
  const { catalog } = new Game();
  assert.equal(catalog.abilities.list.length, 48);
  for (const ability of catalog.abilities.list) {
    for (let level = 1; level <= ability.maxLevel; level++) {
      const details = abilityDetails(ability, level, 'Q');
      assert.equal(details.title, ability.name);
      assert.equal(details.description, ability.description);
      assert.match(details.meta, new RegExp('Q.*' + ability.rarity + '.*Level ' + level, 'i'));
      assert.ok(details.meta.includes(ability.type ? ability.type.charAt(0) + ability.type.slice(1).toLowerCase() : 'Utility'));
      assert.ok(details.stats.includes('Base cooldown · ' + ability.cooldown + ' s'));
      assert.ok(details.stats.length >= 2);
      const values = abilityValues(ability, level);
      const next = abilityValues(ability, level + 1);
      for (const [id, { label, unit }] of Object.entries(ability.ranks)) {
        const format = value => unit === '%' ? `${Math.round(value * 100)}%` : `${value}${unit ? ' ' + unit : ''}`;
        assert.ok(Number.isFinite(values[id]), ability.id);
        assert.ok(details.stats.includes(label + ' · ' + format(values[id])), ability.id);
        if (level < ability.maxLevel && values[id] !== next[id]) {
          assert.ok(details.next.includes(label + ' ' + format(next[id])), ability.id);
        }
      }
      assert.match(details.next, level < ability.maxLevel ? new RegExp('^Level ' + (level + 1)) : /^Maximum level$/);
    }
  }
});

test('tooltip numbers and live spell casts use the same damage and healing at every rank', () => {
  const game = new Game();
  for (const level of [1, 2, 3]) {
    game.start('priest', 19);
    const player = game.player;
    player.slots[0].level = level;
    player.slots[1].level = level;
    player.hp = 10;
    assert.ok(game.cast(0));
    assert.ok(abilityDetails(game.catalog.abilities.get('sun-lance'), level, 'Q').stats
      .includes('Damage · ' + game.projectiles[0].damage));
    assert.equal(player.slots[0].cooldown, player.slots[0].remaining);
    assert.ok(game.cast(1));
    assert.ok(abilityDetails(game.catalog.abilities.get('vigil'), level, 'E').stats.includes('Healing · ' + (player.hp - 10)));
    game.step(STEP);
    assert.ok(player.slots[0].remaining < player.slots[0].cooldown);
  }
});

test('every ability, relic, status and movement has an original SVG path and no unrelated icon reuses it', () => {
  const { catalog } = new Game();
  const ids = new Set([...catalog.abilities.list, ...catalog.relics.list, ...catalog.statuses.list]
    .map(definition => definition.id));
  for (const hero of catalog.classes.list) ids.add(hero.dash.id);
  ids.add('root-leap').add('flask');
  const signatures = new Set();
  for (const id of ids) {
    const drawing = iconPaths[id];
    assert.equal(typeof drawing, 'string', id);
    assert.match(drawing, /^[mM]/, id);
    assert.ok(drawing.match(/-?\d+(?:\.\d+)?/g).length >= 6, id);
    assert.ok(!signatures.has(drawing), id);
    signatures.add(drawing);
  }
});

test('the shared hero models idle and react to injury in the portrait scene', () => {
  const { catalog } = new Game();
  for (const definition of catalog.classes.list) {
    const portrait = buildPortrait(definition);
    const compare = (hitFlash, time) => {
      portrait.pose({ hitFlash }, time, 1.2, false);
      portrait.scene.updateMatrixWorld(true);
      const points = [];
      portrait.model.traverse(node => {
        assert.ok(node.matrixWorld.elements.every(Number.isFinite));
        points.push(node.matrixWorld.elements);
      });
      return JSON.stringify(points);
    };
    assert.notEqual(compare(0, .1), compare(0, .6));
    assert.notEqual(compare(0, .3), compare(.13, .3));
    portrait.dispose();
    assert.equal(portrait.scene.children.length, 0);
  }
});
