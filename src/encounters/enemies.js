import { folioAnchor } from './boss/index.js';

function enemy(id, name, hp, speed, radius, armor, resist, color, combat, extra = {}) {
  const [damage, type, range, windup, cooldown, poise] = combat;
  return { id, name, behavior: id, hp, speed, radius, armor, resist, color, damage, type,
    range, windup, cooldown, poise, loot: 'standard', ...extra };
}

export const bestiary = [
  enemy('bramble-stalker', 'Bramble Stalker', 130, 146, 17, 9, 3, '#cfe177',
    [14, 'PHYSICAL', 152, .54, 2.35, 35], { melee: true, spawnTag: 'grass' }),
  enemy('gumroot', 'Gumroot', 170, 75, 24, 12, 18, '#ffab75',
    [17, 'PHYSICAL', 102, .76, 2.5, 44], { melee: true }),
  enemy('rust-tinker', 'Rust Tinker', 120, 114, 17, 18, 4, '#fabb82',
    [17, 'MAGICAL', 300, .57, 2.65, 30], { spawnTag: 'far' }),
  enemy('marsh-diver', 'Marsh Diver', 130, 145, 17, 4, 22, '#88f8ce',
    [18, 'PHYSICAL', 265, .8, 3.7, 34], { aquatic: true, spawnTag: 'water' }),
  enemy('shellback', 'Shellback Bulwark', 220, 82, 23, 25, 15, '#beceab',
    [23, 'PHYSICAL', 175, .75, 3.2, 55], { melee: true }),
  enemy('storm-harpy', 'Storm Harpy', 110, 160, 18, 2, 22, '#acc8ff',
    [19, 'PHYSICAL', 245, .65, 3, 32], { melee: true, flies: true, spawnTag: 'perch' }),
  enemy('lantern-duelist', 'Lantern Duelist', 190, 141, 18, 16, 13, '#ffd095',
    [15, 'PHYSICAL', 93, .38, 2.6, 47], { melee: true }),
  enemy('grave-hound', 'Grave Hound', 150, 151, 18, 8, 8, '#cebbdc',
    [19, 'PHYSICAL', 155, .54, 2.7, 39], { melee: true }),
  enemy('bog-witch', 'Bog Witch', 120, 103, 18, 4, 35, '#e9ade8',
    [15, 'MAGICAL', 322, .63, 2.35, 29], { spawnTag: 'far' }),
  enemy('candle-acolyte', 'Candle Acolyte', 100, 129, 16, 1, 18, '#ffe8a8',
    [10, 'MAGICAL', 200, .66, 2.5, 27], { spawnTag: 'far' }),
  enemy('tide-mourner', 'Tide Mourner', 165, 88, 19, 8, 20, '#7fb8c9',
    [19, 'PHYSICAL', 300, .85, 3.3, 42], { spawnTag: 'water' }),
  enemy('page-moth', 'Page Moth', 55, 188, 11, 0, 6, '#efe6b8',
    [10, 'PHYSICAL', 230, .52, 2.4, 14], { flies: true, spawnTag: 'far' }),
  enemy('binder', 'Binder', 230, 58, 22, 30, 14, '#b59a6a',
    [20, 'MAGICAL', 300, 1, 3.7, 72]),
  // Gallowmere: grief that would not stop.
  enemy('weeper', 'Weeper', 145, 92, 17, 3, 24, '#cdbbe8',
    [14, 'MAGICAL', 190, 1, 3.6, 28], { flies: true, spawnTag: 'far' }),
  enemy('hearse-bearer', 'Hearse Bearer', 280, 62, 24, 28, 12, '#8f8296',
    [24, 'PHYSICAL', 125, .95, 4.2, 66], { melee: true }),
  // Bone Cellars: what was burned and still walks.
  enemy('ash-crawler', 'Ash Crawler', 105, 168, 14, 4, 10, '#d99a62',
    [15, 'PHYSICAL', 150, .45, 2.3, 22], { melee: true }),
  enemy('kiln-thrall', 'Kiln Thrall', 215, 94, 20, 14, 20, '#ff8f5a',
    [18, 'MAGICAL', 285, .9, 3.2, 48], { aura: 70 })
];


export const enemies = [...bestiary, folioAnchor];
