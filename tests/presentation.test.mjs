import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, STEP } from '../src/engine/game.js';
import { journeySlot, SAVE_KEY } from '../src/engine/journey-save.js';
import { DAMAGE_COLOR } from '../src/engine/damage.js';
import { drawEnemy, rosterArt } from '../src/art/index.js';
import { BOSS_SCORE_IDS } from '../src/audio/index.js';
import { musicScores, scheduleScoreStep } from '../src/audio/scores.js';
import { createAudio } from '../src/presentation/audio.js';
import { createMeta } from '../src/presentation/meta.js';
import { createUI } from '../src/presentation/ui.js';
import { buildWorldScene } from '../src/world/scene/view.js';
import { effectFootprint } from '../src/world/scene/effects.js';
import { arenaCamera, hudViewport } from '../src/world/scene/camera.js';
import { model } from '../src/world/scene/actors.js';
import { sceneResources } from '../src/world/scene/resources.js';
import { Group } from '#three';
import { bossGame } from '../test-support/rooms.js';

function drawingContext() {
  const log = [];
  const gradient = { addColorStop(...args) { log.push(['stop', ...args]); } };
  return new Proxy({ globalAlpha: 1, log }, {
    get(target, key) {
      return target[key] ?? ((...args) => {
        log.push([key, ...args.map(arg => typeof arg === 'object' ? 'object' : arg)]);
        if (String(key).startsWith('create')) return gradient;
      });
    },
    set(target, key, value) {
      log.push([key, typeof value === 'object' ? 'object' : value]);
      target[key] = value;
      return true;
    }
  });
}

function fakeDocument() {
  const doc = {
    defaultView: { matchMedia: () => ({ matches: false }) },
    documentElement: { clientWidth: 1024, clientHeight: 600 },
    nodesById: new Map(),
    getElementById(id) { return this.nodesById.get(id); },
    addEventListener() {},
    createElementNS(_namespace, tag) { return this.createElement(tag); },
    createTextNode(text) { return { textContent: text }; },
    createElement(tag) {
      const classes = new Set();
      const events = {};
      const ctx = tag === 'canvas' ? drawingContext() : undefined;
      return {
        tag, events, classList: { add: (name) => classes.add(name) }, dataset: {}, attributes: {},
        style: { setProperty() {} }, children: [], ownerDocument: doc,
        textContent: '', hidden: false, open: false, isConnected: true,
        getBoundingClientRect: () => ({ x: 20, y: 450, top: 450, bottom: 485, width: 260, height: 130 }),
        removeAttribute(key) { delete this.attributes[key]; },
        append(...nodes) {
          this.children.push(...nodes);
          for (const node of nodes) if (node && typeof node === 'object') node.parentElement = this;
        },
        replaceChildren(...nodes) { this.children = nodes; },
        after(node) { this.next = node; },
        addEventListener(type, handler) { events[type] = handler; },
        setAttribute(key, value) { this.attributes[key] = value; },
        toggleAttribute(key, active) { this.attributes[key] = active; },
        querySelector(selector) {
          if (selector === 'summary') return this.children.find(node => node.tag === 'summary');
          return find(this, node => node.tag === 'button' && !node.disabled);
        },
        getContext() { return ctx; },
        focus() { doc.focused = this; }
      };
    }
  };
  return doc;
}

function find(node, predicate) {
  if (predicate(node)) return node;
  for (const child of node.children ?? []) {
    const hit = find(child, predicate);
    if (hit) return hit;
  }
  return undefined;
}

function click(root, label) {
  const node = find(root, item => item.tag === 'button' && item.textContent === label);
  assert.ok(node, label);
  node.events.click();
}

test('the catalog bestiary and bosses reach distinct roster drawings (21 old, more with stage 7)', () => {
  const game = new Game();
  const ids = [...game.catalog.enemies.list, ...game.catalog.bosses.list]
    .map(entry => entry.id).filter(id => id !== 'folio-anchor' && Object.hasOwn(rosterArt, id));
  assert.ok(ids.length >= 21);
  const silhouettes = ids.map(id => {
    const ctx = drawingContext();
    drawEnemy(ctx, { id, x: 100, y: 90, time: 1.25, stage: 2, windup: .5, flash: 1 });
    assert.ok(ctx.log.some(([op]) => op === 'fill'), id);
    assert.ok(ctx.log.flat().filter(Number.isNaN).length === 0, id);
    return JSON.stringify(ctx.log);
  });
  assert.equal(new Set(silhouettes).size, ids.length);
});

