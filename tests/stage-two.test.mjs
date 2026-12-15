import assert from 'node:assert/strict';
import test from 'node:test';
import { Game, STEP } from '../src/engine/game.js';
import { forgeOffers } from '../src/engine/forge.js';
import { draftIncidents } from '../src/engine/incidents.js';
import { WORLD } from '../src/world/world.js';
import { INCIDENTS } from '../src/world/stage-two.js';
import { buildWorldScene } from '../src/world/scene/view.js';

function fresh(seed = 619) {
  const game = new Game();
  game.start('rogue', seed);
  game.echoes = 1000;
  return game;
}
const progress = game => game.campaign.data;
function mode(game, expected = 'playing') { assert.equal(game.mode, expected); }
function enter(game, room) { mode(game); assert.ok(game.enterRoom(room)); }
function saveReload(game, back) {
  const restored = fresh();
  const snapshot = game.snapshot();
  assert.ok(restored.load(JSON.stringify(snapshot)));
  assert.deepEqual(progress(restored), snapshot.campaign);
  assert.deepEqual([...restored.journal], snapshot.journal);
  if (back) enter(restored, back);
  return restored;
}
function clear(game, match = () => true) {
  for (const enemy of [...game.room.enemies]) {
    if (enemy.hp <= 0 || !match(enemy)) continue;
    enemy.untargetable = false;
    enemy.invulnerable = 0;
    if (enemy.ai) enemy.ai.parryUntil = 0;
    game.damage(game.player, enemy, 10000, 'PURE');
  }
  // A volatile elite's blast still has to go off before the room counts as clear.
  for (let tick = 0; tick < 240 && game.mode === 'playing' && !game.room.cleared; tick++) game.step(STEP);
}
function examine(game, id) {
  const anchor = game.campaign.points().find(p => p.id === id) ?? game.room.screen.story?.find(p => p.id === id);
  assert.ok(anchor, id + ' in ' + game.room.screen.id);
  Object.assign(game.player, { x: anchor.x, y: anchor.y });
  assert.ok(game.interact(), id + ' ' + JSON.stringify(game.nearbyInteraction()));
  mode(game, 'dialogue');
  assert.equal(game.dialogue.id, id);
}
function choose(game, text) {
  const index = game.dialogue.node.replies.findIndex(reply =>
    (reply.text ?? '').includes(text) || reply.kind === text || reply.line === text);
  assert.ok(index >= 0, text + ' in ' + game.dialogue.node.title);
  assert.ok(game.reply(index), text);
}
function inspect(game, room, id) {
  enter(game, room);
  examine(game, id);
  game.togglePause();
}
function rest(game, screen = 'T3') {
  enter(game, screen);
  Object.assign(game.player, game.room.screen.waycairn);
  assert.ok(game.rest());
  game.togglePause();
}

test('Fennick accepts the salvaged bellows, discounts and reforges once, with reloads before and after', () => {
  let game = fresh();
  inspect(game, 'T2', 'fennick');
  enter(game, 'R5');
  examine(game, 'bellows');
  choose(game, 'Take the bellows');
  assert.equal(progress(game).bellows, 'carried');
  game = saveReload(game, 'T2');
  examine(game, 'fennick');
  choose(game, 'Return the bellows');
  assert.equal(progress(game).bellows, 'returned');
  assert.equal(forgeOffers(game)[0].cost, 32);
  game.campaign.reward('relic', 'raincoil');
  const armor = game.player.armor;
  examine(game, 'fennick');
  choose(game, 'Show me the forge');
  assert.ok(game.buyForgeUpgrade('reforge-raincoil'));
  assert.equal(game.buyForgeUpgrade('reforge-raincoil'), false);
  assert.equal(game.player.armor, armor + 3);
  game = saveReload(game);
  assert.equal(game.player.armor, armor + 3);
  assert.ok(progress(game).reforged.includes('raincoil'));
});

