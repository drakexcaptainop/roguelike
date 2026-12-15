// Arena units, seconds, and damage before defenses. The old starting weapons
// remain available through their original classes and can be picked back up.
export const weapons = [
  { id: 'twin-knives', name: 'Twin Knives', kind: 'melee', shape: 'slice', type: 'PHYSICAL', damage: 21,
    range: 80, spread: .82, cooldown: .28, stride: .87, color: '#79e2bd',
    description: 'Quick crossing cuts. Strikes from behind deal 35% more damage.' },
  { id: 'greatsword', name: 'Greatsword', kind: 'melee', shape: 'cleave', type: 'PHYSICAL', damage: 38,
    range: 109, spread: 1.36, cooldown: .65, stride: .56, charge: .72, color: '#ffd290',
    description: 'Sweep through a crowd. Hold and release for a wider, heavier cut.' },
  { id: 'spear', name: 'Spear', kind: 'melee', shape: 'thrust', type: 'PHYSICAL', damage: 30,
    range: 156, width: 16, cooldown: .49, stride: .76, color: '#cce6ad',
    description: 'A long, narrow thrust that pierces a line of enemies.' },
  { id: 'maul', name: 'Ironbark Maul', kind: 'melee', shape: 'crush', type: 'PHYSICAL', damage: 33,
    range: 103, spread: 1.05, cooldown: .52, stride: .55, color: '#d8e879',
    description: 'A heavy blow that breaks guard and deals twice the normal poise damage.' },
  { id: 'chain-flail', name: 'Chain Flail', kind: 'melee', shape: 'orbit', type: 'PHYSICAL', damage: 30,
    range: 103, cooldown: .62, stride: .69, color: '#f4b1cb',
    description: 'Sweep a full circle and drag nearby enemies in.' },
  { id: 'bow', name: 'Bow', kind: 'ranged', shape: 'arrow', type: 'PHYSICAL', damage: 19,
    range: 220, speed: 670, radius: 3, cooldown: .48, stride: .85, charge: .68, color: '#f6ce89',
    description: 'Hold to draw and release to shoot. More draw increases damage, speed and range.' },
  { id: 'wand', name: 'Wand', kind: 'ranged', shape: 'wisp', type: 'MAGICAL', damage: 13,
    range: 332, speed: 550, radius: 6, cooldown: .29, stride: .94, homing: 5, color: '#cbb2ff',
    description: 'Rapid, low-damage bolts curve toward visible enemies.' },
  { id: 'lantern', name: 'Lantern', kind: 'melee', shape: 'beam', type: 'MAGICAL', damage: 24,
    range: 89, spread: .69, cooldown: .6, stride: .72, color: '#ffbf81',
    description: 'Wash foes in a short cone and leave a searing patch.' },
  { id: 'moon-scythe', name: 'Moon Scythe', kind: 'ranged', shape: 'crescent', type: 'PURE', damage: 14,
    range: 215, speed: 520, radius: 12, cooldown: .78, stride: .66, pierce: true, returns: true,
    color: '#cdeeff', description: 'Throw a piercing crescent. It can strike each foe again on the way back.' },
  { id: 'dawn-scepter', name: 'Dawn Scepter', kind: 'ranged', shape: 'ray', type: 'PURE', damage: 17,
    range: 430, speed: 840, radius: 6, cooldown: .36, stride: .97, color: '#ffe7ab',
    pierce: true, pierceLimit: 2, followThrough: .5,
    description: 'Straight rays bypass armor and wards and can hit one foe behind at half damage.', starterOnly: true },
  { id: 'hush-ember', name: 'Hush Ember', kind: 'ranged', shape: 'ember', type: 'MAGICAL', damage: 29,
    range: 390, speed: 660, radius: 7, cooldown: .43, stride: .96, color: '#d3a2ff',
    description: 'Launch a concentrated ember in a straight line.', starterOnly: true },
  // Rewards that no drop table rolls: Fennick's last forging and Sister Ilse's candle.
  { id: 'kettle-hammer', name: 'Kettle Hammer', kind: 'melee', shape: 'crush', type: 'PHYSICAL', damage: 47,
    range: 112, spread: 1.1, cooldown: .56, stride: .58, color: '#ff9a52',
    description: 'Forged from the black ember. A crushing blow that breaks guard and deals twice the poise damage.',
    starterOnly: true },
  { id: 'last-candle', name: 'The Last Candle', kind: 'ranged', shape: 'wisp', type: 'MAGICAL', damage: 19,
    range: 345, speed: 570, radius: 6, cooldown: .3, stride: .95, homing: 6, color: '#ffe3a0',
    description: 'Sister Ilse’s candle. Rapid, warm bolts curve toward visible enemies.', starterOnly: true }
];

