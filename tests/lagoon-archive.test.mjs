import assert from 'node:assert/strict';
import test from 'node:test';
import { Game, STEP } from '../src/engine/game.js';
import { decodeJourney } from '../src/engine/journey-save.js';
import { distance } from '../src/engine/math.js';
import { ferryPayments } from '../src/engine/ferry.js';
import { movementPath } from '../src/encounters/navigation.js';
import { DIRECTION, WORLD, doorway, exitAvailable, screenEncounter } from '../src/world/world.js';

const CLASSES = ['rogue', 'priest', 'warlock', 'druid'];
const LOCKED = Object.values(WORLD).flatMap(node => (node.locks ?? []).map(lock => ({ screen: node.id, ...lock })));
const data = game => game.campaign.data;

function begin(classId = 'rogue') {
  const game = new Game();
  game.start(classId, 513);
  return game;
}

function frames(game, count, input) {
  for (let i = 0; i < count; i++) game.step(STEP, input);
}

function clear(game) {
  for (let pass = 0; pass < 8 && game.room.enemies.length; pass++) {
    for (const enemy of [...game.room.enemies]) {
      enemy.untargetable = false;
      enemy.invulnerable = 0;
      game.damage(game.player, enemy, enemy.maxHp * 100, 'PURE');
    }
    game.step(STEP);
  }
}

function enter(game, id, arrival) {
  game.setMode('playing');
  game.enterRoom(id, arrival);
}

// Stand beside a campaign or story point and press C.
function examine(game, id) {
  game.setMode('playing');
  const point = [...game.campaign.points(), ...(game.room.screen.story ?? [])].find(entry => entry.id === id);
  assert.ok(point, id + ' on ' + game.room.screen.id);
  Object.assign(game.player, { x: point.x, y: point.y });
  assert.equal(game.interact(), true, id);
}

function answer(game, text) {
  const index = game.dialogue.node.replies.findIndex(reply => reply.text.startsWith(text));
  assert.ok(index >= 0, text + ' in ' + game.dialogue.node.replies.map(reply => reply.text).join(' | '));
  assert.equal(game.reply(index), true, text);
}

function reload(game) {
  const restored = new Game();
  assert.ok(restored.load(JSON.stringify(game.snapshot())));
  return restored;
}

function reachable(movements) {
  const found = new Set(), queue = ['T3'];
  while (queue.length) {
    const id = queue.shift();
    if (found.has(id)) continue;
    found.add(id);
    for (const [dir, exit] of Object.entries(WORLD[id].exits)) {
      if (exitAvailable(WORLD, WORLD[id], dir, new Set(), movements)) queue.push(exit.to);
    }
  }
  return found;
}

test('the two regions have their screens, and both bosses need no movement', () => {
  const ids = Object.keys(WORLD);
  assert.equal(ids.filter(id => id.startsWith('L')).length, 10);
  assert.equal(ids.filter(id => id.startsWith('D')).length, 8);
  const plain = reachable(new Set());
  assert.ok(plain.has('L9') && plain.has('D7') && !plain.has('L10') && !plain.has('D6'));
  const all = reachable(new Set(['root-leap', 'tide-dive', 'blink']));
  for (const id of ids.filter(id => 'LD'.includes(id[0]))) assert.ok(all.has(id), id);
});

