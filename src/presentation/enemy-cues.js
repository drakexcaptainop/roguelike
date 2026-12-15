// Which sound an enemy attack makes, read from the real warning it puts on the ground (shape, style, who owns it).
// `attackKind` is also what the 3D scene uses to pick a pose and a decoration, so what you hear, what you see on
// the ground and how the enemy stands all agree: lunge, slam, sweep, bolt, toll, burst, glyph, pull, trail, dig, hiss.
const MELEE_ROLES = new Set(['bruiser', 'skirmisher', 'flanker', 'tank', 'charger', 'mimic', 'duelist']);

export const isMeleeSource = source => {
  const definition = source?.definition;
  if (!definition) return false;
  return definition.melee ?? MELEE_ROLES.has(definition.role);
};

// Enemies whose attack has a voice of its own, whatever the shape says.
const SPECIAL = Object.freeze({
  'burrow-grub:glyph': 'dig', 'kiln-thrall:glyph': 'hiss', 'kiln-thrall:ring': 'hiss', 'bell-hand:ring': 'toll',
  'weeper:ring': 'toll', 'tide-mourner:ring': 'toll', 'cinder-sentinel:trail': 'hiss', 'cinder-sentinel:lane': 'hiss',
  'bone-furnace:ring': 'slam', 'spore-puffer:puddle': 'cast', 'ash-crawler:trail': 'trail'
});

export function attackKind(tell) {
  const source = tell?.source;
  const style = tell?.style ?? (tell?.shape === 'line' ? 'lane' : tell?.shape === 'cone' ? 'cone' : 'ring');
  const special = SPECIAL[(source?.definition?.id ?? '') + ':' + style];
  if (special) return special;
  if (style === 'line') return 'pull';
  if (style === 'trail') return 'trail';
  if (style === 'cone' || style === 'arc') return 'sweep';
  if (style === 'glyph') return 'glyph';
  if (style === 'puddle') return 'cast';
  if (style === 'lane' || tell?.shape === 'line') return isMeleeSource(source) ? 'lunge' : 'bolt';
  const centred = source && Math.hypot((tell.x ?? source.x) - source.x, (tell.y ?? source.y) - source.y) < (tell.radius ?? 0) * .35;
  if (centred) return isMeleeSource(source) ? 'slam' : 'toll';
  return isMeleeSource(source) ? 'slam' : 'burst';
}

// Windup cue id, strike cue id, and a gain that grows with how heavy the warning is.
export function enemyCue(tell, phase) {
  const kind = attackKind(tell);
  const heavy = (tell?.delay ?? 0) >= .6;
  const id = 'enemy-' + (phase === 'windup' ? 'windup-' : 'strike-') + (phase === 'strike' && kind === 'trail' ? 'lunge' :
    phase === 'strike' && kind === 'dig' ? 'burst' : phase === 'strike' && kind === 'cast' ? 'burst' :
    phase === 'strike' && kind === 'hiss' ? 'sizzle' : kind);
  return { id, kind, gain: heavy ? (phase === 'windup' ? .62 : .72) : (phase === 'windup' ? .42 : .55) };
}