export const qualities = Object.freeze({
  worn: { name: 'Worn', mult: .93 }, standard: { name: 'Tempered', mult: 1 }, masterwork: { name: 'Masterwork', mult: 1.09 }
});

export const infusions = [
  { id: 'fire', name: 'Fire', icon: '▲', color: '#ff813f', description: 'Ignites enemies, lights the room and burns tall grass.' },
  { id: 'frost', name: 'Frost', icon: '❄', color: '#b2edff', description: 'Slows foes, freezes after three hits and briefly makes water walkable.' },
  { id: 'storm', name: 'Storm', icon: 'ϟ', color: '#72acff', description: 'A hit arcs to one other visible enemy.' },
  { id: 'venom', name: 'Venom', icon: '●', color: '#a5ed59', description: 'Applies stacking poison, up to three stacks.' },
  { id: 'blood', name: 'Blood', icon: '♦', color: '#ff5475', description: 'Restores a small amount of HP on each damaging hit.' },
  { id: 'moonlight', name: 'Moonlight', icon: '☾', color: '#e8efff', description: 'Converts 30% of the weapon hit to pure damage.' },
  // Earned from the Last Kiln only: never rolled, never sold.
  { id: 'kiln-brand', name: 'Kiln Brand', icon: '✹', color: '#ff6a2e', exclusive: true,
    description: 'Sears every hit with a fierce burn and adds a scorch of pure damage. The best infusion there is.',
    onWeaponHit({ game, source, target, amount }) {
      game.applyStatus(target, 'burn', 3.2, { source, power: 5.5 });
      game.damage(source, target, amount * .2, 'PURE', { secondary: true });
    } }
];

// Infusions a drop, chest or forge may offer.
export const rollable = list => list.filter(infusion => !infusion.exclusive);

const weaponById = new Map(weapons.map(weapon => [weapon.id, weapon]));
const effectiveStats = new WeakMap();
export const starterWeapon = id => weaponById.get(id);
const infusionById = new Map(infusions.map(infusion => [infusion.id, infusion]));
export const findInfusion = id => infusionById.get(id);
// Lets renderers find weapons and infusions that were added through createCatalog.
export function registerContent({ weapons: moreWeapons = [], infusions: moreInfusions = [] }) {
  for (const weapon of moreWeapons) weaponById.set(weapon.id, weapon);
  for (const infusion of moreInfusions) infusionById.set(infusion.id, infusion);
}

export function classWeaponBonus(classId, id) {
  if (classId === 'rogue' && ['twin-knives', 'spear'].includes(id)) return { stride: .08, text: 'Rogue · lighter footwork' };
  if (classId === 'druid' && ['greatsword', 'maul'].includes(id)) return { poise: 1.2, text: 'Druid · stronger poise damage' };
  if (classId === 'warlock' && ['chain-flail', 'wand'].includes(id)) return { damage: 1.08, text: 'Warlock · +8% damage' };
  if (classId === 'priest' && ['bow', 'lantern'].includes(id)) return { range: 1.08, text: 'Priest · +8% range' };
  return {};
}

export function weaponStats(definition, quality, classId) {
  if (!effectiveStats.has(definition)) effectiveStats.set(definition, new Map());
  const byLoadout = effectiveStats.get(definition);
  const key = classId + '/' + quality;
  if (byLoadout.has(key)) return byLoadout.get(key);
  const bonus = classWeaponBonus(classId, definition.id);
  const stats = Object.freeze({ ...definition, damage: definition.damage * qualities[quality].mult * (bonus.damage ?? 1),
    range: definition.range * (bonus.range ?? 1), stride: Math.min(1, definition.stride + (bonus.stride ?? 0)),
    poise: (definition.shape === 'crush' ? 2 : 1) * (bonus.poise ?? 1), bonus: bonus.text });
  byLoadout.set(key, stats);
  return stats;
}
