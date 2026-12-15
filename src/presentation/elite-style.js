// What an elite looks like: a name tag, an aura colour and a one-line text that is shown with the enemy.
// Ids follow the elite affix ids of the enemy overhaul. Old saves can still carry ironbound, inkwarded and fleet.
export const ELITE_STYLE = Object.freeze({
  ironbound: { tag: 'Ironbound', color: '#c3ccd8', aura: 'ring', line: 'Plated: blows glance off.' },
  inkwarded: { tag: 'Inkwarded', color: '#8f7cf0', aura: 'ring', line: 'Spell-proof: magic slides off.' },
  fleet: { tag: 'Fleet', color: '#9ff0c8', aura: 'trail', line: 'Quick on its feet.' },
  volatile: { tag: 'Volatile', color: '#ff8a3d', aura: 'sparks', line: 'Bursts when it dies. Back away.' },
  vengeful: { tag: 'Vengeful', color: '#ff5a6a', aura: 'ring', line: 'Enrages when an ally falls.' },
  shielded: { tag: 'Shielded', color: '#8fd0ff', aura: 'dome', line: 'Break the ward first.' },
  summoner: { tag: 'Summoner', color: '#d79bff', aura: 'sparks', line: 'Calls two minions once.' },
  mirror: { tag: 'Mirror', color: '#e8f4ff', aura: 'dome', line: 'Reflects one kind of shot.' },
  hunter: { tag: 'Hunter', color: '#ffd27a', aura: 'trail', line: 'Always moves to your flank.' }
});

const FALLBACK = Object.freeze({ tag: 'Elite', color: '#ffd085', aura: 'ring', line: '' });

// The affix definition (src/encounters/elites.js) may carry its own `name`, `aura` colour and `text` line; those win
// over the table above. The table keeps the aura kind (ring, dome, sparks, trail) and covers affixes without text.
export function eliteStyle(affix) {
  const id = affix?.id ?? affix;
  const base = Object.hasOwn(ELITE_STYLE, id) ? ELITE_STYLE[id] : { ...FALLBACK, tag: id ? String(id) : FALLBACK.tag };
  if (!affix || typeof affix !== 'object') return base;
  return { ...base, tag: affix.name ?? base.tag, line: affix.text ?? base.line,
    color: typeof affix.aura === 'string' ? affix.aura : base.color };
}