test('telegraphs preserve their safe annulus interior and the full width of a lane', () => {
  const annulus = effectFootprint({ shape: 'circle', radius: 75, innerRadius: 24 });
  assert.ok(annulus.getPoints().every(point => Math.abs(point.length() - 75) < 1e-5));
  assert.ok(annulus.holes[0].getPoints().every(point => Math.abs(point.length() - 24) < 1e-5));
  const lane = effectFootprint({ shape: 'line', length: 200, width: 24 }).getPoints();
  assert.deepEqual([Math.min(...lane.map(point => point.y)), Math.max(...lane.map(point => point.y))], [-12, 12]);
  assert.equal(Math.max(...lane.map(point => point.x)), 200);
});

test('the scene consumes live zones, summons, warnings, projectiles, statuses and combat words', () => {
  const game = new Game();
  game.start('rogue', 42);
  game.enterRoom('M1');
  game.time = game.room.arrivalUntil;
  const { player } = game;
  const enemy = game.room.enemies[0];
  const view = buildWorldScene(game.room);
  game.zone(player, player, { radius: 48, duration: 2, interval: 8, color: '#aecf80' });
  game.summon(player, { id: 'root-test', name: 'Root Test', hp: 20, damage: 3, type: 'PURE',
    speed: 80, range: 100, cooldown: 1, duration: 3, kind: 'root', color: '#66ffaa' });
  game.telegraph(enemy, { shape: 'line', x: 140, y: 300, width: 40, length: 230, delay: 1, color: '#ffaabb' });
  game.fire(player, 0, { speed: 400, range: 100, type: 'MAGICAL', damage: 3, color: '#eeaaff' });
  const words = [];
  game.on('damage', ({ target, amount, type }) => {
    words.push({ x: target.x, y: target.y, label: amount, color: DAMAGE_COLOR[type], born: 0 });
  });
  game.damage(player, enemy, 12, 'PURE');
  game.damage(enemy, player, 5, 'PHYSICAL');
  game.applyStatus(player, 'shield', 2, { power: 9 });
  view.update(game, STEP, words, [], false);
  const colors = new Set();
  view.scene.traverse(object => {
    if (object.material?.color) colors.add('#' + object.material.color.getHexString());
  });
  for (const color of ['#aecf80', '#66ffaa', '#ffaabb', '#eeaaff', '#b9ddff']) assert.ok(colors.has(color), color);
  assert.ok(view.labels.some(item => item.text === 12 && item.color === DAMAGE_COLOR.PURE));
  assert.ok(view.labels.some(item => item.kind === 'word' && item.color === DAMAGE_COLOR.PHYSICAL));
  assert.ok(view.labels.some(item => item.kind === 'status' && item.icons.some(icon => icon.id === 'shield')));
  view.dispose();
});

test('ortho camera fits the full arena and ground rays invert projection at different sizes', () => {
  const view = arenaCamera();
  for (const [width, height] of [[960, 540], [360, 202.5], [1000, 700], [820, 370]]) {
    view.resize(width, height);
    view.place(3, -2);
    for (const [x, y] of [[0, 0], [960, 540], [79, 105], [437, 398]]) {
      const projected = view.project(x, y, 0);
      assert.ok(projected.x >= -1 && projected.x <= 101 && projected.y >= -1 && projected.y <= 101);
      const aim = view.aim(24 + projected.x * width / 100, 77 + projected.y * height / 100,
        { left: 24, top: 77, width, height });
      assert.ok(Math.hypot(aim.x - x, aim.y - y) < 1e-7);
    }
  }
});

