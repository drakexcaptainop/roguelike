import { isGap } from '../engine/geometry.js';

export const CLASS_DASH = 'class-dash';
export const DECOY_DURATION = 3;

// `crosses(feature)` says what a movement passes over or through. A feature with `needs` names the
// movement that unlocks it, so ordinary gap rules never cross one.
const dashGap = feature => isGap(feature) && !feature.needs && !feature.leapOnly;
const longGap = feature => isGap(feature) && feature.needs !== 'tide-dive';

// Every class dash is equipped as `class-dash`; its numbers come from the class.
export function classDash(hero) {
  return { ...hero.dash, color: hero.color, crosses: dashGap };
}

export const movements = [
  { id: 'root-leap', name: 'Root Leap', description: 'Leap across marked chasms and land on solid ground.',
    distance: 200, duration: .28, cooldown: 1.9, color: '#c9ec9b',
    crosses: feature => isGap(feature) && !feature.needs },
  { id: 'blink', name: 'Blink', description: 'Jump in an instant, through iron grates, cover and enemies.',
    distance: 180, duration: .08, cooldown: 2.4, color: '#c9a8ff',
    // Walls marked `solid` enclose a place and stop it; other walls are cover.
    crosses: feature => feature.kind === 'grate' || (isGap(feature) ? dashGap(feature) : !feature.solid) },
  { id: 'grapple', name: 'Grapple', description: 'Pull yourself to an anchor post, or else to the first enemy in line.',
    distance: 320, duration: .25, cooldown: 2.2, color: '#e8c58a', grapple: true, crosses: longGap },
  { id: 'shadow-swap', name: 'Shadow Swap',
    description: 'Dash and leave a decoy. Press again within 3 seconds to return to it.',
    distance: 150, duration: .16, cooldown: 5, color: '#9f8cff', decoy: DECOY_DURATION, crosses: dashGap },
  { id: 'gale-glide', name: 'Gale Glide', description: 'Glide in a straight line across long gaps.',
    distance: 320, duration: .55, cooldown: 3, color: '#b9f2ff', airborne: true, crosses: longGap },
  { id: 'tide-dive', name: 'Tide Dive',
    description: 'Dive out of reach, steer across deep water and splash enemies as you surface.',
    distance: 180, duration: .6, cooldown: 3.2, color: '#66c7e8', submerged: true, steers: true,
    crosses: feature => isGap(feature) && feature.kind === 'deep' && (!feature.needs || feature.needs === 'tide-dive'),
    splash: { radius: 72, damage: 15 },
    onEnd({ game, owner, dash }) {
      const { splash, color } = dash.tech;
      game.effect('tide-surface', { x: owner.x, y: owner.y, toX: owner.x, toY: owner.y, radius: splash.radius, color });
      game.burst(owner, owner, { ...splash, type: 'PHYSICAL', color, kind: 'tide-dive' });
    } }
];
