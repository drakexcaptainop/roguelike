// Each entry is a labeled value, in combat units, either constant or indexed by rank.
export function abilityValues(ability, level) {
  return Object.fromEntries(Object.entries(ability.ranks ?? {}).map(([key, { values }]) =>
    [key, Array.isArray(values) ? values[level - 1] : values]));
}

export function rankedAbility(rarity, id, name, icon, type, cooldown, description, ranks, cast) {
  const ability = { id, name, icon, rarity, type, cooldown, description, ranks, maxLevel: 3, stack: 'level' };
  return {
    ...ability,
    cast(event) {
      return cast({ ...event, stats: abilityValues(ability, event.level) });
    }
  };
}