test('Widow trade and jar delivery carry separate permanent forge consequences, and relics state their cost', () => {
  let game = fresh();
  enter(game, 'R5');
  examine(game, 'bellows');
  choose(game, 'Take the bellows');
  enter(game, 'R3');
  examine(game, 'widow');
  choose(game, 'Inspect');
  mode(game, 'market');
  assert.match(game.catalog.relics.get('moth-promise').description, /Lose 12/);
  assert.ok(game.campaign.buy('moth-promise'));
  assert.ok(game.campaign.buy('hushed-coil'));
  assert.ok(game.campaign.buy('bellows'));
  assert.equal(game.campaign.buy('bellows'), false);
  assert.equal(progress(game).bellows, 'sold');
  assert.equal(forgeOffers(game)[0].cost, 54);
  game.togglePause();
  choose(game, 'Take the jar');
  assert.ok(game.journal.has('jar-warning'));
  game = saveReload(game, 'T2');
  examine(game, 'fennick');
  choose(game, 'Deliver');
  assert.equal(progress(game).jar, 'delivered');
  assert.equal(forgeOffers(game)[0].cost, 65);
  assert.ok(progress(game).endings.forgeHarmed);
  assert.ok(game.campaign.points().some(point => point.id === 'forge-soot'));
});

test('Mara can chart all three observations with intermediate reloads', () => {
  let game = fresh();
  for (const [loreRoom, lore, room, answer] of [
    ['M5','sleeping-glass','M5','A bus'], ['W1','name-strips','W6','Names turned'],
    ['R1','survey-plate','R3','There are buried']
  ]) {
    inspect(game, loreRoom, lore);
    if (room !== loreRoom) enter(game, room);
    examine(game, 'mara');
    choose(game, answer);
    const stage = progress(game).mara.index;
    game = saveReload(game, room);
    assert.equal(progress(game).mara.index, stage);
  }
  assert.equal(progress(game).mara.outcome, 'charted');
  assert.equal(progress(game).endings.maraRemember, true);
  assert.equal(progress(game).met.mara, 'R3');
});

test('Mara visibly warns after the first missed meeting and leaves a satchel after the second', () => {
  let game = fresh();
  enter(game, 'M5');
  enter(game, 'W1');
  assert.equal(progress(game).mara.misses, 1);
  assert.ok(game.campaign.points().some(point => point.id === 'mara-warning'));
  assert.ok(game.journal.has('mara-warning'));
  game = saveReload(game, 'W6');
  examine(game, 'mara');
  assert.match(game.dialogue.node.text, /Miss me again/);
  game.togglePause();
  enter(game, 'R1');
  assert.equal(progress(game).mara.outcome, 'lost');
  assert.ok(game.journal.has('mara-missing'));
  game = saveReload(game, 'R3');
  examine(game, 'mara-satchel');
  choose(game, 'Study');
  assert.ok(progress(game).endings.maraSatchel);
  assert.ok(!progress(game).endings.maraRemember);
});

function recruit(goHome = false) {
  const game = fresh();
  enter(game, 'M2');
  examine(game, 'pim');
  choose(game, goHome ? 'Stay' : 'Come');
  return game;
}
function pimThird() {
  let game = recruit();
  for (const room of ['M4', 'W3']) {
    enter(game, room);
    assert.ok(game.campaign.friends.pim);
    clear(game);
    game = saveReload(game);
  }
  enter(game, 'R4');
  assert.ok(game.journal.has('pim-warning'));
  return game;
}

test('Pim can go home, be rescued after falling, and help at one boss', () => {
  const home = recruit(true);
  assert.equal(progress(home).pim.state, 'home');
  enter(home, 'T1');
  assert.ok(home.campaign.points().some(point => point.id === 'pim'));
  let game = pimThird();
  const pim = game.campaign.friends.pim;
  game.damage(game.room.enemies[0], pim, 10000, 'PURE');
  game = saveReload(game, 'R4');
  assert.equal(progress(game).pim.down, 'R4');
  examine(game, 'pim-down');
  choose(game, 'Help Pim up');
  clear(game);
  assert.equal(progress(game).pim.state, 'ready');
  enter(game, 'R7');
  assert.ok(game.campaign.friends.pim);
  clear(game);
  assert.equal(progress(game).pim.state, 'done');
  assert.ok(game.player.relics.has('pim-rivet'));
  assert.ok(progress(game).endings.pimRelease);
  game = saveReload(game, 'M9');
  assert.equal(game.campaign.friends.pim, undefined);
});

