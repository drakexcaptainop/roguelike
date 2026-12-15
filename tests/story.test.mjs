import assert from 'node:assert/strict';
import test from 'node:test';
import { Game, STEP } from '../src/engine/game.js';
import { forgeOffers } from '../src/engine/forge.js';
import { decodeJourney } from '../src/engine/journey-save.js';
import { movementPath } from '../src/encounters/navigation.js';
import { JOURNAL_NOTES, storyPage, storyStart } from '../src/world/story.js';
import { buildWorldScene } from '../src/world/scene/view.js';

function gameAtForge() {
  const game = new Game();
  game.start('rogue', 619);
  game.enterRoom('T2', 'south');
  Object.assign(game.player, game.room.screen.story[0]);
  return game;
}

function talk(game) {
  assert.equal(game.nearbyInteraction().label, 'Talk to Fennick');
  assert.equal(game.interact(), true);
  assert.equal(game.mode, 'dialogue');
}

test('dialogue, forge and journal freeze simulation and restore the preceding screen on escape', () => {
  const game = gameAtForge();
  const { player } = game;
  player.slots[0].remaining = 1;
  talk(game);
  function assertPaused() {
    const time = game.time;
    const { x, y } = player;
    for (let i = 0; i < 90; i++) game.step(STEP, { x: 1, attack: true, casts: [0], dash: true, drink: true });
    assert.equal(game.time, time);
    assert.deepEqual([player.x, player.y], [x, y]);
    assert.equal(player.slots[0].remaining, 1);
    assert.equal(game.flask.charges, 3);
  }
  assertPaused();
  assert.equal(game.reply(3), false);
  assert.equal(game.reply(1), true);
  assert.equal(game.dialogue.node.note, 'fennick-keeping');
  assert.equal(game.openJournal(), true);
  assert.equal(game.mode, 'journal');
  assertPaused();
  game.togglePause();
  assert.equal(game.mode, 'dialogue');
  assert.equal(game.dialogue.node.note, 'fennick-keeping');
  assert.equal(game.reply(0), true);
  assert.equal(game.mode, 'shop');
  assertPaused();
  game.togglePause();
  assert.equal(game.mode, 'dialogue');
  game.togglePause();
  assert.equal(game.mode, 'playing');
  assert.equal(game.dialogue, null);
  game.step(STEP);
  assert.ok(player.slots[0].remaining < 1);
});

test('forge charges exactly once per upgrade, updates equipped and unequipped sigils and preserves the results', () => {
  const game = gameAtForge();
  assert.equal(game.buyForgeUpgrade('health'), false);
  game.echoes = 1000;
  game.flask.charges = 1;
  game.player.learned.set('starfall', 1);
  game.player.slots[0].remaining = 2;
  const initialHealth = game.player.maxHp;
  let lastSave, writes = 0;
  game.on('save', ({ snapshot }) => { lastSave = JSON.stringify(snapshot); writes++; });
  talk(game);
  game.reply(0);
  writes = 0;
  assert.equal(game.buyForgeUpgrade('health'), true);
  assert.equal(game.echoes, 960);
  assert.equal(forgeOffers(game)[0].cost, 70);
  assert.equal(game.player.maxHp, initialHealth + 8);
  assert.equal(game.buyForgeUpgrade('flask'), true);
  assert.equal(game.flask.max, 4);
  assert.equal(game.flask.charges, 2);
  assert.equal(game.buyForgeUpgrade('crescent-cut'), true);
  assert.equal(game.buyForgeUpgrade('starfall'), true);
  assert.equal(game.buyForgeUpgrade('crescent-cut'), true);
  assert.equal(game.buyForgeUpgrade('crescent-cut'), false);
  assert.equal(game.buyForgeUpgrade('blood-pact'), false);
  assert.equal(game.player.slots[0].level, 3);
  assert.equal(game.player.slots[0].remaining, 2);
  assert.equal(game.player.slots.some(slot => slot?.id === 'starfall'), false);
  assert.equal(game.player.learned.get('starfall'), 2);
  assert.equal(writes, 5);
  const recovered = new Game();
  assert.equal(recovered.load(lastSave), true);
  assert.equal(recovered.room.screen.id, 'T3');
  assert.equal(recovered.player.maxHp, initialHealth + 8);
  assert.equal(recovered.player.learned.get('crescent-cut'), 3);
  assert.equal(recovered.player.slots[0].level, 3);
  assert.equal(recovered.player.learned.get('starfall'), 2);
  assert.deepEqual(recovered.flask, { max: 4, charges: 2 });
  assert.equal(recovered.echoes, 730);
  assert.equal(forgeOffers(recovered)[0].cost, 70);
});

