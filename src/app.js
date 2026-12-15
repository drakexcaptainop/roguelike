import { SLOT_KEYS, STEP } from './engine/game.js';
import { createRenderer } from './world/renderer.js';
import { createUI } from './presentation/ui.js';
import { createAudio } from './presentation/audio.js';

// Rendering, UI and input for any Game instance. Used by the game and by the test room.
export function startApp(game, { storage, saveSlot, meta }) {
  const byId = id => document.getElementById(id);
  const arena = byId('arena');
  const audio = createAudio(game, byId('sound-toggle'));
  const glowKey = 'hollow-cairn-combat-glow';
  let glowEnabled = true;
  try { glowEnabled = storage?.getItem(glowKey) !== 'off'; } catch { /* Retain the session setting. */ }
  const combatGlow = {
    get: () => glowEnabled,
    set(enabled) {
      glowEnabled = enabled;
      try { storage?.setItem(glowKey, enabled ? 'on' : 'off'); } catch { /* Retain the session setting. */ }
    }
  };
  const renderer = createRenderer(arena, game, { glow: combatGlow.get });
  game.on('save', ({ snapshot }) => saveSlot.write(snapshot));
  const ui = createUI(game, {
    arena, overlay: byId('overlay'), hud: byId('hud'), location: byId('run-location'), notice: byId('notice'),
    mapButton: byId('map-button'), journalButton: byId('journal-button'), help: byId('help-settings'), helpContent: byId('help-content'),
    audioSettings: byId('audio-settings'), combatGlow, meta, slot: saveSlot, wake: audio.wake
  });

  const movement = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']);
  const slotCodes = SLOT_KEYS.map(key => 'Key' + key);
  const keys = new Set();
  const casts = new Set();
  let dash = false;
  let attack = false;
  let attackPressed = false;
  let cancelAttack = false;
  let attackPointer;
  let aim;
  let pointer;

  function resetInput() {
    keys.clear();
    casts.clear();
    dash = false;
    attack = false;
    attackPressed = false;
    cancelAttack = false;
    attackPointer = undefined;
  }
  game.on('mode', resetInput);

  window.addEventListener('keydown', event => {
    if (event.code === 'Escape' && !event.repeat) {
      event.preventDefault();
      if (ui.closePopover()) return;
      if (game.mode === 'select') ui.back();
      else game.togglePause();
      return;
    }
    if (game.mode === 'loot' && !event.repeat && slotCodes.includes(event.code)) {
      event.preventDefault();
      game.resolveDrop(slotCodes.indexOf(event.code));
      return;
    }
    if (game.mode === 'equipment' && !event.repeat && event.code === 'KeyC') {
      event.preventDefault();
      game.resolveEquipment(true);
      return;
    }
    if (game.mode === 'dialogue' && !event.repeat && /^Digit[1-9]$/.test(event.code)) {
      event.preventDefault();
      game.reply(Number(event.code.at(-1)) - 1);
      return;
    }
    if (event.code === 'KeyJ' && !event.repeat && game.openJournal() !== false) {
      event.preventDefault();
      return;
    }
    if (event.code === 'KeyM' && !event.repeat && ['playing', 'map', 'rest'].includes(game.mode)) {
      event.preventDefault();
      game.openMap();
      return;
    }
    if (game.mode !== 'playing' || !renderer.ready ||
        event.target?.closest?.('#hud, input, select, button, summary, [contenteditable]')) return;
    const slot = slotCodes.indexOf(event.code);
    if (movement.has(event.code)) {
      event.preventDefault();
      keys.add(event.code);
    } else if (slot >= 0 && !event.repeat) {
      const player = game.player;
      if (!player.slots[slot] || player.slots[slot].remaining > 0 || player.drinking > 0 ||
          player.dash || game.flag(player, 'preventsCast')) deny(slot);
      else casts.add(slot);
    } else if (event.code === 'KeyC' && !event.repeat) {
      game.interact();
    } else if (event.code === 'KeyH' && !event.repeat) {
      if (!game.drink()) deny(5);
    } else if (event.code === 'Space' && !event.target.closest?.('button')) {
      event.preventDefault();
      if (!event.repeat) {
        const player = game.player;
        // A live Shadow Swap decoy can be returned to whatever the cooldown says.
        const returning = game.decoy && game.movementSkill === 'shadow-swap';
        if (player.dash || (player.dashTimer > 0 && !returning) || player.drinking > 0 ||
            game.flag(player, 'preventsMove')) deny(4);
        else dash = true;
      }
    }
  });
  function deny(index) {
    ui.deny(index);
    audio.wake();
    audio.unavailable();
  }

  window.addEventListener('keyup', event => keys.delete(event.code));
  window.addEventListener('blur', () => {
    resetInput();
    if (game.mode === 'playing') game.togglePause();
  });

  function aimAt(event) {
    pointer = { x: event.clientX, y: event.clientY };
    aim = renderer.aim(pointer.x, pointer.y);
  }
  arena.addEventListener('pointermove', aimAt);
  arena.addEventListener('pointerdown', event => {
    if (event.button !== 0 || game.mode !== 'playing' || !renderer.ready) return;
    aimAt(event);
    audio.wake();
    arena.focus({ preventScroll: true });
    attack = true;
    attackPressed = true;
    attackPointer = event.pointerId;
  });
  window.addEventListener('pointerup', event => {
    if (event.pointerId !== attackPointer || event.button !== 0) return;
    attack = false;
    attackPointer = undefined;
  });
  window.addEventListener('pointercancel', event => {
    if (event.pointerId !== attackPointer) return;
    attack = false;
    attackPressed = false;
    cancelAttack = true;
    attackPointer = undefined;
  });
  arena.addEventListener('pointerleave', () => {
    pointer = undefined;
  });

  function axis(positive, negative) {
    return Number(positive.some(key => keys.has(key))) - Number(negative.some(key => keys.has(key)));
  }

  let previous = performance.now();
  let accumulated = 0;
  function frame(now) {
    const elapsed = Math.min(0.05, (now - previous) / 1000);
    previous = now;
    accumulated += renderer.ready ? elapsed : 0;
    if (pointer) aim = renderer.aim(pointer.x, pointer.y);
    while (accumulated >= STEP) {
      game.step(STEP, {
        x: axis(['KeyD', 'ArrowRight'], ['KeyA', 'ArrowLeft']),
        y: axis(['KeyS', 'ArrowDown'], ['KeyW', 'ArrowUp']),
        aim, attack: attack || attackPressed, cancelAttack, dash, casts
      });
      dash = false;
      attackPressed = false;
      cancelAttack = false;
      casts.clear();
      accumulated -= STEP;
    }
    ui.draw();
    renderer.draw(elapsed, pointer, ui.portrait);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return { renderer, ui, aim: () => aim };
}
