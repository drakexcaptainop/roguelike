import { drawIcon } from '../cards/icons.js';
import { DAMAGE_COLOR } from '../engine/damage.js';
import { FLASK, SLOT_KEYS } from '../engine/game.js';
import { armedEffects } from '../heroes/droppable/buffs.js';
import { RARITY_COLOR } from './cards.js';
import { abilityDetails, cooldownState, damageLabel, equipmentIcon, number, weaponDetails } from './hud-details.js';

const controlHelp = [
  ['WASD / Arrows', 'Move'], ['Mouse', 'Aim and attack. Hold and release to charge Greatsword or draw Bow.'], ['Q E R F', 'Cast abilities'],
  ['Space', 'Movement ability'], ['H', 'Drink flask'], ['C', 'Interact or compare equipment'],
  ['M', 'Map'], ['J', 'Journal'], ['1 2 3', 'Dialogue replies'], ['Esc', 'Pause or go back']
];

const statusHelp = {
  stun: 'Prevents movement, attacks and casts.', slow: 'Reduces movement speed.',
  silence: 'Prevents ability casting.', root: 'Prevents movement.',
  burn: 'Deals magical damage over time.', bleed: 'Deals stacking physical damage over time.',
  chill: 'Slows movement. The third hit freezes ordinary enemies briefly.',
  poison: 'Deals stacking magical damage over time.',
  sunder: 'Reduces armor.', dull: 'Reduces magic resist.',
  mark: 'Can be consumed by attacks or abilities.', shield: 'Absorbs incoming physical and magical damage.',
  haste: 'Increases movement speed.', lifesteal: 'Restores health from damage dealt.',
  'field-dressing': 'Restores health every second.'
};

export function helpControls(doc) {
  const list = doc.createElement('dl');
  list.className = 'help-controls';
  for (const [keys, action] of controlHelp) {
    const dt = doc.createElement('dt'), dd = doc.createElement('dd');
    const key = doc.createElement('kbd');
    key.textContent = keys;
    dt.append(key);
    dd.textContent = action;
    list.append(dt, dd);
  }
  return list;
}