test('insufficient echoes and flask cap reject purchases without changing resources', () => {
  const game = gameAtForge();
  talk(game);
  game.reply(0);
  game.echoes = 39;
  const before = game.snapshot();
  assert.equal(game.buyForgeUpgrade('health'), false);
  assert.deepEqual(game.snapshot(), before);
  game.echoes = 1000;
  while (game.flask.max < 6) assert.equal(game.buyForgeUpgrade('flask'), true);
  const capped = game.snapshot();
  assert.equal(game.buyForgeUpgrade('flask'), false);
  assert.deepEqual(game.snapshot(), capped);
});

test('Fennick changes greeting after either boss and after both, regardless of order', () => {
  const scenarios = [
    [[], undefined], [['M9'], 'fennick-mother'], [['R7'], 'fennick-surveyor'],
    [['R7', 'M9'], 'fennick-both'], [['M9', 'R7'], 'fennick-both']
  ];
  for (const [ids, expected] of scenarios) {
    const game = gameAtForge();
    for (const id of ids) {
      game.enterRoom(id);
      game.damage(game.player, game.room.enemies[0], 10000, 'PURE');
    }
    game.enterRoom('T2');
    Object.assign(game.player, game.room.screen.story[0]);
    talk(game);
    assert.equal(game.dialogue.node.note, expected);
    if (expected) assert.ok(game.journal.has(expected));
    assert.ok(game.dialogue.node.replies.length <= 3);
  }
});

test('every authored landmark has connected ground, a model and an actionable C prompt', () => {
  const game = gameAtForge();
  const seen = [];
  for (const screen of Object.values(game.world).filter(screen => screen.story)) {
    game.enterRoom(screen.id);
    const [point] = screen.story;
    const { player } = game;
    assert.ok(game.isWalkable(point, player.radius), point.id);
    assert.ok(game.lineOfSight(player, point) || movementPath(game, player, point), point.id);
    player.x = point.x;
    player.y = point.y;
    const view = buildWorldScene(game.room);
    view.update(game, 0, [], [], false);
    assert.ok(view.scene.getObjectByName(point.id), point.id);
    assert.ok(view.labels.some(label => label.kind === 'story' && label.text.startsWith('C · ')), point.id);
    assert.equal(game.interact(), true);
    if (game.dialogue.node.note) seen.push(game.dialogue.node.note);
    game.togglePause();
    view.dispose();
    assert.equal(view.resources, 0);
  }
  assert.deepEqual(seen, ['choir', 'loud-age', 'forest-secrets', 'buried-memories', 'sunk-city', 'unfiled', 'filed-away', 'passenger-ledger',
    'mourners', 'last-candle', 'mausoleum', 'ossuary', 'why-kiln']);
});

test('journal records short notes once and survives a reload while older saves get defaults', () => {
  const game = gameAtForge();
  talk(game);
  assert.equal(game.reply(1), true);
  assert.equal(game.reply(1), true);
  assert.equal(game.reply(1), true);
  game.togglePause();
  const saved = game.snapshot();
  assert.deepEqual(saved.journal, ['waking', 'fennick-keeping']);
  const restored = new Game();
  assert.ok(restored.load(JSON.stringify(saved)));
  assert.equal(restored.openJournal(), true);
  assert.deepEqual([...restored.journal].map(id => JOURNAL_NOTES[id].title),
    ['Waking at the Old Cairn', 'What the Choir would not let go']);
  delete saved.journal;
  delete saved.forgeHealthPurchases;
  assert.ok(restored.load(saved));
  assert.equal(restored.journal.size, 0);
  assert.equal(restored.forgeHealthPurchases, 0);
  assert.equal(decodeJourney({ ...saved, forgeHealthPurchases: -1 }, game.world, game.catalog), null);
});

test('Fennick graph choices lead to another authored page or a supported action', () => {
  for (const bosses of [[], ['mother-gumroot'], ['root-surveyor'], ['mother-gumroot', 'root-surveyor']]) {
    const start = storyStart('fennick', new Set(bosses));
    for (const id of [start, 'keeping']) {
      const page = storyPage('fennick', id);
      assert.ok(page.text && page.replies.length > 0 && page.replies.length <= 3);
      for (const reply of page.replies) {
        assert.ok(reply.text);
        if (reply.to) assert.ok(storyPage('fennick', reply.to === 'start' ? start : reply.to));
        else assert.ok(['shop', 'close'].includes(reply.action));
      }
    }
  }
});
