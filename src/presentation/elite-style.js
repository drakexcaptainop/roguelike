// What an elite looks like: a name tag, an aura colour and a one-line text that is shown with the enemy.
// Ids follow the elite affix ids of the enemy overhaul. Old saves can still carry ironbound, inkwarded and fleet.
export const ELITE_STYLE = Object.freeze({
  ironbound: { tag: 'Ironbound', color: '#c3ccd8', aura: 'plates', line: 'Plated: blows glance off.' },
  inkwarded: { tag: 'Inkwarded', color: '#8f7cf0', aura: 'runes', line: 'Spell-proof: magic slides off.' },
  fleet: { tag: 'Fleet', color: '#9ff0c8', aura: 'trail', line: 'Quick on its feet.' },
  volatile: { tag: 'Volatile', color: '#ff8a3d', aura: 'sparks', line: 'Bursts when it dies. Back away.' },
  vengeful: { tag: 'Vengeful', color: '#ff5a6a', aura: 'spikes', line: 'Enrages when an ally falls.' },
  shielded: { tag: 'Shielded', color: '#8fd0ff', aura: 'dome', line: 'Break the ward first.' },
  summoner: { tag: 'Summoner', color: '#d79bff', aura: 'sparks', line: 'Calls two minions once.' },
  mirror: { tag: 'Mirror', color: '#e8f4ff', aura: 'dome', line: 'Reflects one kind of shot.' },
  hunter: { tag: 'Hunter', color: '#ffd27a', aura: 'trail', line: 'Always moves to your flank.' }
});

const FALLBACK = Object.freeze({ tag: 'Elite', color: '#ffd085', aura: 'ring', line: '' });

// The affix definition (src/encounters/elites.js) may carry its own `name`, `aura` colour and `text` line; those win
// over the table above. The table keeps the aura kind (ring, dome, sparks, trail) and covers affixes without text.
// A tag colour that reads on every land: the aura colour, lifted toward white until it is bright enough for the dark
// text shadow of the world labels (the Archive floor and a deep violet aura would otherwise swallow the name).
export function readableColor(color, minimum = .56) {
  const match = /^#([0-9a-f]{6})$/i.exec(color ?? '');
  if (!match) return '#ffd085';
  let [r, g, b] = [0, 2, 4].map(i => parseInt(match[1].slice(i, i + 2), 16));
  const luma = () => (.2126 * r + .7152 * g + .0722 * b) / 255;
  for (let i = 0; i < 8 && luma() < minimum; i++) [r, g, b] = [r, g, b].map(v => Math.round(v + (255 - v) * .22));
  return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
}

export function eliteStyle(affix) {
  const id = affix?.id ?? affix;
  const base = Object.hasOwn(ELITE_STYLE, id) ? ELITE_STYLE[id] : { ...FALLBACK, tag: id ? String(id) : FALLBACK.tag };
  const style = !affix || typeof affix !== 'object' ? base : { ...base, tag: affix.name ?? base.tag, line: affix.text ?? base.line,
    color: typeof affix.aura === 'string' ? affix.aura : base.color };
  return { ...style, text: readableColor(style.color) };
}