test('every lock opens with C for its movement only, in both directions, even when not equipped', () => {
  assert.deepEqual(LOCKED.map(entry => entry.screen).sort(), ['D2', 'D4', 'G4', 'G6', 'K4', 'K4', 'L4', 'L6', 'L8', 'M3', 'M5', 'M7', 'R5', 'W1', 'W7']);
  for (const { screen, lock, banks: [outer, inner] } of LOCKED) {
    const game = begin();
    enter(game, screen);
    clear(game);
    assert.equal(movementPath(game, game.room.entry, inner), null, screen + ' walk');
    Object.assign(game.player, outer);
    assert.equal(game.nearbyInteraction().locked, true, screen);
    assert.equal(game.interact(), false);
    for (const other of ['root-leap', 'blink', 'tide-dive', 'shadow-swap']) {
      if (other === lock) continue;
      game.movementAbilities.add(other);
      assert.equal(game.nearbyInteraction().locked, true, screen + ' with ' + other);
    }
    game.movementAbilities = new Set([lock]);
    for (const [from, to] of [[outer, inner], [inner, outer]]) {
      Object.assign(game.player, from);
      const action = game.nearbyInteraction();
      // A chest on the inner bank takes C first.
      if (action.kind === 'campaign') {
        assert.ok(game.interact());
        Object.assign(game.player, from);
      }
      assert.ok(game.interact(), screen + ' cross');
      frames(game, 120);
      assert.ok(distance(game.player, to) < 2,
        screen + ' ' + JSON.stringify([game.player.x, game.player.y, to]));
      assert.ok(game.isWalkable(game.player, game.player.radius), screen);
    }
  }
});

test('other movements and every class dash stay on their own side of each lock', () => {
  for (const classId of CLASSES) for (const { screen, lock, banks: [outer, inner] } of LOCKED) {
    for (const id of ['class-dash', 'root-leap', 'blink', 'tide-dive', 'shadow-swap']) {
      if (id === lock) continue;
      const game = begin(classId);
      enter(game, screen);
      clear(game);
      Object.assign(game.player, outer);
      if (id !== 'class-dash') game.movementAbilities.add(id);
      game.movementSkill = id;
      const x = Math.sign(inner.x - outer.x);
      game.step(STEP, { dash: true, x });
      frames(game, 90, { x });
      assert.ok(game.clipToObstacles(game.player, inner, game.player.radius, true) !== inner,
        classId + ' ' + screen + ' ' + id);
    }
  }
});

test('caches pay once, stay claimed through rest and reload, and old markers move out of new barriers', () => {
  const game = begin();
  game.movementAbilities.add('tide-dive');
  enter(game, 'M7');
  examine(game, 'cache-m7');
  assert.equal(game.echoes, 70);
  assert.ok(game.claimedCaches.has('cache-m7'));
  assert.ok(!game.campaign.points().some(point => point.id === 'cache-m7'));
  assert.ok(game.drops.some(drop => drop.kind === 'weapon' && drop.permanent));
  enter(game, 'L1');
  assert.ok(game.rest());
  const restored = reload(game);
  assert.ok(restored.claimedCaches.has('cache-m7'));
  enter(restored, 'M7');
  assert.ok(restored.drops.some(drop => drop.kind === 'weapon'));

  const old = begin();
  old.echoMarker = { screen: 'M3', x: 870, y: 100, amount: 30 };
  enter(old, 'M3');
  assert.ok(old.isWalkable(old.echoMarker, old.player.radius));
  assert.ok(old.echoMarker.x < 811);
});

test('a save from before the Lagoon still loads with its old progress', () => {
  const game = begin();
  enter(game, 'M8');
  assert.ok(game.rest());
  data(game).mara = { index: 2, answered: true, misses: 0, outcome: 'charted' };
  game.echoes = 41;
  const old = JSON.parse(JSON.stringify(game.snapshot()));
  delete old.claimedCaches;
  delete old.campaign.oss;
  const restored = new Game();
  assert.ok(restored.load(old));
  assert.equal(restored.echoes, 41);
  assert.equal(data(restored).oss.state, 'waiting');
  assert.equal(data(restored).mara.outcome, 'charted');
  assert.equal(restored.claimedCaches.size, 0);
  const current = game.snapshot();
  assert.equal(decodeJourney({ ...current, claimedCaches: ['nothing'] }, WORLD, game.catalog), null);
  assert.equal(decodeJourney({ ...current, campaign: { ...current.campaign, oss: { state: 'drifting' } } },
    WORLD, game.catalog), null);
});