test('the arena, doorway and actor headroom fit above the HUD at all requested resolutions', () => {
  const view = arenaCamera();
  for (const [width, height] of [[1024, 600], [1280, 720], [1440, 900], [1920, 1080]]) {
    const insets = hudViewport(width, height);
    assert.ok(insets.hudHeight <= height * .18);
    const innerWidth = Math.max(82, Math.min(115, height * .11)) +
      Math.max(120, Math.min(168, width * .13)) + 6 * Math.max(42, Math.min(73, height * .0865)) +
      5 * 4 + 12 + 152 + 3 * 4;
    const innerHeight = Math.max(42, Math.min(73, height * .0865)) +
      Math.max(18, Math.min(27, height * .025)) + 16;
    assert.ok(innerWidth <= width - 20, width + ' bar width');
    assert.ok(innerHeight < insets.hudHeight, height + ' bar height');
    view.resize(width, height, insets);
    for (const [dx, dy] of [[0, 0], [-5, 4], [5, -4]]) {
      view.place(dx, dy);
      for (const [x, y, z] of [[0, 0, 105], [960, 0, 105], [0, 540, 0], [960, 540, 0], [480, 270, 0]]) {
        const projected = view.project(x, y, z);
        assert.ok(projected.x / 100 * width >= insets.side && projected.x / 100 * width <= width - insets.side);
        assert.ok(projected.y / 100 * height >= insets.top && projected.y / 100 * height <= height - insets.bottom);
        if (z === 0) {
          const aim = view.aim(projected.x * width / 100, projected.y * height / 100,
            { left: 0, top: 0, width, height });
          assert.ok(Math.hypot(aim.x - x, aim.y - y) < 1e-8);
        }
      }
    }
  }
});

test('all world scenes build with bounded resources and release them on repeated screen changes', () => {
  const game = new Game();
  game.start('rogue', 42);
  const totals = new Map();
  for (let cycle = 0; cycle < 4; cycle++) {
    for (const id of Object.keys(game.world)) {
      game.enterRoom(id);
      const view = buildWorldScene(game.room);
      view.emit({ kind: 'burst', x: 210, y: 230 }, 0, false);
      view.update(game, .2, [], [], false);
      view.scene.updateMatrixWorld(true);
      view.scene.traverse(node => assert.ok(node.matrixWorld.elements.every(Number.isFinite)));
      const signature = id + ':' + game.campaign.points().map(point => point.id).join(',');
      if (totals.has(signature)) assert.equal(view.resources, totals.get(signature), id);
      totals.set(signature, view.resources);
      view.dispose();
      assert.equal(view.resources, 0, id);
      assert.equal(view.scene.children.length, 0, id);
    }
  }
});

test('every registered actor and the smith have distinct model geometry and finite poses', () => {
  const game = new Game();
  const art = sceneResources(), parent = new Group();
  const definitions = [...game.catalog.classes.list, ...game.catalog.enemies.list,
    ...game.catalog.bosses.list, { id: 'fennick', color: '#c1835b' }];
  const silhouettes = new Set();
  for (const definition of definitions) {
    const actor = { definition, x: 100, y: 100, radius: definition.radius ?? 16, aim: 1.2,
      hp: 100, maxHp: 100, windup: .21, hitFlash: .1, ai: { staggerUntil: 4 }, statuses: new Map() };
    const view = model(parent, art, actor);
    const initial = [];
    view.root.traverse(node => {
      if (node.isMesh) initial.push([node.geometry.type, ...node.position.toArray(), ...node.scale.toArray(), node.material.color.getHex()]);
    });
    assert.ok(initial.length > 4, definition.id);
    silhouettes.add(JSON.stringify(initial));
    for (const dying of [0, .5, 1]) {
      view.update(.47, 1, dying, false);
      view.root.updateMatrixWorld(true);
      view.root.traverse(node => assert.ok(node.matrixWorld.elements.every(Number.isFinite), definition.id));
    }
  }
  assert.equal(silhouettes.size, definitions.length);
  art.dispose();
});

