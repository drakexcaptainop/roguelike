// Rootways (danger 2): Phase 1 stubs. Every id below exists with placeholder numbers and the generic role behavior from kit.js.
// Phase 2 fills in real stats, attacks and AI, and writes what each enemy does and how to beat it here.
import { rosterEnemy, stubBehaviors } from './kit.js';

const land = 'rootways';
export const enemies = [
  rosterEnemy(land, { id: 'burrow-grub', name: 'Burrow Grub', role: 'skirmisher', hp: 105, speed: 140, radius: 15, armor: 6, resist: 8,
    color: '#d9b36a', reach: 66, spawnTag: 'grass',
    attacks: [{ id: 'erupt', telegraph: .6, shape: 'glyph' }, { id: 'bite', telegraph: .4, shape: 'cone' }],
    weakness: 'Helpless for a moment after it erupts.', death: 'dirt-burst' }),
  rosterEnemy(land, { id: 'spore-puffer', name: 'Spore Puffer', role: 'zoner', hp: 110, speed: 80, radius: 19, armor: 4, resist: 12,
    color: '#c9e07a', range: 280, melee: false, type: 'MAGICAL',
    attacks: [{ id: 'spore-cloud', telegraph: .6, shape: 'puddle' }, { id: 'puff-shot', telegraph: .45, shape: 'lane' }],
    weakness: 'Pops when killed: choose where it dies.', death: 'spore-pop' }),
  rosterEnemy(land, { id: 'knot-warden', name: 'Knot Warden', role: 'tank', hp: 220, speed: 70, radius: 24, armor: 24, resist: 10,
    color: '#8a6a4a', reach: 92, heavy: true, poise: 60,
    attacks: [{ id: 'shield-bash', telegraph: .6, shape: 'arc', heavy: true }, { id: 'root-slam', telegraph: .7, shape: 'ring', heavy: true }],
    weakness: 'Slow to turn; its back is open.', death: 'splinter' }),
  rosterEnemy(land, { id: 'rootweaver', name: 'Rootweaver', role: 'controller', hp: 110, speed: 95, radius: 16, armor: 4, resist: 18,
    color: '#7fc08a', range: 300, melee: false, type: 'MAGICAL', spawnTag: 'far',
    attacks: [{ id: 'vine-root', telegraph: .7, shape: 'glyph' }, { id: 'lash', telegraph: .5, shape: 'lane' }],
    weakness: 'Frail: dash the vine and punish.', death: 'vine-wilt' })
];
export const behaviors = stubBehaviors(enemies);
