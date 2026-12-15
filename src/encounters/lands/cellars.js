// Bone Cellars (danger 4): Phase 1 stubs. New ids use placeholder numbers and the generic role behavior from kit.js; reworked ids keep
// their old behavior and gain roster fields. Attacks marked planned are not built yet.
// Phase 2 fills in real stats, attacks and AI, and writes what each enemy does and how to beat it here.
import { bestiary } from '../legacy.js';
import { reworked, rosterEnemy, stubBehaviors } from './kit.js';

const land = 'cellars';
const old = id => bestiary.find(enemy => enemy.id === id);
export const enemies = [
  reworked(land, old('ash-crawler'), { role: 'skirmisher', reach: 64,
    attacks: [{ id: 'pounce', telegraph: .45, shape: 'lane' }, { id: 'ash-trail', telegraph: .45, shape: 'trail' }],
    weakness: 'Fragile: catch it between trails.', death: 'ash-puff' }),
  reworked(land, old('kiln-thrall'), { role: 'zoner', reach: 86,
    attacks: [{ id: 'burn-ring', telegraph: .8, shape: 'ring', heavy: true }, { id: 'hot-brick', telegraph: .9, shape: 'glyph', heavy: true }],
    weakness: 'Its aura shrinks when healthy: fight it at range early.', death: 'cinder-burst' }),
  rosterEnemy(land, { id: 'cinder-sentinel', name: 'Cinder Sentinel', role: 'sentry', hp: 170, speed: 0, radius: 21, armor: 16, resist: 14,
    color: '#ff9a4d', range: 320, melee: false, type: 'MAGICAL', spawnTag: 'far',
    attacks: [{ id: 'cinder-lane', telegraph: .6, shape: 'lane' }, { id: 'cinder-sweep', telegraph: .7, shape: 'lane', heavy: true }],
    weakness: 'Its core is the weak point: break it.', death: 'kiln-crack' }),
  rosterEnemy(land, { id: 'bone-furnace', name: 'Bone Furnace', role: 'bruiser', hp: 280, speed: 60, radius: 27, armor: 20, resist: 16,
    color: '#e8d8b8', reach: 110, heavy: true, poise: 70,
    attacks: [{ id: 'stomp', telegraph: .8, shape: 'ring', heavy: true }, { id: 'ember-swing', telegraph: .65, shape: 'cone', heavy: true }],
    weakness: 'A long recovery after each stomp: punish it.', death: 'bone-collapse' })
];
export const behaviors = stubBehaviors(enemies);
