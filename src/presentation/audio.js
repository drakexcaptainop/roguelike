import { createGameAudio, SFX_IDS } from '../audio/index.js';
import { enemyCue } from './enemy-cues.js';

const SETTINGS_KEY = 'hollow-cairn-audio-v1';
const defaults = { master: .83, music: .68, sfx: .9, muted: false };
// Which land's timbre an enemy uses, from the room it is in.
const LAND_CUE = { 'marmalade-meadows': 'meadows', whisperwood: 'whisperwood', rootways: 'rootways', 'drowned-lagoon': 'lagoon',
  'sunken-archive': 'archive', gallowmere: 'gallowmere', 'bone-cellars': 'cellars' };
const ENEMY_STATUS = new Set(['slow', 'root', 'mark', 'burn', 'pull']);
const combatModes = new Set(['playing', 'paused', 'loot', 'equipment', 'map', 'rest', 'dialogue', 'journal', 'shop', 'market']);

function readSettings(storage) {
  const settings = { ...defaults };
  try {
    const saved = JSON.parse(storage?.getItem(SETTINGS_KEY));
    for (const bus of ['master', 'music', 'sfx']) {
      if (Number.isFinite(saved?.[bus])) settings[bus] = Math.max(0, Math.min(1, saved[bus]));
    }
    if (typeof saved?.muted === 'boolean') settings.muted = saved.muted;
  } catch {
    // Use the current mix when storage is unavailable.
  }
  return settings;
}