export function createHUD(game, { hud, location, tooltip }) {
  const doc = hud.ownerDocument;
  const element = (tag, className, text) => {
    const node = doc.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  function text(node, value) {
    if (node.textContent !== value) node.textContent = value;
  }
  const picture = element('div', 'hud-portrait');
  const portrait = element('div', 'hud-portrait-view');
  const heroName = element('strong', 'hud-portrait-name');
  const weaponSlot = element('button', 'hud-weapon');
  weaponSlot.type = 'button';
  const chargeMeter = element('progress', 'hud-weapon-charge');
  chargeMeter.max = 1;
  chargeMeter.setAttribute('aria-label', 'Weapon charge');
  picture.append(portrait, heroName, weaponSlot, chargeMeter);
  tooltip.bind(weaponSlot, () => weaponDetails(game, game.player.weapon, game.player.infusion));
  let lastEquipment;
  const stats = element('div', 'hud-stats');
  const statFields = [
    ['damage', 'Attack damage', 'Damage per basic attack before enemy defenses and target-specific bonuses.',
      p => number(game.stat(p, 'damage', game.equippedWeapon(p).damage))],
    ['attack-speed', 'Attack speed', 'Basic attacks per second with your current modifiers.',
      p => number(1 / game.attackInterval(p)) + '/s'],
    ['range', 'Attack range', 'Uncharged reach of your basic attack in arena units.', p => number(game.equippedWeapon(p).range)],
    ['armor', 'Armor', 'Reduces incoming physical damage.', p => number(game.stat(p, 'armor'))],
    ['resist', 'Magic resist', 'Reduces incoming magical damage.', p => number(game.stat(p, 'resist'))],
    ['speed', 'Move speed', 'Current walking speed in arena units per second.',
      p => number(game.flag(p, 'preventsMove') ? 0 : p.speed * game.movementMultiplier(p) * game.weaponStride(p))]
  ].map(([id, title, description, value]) => {
    const meter = element('span', 'hud-stat');
    meter.tabIndex = 0;
    const digits = element('span', 'hud-stat-value');
    meter.append(drawIcon(doc, id), digits);
    tooltip.bind(meter, () => ({ title, description, meta: id === 'damage' ?
      digits.textContent + ' · ' + (damageLabel[game.equippedWeapon().type] ?? 'Utility') : digits.textContent }));
    stats.append(meter);
    return { id, title, meter, digits, value };
  });

  const arsenal = element('div', 'hud-arsenal');
  const health = element('div', 'hud-health');
  health.setAttribute('role', 'progressbar');
  health.setAttribute('aria-label', 'Health');
  const healthText = element('span', 'hud-health-text');
  const shieldText = element('span', 'hud-shield-text');
  const shieldValue = element('span', '', '');
  shieldText.append(drawIcon(doc, 'shield'), shieldValue);
  health.append(healthText, shieldText);
  const slots = element('div', 'hud-abilities');
  const tiles = [...SLOT_KEYS, 'Space', 'H'].map(key => tile(key, slots));
  arsenal.append(health, slots);

  const supplies = element('div', 'hud-effects');
  const relics = element('div', 'hud-tray');
  relics.setAttribute('aria-label', 'Equipped relics');
  const effects = element('div', 'hud-tray');
  effects.setAttribute('aria-label', 'Active effects');
  supplies.append(relics, effects);
  hud.replaceChildren(picture, stats, arsenal, supplies);

  const region = element('span', 'hud-region');
  const room = element('strong', 'hud-room');
  const resources = element('div', 'hud-resources');
  const echo = element('span', 'hud-resource'), shard = element('span', 'hud-resource');
  const echoCount = element('span', '', ''), shardCount = element('span', '', '');
  echo.append(drawIcon(doc, 'echoes'), echoCount);
  shard.append(drawIcon(doc, 'shard'), shardCount);
  resources.append(echo, shard);
  location.replaceChildren(region, room, resources);

  function animate(node, keyframes) {
    if (!doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
      node.animate?.(keyframes, { duration: 235, easing: 'ease-out' });
    }
  }
  function tile(key, row) {
    const node = element('span', 'hud-tile');
    node.tabIndex = 0;
    node.dataset.key = key;
    const art = element('span', 'hud-tile-art');
    const sweep = element('span', 'hud-sweep');
    const timer = element('span', 'hud-timer');
    const gem = element('span', 'hud-gem');
    const pips = element('span', 'hud-pips');
    const charges = element('span', 'hud-charges');
    const name = element('span', 'hud-a11y');
    const hotkey = element('kbd', 'hud-key', key);
    node.append(art, sweep, timer, hotkey, gem, pips, charges, name);
    row.append(node);
    let lastId, lastLevel, previous = 0, details;
    tooltip.bind(node, () => (typeof details === 'function' ? details() : details) ?? { title: 'Empty slot', meta: key, description: 'Equip a sigil at a Waycairn.' });
    return {
      update({ id, label, level, rarity, color, remaining = 0, duration, detail, charge, blocked = false }) {
        details = detail;
        if (lastId !== id) {
          art.replaceChildren(drawIcon(doc, id ?? 'empty'));
          node.style.setProperty('--tile-color', color ?? '#b6a18e');
          gem.style.setProperty('--gem-color', RARITY_COLOR[rarity] ?? '#b6a18e');
          gem.hidden = !rarity;
          node.toggleAttribute('data-empty', !id);
          lastId = id;
          previous = 0;
        }
        if (lastLevel !== level) {
          pips.replaceChildren(...Array.from({ length: level ? 3 : 0 }, (_, i) =>
            element('i', i < level ? 'lit' : '')));
          lastLevel = level;
        }
        text(name, label ?? 'Empty slot');
        text(charges, charge ?? '');
        node.toggleAttribute('data-blocked', blocked);
        const state = cooldownState(remaining, duration, previous);
        node.style.setProperty('--elapsed', state.elapsed + 'deg');
        text(timer, state.label);
        sweep.hidden = !state.cooling;
        if (state.becameReady) animate(node, [{ filter: 'brightness(1.8)' }, { filter: 'brightness(1)' }]);
        previous = remaining;
      },
      deny() {
        animate(node, [
          { transform: 'translateX(0)', filter: 'brightness(1.45)' },
          { transform: 'translateX(-3px)' }, { transform: 'translateX(3px)' },
          { transform: 'translateX(-2px)' }, { transform: 'translateX(0)', filter: 'brightness(1)' }
        ]);
      }
    };
  }

  function syncTray(parent, entries, cache, kind) {
    const current = new Set(entries.map(entry => entry.id));
    for (const [id, badge] of cache) {
      if (current.has(id)) continue;
      badge.node.remove?.();
      cache.delete(id);
    }
    for (const entry of entries) {
      let badge = cache.get(entry.id);
      if (!badge) {
        const node = element('span', 'hud-badge ' + kind);
        node.tabIndex = 0;
        const sweep = element('span', 'hud-sweep');
        node.append(drawIcon(doc, entry.id), sweep, element('span', 'hud-a11y', entry.title));
        node.style.setProperty('--badge-color', entry.color ?? '#e4d0ac');
        badge = { node, sweep };
        cache.set(entry.id, badge);
        tooltip.bind(node, () => badge.entry);
        parent.append(node);
      }
      badge.entry = entry;
      const state = cooldownState(entry.remaining, entry.duration);
      badge.node.style.setProperty('--elapsed', state.elapsed + 'deg');
      badge.sweep.hidden = !state.cooling;
    }
  }
  const relicNodes = new Map(), effectNodes = new Map();
  const statusDurations = new WeakMap();

  return {
    portrait,
    deny(index) { tiles[index]?.deny(); },
    draw() {
      const { player, room: scene } = game;
      if (!player || !scene) return;
      text(region, scene.biome.name);
      text(room, scene.screen.name);
      text(echoCount, String(game.echoes));
      echo.setAttribute('aria-label', game.echoes + ' echoes');
      text(shardCount, String(game.moonShards.size));
      shard.setAttribute('aria-label', game.moonShards.size + ' moon shards');
      text(heroName, player.definition.name);
      heroName.style.color = player.definition.color;
      const weapon = game.equippedWeapon();
      const equipment = player.weapon.id + '/' + player.weapon.quality + '/' + player.infusion;
      if (equipment !== lastEquipment) {
        lastEquipment = equipment;
        const infusion = player.infusion && game.catalog.infusions.get(player.infusion);
        weaponSlot.replaceChildren(equipmentIcon(doc, weapon, infusion));
        weaponSlot.setAttribute('aria-label', weapon.name + (infusion ? ' · ' + infusion.name : ''));
      }
      chargeMeter.hidden = player.weaponCharge == null;
      chargeMeter.value = player.weaponCharge ?? 0;
      for (const field of statFields) {
        const result = field.value(player);
        text(field.digits, result);
        field.meter.setAttribute('aria-label', field.title + ' ' + result);
        if (field.id === 'damage') field.meter.style.color = DAMAGE_COLOR[weapon.type];
      }
      const max = game.stat(player, 'maxHp');
      const hp = Math.max(0, player.hp);
      const ward = [...player.statuses.values()].reduce((sum, effect) =>
        sum + (effect.definition.absorbsDamage ? Math.max(0, effect.power) : 0), 0);
      health.style.setProperty('--health', hp / max * 100 + '%');
      health.style.setProperty('--shield', Math.min(100, ward / max * 100) + '%');
      health.setAttribute('aria-valuemax', String(max));
      health.setAttribute('aria-valuenow', String(hp));
      health.setAttribute('aria-valuetext', Math.ceil(hp) + ' of ' + Math.ceil(max) + ' HP, ' + Math.ceil(ward) + ' Ward');
      text(healthText, Math.ceil(hp) + ' / ' + Math.ceil(max) + ' HP');
      shieldText.hidden = !ward;
      text(shieldValue, String(Math.ceil(ward)));
      for (const [index, slot] of player.slots.entries()) {
        const ability = slot && game.catalog.abilities.get(slot.id);
        tiles[index].update(ability ? {
          id: ability.id, label: ability.name, color: DAMAGE_COLOR[ability.type], rarity: ability.rarity,
          level: slot.level, remaining: slot.remaining, duration: slot.cooldown ?? ability.cooldown,
          detail: () => abilityDetails(ability, slot.level, SLOT_KEYS[index]),
          blocked: player.drinking > 0 || player.dash || game.flag(player, 'preventsCast')
        } : {});
      }
      const movement = game.movementDash;
      const decoy = movement.id === 'shadow-swap' && game.decoy;
      tiles[4].update({
        id: movement.id === 'class-dash' ? player.definition.dash.id : movement.id,
        label: movement.name, color: movement.color ?? '#bacc9d',
        charge: decoy ? 'Back ' + Math.max(0, Math.ceil(decoy.expiresAt - game.time)) : '',
        remaining: decoy ? 0 : player.dashTimer, duration: player.dashCooldown ?? movement.cooldown,
        blocked: player.drinking > 0 || player.dash || game.flag(player, 'preventsMove'),
        detail: () => ({ title: movement.name, meta: 'Space · Movement', description: movement.description,
          stats: ['Distance · ' + movement.distance,
            ...(movement.duration > 0 ? ['Duration · ' + number(movement.duration) + ' s'] : []),
            'Cooldown · ' + number(game.stat(player, 'cooldown', movement.cooldown)) + ' s'] })
      });
      tiles[5].update({
        id: 'flask', label: 'Healing flask', color: '#e5a7a4', charge: game.flask.charges + '/' + game.flask.max,
        remaining: player.drinking, duration: FLASK.duration,
        blocked: !game.flask.charges || hp >= max || player.dash,
        detail: { title: 'Healing flask', meta: 'H · Recovery', description: 'Drink to restore health. Refills at a Waycairn.',
          stats: ['Healing · ' + number(max * FLASK.healing) + ' HP', 'Charges · ' + game.flask.charges + '/' + game.flask.max] }
      });
      syncTray(relics, [...player.relics].map(id => {
        const relic = game.catalog.relics.get(id);
        const temporary = player.modifiers.filter(mod => mod.source === id && Number.isFinite(mod.remaining));
        return { id, title: relic.name, description: relic.description, color: relic.color,
          remaining: Math.max(0, ...temporary.map(mod => mod.remaining)),
          duration: Math.max(0, ...temporary.map(mod => mod.duration ?? 0)) };
      }), relicNodes, 'relic');
      const active = [...player.statuses].map(([id, effect]) => {
        const name = effect.definition.name;
        const stamp = statusDurations.get(effect);
        const duration = Math.max(stamp ?? 0, effect.duration ?? 0, effect.remaining);
        statusDurations.set(effect, duration);
        return { id, title: name, description: statusHelp[id], duration, remaining: effect.remaining,
          meta: number(effect.remaining) + ' s remaining' + (effect.stacks?.length > 1 ? ' · ' + effect.stacks.length + ' stacks' : '') };
      });
      const modifierCards = new Map();
      for (const mod of player.modifiers) {
        if (!Number.isFinite(mod.duration) || !game.catalog.abilities.has(mod.source)) continue;
        if ((modifierCards.get(mod.source)?.remaining ?? 0) < mod.remaining) modifierCards.set(mod.source, mod);
      }
      for (const [id, mod] of modifierCards) {
        const ability = game.catalog.abilities.get(id);
        active.push({ id, title: ability.name, description: ability.description,
          duration: mod.duration, remaining: mod.remaining, meta: number(mod.remaining) + ' s remaining',
          color: RARITY_COLOR[ability.rarity] });
      }
      for (const buff of armedEffects(player)) {
        const ability = game.catalog.abilities.get(buff.id);
        const remaining = Math.max(0, buff.ends - game.time);
        active.push({ id: buff.id, title: ability.name, description: ability.description,
          duration: buff.duration, remaining, meta: number(remaining) + ' s remaining', color: RARITY_COLOR[ability.rarity] });
      }
      syncTray(effects, active, effectNodes, 'status-chip');
    }
  };
}