test('leaving Pim down in the third ambush records a permanent loss after the warning', () => {
  let game = pimThird();
  game.damage(game.room.enemies[0], game.campaign.friends.pim, 10000, 'PURE');
  clear(game);
  assert.equal(progress(game).pim.state, 'following');
  assert.equal(progress(game).pim.down, 'R4');
  enter(game, 'R8');
  assert.equal(progress(game).pim.state, 'lost');
  assert.ok(game.journal.has('pim-warning') && game.journal.has('pim-lost'));
  game = saveReload(game, 'R4');
  assert.ok(game.campaign.points().some(point => point.id === 'pim-memorial'));
});

function duel(threatened = false) {
  let game = fresh();
  enter(game, 'W6');
  examine(game, 'corvin');
  choose(game, threatened ? 'Come armed' : 'I’ll come');
  game = saveReload(game, 'W9');
  clear(game);
  examine(game, 'corvin');
  choose(game, 'Draw');
  clear(game, enemy => enemy.storyFight === 'corvin');
  assert.ok(game.journal.has('corvin-warning'));
  return saveReload(game, 'W9');
}

test('Corvin can be killed, can help at the Surveyor, or can invade after a threatened duel', () => {
  let game = duel();
  examine(game, 'corvin');
  choose(game, 'Take the lantern');
  assert.equal(progress(game).corvin.state, 'killed');
  const lantern = game.drops.find(drop => drop.kind === 'weapon' && drop.id === 'lantern');
  assert.ok(lantern?.permanent);
  Object.assign(game.player, { x: lantern.x, y: lantern.y });
  assert.ok(game.interact());
  assert.ok(game.resolveEquipment(true));
  assert.equal(game.player.weapon.id, 'lantern');
  game = saveReload(game, 'R7');
  assert.equal(game.campaign.friends.corvin, undefined);

  game = duel();
  examine(game, 'corvin');
  choose(game, 'Offer a hand');
  game = saveReload(game, 'R7');
  assert.ok(game.campaign.friends.corvin);
  clear(game);
  assert.ok(progress(game).endings.corvinRemember);
  assert.equal(progress(game).corvin.state, 'done');

  game = duel(true);
  examine(game, 'corvin');
  choose(game, 'Offer a hand');
  assert.ok(game.journal.has('corvin-invasion'));
  game = saveReload(game, 'W4');
  examine(game, 'corvin');
  choose(game, 'Face Corvin');
  clear(game, enemy => enemy.storyFight === 'corvin');
  assert.equal(progress(game).corvin.state, 'ally');
  enter(game, 'R7');
  assert.ok(game.campaign.friends.corvin);
});

test('the Widow warns after two refusals and appears as a hidden fight only after a third', () => {
  let game = fresh();
  for (let count = 1; count <= 3; count++) {
    if (count > 1) {
      rest(game);
      game = saveReload(game);
    }
    enter(game, 'R3');
    examine(game, 'widow');
    if (count === 3) assert.match(game.dialogue.node.text, /heard you twice/);
    choose(game, 'Refuse');
    assert.equal(progress(game).widow.refusals, count);
    assert.equal(progress(game).widow.state, count < 3 ? 'bargain' : 'hunt');
  }
  assert.ok(game.journal.has('widow-warning'));
  examine(game, 'widow');
  choose(game, 'Step behind');
  assert.ok(game.room.enemies.some(enemy => enemy.storyFight === 'widow'));
  game = saveReload(game, 'R3');
  clear(game, enemy => enemy.storyFight === 'widow');
  assert.equal(progress(game).widow.state, 'dead');
  assert.ok(game.player.relics.has('widow-brooch'));
  assert.ok(game.journal.has('widow-defeated'));
});

function inviteGoat() {
  let game = fresh();
  enter(game, 'T1');
  examine(game, 'bram');
  choose(game, 'Ask where');
  assert.ok(game.journal.has('goat-warning'));
  return saveReload(game);
}

