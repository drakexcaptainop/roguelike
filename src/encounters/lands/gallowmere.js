// Gallowmere (danger 3): Phase 1 stubs. New ids use placeholder numbers and the generic role behavior from kit.js; reworked ids keep
// their old behavior and gain roster fields. Attacks marked planned are not built yet.
// Phase 2 fills in real stats, attacks and AI, and writes what each enemy does and how to beat it here.
import { bestiary } from '../legacy.js';
import { reworked, rosterEnemy, stubBehaviors } from './kit.js';

const land = 'gallowmere';
const old = id => bestiary.find(enemy => enemy.id === id);
export const enemies = [
  reworked(land, old('weeper'), { role: 'zoner', reach: 130,
    attacks: [{ id: 'wail', telegraph: 1, shape: 'ring', heavy: true }, { id: 'delayed-wail', telegraph: .8, shape: 'ring', heavy: true, planned: true }],
    weakness: 'The wail has a safe edge: stand outside it.', death: 'grief-fade' }),
  reworked(land, old('hearse-bearer'), { role: 'bruiser', reach: 118, heavy: true,
    attacks: [{ id: 'slam-cone', telegraph: .95, shape: 'cone', heavy: true }, { id: 'coffin', telegraph: .6, shape: 'glyph', heavy: true }],
    weakness: 'Slow: circle it and hit after the slam.', death: 'coffin-crack' }),
  reworked(land, old('grave-hound'), { role: 'flanker', reach: 80,
    attacks: [{ id: 'pounce', telegraph: .57, shape: 'lane' }, { id: 'howl', telegraph: .65, shape: 'ring' }],
    weakness: 'Frenzies when hurt, but loses its guard.', death: 'ash-puff' }),
  rosterEnemy(land, { id: 'lamplighter', name: 'Lamplighter', role: 'duelist', hp: 190, speed: 140, radius: 18, armor: 14, resist: 12,
    color: '#ffd68a', reach: 88, poise: 46,
    attacks: [{ id: 'lamp-slash', telegraph: .4, shape: 'cone' }, { id: 'lamp-lunge', telegraph: .5, shape: 'lane' }],
    weakness: 'Slow and weak in the dark: put the lamps out.', death: 'lamp-snuff' })
];
export const behaviors = stubBehaviors(enemies);