test('title, loot, pause, map, rest and death share the live journey and persistent record', t => {
  const doc = fakeDocument();
  const oldDocument = globalThis.document;
  globalThis.document = doc;
  t.after(() => { globalThis.document = oldDocument; });
  const [arena, overlay, hud, location, notice] = ['canvas', 'section', 'section', 'div', 'p'].map(tag => doc.createElement(tag));
  const game = new Game();
  const saved = new Map();
  const storage = { getItem: key => saved.get(key), setItem: (key, value) => saved.set(key, value) };
  const meta = createMeta(storage);
  const slot = journeySlot(storage);
  game.on('save', ({ snapshot }) => slot.write(snapshot));
  const ui = createUI(game, { arena, overlay, hud, location, notice, meta, slot, wake() {} });
  assert.equal(overlay.dataset.screen, 'title');
  assert.equal(find(overlay, node => node.textContent === 'Continue').disabled, true);
  click(overlay, 'New journey');
  assert.equal(overlay.dataset.screen, 'classes');
  const hero = find(overlay, node => node.dataset?.abilityId === 'rogue');
  hero.events.click();
  assert.equal(game.player.definition.id, 'rogue');
  assert.equal(overlay.hidden, true);

  game.togglePause();
  assert.equal(overlay.dataset.screen, 'paused');
  click(overlay, 'Resume');
  game.interact();
  assert.equal(overlay.dataset.screen, 'rest');
  click(overlay, 'Travel map');
  assert.equal(overlay.dataset.screen, 'map');
  assert.ok(find(overlay, node => node.dataset?.node === 'T3'));
  click(overlay, 'Underground');
  assert.ok(find(overlay, node => node.className === 'map-empty'));
  click(overlay, 'Close map');
  assert.equal(overlay.dataset.screen, 'rest');
  click(overlay, 'Leave Waycairn');
  const [ability] = game.player.slots;
  game.pendingDrop = { kind: 'ability', id: ability.id };
  game.drops.push(game.pendingDrop);
  game.setMode('loot');
  assert.equal(overlay.dataset.screen, 'loot');
  assert.equal(find(overlay, node => node.dataset?.abilityId === ability.id).dataset.frame, 'iron');
  click(overlay, 'Q · Upgrade to level 2');
  assert.equal(game.player.slots[0].level, 2);

  game.enterRoom('M9');
  game.player.relics.add('open-index');
  ui.draw();
  assert.equal(arena.next.hidden, false);
  assert.match(find(arena.next, node => node.className === 'boss-name').textContent, /Gumroot/);
  assert.ok(find(hud, node => node.className === 'hud-a11y' && node.textContent === 'Open Index'));

  for (const enemy of game.room.enemies) game.damage(game.player, enemy, 10000, 'PURE');
  game.step(STEP);
  assert.equal(game.mode, 'playing');
  assert.equal(meta.record.journeys, 1);
  assert.equal(meta.record.gumrootWins, 1);
  assert.equal(createMeta(storage).record.unlocked.includes('kiln'), true);
  game.togglePause();
  click(overlay, 'Return to title');
  click(overlay, 'Cairn records');
  assert.equal(overlay.dataset.screen, 'records');
  const tile = find(overlay, node => node.className === 'frame-option' && node.dataset.frame === 'kiln');
  click(tile, 'Equip frame');
  assert.equal(createMeta(storage).record.frame, 'kiln');

  click(overlay, 'Back to title');
  const original = saved.get(SAVE_KEY);
  click(overlay, 'New journey');
  assert.equal(overlay.dataset.screen, 'confirm');
  click(overlay, 'Keep journey');
  assert.equal(saved.get(SAVE_KEY), original);
  click(overlay, 'Continue');
  assert.equal(game.room.screen.id, 'T3');
  assert.ok(game.deadBosses.has('mother-gumroot'));
  game.togglePause();
  click(overlay, 'Return to title');
  click(overlay, 'New journey');
  click(overlay, 'Replace journey');
  find(overlay, node => node.dataset?.abilityId === 'priest').events.click();
  game.damage(null, game.player, 10000, 'PURE');
  assert.equal(overlay.dataset.screen, 'dead');
  click(overlay, 'Return to Old Cairn');
  assert.equal(game.mode, 'playing');
  assert.equal(meta.record.journeys, 2);
  assert.equal(meta.record.gumrootWins, 1);
});