test('Bramble’s rescue has a successful outcome, abandonment, and a missed rescue outcome', () => {
  let game = inviteGoat();
  enter(game, 'M3');
  examine(game, 'goat-cage');
  choose(game, 'Open the cage');
  assert.ok(game.campaign.friends.bramble);
  const coaster = game.campaign.friends.bramble;
  assert.equal(coaster.campaignAlly, true);
  clear(game);
  assert.equal(progress(game).bram.state, 'saved');
  assert.ok(progress(game).bram.discount);
  game = saveReload(game, 'T1');
  assert.ok(game.campaign.points().some(point => point.id === 'bramble'));
  examine(game, 'bram');
  choose(game, 'Look at the goods');
  assert.ok(game.campaign.buy(game.campaign.marketOffers('bram')[0].id));
  game.togglePause();
  game.togglePause();
  rest(game);
  assert.equal(progress(game).bram.bought.length, 0);

  game = inviteGoat();
  enter(game, 'M3');
  examine(game, 'goat-cage');
  choose(game, 'Open the cage');
  enter(game, 'M2');
  assert.equal(progress(game).bram.state, 'lost');
  assert.ok(game.journal.has('goat-lost'));
  game = saveReload(game, 'T1');
  assert.ok(!game.campaign.points().some(point => point.id === 'bramble'));

  game = inviteGoat();
  rest(game);
  assert.equal(progress(game).bram.state, 'lost');
});

test('rest drafts uniquely by kind and screen with at most two per region', () => {
  const game = fresh();
  assert.equal(progress(game).incidents.length, 0);
  const seen = new Set();
  for (let i = 0; i < 14; i++) {
    rest(game);
    const entries = progress(game).incidents;
    assert.ok(entries.length > 0);
    assert.equal(new Set(entries.map(entry => entry.id)).size, entries.length);
    const regionCounts = new Map();
    for (const entry of entries) {
      const node = WORLD[entry.screen];
      assert.ok(!node.waycairn && !node.story && node.type !== 'boss');
      regionCounts.set(node.region, (regionCounts.get(node.region) ?? 0) + 1);
      seen.add(entry.id);
    }
    assert.ok([...regionCounts.values()].every(count => count <= 2));
  }
  assert.deepEqual([...seen].sort(), Object.keys(INCIDENTS).sort());
  assert.deepEqual(draftIncidents(WORLD, 619, 3, new Set()), draftIncidents(WORLD, 619, 3, new Set()));
});

function incidentAt(id) {
  const game = fresh();
  const rolled = { screen: 'M7', id, state: 'waiting', option: 0 };
  progress(game).incidents = [rolled];
  enter(game, 'M7');
  return { game, rolled };
}
for (const id of Object.keys(INCIDENTS)) {
  test(id + ' has its own set piece, resolves once, and expires if declined or left', () => {
    let { game, rolled } = incidentAt(id);
    const view = buildWorldScene(game.room);
    view.update(game, 0, [], [], false);
    assert.ok(view.scene.getObjectByName('incident-' + id), id);
    view.dispose();
    examine(game, 'incident-' + id);
    choose(game, INCIDENTS[id].options[id === 'traveler' ? 1 : 0]);
    if (rolled.state !== 'resolved') {
      assert.equal(rolled.state, 'active');
      game = saveReload(game, 'M7');
      [rolled] = progress(game).incidents;
      if (id === 'mirror') {
        const mirror = game.room.enemies.find(enemy => enemy.mirrorWeapon);
        assert.equal(mirror.mirrorWeapon.name, game.player.definition.weapon.name);
        assert.deepEqual(mirror.mirrorSlots.map(slot => slot.id), game.player.slots.filter(Boolean).map(slot => slot.id));
      }
      if (id === 'child') {
        const { runtime } = game.campaign.incidents;
        Object.assign(game.player, runtime.destination);
        Object.assign(runtime.escort, runtime.destination);
      }
      clear(game);
    }
    assert.equal(rolled.state, 'resolved');
    if (id === 'shrine') assert.ok(game.drops.some(drop => drop.kind === 'infusion' && drop.id === 'moonlight'));
    if (id === 'duel') assert.ok(game.drops.some(drop => drop.kind === 'weapon' && drop.id === 'spear'));
    if (id === 'child') assert.ok(game.drops.some(drop => drop.kind === 'infusion' && drop.id === 'frost'));
    if (id === 'chest') assert.ok(game.drops.some(drop => drop.kind === 'weapon'));
    enter(game, 'M5');
    enter(game, 'M7');
    assert.equal(game.campaign.incidents.active, undefined);

    ({ game, rolled } = incidentAt(id));
    examine(game, 'incident-' + id);
    choose(game, 'Leave it');
    assert.equal(rolled.state, 'expired');

    ({ game, rolled } = incidentAt(id));
    enter(game, 'M5');
    assert.equal(rolled.state, 'expired');
    enter(game, 'M7');
    assert.equal(game.campaign.incidents.active, undefined);
  });
}

