// Marmalade Meadows (danger 1): Phase 1 stubs. Every id below exists with placeholder numbers and the generic role behavior from kit.js.
// Phase 2 fills in real stats, attacks and AI, and writes what each enemy does and how to beat it here.
import { rosterEnemy, stubBehaviors } from './kit.js';

const land = 'meadows';
export const enemies = [
  rosterEnemy(land, { id: 'hedge-jack', name: 'Hedge Jack', role: 'skirmisher', hp: 110, speed: 150, radius: 16, armor: 5, resist: 3,
    color: '#8fd16a', reach: 72, hides: true, spawnTag: 'grass',
    attacks: [{ id: 'lunge', telegraph: .45, shape: 'lane' }, { id: 'snap', telegraph: .4, shape: 'cone' }],
    weakness: 'Takes extra damage while caught out of the grass.', death: 'leaf-pop' }),
  rosterEnemy(land, { id: 'pinwheel-pest', name: 'Pinwheel Pest', role: 'charger', hp: 120, speed: 120, radius: 17, armor: 8, resist: 3,
    color: '#ff8fb8', reach: 70,
    attacks: [{ id: 'charge', telegraph: .6, shape: 'lane', heavy: true }, { id: 'spin', telegraph: .5, shape: 'ring' }],
    weakness: 'Dizzy after a charge: hit it then.', death: 'confetti' }),
  rosterEnemy(land, { id: 'honeycap-brute', name: 'Honeycap Brute', role: 'bruiser', hp: 190, speed: 72, radius: 24, armor: 12, resist: 12,
    color: '#f2b84b', reach: 96, heavy: true, poise: 44,
    attacks: [{ id: 'sticky-combo', telegraph: .5, shape: 'cone' }, { id: 'honey-slam', telegraph: .8, shape: 'puddle', heavy: true }],
    weakness: 'Slow to recover: punish after the slam.', death: 'honey-splat' }),
  rosterEnemy(land, { id: 'marble-slinger', name: 'Marble Slinger', role: 'ranged', hp: 95, speed: 105, radius: 15, armor: 3, resist: 8,
    color: '#7fb6ff', range: 300, spawnTag: 'far',
    attacks: [{ id: 'marble-roll', telegraph: .45, shape: 'lane' }, { id: 'scatter', telegraph: .55, shape: 'ring' }],
    weakness: 'Fragile; close in and it panics.', death: 'marbles' })
];
export const behaviors = stubBehaviors(enemies);