test('equipment comparison identifies both weapons, warns of infusion loss, and updates the accessible HUD slot', t => {
  const doc = fakeDocument();
  const previous = globalThis.document;
  globalThis.document = doc;
  t.after(() => { globalThis.document = previous; });
  const [arena, overlay, hud, location, notice] = ['canvas', 'section', 'section', 'div', 'p'].map(tag => doc.createElement(tag));
  const game = new Game();
  game.start('rogue', 294);
  Object.assign(game.player, { x: 594, y: 263 });
  game.player.infusion = 'frost';
  const glow = { enabled: true, get() { return this.enabled; }, set(value) { this.enabled = value; } };
  const ui = createUI(game, { arena, overlay, hud, location, notice, meta: createMeta(), combatGlow: glow, wake() {} });
  ui.draw();
  assert.ok(find(hud, node => node.className === 'hud-weapon'));
  game.addDrop({ kind: 'weapon', id: 'bow', quality: 'masterwork' }, game.player);
  assert.ok(game.interact());
  assert.equal(overlay.dataset.screen, 'equipment');
  for (const text of ['Equipped', 'On the ground', 'Twin Knives', 'Bow', 'Swapping destroys the Frost infusion.']) {
    assert.ok(find(overlay, node => node.textContent === text), text);
  }
  click(overlay, 'Leave');
  assert.equal(game.player.infusion, 'frost');
  assert.ok(game.interact());
  click(overlay, 'Take weapon');
  ui.draw();
  assert.equal(game.player.weapon.id, 'bow');
  assert.equal(game.player.infusion, null);
  game.togglePause();
  click(overlay, 'Combat glow on');
  assert.equal(glow.enabled, false);
  assert.ok(find(overlay, node => node.textContent === 'Combat glow off'));
});

test('HUD focus opens the rank tooltip and the card, satchel and HUD use the same non-casting sigil', async t => {
  const doc = fakeDocument();
  const previous = globalThis.document;
  globalThis.document = doc;
  t.after(() => { globalThis.document = previous; });
  const root = doc.createElement('main');
  const [arena, overlay, hud, location, notice] = ['canvas', 'section', 'section', 'div', 'p'].map(tag => doc.createElement(tag));
  root.append(arena, overlay, hud, location, notice);
  const game = new Game();
  const ui = createUI(game, { arena, overlay, hud, location, notice, meta: createMeta(), wake() {} });
  game.start('rogue', 19);
  ui.draw();
  const hudSlot = find(hud, node => node.dataset.key === 'Q');
  const path = find(hudSlot, node => node.tag === 'path').attributes.d;
  assert.equal(hudSlot.events.click, undefined);
  assert.equal(hudSlot.events.pointerdown, undefined);
  const tooltip = find(root, node => node.id === 'hud-tooltip');
  hudSlot.events.focus();
  assert.equal(tooltip.hidden, true);
  await new Promise(resolve => setTimeout(resolve, 135));
  assert.equal(tooltip.hidden, false);
  assert.equal(hudSlot.attributes['aria-describedby'], 'hud-tooltip');
  assert.ok(find(tooltip, node => node.textContent === 'Damage · 41'));
  assert.equal(game.player.slots[0].remaining, 0);
  hudSlot.events.blur();
  assert.equal(tooltip.hidden, true);

  game.pendingDrop = { kind: 'ability', id: 'crescent-cut' };
  game.drops.push(game.pendingDrop);
  game.setMode('loot');
  const card = find(overlay, node => node.dataset.abilityId === 'crescent-cut');
  assert.equal(find(card, node => node.tag === 'path').attributes.d, path);
  game.resolveDrop();
  assert.ok(game.rest());
  const satchel = find(overlay, node => node.className === 'satchel-icon' &&
    node.attributes['aria-label'].startsWith('Crescent Cut'));
  assert.equal(find(satchel, node => node.tag === 'path').attributes.d, path);
});

