import test from 'node:test';
import assert from 'node:assert/strict';
import { BIOME_IDS, SFX_IDS, createGameAudio } from '../src/audio/index.js';
import { renderAbilityCard } from '../src/cards/index.js';

function audioParam() {
  const targets = [];
  return {
    value: 0, targets,
    setValueAtTime(value) { this.value = value; },
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
    cancelScheduledValues() {},
    setTargetAtTime(value) { targets.push(value); }
  };
}

function audioNode(props = {}) {
  return {
    ...props,
    connect(target) { this.target = target; },
    disconnect() { this.disconnected = true; }
  };
}

class FakeAudioContext {
  state = 'suspended';
  currentTime = 0;
  sampleRate = 1000;
  destination = {};
  gains = [];
  sources = [];
  compressors = [];

  async resume() { this.state = 'running'; }
  async close() { this.state = 'closed'; }

  createGain() {
    const node = audioNode({ gain: audioParam() });
    this.gains.push(node);
    return node;
  }

  createDynamicsCompressor() {
    const node = audioNode({
      threshold: audioParam(), knee: audioParam(), ratio: audioParam(),
      attack: audioParam(), release: audioParam()
    });
    this.compressors.push(node);
    return node;
  }

  source(props = {}) {
    const node = audioNode({
      ...props,
      start(time) { this.started = time; },
      stop(time) { this.stopped = time; }
    });
    this.sources.push(node);
    return node;
  }

  createOscillator() { return this.source({ frequency: audioParam() }); }
  createBufferSource() { return this.source(); }
  createBiquadFilter() { return audioNode({ frequency: audioParam(), Q: audioParam() }); }
  createBuffer(channels, length) {
    const samples = new Float32Array(length);
    return { getChannelData: () => samples };
  }
}

function advanceAudio(context, timers, frames) {
  for (let frame = 0; frame < frames; frame++) {
    context.currentTime += .035;
    timers.tick(35);
    for (const source of context.sources) {
      if (source.stopped <= context.currentTime) source.onended?.();
    }
  }
}

test('imports and creates an audio controller in Node without browser globals', async () => {
  const audio = createGameAudio();
  audio.setScene({ biome: BIOME_IDS[1] });
  assert.equal(audio.playSfx('drop'), false);
  assert.equal(await audio.unlock(), false);
  await audio.dispose();
  assert.equal(await audio.unlock(), false);
});

test('synthesizes each cue through the mixer and preserves volume while muted', async () => {
  const context = new FakeAudioContext();
  const audio = createGameAudio({ context, random: () => .5 });
  audio.setVolume('music', .5);
  audio.setMuted(true);
  assert.deepEqual(await Promise.all([audio.unlock(), audio.unlock()]), [true, true]);
  const [master, effects, music] = context.gains;
  assert.equal(master.target, context.compressors[0]);
  assert.equal(music.gain.value, .25);
  assert.equal(master.gain.value, 0);
  audio.setVolume('master', .5);
  assert.equal(master.gain.targets.at(-1), 0);
  audio.setMuted(false);
  assert.equal(master.gain.targets.at(-1), .25);

  for (const id of SFX_IDS) {
    const before = context.sources.length;
    assert.equal(audio.playSfx(id), true, id);
    const sources = context.sources.slice(before);
    assert.ok(sources.length > 0, id);
    for (const source of sources) {
      const envelope = source.target.gain ? source.target : source.target.target;
      assert.equal(envelope.target, effects);
      assert.ok(source.stopped > source.started);
      source.onended();
      assert.equal(envelope.disconnected, true);
    }
  }
  assert.equal(audio.playSfx('constructor'), false);
  assert.equal(audio.playSfx('drop', { gain: 0 }), false);
  for (let index = 0; index < 16; index++) assert.equal(audio.playSfx('hit-physical'), true);
  assert.equal(audio.playSfx('hit-physical'), false);
  await audio.dispose();
  assert.equal(context.state, 'running');
  assert.equal(master.disconnected, true);
  assert.equal(audio.playSfx('drop'), false);
});