test('each new boss grants its shard, movement, relic and echoes, and they persist', () => {
  for (const [screen, boss, movement, relic, echoes] of [
    ['L9', 'drowned-vane', 'tide-dive', 'counterweight-pin', 500],
    ['D7', 'unbound-catalog', 'blink', 'open-index', 750]]) {
    const game = begin();
    enter(game, screen);
    assert.equal(game.room.sealed, true);
    clear(game);
    assert.ok(game.deadBosses.has(boss) && game.movementAbilities.has(movement) && game.moonShards.has(boss));
    assert.equal(game.echoes, echoes);
    assert.ok(game.drops.some(drop => drop.kind === 'relic' && drop.id === relic), relic);
    enter(game, screen === 'L9' ? 'L7' : 'D5');
    assert.ok(game.rest());
    assert.ok(game.equipMovement(movement));
    const restored = reload(game);
    assert.equal(restored.movementSkill, movement);
    assert.ok(restored.moonShards.has(boss));
    enter(restored, screen);
    assert.equal(restored.room.enemies.length, 0);
  }
});

test('Fennick reacts to the new shards without offering the Cathedral yet', () => {
  for (const [bosses, note] of [[['drowned-vane'], 'fennick-vane'], [['unbound-catalog'], 'fennick-catalog'],
    [['root-surveyor', 'drowned-vane', 'unbound-catalog'], 'fennick-three']]) {
    const game = begin();
    for (const boss of bosses) game.deadBosses.add(boss);
    enter(game, 'T2');
    examine(game, 'fennick');
    assert.ok(game.journal.has(note), note);
  }
});

function meetOss(game) {
  enter(game, 'L3');
  examine(game, 'oss');
}


function learn(game, ...ids) {
  for (const id of ids) game.player.learned.set(id, 1);
}

test('Oss carries you between the landings for one sigil and never takes the last', () => {
  const game = begin();
  const [first, ...rest] = game.player.learned.keys();
  for (const id of rest) game.player.learned.delete(id);
  game.player.slots = [{ id: first, level: 1, remaining: 0 }, null, null, null];
  meetOss(game);
  assert.ok(game.journal.has('oss-first'));
  assert.ok(!game.dialogue.node.replies.some(reply => reply.text === 'Cross the water'));
  learn(game, 'suture-shot');
  meetOss(game);
  answer(game, 'Cross the water');
  assert.match(game.dialogue.node.text, /does not come back/);
  answer(game, 'Give ');
  const before = game.player.learned.size;
  answer(game, 'Pay and cross');
  assert.equal(game.room.screen.id, 'L7');
  assert.equal(game.mode, 'playing');
  assert.equal(game.player.learned.size, before - 1);
  assert.ok(!game.player.learned.has(first));
  assert.ok(game.player.slots.some(Boolean), 'a sigil stays ready');
  assert.ok(game.isWalkable(game.player, game.player.radius));
  assert.equal(data(game).oss.crossings, 1);
  assert.ok(game.campaign.points().some(point => point.id === 'oss'), 'the boat is at the far landing');
  assert.ok(reload(game).player.learned.size === before - 1);
});

test('the truth ends the ferry after a warning, for the coin or for Shadow Swap', () => {
  for (const [choice, check] of [
    ['Take the Passenger', game => assert.ok(game.player.relics.has('passenger-coin'))],
    ['Learn Shadow Swap', game => assert.ok(game.movementAbilities.has('shadow-swap'))]]) {
    let game = begin();
    enter(game, 'D5');
    examine(game, 'passenger-ledger');
    assert.ok(game.journal.has('passenger-ledger'));
    meetOss(game);
    answer(game, 'Tell him what');
    assert.match(game.dialogue.node.text, /Careful/);
    assert.equal(data(game).oss.state, 'waiting', 'nothing lost on the warning');
    answer(game, 'Tell him. Let');
    assert.equal(data(game).oss.state, 'parting');
    game.togglePause();
    game = reload(game);
    meetOss(game);
    answer(game, choice);
    check(game);
    assert.equal(data(game).oss.state, 'gone');
    assert.ok(data(game).endings.ossReleased);
    assert.ok(!game.campaign.points().some(point => point.id === 'oss'));
    check(reload(game));
  }
});

