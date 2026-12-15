import { abilityValues } from '../heroes/ability-ranks.js';
import { attackProfile } from '../engine/weapon-combat.js';
import { qualities } from '../heroes/weapons.js';
import { drawIcon } from '../cards/icons.js';

export const damageLabel = Object.freeze({ PHYSICAL: 'Physical', MAGICAL: 'Magical', PURE: 'Pure' });
const capitalize = text => text.charAt(0).toUpperCase() + text.slice(1);
export const number = value => String(Math.round(value * 100) / 100);

export function weaponDetails(game, equipment, infusionId) {
  const player = game.player;
  const weapon = game.equippedWeapon(player, equipment);
  const charged = attackProfile(weapon, 1);
  const infusion = infusionId && game.catalog.infusions.get(infusionId);
  const corridor = (low, high) => number(low) + (high === undefined ? '' : '–' + number(high));
  const damage = value => game.stat(player, 'damage', value);
  const interval = game.attackInterval(player, weapon);
  return {
    title: weapon.name, meta: qualities[equipment.quality].name + ' · ' + damageLabel[weapon.type],
    description: weapon.description,
    stats: [
      'Damage · ' + corridor(damage(weapon.damage), charged.damage === undefined ? undefined : damage(charged.damage)),
      'Attack speed · ' + number(1 / interval) + '/s' + (weapon.charge ? ' before charge time' : ''),
      'Reach · ' + corridor(weapon.range, charged.range),
      ...(weapon.charge ? ['Full charge · ' + number(weapon.charge) + ' s'] : []),
      ...(weapon.bonus ? [weapon.bonus] : []),
      'Infusion · ' + (infusion?.name ?? 'None')
    ],
    next: infusion?.description
  };
}

export function equipmentIcon(doc, weapon, infusion) {
  const mark = doc.createElement('span');
  mark.className = 'equipment-icon';
  mark.style.setProperty('--equipment-color', infusion?.color ?? weapon.color);
  mark.append(drawIcon(doc, weapon.id));
  if (infusion) {
    mark.dataset.infusion = infusion.id;
    const badge = doc.createElement('span');
    badge.className = 'equipment-infusion-icon';
    badge.append(drawIcon(doc, infusion.id));
    mark.append(badge);
  }
  return mark;
}

function format(value, unit) {
  if (unit === '%') return number(value * 100) + '%';
  return number(value) + (unit ? ' ' + unit : '');
}

export function abilityDetails(ability, level, key) {
  const current = abilityValues(ability, level);
  const next = level < ability.maxLevel ? abilityValues(ability, level + 1) : null;
  const stats = [];
  const upgrades = [];
  for (const [name, { label, unit }] of Object.entries(ability.ranks ?? {})) {
    stats.push(label + ' · ' + format(current[name], unit));
    if (next && next[name] !== current[name]) upgrades.push(label + ' ' + format(next[name], unit));
  }
  return {
    title: ability.name,
    meta: [key, capitalize(ability.rarity), 'Level ' + level, damageLabel[ability.type] ?? 'Utility'].filter(Boolean).join(' · '),
    description: ability.description,
    stats: [...stats, 'Base cooldown · ' + format(ability.cooldown, 's')],
    next: next ? 'Level ' + (level + 1) + ' · ' + upgrades.join(' / ') : 'Maximum level'
  };
}

export function cooldownState(remaining = 0, duration = 0, previous = 0) {
  const cooling = remaining > 0;
  return {
    cooling, becameReady: previous > 0 && !cooling,
    elapsed: cooling && duration > 0 ? Math.round(360 * (1 - Math.min(remaining / duration, 1))) : 360,
    label: cooling ? (Math.ceil(remaining * 10) / 10).toFixed(1) : ''
  };
}