test('the smith can accept the bellows while the sealed jar stays in the satchel', () => {
  const game = fresh();
  enter(game, 'R5');
  examine(game, 'bellows');
  choose(game, 'Take the bellows');
  enter(game, 'R3');
  examine(game, 'widow');
  choose(game, 'Take the jar');
  enter(game, 'T2');
  examine(game, 'fennick');
  choose(game, 'Return the bellows');
  assert.equal(progress(game).bellows, 'returned');
  assert.equal(progress(game).jar, 'carried');
  assert.equal(forgeOffers(game)[0].cost, 32);
});

test('Pim’s combat path gets around a wall while maintaining modest damage and no actor collision', () => {
  const game = recruit();
  enter(game, 'M4');
  const ally = game.campaign.friends.pim;
  assert.ok(ally);
  game.room.terrain = [{ kind: 'wall', left: 420, right: 460, top: 188, bottom: 315 }];
  const [enemy] = game.room.enemies;
  game.room.enemies = [enemy];
  Object.assign(ally, { x: 364, y: 252 });
  Object.assign(game.player, { x: 558, y: 252 });
  Object.assign(enemy, { x: 538, y: 255, hp: 200, invulnerable: 0 });
  const start = enemy.hp;
  for (let frame = 0; frame < 360; frame++) {
    game.time += STEP;
    game.updateSummons(STEP);
    assert.ok(game.isWalkable(ally, ally.radius));
  }
  assert.ok(ally.x > 460 + ally.radius);
  assert.ok(enemy.hp < start && enemy.hp > .65 * start);
  Object.assign(ally, { x: 548, y: 252 });
  game.move(game.player, -20, 0);
  assert.equal(game.player.x, 538);
});

test('travelers accept aid and a late caravan salvage pays echoes without a discount', () => {
  let { game, rolled } = incidentAt('traveler');
  const charges = game.flask.charges;
  examine(game, 'incident-traveler');
  choose(game, 'Offer a flask');
  assert.equal(game.flask.charges, charges - 1);
  assert.equal(rolled.state, 'resolved');
  ({ game, rolled } = incidentAt('caravan'));
  const before = game.echoes;
  examine(game, 'incident-caravan');
  choose(game, 'Collect the spilled crate');
  assert.equal(game.echoes, before + 24);
  assert.equal(progress(game).bram.discount, false);
  assert.equal(rolled.state, 'resolved');
});

test('a shrine rejects a bargain without enough maximum health, and a fallen escort loses its reward', () => {
  let { game, rolled } = incidentAt('shrine');
  game.player.maxHp = 20;
  examine(game, 'incident-shrine');
  const option = game.dialogue.node.replies.findIndex(reply => reply.text.includes('Offer'));
  assert.equal(game.reply(option), false);
  assert.equal(rolled.state, 'waiting');
  assert.equal(game.player.maxHp, 20);
  ({ game, rolled } = incidentAt('child'));
  examine(game, 'incident-child');
  choose(game, 'Walk with the echo');
  const escort = game.campaign.incidents.runtime.escort;
  game.damage(game.room.enemies[0], escort, 10000, 'PURE');
  game.step(STEP);
  assert.equal(rolled.state, 'expired');
  assert.ok(!game.player.relics.has('raincoil'));
});

test('old saves without campaign state seed every story at the beginning', () => {
  const game = fresh();
  const snapshot = game.snapshot();
  delete snapshot.campaign;
  const restored = fresh();
  assert.ok(restored.load(snapshot));
  assert.equal(progress(restored).mara.index, 0);
  assert.equal(progress(restored).pim.state, 'meeting');
  assert.equal(progress(restored).corvin.state, 'meeting');
  assert.equal(progress(restored).widow.refusals, 0);
  assert.equal(progress(restored).bram.state, 'meeting');
  assert.deepEqual(progress(restored).incidents, []);
});
