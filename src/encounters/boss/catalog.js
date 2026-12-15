// The Unbound Catalog: citations, redactions and shelves that move. Ila's arrival was never entered.
import { centeredLane, circle, combo, cone, hit, lane, move, open, rush, seals, volley } from './attacks.js';

const physical = 'PHYSICAL';
const magical = 'MAGICAL';
const pure = 'PURE';
const spread = delay => ctx => volley(ctx, [-.21, 0, .21].map(angle => ctx.aim + angle),
  { delay, speed: 365, range: 430, damage: 17 });
const collapse = delay => ctx => hit(ctx, [circle(ctx.enemy, 130, 56)], delay, 24, magical);

const citation = move('Citation', spread(.64));
const redact = move('Redaction', ctx => hit(ctx, [lane(ctx.enemy, ctx.aim, 345, 62)], .85, 20, pure));
const rebind = move('Rebind', ctx => seals(ctx, [-90, 90].map(dx => circle({ x: ctx.player.x + dx, y: ctx.player.y }, 35))));
const indexCollapse = move('Index Collapse', collapse(.95), { opening: 1.3 });
const marginStep = move('Margin Step', ctx => rush(ctx, { length: 330, width: 46, speed: 520, delay: .7, damage: 18 }),
  { opening: 1 });
// Loose cards in every direction: stand in a gap between the rays.
const cardStorm = move('Card Storm', ctx => volley(ctx, Array.from({ length: 8 }, (_, i) => ctx.aim + i * Math.PI / 4),
  { delay: .75, speed: 320, range: 390, damage: 17 }), { opening: 1 });
// Two entries struck through across the player: leave along the open side of the X.
const crossReference = move('Cross Reference', ctx => hit(ctx, [-1, 1].map(turn =>
  centeredLane(ctx.player, ctx.aim + turn * Math.PI / 4, 260, 38)), .85, 20, magical));
// A quick page slap, then a late spread of citations.
const footnote = move('Footnote', combo(
  ctx => hit(ctx, [cone(ctx, 108, 120)], .5, 17, physical),
  spread(1.1)
), { approach: 130, opening: 1.2 });
// A quick stamp where you stand, then the whole index falls late around the Catalog.
const finalEntry = move('Final Entry', combo(
  ctx => hit(ctx, [circle(ctx.player, 66)], .55, 19, magical),
  collapse(1.15)
), { opening: 1.5 });

const shelf = (key, left, top, right, bottom) => ({ key, look: 'shelf-wall', kind: 'wall', left, top, right, bottom });
const ink = (key, x, y, radius) => ({ key, look: 'ink', kind: 'jam', x, y, radius });
const strike = (key, left, top, right, bottom) => ({ key, look: 'ink', kind: 'spikes', left, top, right, bottom });
const stacks = [shelf('shelf-north', 420, 165, 540, 193), shelf('shelf-south', 420, 347, 540, 375),
  ink('ink-west', 235, 270, 54), ink('ink-middle', 480, 270, 46), ink('ink-east', 770, 270, 50)];
const redacted = [shelf('shelf-west', 295, 230, 325, 310), shelf('shelf-east', 650, 230, 680, 310),
  strike('strike-west', 370, 90, 398, 450), strike('strike-east', 565, 90, 593, 450)];

export const catalogPhases = [
  { recovery: .82, rotation: [citation, redact, footnote, crossReference] },
  { below: .65, recovery: .72, rotation: [rebind, cardStorm, footnote, redact, finalEntry],
    adds: { id: 'folio-anchor', cap: 2, positions: [[-135, 0], [135, 0]] } },
  { below: .3, recovery: .6, rotation: [indexCollapse, crossReference, finalEntry, redact, rebind, cardStorm, footnote],
    clearAnchors: true }
];

export const catalogOptions = {
  reading: {
    healing: { label: 'Noted: a remedy', move: citation },
    spamming: { label: 'Already catalogued', move: rebind },
    range: { label: 'Out of the margins', move: marginStep }
  },
  arena: phase => phase === 0 ? [] : phase === 1 ? stacks : [...stacks, ...redacted],
  onPhase({ game, enemy, state, last }) {
    if (!last || state.story || !game.journal.has('passenger-ledger')) return;
    state.story = true;
    game.emit('bossRead', { boss: enemy, habit: 'story', label: '“Ila. Boarded. Arrival… never entered.”' });
    open(game, enemy, 3);
  }
};