test('schedules all biome scores, mixes combat layers, and swaps to the boss score on a bar', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const context = new FakeAudioContext();
  const audio = createGameAudio({ context, random: () => .5 });
  t.after(() => audio.dispose());
  await audio.unlock();
  const [, , , , combat, pulse] = context.gains;
  const firstBass = [];
  for (const biome of BIOME_IDS) {
    const index = context.sources.length;
    audio.setScene({ biome, boss: false });
    firstBass.push(context.sources[index].frequency.value);
    audio.stopMusic();
  }
  assert.equal(new Set(firstBass).size, BIOME_IDS.length);

  audio.setScene({ biome: BIOME_IDS[0], boss: false });
  audio.setIntensity(.6);
  assert.equal(combat.gain.targets.at(-1), .6);
  assert.ok(pulse.gain.targets.at(-1) > 0);
  audio.setIntensity(0);
  audio.setScene({ boss: true });
  advanceAudio(context, t.mock.timers, 40);
  assert.equal(combat.gain.targets.at(-1), 0);
  advanceAudio(context, t.mock.timers, 48);
  assert.equal(combat.gain.targets.at(-1), .8);
  audio.setScene({ boss: false });
  advanceAudio(context, t.mock.timers, 53);
  assert.equal(combat.gain.targets.at(-1), 0);

  audio.stopMusic();
  const scheduled = context.sources.length;
  advanceAudio(context, t.mock.timers, 50);
  assert.equal(context.sources.length, scheduled);
});

function fakeDocument() {
  return {
    createElement(tag) {
      const classes = new Set();
      const vars = new Map();
      const events = {};
      return {
        tag, classes, vars, events, attributes: {}, dataset: {}, children: [],
        classList: { add: (name) => classes.add(name) },
        style: { setProperty: (key, value) => vars.set(key, value), removeProperty: (key) => vars.delete(key) },
        append(...nodes) { this.children.push(...nodes); },
        setAttribute(name, value) { this.attributes[name] = value; },
        addEventListener(name, callback) { events[name] = callback; },
        getBoundingClientRect() { return { left: 0, top: 0, width: 100, height: 200 }; }
      };
    }
  };
}

test('creates accessible actionable cards with labels, gems, tilt and drop reveal', () => {
  const ability = {
    id: 'thorn', name: 'Glass Thorn', rarity: 'EPIC', type: 'PURE',
    cooldown: 5.8, icon: '✵', description: '<em>Damage through armor.</em>'
  };
  let selected;
  const card = renderAbilityCard(ability, {
    document: fakeDocument(), reveal: true, level: 2, onSelect: (value) => { selected = value; }
  });
  assert.equal(card.tag, 'button');
  assert.equal(card.type, 'button');
  assert.deepEqual(card.dataset, { abilityId: 'thorn', rarity: 'epic', damageType: 'pure' });
  assert.ok(card.classes.has('ability-card--revealed'));
  const [art, gem, details] = card.children[0].children;
  assert.equal(art.attributes['aria-hidden'], 'true');
  assert.deepEqual(gem.children.map((node) => node.textContent), ['Cooldown ', '5.8s']);
  assert.equal(details.children[0].textContent, 'Epic');
  assert.deepEqual(details.children[2].children.map((node) => node.textContent), ['Pure', 'Level 2']);
  assert.equal(details.children[3].textContent, ability.description);
  card.events.click();
  assert.equal(selected, ability);
  card.events.pointermove({ pointerType: 'touch' });
  assert.equal(card.vars.size, 0);
  card.events.pointermove({ pointerType: 'mouse', clientX: 100, clientY: 0 });
  assert.equal(card.vars.get('--ability-tilt-y'), '8deg');
  card.events.pointerleave();
  assert.equal(card.vars.size, 0);
});

test('supports static utility cards and display defaults', () => {
  const card = renderAbilityCard({ name: 'Ward', type: null, rarity: 'constructor' }, {
    document: fakeDocument(), tilt: false
  });
  assert.equal(card.tag, 'article');
  assert.equal(card.dataset.damageType, 'utility');
  assert.equal(card.dataset.rarity, 'common');
  assert.equal(card.children[0].children[1].title, 'Cooldown unavailable');
  assert.equal(card.classes.size, 0);
  assert.deepEqual(card.events, {});
});