test('dialogue, forge and journal render inside the HUD and a sale updates the live ability tooltip', async t => {
  const doc = fakeDocument();
  const previous = globalThis.document;
  globalThis.document = doc;
  t.after(() => { globalThis.document = previous; });
  const root = doc.createElement('main');
  const [arena, overlay, hud, location, notice, journalButton] =
    ['canvas', 'section', 'section', 'div', 'p', 'button'].map(tag => doc.createElement(tag));
  root.append(arena, overlay, hud, location, notice, journalButton);
  const game = new Game();
  const ui = createUI(game, { arena, overlay, hud, location, notice, journalButton, meta: createMeta(), wake() {} });
  assert.equal(journalButton.hidden, true);
  game.start('rogue', 619);
  game.enterRoom('T2', 'south');
  game.echoes = 100;
  Object.assign(game.player, game.room.screen.story[0]);
  ui.draw();
  assert.match(notice.textContent, /C · Talk to Fennick/);
  assert.ok(game.interact());
  assert.equal(overlay.dataset.screen, 'dialogue');
  const replies = find(overlay, node => node.className === 'story-replies').children;
  assert.equal(replies.length, 3);
  replies[1].events.click();
  journalButton.events.click();
  assert.equal(overlay.dataset.screen, 'journal');
  assert.ok(find(overlay, node => node.textContent === 'What the Choir would not let go'));
  journalButton.events.click();
  find(overlay, node => node.className === 'story-replies').children[0].events.click();
  assert.equal(overlay.dataset.screen, 'shop');
  find(overlay, node => node.dataset.offer === 'crescent-cut').events.click();
  assert.ok(find(overlay, node => node.textContent === 'Crescent Cut reached level 2.'));
  assert.equal(game.player.slots[0].level, 2);
  game.togglePause();
  game.togglePause();
  ui.draw();
  find(hud, node => node.dataset.key === 'Q').events.focus();
  await new Promise(resolve => setTimeout(resolve, 132));
  const tip = find(root, node => node.id === 'hud-tooltip');
  assert.ok(find(tip, node => /Q · Common · Level 2/.test(node.textContent)));
  assert.ok(find(tip, node => node.textContent === 'Damage · 55'));
});

test('Bram’s shop renders rotating offers, purchases once, and the map names met NPC locations', t => {
  const doc = fakeDocument();
  const previous = globalThis.document;
  globalThis.document = doc;
  t.after(() => { globalThis.document = previous; });
  const root = doc.createElement('main');
  const [arena, overlay, hud, location, notice, mapButton] =
    ['canvas', 'section', 'section', 'div', 'p', 'button'].map(tag => doc.createElement(tag));
  root.append(arena, overlay, hud, location, notice, mapButton);
  const game = new Game();
  createUI(game, { arena, overlay, hud, location, notice, mapButton, meta: createMeta(), wake() {} });
  game.start('rogue', 42);
  game.echoes = 150;
  game.enterRoom('T1');
  const spot = game.campaign.points().find(point => point.id === 'bram');
  Object.assign(game.player, { x: spot.x, y: spot.y });
  assert.ok(game.interact());
  assert.equal(overlay.dataset.screen, 'dialogue');
  find(overlay, item => item.className === 'story-replies').children[0].events.click();
  assert.equal(overlay.dataset.screen, 'market');
  const item = find(overlay, node => node.className === 'forge-offer market-offer');
  find(item, node => node.tag === 'button').events.click();
  assert.equal(game.campaign.data.bram.bought.length, 1);
  const purchased = find(overlay, node => node.className === 'forge-offer market-offer');
  assert.equal(find(purchased, node => node.tag === 'button').disabled, true);
  game.togglePause();
  game.togglePause();
  mapButton.events.click();
  assert.equal(overlay.dataset.screen, 'map');
  assert.ok(find(overlay, node => node.textContent === 'Last seen · Bram in Lantern Square'));
});

