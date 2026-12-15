// Sunken Archive (danger 3): Phase 1 stubs. New ids use placeholder numbers and the generic role behavior from kit.js; reworked ids keep
// their old behavior and gain roster fields. Attacks marked planned are not built yet.
// Phase 2 fills in real stats, attacks and AI, and writes what each enemy does and how to beat it here.
import { bestiary } from '../legacy.js';
import { reworked, rosterEnemy, stubBehaviors } from './kit.js';

const land = 'archive';
const old = id => bestiary.find(enemy => enemy.id === id);
export const enemies = [
  reworked(land, old('page-moth'), { role: 'flanker', reach: 60,
    attacks: [{ id: 'swoop', telegraph: .52, shape: 'lane' }, { id: 'crossing-swoop', telegraph: .52, shape: 'lane', planned: true }],
    weakness: 'Paper-thin: one solid hit drops it.', death: 'page-scatter' }),
  reworked(land, old('binder'), { role: 'controller', reach: 100, heavy: true,
    attacks: [{ id: 'seal', telegraph: 1, shape: 'glyph', heavy: true }, { id: 'pulse', telegraph: .85, shape: 'ring', heavy: true }],
    weakness: 'Killing it lifts every seal.', death: 'seal-break' }),
  rosterEnemy(land, { id: 'index-wraith', name: 'Index Wraith', role: 'zoner', hp: 125, speed: 90, radius: 17, armor: 4, resist: 24,
    color: '#bfa9e8', range: 300, melee: false, type: 'MAGICAL', spawnTag: 'far',
    attacks: [{ id: 'glyph-mark', telegraph: .7, shape: 'glyph' }, { id: 'ordered-blast', telegraph: .6, shape: 'ring' }],
    weakness: 'Reads your path: change direction after the glyphs land.', death: 'ink-vanish' }),
  rosterEnemy(land, { id: 'ink-scribe', name: 'Ink Scribe', role: 'support', hp: 115, speed: 100, radius: 16, armor: 3, resist: 22,
    color: '#6a6fb8', range: 290, melee: false, type: 'MAGICAL', spawnTag: 'far',
    attacks: [{ id: 'ink-pool', telegraph: .65, shape: 'puddle' }, { id: 'quill-shot', telegraph: .5, shape: 'lane' }],
    weakness: 'Keeps its distance: pin it against a wall.', death: 'ink-splash' })
];
export const behaviors = stubBehaviors(enemies);