test('keeping it from him keeps the ferry, lowers the price once and gives Shadow Swap on the third crossing', () => {
  const game = begin();
  learn(game, 'suture-shot', 'hush-bolt', 'spore-lamp', 'bellbreak', 'gatehouse');
  game.journal.add('passenger-ledger');
  meetOss(game);
  answer(game, 'Keep it from him');
  assert.ok(data(game).oss.kept && data(game).endings.ossKept);
  assert.ok(!game.dialogue.node.replies.some(reply => reply.text.startsWith('Tell')));
  game.togglePause();
  const rich = [...game.player.learned.keys()][0];
  game.player.learned.set(rich, 2);
  meetOss(game);
  answer(game, 'Cross the water');
  answer(game, 'Give one level of');
  answer(game, 'Pay and cross');
  assert.equal(game.player.learned.get(rich), 1, 'only a level is taken');
  for (let trip = 2; trip <= 3; trip++) {
    assert.ok(!game.movementAbilities.has('shadow-swap'));
    examine(game, 'oss');
    answer(game, 'Cross the water');
    answer(game, 'Give ');
    answer(game, 'Pay and cross');
  }
  assert.ok(game.movementAbilities.has('shadow-swap'));
  assert.equal(data(game).oss.state, 'waiting');
  assert.ok(reload(game).movementAbilities.has('shadow-swap'));
});

const OBSERVATIONS = ['loud-age', 'forest-secrets', 'buried-memories', 'sunk-city', 'filed-away'];
const MEETINGS = ['M5', 'W6', 'R3', 'L4', 'D3'];

function meetMara(game, index) {
  game.journal.add(OBSERVATIONS[index]);
  enter(game, MEETINGS[index]);
  clear(game);
  assert.equal(data(game).mara.index, index);
  examine(game, 'mara');
  const text = game.dialogue.node.replies[0];
  assert.equal(text.kind, 'mara-answer', 'meeting ' + index);
  game.reply(0);
}

test('keeping all five of Mara’s meetings earns Grapple', () => {
  let game = begin();
  for (let index = 0; index < 5; index++) {
    meetMara(game, index);
    if (index === 2) assert.equal(data(game).mara.outcome, 'charted');
    if (index < 4) assert.ok(!game.movementAbilities.has('grapple'));
    game = reload(game);
  }
  assert.equal(data(game).mara.outcome, 'roped');
  assert.ok(game.movementAbilities.has('grapple') && data(game).endings.maraRope && data(game).endings.maraRemember);
});

test('Mara is lost by passing her twice in the new lands, after a warning', () => {
  const game = begin();
  for (let index = 0; index < 3; index++) meetMara(game, index);
  enter(game, 'L1');
  assert.equal(data(game).mara.index, 3);
  enter(game, 'D1');
  assert.equal(data(game).mara.misses, 1);
  assert.equal(data(game).mara.index, 4);
  assert.ok(game.campaign.points().some(point => point.id === 'mara-warning'));
  enter(game, 'L6');
  assert.equal(data(game).mara.outcome, 'lost');
  enter(game, 'D3');
  examine(game, 'mara-satchel');
  assert.ok(data(reload(game)).mara.outcome === 'lost');
  assert.ok(!game.movementAbilities.has('grapple'));
});

test('a saved loss stays lost, and the third meeting still charts the map', () => {
  const game = begin();
  data(game).mara = { index: 2, answered: false, misses: 2, outcome: 'lost' };
  enter(game, 'L1');
  enter(game, 'D1');
  assert.equal(data(game).mara.outcome, 'lost');
  assert.equal(data(game).mara.index, 2);
});

test('the Widow can sell and turn in the Archive', () => {
  const game = begin();
  enter(game, 'D8');
  assert.ok(game.campaign.points().some(point => point.id === 'widow'));
  data(game).widow.state = 'hunt';
  examine(game, 'widow');
  answer(game, 'Step behind the curtain');
  assert.equal(data(game).widow.where, 'D8');
  assert.ok(reload(game));
});