test('audio follows the surface, Rootways and the current boss and restores persisted volume and mute', async () => {
  const game = bossGame('moon-cathedral', 'last-kiln');
  const doc = fakeDocument();
  const toggle = doc.createElement('button');
  const musicInput = doc.createElement('input');
  doc.nodesById.set('volume-music', musicInput);
  const calls = [];
  const mixer = Object.fromEntries(['unlock', 'setMuted', 'setVolume', 'setScene', 'setIntensity', 'playSfx', 'stopMusic']
    .map(method => [method, (...args) => { calls.push([method, ...args]); return method === 'unlock' ? Promise.resolve(true) : true; }]));
  let settings = JSON.stringify({ muted: true, music: .3 });
  const storage = { getItem: () => settings, setItem: (_, value) => { settings = value; } };
  const audio = createAudio(game, toggle, { mixer, storage });
  assert.equal(toggle.attributes['aria-pressed'], 'true');
  assert.equal(musicInput.value, '30');
  toggle.events.click();
  await audio.wake();
  assert.equal(JSON.parse(settings).muted, false);
  musicInput.valueAsNumber = 48;
  musicInput.events.input();
  assert.equal(JSON.parse(settings).music, .48);

  game.start('rogue', 42);
  assert.ok(calls.some(([method, scene]) => method === 'setScene' && scene.biome === 'lanternrest' && !scene.boss));
  game.rest();
  assert.ok(calls.some(([method, cue]) => method === 'playSfx' && cue === 'rest'));
  game.togglePause();
  game.enterRoom('M1');
  assert.ok(calls.some(([method, scene]) => method === 'setScene' && scene.biome === 'marmalade-meadows' && !scene.boss));
  game.enterRoom('R1');
  assert.ok(calls.some(([method, scene]) => method === 'setScene' && scene.biome === 'rootways' && !scene.boss));
  const caveNotes = [], forestNotes = [];
  scheduleScoreStep(musicScores.rootways, 0, 0, (...note) => caveNotes.push(note), () => {});
  scheduleScoreStep(musicScores.whisperwood, 0, 0, (...note) => forestNotes.push(note), () => {});
  assert.notDeepEqual(caveNotes, forestNotes);
  game.enterRoom('fixture-boss');
  assert.ok(calls.some(([method, scene]) => method === 'setScene' && scene.bossId === 'last-kiln' && scene.boss));
  assert.ok(calls.some(([method, cue]) => method === 'playSfx' && cue === 'boss-enter'));

  const riffs = BOSS_SCORE_IDS.map(id => {
    const notes = [];
    for (let step = 0; step < 8; step++) scheduleScoreStep(musicScores[id], step, step, (...note) => notes.push(note), () => {});
    return JSON.stringify(notes);
  });
  assert.equal(new Set(riffs).size, 7);
});

test('the module entry linked from index.html initializes the title and schedules the game loop', async t => {
  const { readFile } = await import('node:fs/promises');
  const page = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const script = page.match(/<script type="module" src="([^"]+)"><\/script>/);
  assert.ok(script);
  const doc = fakeDocument();
  for (const [id, tag] of Object.entries({
    arena: 'canvas', overlay: 'section', hud: 'section', 'run-location': 'div', notice: 'p', 'sound-toggle': 'button'
  })) doc.nodesById.set(id, doc.createElement(tag));
  doc.createElement('div').append(doc.getElementById('arena'));
  let frame;
  const originals = { document: globalThis.document, window: globalThis.window, requestAnimationFrame: globalThis.requestAnimationFrame };
  Object.assign(globalThis, { document: doc, window: { addEventListener() {} }, requestAnimationFrame: callback => { frame = callback; } });
  t.after(() => {
    for (const [key, value] of Object.entries(originals)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  });
  await import(new URL('..' + script[1], import.meta.url));
  assert.equal(doc.getElementById('overlay').dataset.screen, 'title');
  assert.equal(typeof frame, 'function');
  frame(performance.now());
  const error = find(doc.getElementById('arena').parentElement, node => node.className === 'world-error');
  assert.match(error.textContent, /WebGL 2/);
});

test('all static browser modules resolve through the import map to local JavaScript', async () => {
  const { readFile } = await import('node:fs/promises');
  const root = new URL('../', import.meta.url);
  const page = await readFile(new URL('index.html', root), 'utf8');
  const imports = JSON.parse(page.match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports;
  const entry = page.match(/<script type="module" src="([^"]+)"/)[1];
  const seen = new Set();
  function local(path) {
    return new URL('.' + path, root);
  }
  async function visit(url) {
    if (seen.has(url.href)) return;
    assert.ok(url.href.startsWith(root.href), url.href);
    seen.add(url.href);
    const source = await readFile(url, 'utf8');
    const staticImports = /^\s*(?:import|export)\s+(?:[^;'"]+?\s+from\s+)?['"]([^'"]+)['"]/gm;
    for (const [, path] of source.matchAll(staticImports)) {
      const next = path.startsWith('.') ? new URL(path, url) : local(imports[path] ?? path);
      assert.ok(path.startsWith('.') || path.startsWith('/') || Object.hasOwn(imports, path), path);
      await visit(next);
    }
  }
  await visit(local(entry));
  assert.ok(seen.has(local('/vendor/three/three.module.js').href));
  assert.ok(seen.has(local('/vendor/three/three.core.js').href));
  assert.ok(seen.has(local('/src/world/scene/atmosphere.js').href));
});
