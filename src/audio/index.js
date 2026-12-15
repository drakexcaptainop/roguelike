import { soundEffects } from './effects.js';
import { musicScores, scheduleScoreStep } from './scores.js';

export const SFX_IDS = Object.freeze(Object.keys(soundEffects));
import { BIOME_IDS } from '../world/biomes.js';
export { BIOME_IDS };
export const BOSS_SCORE_IDS = Object.freeze(['mother-gumroot', 'root-surveyor', 'drowned-vane',
  'bell-tower-matriarch', 'unbound-catalog', 'bell-warden', 'last-kiln']);
const BOSS_SCORE = 'root-surveyor';
const LOOKAHEAD = .12;
const TICK_MS = 35;
const SILENCE = .0001;
const MAX_EFFECT_VOICES = 32;
const clamp = (number) => Math.max(0, Math.min(1, number));

/** Manage synthesized audio. Call unlock() inside a user gesture. */
export function createGameAudio({ context, random = Math.random } = {}) {
  let audio = context;
  let buses;
  let noiseBuffer;
  let unlockPromise;
  let disposed = false;
  let timer;
  let biome = BIOME_IDS[0];
  let boss = false;
  let bossScore = BOSS_SCORE;
  let musicEnabled = false;
  let intensity = 0;
  let track;
  let step = 0;
  let nextStep = 0;
  let muted = false;
  const volumes = { master: .83, sfx: .9, music: .68 };
  const musicVoices = new Set();
  const effectVoices = new Set();

  function setGain(node, gain, timeConstant = .035) {
    const now = audio.currentTime;
    node.gain.cancelScheduledValues(now);
    node.gain.setTargetAtTime(gain, now, timeConstant);
  }

  function layerGains() {
    const level = BOSS_SCORE_IDS.includes(track) ? Math.max(intensity, .8) : intensity;
    return { combat: level, pulse: Math.max(0, (level - .18) / .82) };
  }

  function mixLayers() {
    const levels = layerGains();
    setGain(buses.combat, levels.combat, .12);
    setGain(buses.pulse, levels.pulse, .12);
  }

  function makeGraph() {
    const master = audio.createGain();
    master.gain.value = muted ? 0 : volumes.master ** 2;
    const compressor = audio.createDynamicsCompressor();
    compressor.threshold.value = -12;
    compressor.knee.value = 8;
    compressor.ratio.value = 16;
    compressor.attack.value = .003;
    compressor.release.value = .18;
    master.connect(compressor);
    compressor.connect(audio.destination);
    const sfx = audio.createGain();
    sfx.gain.value = volumes.sfx ** 2;
    sfx.connect(master);
    const music = audio.createGain();
    music.gain.value = volumes.music ** 2;
    music.connect(master);
    const base = audio.createGain();
    base.connect(music);
    const combat = audio.createGain();
    combat.connect(music);
    const pulse = audio.createGain();
    pulse.connect(music);
    const levels = layerGains();
    combat.gain.value = levels.combat;
    pulse.gain.value = levels.pulse;
    buses = { master, sfx, music, base, combat, pulse, compressor };
  }

  function playVoice(bus, source, time, duration, gain, attack, filter) {
    const envelope = audio.createGain();
    const end = time + duration;
    envelope.gain.setValueAtTime(SILENCE, time);
    envelope.gain.linearRampToValueAtTime(gain, time + Math.min(attack, duration / 2));
    envelope.gain.exponentialRampToValueAtTime(SILENCE, end);
    source.connect(filter ?? envelope);
    filter?.connect(envelope);
    envelope.connect(buses[bus]);
    const voices = bus === 'sfx' ? effectVoices : musicVoices;
    voices.add(source);
    source.onended = () => {
      voices.delete(source);
      source.disconnect();
      filter?.disconnect();
      envelope.disconnect();
      source.onended = null;
    };
    source.start(time);
    source.stop(end);
  }

  function tone(bus, time, from, to, duration, gain, wave, attack = .005) {
    const source = audio.createOscillator();
    source.type = wave;
    source.frequency.setValueAtTime(from, time);
    source.frequency.exponentialRampToValueAtTime(to, time + duration);
    playVoice(bus, source, time, duration, gain, attack);
  }

  function noise(bus, time, duration, gain, frequency) {
    if (!noiseBuffer) {
      noiseBuffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * .35), audio.sampleRate);
      const samples = noiseBuffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = random() * 2 - 1;
    }
    const source = audio.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = .7;
    playVoice(bus, source, time, duration, gain, .006, filter);
  }

  function tick() {
    if (audio.state !== 'running') return;
    const now = audio.currentTime;
    if (nextStep < now) {
      nextStep = now + .015;
      step = 0;
    }
    while (nextStep < now + LOOKAHEAD) {
      const desired = boss ? bossScore : biome;
      if (step % 8 === 0 && track !== desired) {
        track = desired;
        step = 0;
        mixLayers();
      }
      const score = musicScores[track];
      scheduleScoreStep(score, step, nextStep, tone, noise);
      nextStep += 30 / score.bpm;
      step++;
    }
  }

  function startMusic() {
    musicEnabled = true;
    if (timer !== undefined || !buses || disposed || audio.state !== 'running') return;
    track = undefined;
    nextStep = audio.currentTime + .015;
    step = 0;
    tick();
    timer = setInterval(tick, TICK_MS);
  }

  function stopMusic() {
    musicEnabled = false;
    clearInterval(timer);
    timer = undefined;
    for (const source of musicVoices) source.stop(audio.currentTime);
    musicVoices.clear();
  }

  async function unlock() {
    if (disposed) return false;
    if (unlockPromise) return unlockPromise;
    const open = async () => {
      try {
        const AudioContext = globalThis.AudioContext ?? globalThis.webkitAudioContext;
        if (!audio && AudioContext) audio = new AudioContext();
        if (!audio || audio.state === 'closed') return false;
        if (audio.state !== 'running') await audio.resume();
        if (disposed || audio.state !== 'running') return false;
        if (!buses) makeGraph();
        if (musicEnabled) startMusic();
        return true;
      } catch {
        return false;
      }
    };
    unlockPromise = open();
    try {
      return await unlockPromise;
    } finally {
      unlockPromise = undefined;
    }
  }

  function playSfx(id, { gain = 1 } = {}) {
    if (disposed || !buses || audio.state !== 'running' || !Object.hasOwn(soundEffects, id)) return false;
    const effect = soundEffects[id];
    const volume = Number.isFinite(gain) ? clamp(gain) : 1;
    const count = effect.tones.length + Number(Boolean(effect.noise));
    if (volume === 0 || effectVoices.size + count > MAX_EFFECT_VOICES) return false;
    const pitch = 1 + (random() * 2 - 1) * (effect.vary ?? 0);
    const now = audio.currentTime + .005;
    for (const [offset, wave, from, to, duration, peak] of effect.tones) {
      tone('sfx', now + offset, from * pitch, to * pitch, duration, Math.max(SILENCE, peak * volume), wave);
    }
    if (effect.noise) {
      const [offset, duration, peak, frequency] = effect.noise;
      noise('sfx', now + offset, duration, Math.max(SILENCE, peak * volume), frequency);
    }
    return true;
  }

  function setScene({ biome: nextBiome, boss: nextBoss, bossId } = {}) {
    if (Object.hasOwn(musicScores, nextBiome) && !BOSS_SCORE_IDS.includes(nextBiome)) biome = nextBiome;
    if (nextBoss !== undefined) {
      boss = Boolean(nextBoss);
      bossScore = BOSS_SCORE_IDS.includes(bossId) ? bossId : BOSS_SCORE;
    }
    startMusic();
  }

  function setIntensity(value) {
    if (!Number.isFinite(value)) return;
    intensity = clamp(value);
    if (buses) mixLayers();
  }

  function setVolume(bus, value) {
    if (!Object.hasOwn(volumes, bus) || !Number.isFinite(value)) return false;
    volumes[bus] = clamp(value);
    if (buses) setGain(buses[bus], bus === 'master' && muted ? 0 : volumes[bus] ** 2);
    return true;
  }

  function setMuted(value) {
    muted = Boolean(value);
    setVolume('master', volumes.master);
  }

  async function dispose() {
    if (disposed) return;
    disposed = true;
    stopMusic();
    for (const source of effectVoices) source.stop(audio.currentTime);
    effectVoices.clear();
    if (buses) for (const node of Object.values(buses)) node.disconnect();
    buses = undefined;
    if (audio && !context && audio.state !== 'closed') await audio.close();
  }

  return { unlock, playSfx, setScene, setIntensity, setVolume, setMuted, stopMusic, dispose };
}