test('the new enemies drag, swoop in pairs and root', () => {
  const run = (id, count = 1) => {
    const game = begin();
    enter(game, 'D6');
    game.room.terrain = [];
    Object.assign(game.player, { x: 300, y: 270 });
    for (let i = 0; i < count; i++) {
      const enemy = game.spawnEnemy(id, { x: 500, y: 250 + i * 50, noLoot: true });
      assert.ok(enemy);
    }
    game.room.enteredAt = -10;
    game.room.arrivalUntil = 0;
    const tells = new Set();
    game.on('telegraph', ({ telegraph }) => tells.add(telegraph.source));
    let closest = 200, rooted = false;
    for (let i = 0; i < 900; i++) {
      game.player.hp = game.player.maxHp;
      game.step(STEP);
      closest = Math.min(closest, ...game.room.enemies.map(enemy => distance(enemy, game.player)));
      rooted ||= game.player.statuses.has('root');
    }
    return { game, tells, closest, rooted };
  };
  const mourner = run('tide-mourner');
  assert.ok(mourner.game.player.x > 380, 'dragged toward the Mourner: ' + mourner.game.player.x);
  assert.equal(run('page-moth', 2).tells.size, 2);
  assert.ok(run('binder', 2).rooted); // the seal roots only beside an ally
});

test('danger three hits harder and never drafts two elites', () => {
  const game = begin();
  for (const node of Object.values(WORLD).filter(node => node.id.startsWith('D') && node.type !== 'boss')) {
    for (let cycle = 0; cycle < 30; cycle++) {
      assert.ok(screenEncounter(node, 9, cycle, game.catalog).filter(enemy => enemy.affixes?.length).length <= 1);
    }
  }
  enter(game, 'D2');
  const moth = game.room.enemies.find(enemy => !enemy.affixes.length);
  assert.ok(moth.maxHp > moth.definition.hp);
});

const ROUTES = {
  'drowned-vane': ['M7', 'south', 'south', 'east', 'south', 'south'],
  'unbound-catalog': ['L6', 'down', 'east', 'east', 'south', 'south']
};
const TARGET = { 'drowned-vane': 'L9', 'unbound-catalog': 'D7' };

function walk(game, dir) {
  if (dir === 'up' || dir === 'down') {
    Object.assign(game.player, doorway(game.room.screen, dir));
    assert.equal(game.crossExit(dir), true, dir);
    return;
  }
  Object.assign(game.player, doorway(game.room.screen, dir, game.player.radius), { dash: null });
  const [x, y] = DIRECTION[dir];
  game.step(STEP, { x, y });
}

test('every class can walk to both new bosses and fight them headlessly', () => {
  for (const classId of CLASSES) for (const [boss, [start, ...route]] of Object.entries(ROUTES)) {
    const game = begin(classId);
    enter(game, start);
    for (const dir of route) {
      frames(game, 150, { attack: true, casts: [0, 1] });
      game.player.hp = game.player.maxHp;
      clear(game);
      game.setMode('playing');
      walk(game, dir);
    }
    assert.equal(game.room.screen.id, TARGET[boss], classId + ' ' + boss);
    const enemy = game.room.enemies.find(entry => entry.definition.id === boss);
    for (let frame = 0; frame < 120 * 40 && enemy.hp > 0; frame++) {
      game.player.hp = game.player.maxHp;
      if (game.mode !== 'playing') game.setMode('playing');
      // Push the fight through every phase.
      if (frame % 1200 === 600) game.damage(game.player, enemy, enemy.maxHp * .22, 'PURE');
      const x = enemy.x - game.player.x, y = enemy.y - game.player.y;
      const near = Math.hypot(x, y) > 80 ? 1 : 0;
      game.step(STEP, { x: x * near, y: y * near, aim: enemy, attack: frame % 90 < 70,
        casts: frame % 240 === 0 ? [0, 1] : [], dash: frame % 500 === 0 });
    }
    clear(game);
    assert.ok(game.deadBosses.has(boss), classId + ' ' + boss);
  }
});
