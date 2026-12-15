import test from 'node:test';
import assert from 'node:assert/strict';
import {
  drawHero, drawEnemy, drawFloor, drawWalls, drawProps, drawLighting, drawRoom
} from '../src/art/index.js';
import { BIOME_IDS } from '../src/world/biomes.js';
import { roomLayout } from '../src/world/layouts.js';
import { randomSource } from '../src/engine/math.js';
import { Group } from '#three';
import { sparks } from '../src/world/scene/effects.js';
import { sceneResources } from '../src/world/scene/resources.js';

class MockGradient {
  constructor(name, args) {
    this.name = name;
    this.args = args;
    this.stops = [];
  }

  addColorStop(offset, color) {
    assert.ok(offset >= 0 && offset <= 1);
    assert.equal(typeof color, 'string');
    this.stops.push([offset, color]);
  }
}

function mockContext() {
  const calls = [];
  const stack = [];
  const properties = ['fillStyle', 'strokeStyle', 'globalAlpha', 'globalCompositeOperation',
    'lineWidth', 'lineCap', 'lineJoin', 'font', 'textAlign'];
  const state = {
    calls, fillStyle: '#fff', strokeStyle: '#333', globalAlpha: 0.75,
    globalCompositeOperation: 'source-over', lineWidth: 1, lineCap: 'butt', lineJoin: 'miter',
    font: '10px sans-serif', textAlign: 'start',
    save() {
      stack.push(Object.fromEntries(properties.map(key => [key, this[key]])));
      calls.push(['save']);
    },
    restore() {
      assert.ok(stack.length, 'restore without save');
      Object.assign(this, stack.pop());
      calls.push(['restore']);
    },
    assertBalanced() {
      assert.equal(stack.length, 0);
      assert.equal(this.globalAlpha, 0.75);
      assert.equal(this.globalCompositeOperation, 'source-over');
      assert.equal(this.fillStyle, '#fff');
      assert.equal(this.strokeStyle, '#333');
      assert.equal(this.lineWidth, 1);
      assert.equal(this.lineCap, 'butt');
      assert.equal(this.font, '10px sans-serif');
    }
  };
  for (const name of [
    'beginPath', 'closePath', 'moveTo', 'lineTo', 'quadraticCurveTo', 'bezierCurveTo', 'rect', 'clip',
    'ellipse', 'arc', 'fill', 'stroke', 'fillRect', 'strokeRect', 'translate', 'scale', 'rotate',
    'fillText', 'strokeText', 'createLinearGradient', 'createRadialGradient'
  ]) {
    state[name] = function (...args) {
      assert.ok(args.every(value => typeof value !== 'number' || Number.isFinite(value)), name);
      if (name === 'arc' || name === 'ellipse') assert.ok(args[2] >= 0, name);
      if (name === 'ellipse') assert.ok(args[3] >= 0, name);
      if (name === 'createRadialGradient') assert.ok(args[2] >= 0 && args[5] >= 0);
      assert.ok(this.globalAlpha >= 0 && this.globalAlpha <= 1);
      calls.push([name, ...args, this.fillStyle, this.strokeStyle, this.globalAlpha, this.globalCompositeOperation]);
      if (name.startsWith('create')) return new MockGradient(name, args);
    };
  }
  return state;
}

function trace(draw, ...settings) {
  const ctx = mockContext();
  draw(ctx, ...settings);
  ctx.assertBalanced();
  assert.ok(ctx.calls.some(([operation]) => operation === 'fill' || operation === 'stroke' || operation === 'fillRect'));
  return ctx.calls;
}

test('all hero silhouettes have distinct idle, walk and attack animations', () => {
  const ids = ['rogue', 'priest', 'warlock', 'druid'];
  const idle = ids.map(id => {
    const pose = { x: 24, y: 47, id, radius: 16, angle: -2.4, time: 0.81 };
    const rest = trace(drawHero, pose);
    assert.notDeepEqual(rest, trace(drawHero, { ...pose, time: 1.23 }));
    assert.notDeepEqual(rest, trace(drawHero, { ...pose, moving: true }));
    const swing = trace(drawHero, { ...pose, state: 'attack', attackProgress: 0.45 });
    assert.notDeepEqual(rest, swing);
    assert.notDeepEqual(swing, trace(drawHero, { ...pose, state: 'attack', attackProgress: 0.72 }));
    assert.ok(swing.some(([op, sx, sy]) => op === 'scale' && sx === -1 && sy === 1));
    return JSON.stringify(rest);
  });
  assert.equal(new Set(idle).size, ids.length);
});

test('enemies have distinct silhouettes and readable windup and strike poses', () => {
  const ids = ['bramble-stalker', 'gumroot', 'shellback', 'grave-hound', 'lantern-duelist'];
  const pose = { x: 41, y: 60, time: 0.62, radius: 18 };
  const signatures = ids.map(id => JSON.stringify(trace(drawEnemy, { ...pose, id })));
  assert.equal(new Set(signatures).size, ids.length);
  for (const id of ids) {
    const base = trace(drawEnemy, { ...pose, id });
    assert.notDeepEqual(base, trace(drawEnemy, { ...pose, id, windup: .8, flash: .6 }));
    assert.notDeepEqual(base, trace(drawEnemy, { ...pose, id, striking: true }));
  }
});

test('the six lands paint distinct deterministic layers and optional animated ambience', () => {
  const signatures = BIOME_IDS.map(id => {
    const room = roomLayout({ biome: { id }, index: 0, random: randomSource(91) });
    const options = { ...room, biome: id, time: .38 };
    for (const draw of [drawFloor, drawWalls, drawProps, drawLighting]) trace(draw, options);
    const result = trace(drawRoom, options);
    assert.deepEqual(result, trace(drawRoom, options));
    assert.notDeepEqual(result, trace(drawRoom, { ...options, artSeed: room.artSeed + 1 }));
    assert.notDeepEqual(trace(drawLighting, options), trace(drawLighting, { ...options, time: 1.9 }));
    const ctx = mockContext();
    drawLighting(ctx, { ...options, reduced: true });
    ctx.assertBalanced();
    assert.equal(ctx.calls.length, 0);
    return JSON.stringify(result);
  });
  assert.equal(new Set(signatures).size, BIOME_IDS.length);
});

test('3D combat sparks consume spell and engine emissions, stay capped and expire', () => {
  const kinds = ['arc', 'burst', 'dash', 'hit', 'heal', 'crescent-cut', 'needle-rush', 'sun-lance',
    'vigil', 'cinder-bloom', 'blood-pact', 'root-ring', 'briar-hide', 'hush-bolt', 'bellbreak',
    'starfall', 'suture-shot', 'ashen-wheel', 'root-leap'];
  function run() {
    const art = sceneResources(), parent = new Group();
    const system = sparks(parent, art);
    const geometry = parent.children[0].geometry;
    for (const kind of kinds) system.emit({ kind, x: 38, y: 72, color: '#ffc299' }, 0, false);
    system.emit({ kind: 'burst', x: Infinity, y: 72 }, 0, false);
    system.update(.12);
    assert.equal(geometry.drawRange.count, 220);
    const positions = [...geometry.attributes.position.array];
    assert.ok(positions.every(Number.isFinite));
    system.update(.12);
    assert.deepEqual([...geometry.attributes.position.array], positions);
    system.update(1);
    assert.equal(geometry.drawRange.count, 0);
    art.dispose();
    assert.equal(art.count, 0);
    return positions;
  }
  assert.deepEqual(run(), run());
});