export function createAudio(game, button, { mixer = createGameAudio(), storage } = {}) {
  const doc = button?.ownerDocument;
  if (storage === undefined) {
    try { storage = doc?.defaultView?.localStorage; } catch { /* Optional persistence. */ }
  }
  const settings = readSettings(storage);
  const popup = doc?.getElementById('audio-settings');
  const summary = popup?.querySelector('summary');
  let pendingCue;
  let wakePromise;
  let intensity;

  function save() {
    try { storage?.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* Session mix still applies. */ }
  }

  function setMuted(muted) {
    settings.muted = muted;
    mixer.setMuted(muted);
    button?.setAttribute('aria-pressed', String(muted));
  }

  function wake() {
    wakePromise ??= mixer.unlock().then(ready => {
      if (ready && pendingCue) mixer.playSfx(pendingCue);
      pendingCue = undefined;
      return ready;
    }).finally(() => { wakePromise = undefined; });
    return wakePromise;
  }

  function cue(id, options) {
    if (!mixer.playSfx(id, options) && wakePromise && !options) pendingCue = id;
  }

  function syncScene() {
    if (game.mode === 'dead' || game.mode === 'victory') {
      mixer.stopMusic();
      return;
    }
    const active = combatModes.has(game.mode) && game.room;
    const boss = Boolean(active && game.room.boss && !game.room.cleared);
    const nextIntensity = !active || game.room.cleared || game.mode !== 'playing' ? 0 : .42;
    const bossId = boss ? game.room.enemies?.find(enemy => enemy.isBoss || enemy.definition?.boss)?.definition.id : undefined;
    mixer.setScene({ biome: active ? game.room.biome.id : 'lanternrest', boss, bossId });
    if (intensity !== nextIntensity) {
      mixer.setIntensity(nextIntensity);
      intensity = nextIntensity;
    }
  }

  setMuted(settings.muted);
  button?.addEventListener('click', () => {
    setMuted(!settings.muted);
    save();
    if (!settings.muted) wake();
  });
  for (const bus of ['master', 'music', 'sfx']) {
    mixer.setVolume(bus, settings[bus]);
    const input = doc?.getElementById('volume-' + bus);
    if (!input) continue;
    input.value = String(Math.round(settings[bus] * 100));
    input.addEventListener('input', () => {
      settings[bus] = input.valueAsNumber / 100;
      mixer.setVolume(bus, settings[bus]);
      save();
      wake();
    });
  }
  summary?.addEventListener('click', () => {
    wake();
    if (!popup.open && game.mode === 'playing') {
      game.togglePause();
      queueMicrotask(() => { if (popup.open) summary.focus(); });
    }
  });
  popup?.addEventListener('keydown', event => {
    if (!popup.open) return;
    event.stopPropagation();
    if (event.key === 'Escape') {
      popup.open = false;
      summary.focus();
    }
  });
  doc?.addEventListener('pointerdown', event => {
    if (popup?.open && !popup.contains(event.target)) popup.open = false;
  });

  game.on('room', ({ room }) => {
    syncScene();
    if (room.boss && !room.cleared) cue('boss-enter');
  });
  game.on('mode', () => {
    if (popup && game.mode === 'playing') popup.open = false;
    if (game.mode === 'select') pendingCue = undefined;
    syncScene();
    if (game.mode === 'loot') cue('drop');
    if (game.mode === 'dead' || game.mode === 'victory') cue(game.mode === 'dead' ? 'death' : 'victory');
  });
  game.on('start', () => cue('pickup'));
  game.on('rest', () => cue('rest'));
  game.on('forgePurchase', () => cue('forge'));
  game.on('attack', ({ weapon, infusion, charge }) => {
    cue('weapon-' + weapon.shape, { gain: .65 + charge * .23 });
    if (infusion) cue('infusion-' + infusion, { gain: .44 });
  });
  game.on('damage', ({ target, type, weaponId, infusion }) => {
    if (target === game.player) cue('hurt', { gain: .8 });
    else if (infusion) cue('infusion-' + infusion, { gain: .69 });
    else if (type) cue('hit-' + type.toLowerCase(), { gain: weaponId ? .48 : .64 });
  });
  const landCue = kind => {
    const land = LAND_CUE[game.room?.biome?.id];
    return land ? 'enemy-' + land + '-' + kind : undefined;
  };
  // The warning is heard as well as seen: a rising cue per kind of attack when it starts (one per enemy every .25 s,
  // so a row of glyph tiles ticks once), then the strike cue of that kind with the land's timbre under it.
  const lastWindup = new WeakMap();
  game.on('telegraph', ({ telegraph } = {}) => {
    const source = telegraph?.source;
    if (source?.side !== 'enemy' || source.isBoss || telegraph.silent) return;
    if (game.time - (lastWindup.get(source) ?? -1) < .25) return;
    lastWindup.set(source, game.time);
    const { id, gain } = enemyCue(telegraph, 'windup');
    if (SFX_IDS.includes(id)) cue(id, { gain });
    // The stalker is only seen when it attacks: a soft unveiling ping goes with its wind-up.
    if (source.definition?.id === 'veil-stalker') cue('enemy-reveal', { gain: .5 });
  });
  game.on('telegraphResolve', ({ telegraph } = {}) => {
    const source = telegraph?.source;
    if (source?.side !== 'enemy' || source.isBoss) return;
    const kind = enemyCue(telegraph, 'strike');
    if (SFX_IDS.includes(kind.id)) cue(kind.id, { gain: kind.gain });
    const id = landCue('strike');
    if (id) cue(id, { gain: .3 });
  });
  game.on('kill', ({ target } = {}) => {
    const id = target?.side === 'enemy' && !target.isBomb && !target.isBoss ? landCue('death') : undefined;
    if (id) cue(id, { gain: .6 });
  });
  game.on('projectileBounce', ({ source } = {}) => { if (source?.side === 'enemy') cue('enemy-bounce', { gain: .4 }); });
  game.on('status', ({ target, id, status } = {}) => {
    const name = id ?? status;
    if (target === game.player && ENEMY_STATUS.has(name)) cue('status-' + name, { gain: .55 });
  });
  game.on('bossRead', ({ habit } = {}) => cue(habit === 'story' ? 'boss-story' : 'boss-read'));
  game.on('bossPhase', () => cue('boss-phase'));
  game.on('bossOpen', () => cue('boss-open'));
  game.on('stagger', () => cue('hit-physical', { gain: .96 }));
  game.on('heal', ({ target }) => {
    if (target === game.player) cue('heal', { gain: .76 });
  });
  game.on('clear', ({ boss }) => {
    syncScene();
    cue(boss ? 'boss-defeat' : 'pickup');
  });
  for (const event of ['cast', 'pickup']) game.on(event, () => cue(event));
  // Each movement is voiced by its own effect; class dashes and new movements share the dash cue.
  game.on('dash', ({ dash } = {}) => {
    if (!SFX_IDS.includes('move-' + dash?.kind)) cue('dash');
  });
  game.on('effect', ({ kind }) => {
    if (SFX_IDS.includes('move-' + kind)) cue('move-' + kind);
  });
  syncScene();
  return { wake, unavailable() { cue('unavailable'); } };
}
