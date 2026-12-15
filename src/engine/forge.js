const FLASK_CAP = 6;

export function forgeOffers(game) {
  const { player, flask, forgeHealthPurchases } = game;
  const upgrades = [...player.learned].map(([id, level]) => {
    const ability = game.catalog.abilities.get(id);
    return {
      id, kind: 'ability', name: ability.name, level, next: Math.min(level + 1, ability.maxLevel),
      cost: 45 + 30 * (level - 1), capped: level >= ability.maxLevel
    };
  });
  const plot = game.campaign.data;
  const price = base => Math.ceil(base * (plot.bellows === 'returned' ? .8 : plot.bellows === 'sold' ? 1.35 : 1) *
    (plot.jar === 'delivered' ? 1.2 : 1));
  const reforges = plot.bellows === 'returned' ? [...player.relics].map(id => ({
    id: 'reforge-' + id, relic: id, kind: 'reforge', name: game.catalog.relics.get(id).name,
    cost: 66, capped: plot.reforged.includes(id)
  })) : [];
  // The Kiln Brand is only ever offered again to someone who has already earned it.
  const available = game.catalog.infusions.list.filter(infusion => !infusion.exclusive || game.deadBosses.has('last-kiln'));
  const infusions = plot.bellows === 'returned' ? available.map(infusion => ({
    id: 'infuse-' + infusion.id, infusion: infusion.id, kind: 'infusion', name: infusion.name + ' infusion',
    cost: 75, capped: player.infusion === infusion.id
  })) : [];
  return [
    { id: 'health', kind: 'health', name: 'Temper your frame', cost: 40 + 30 * forgeHealthPurchases, amount: 8 },
    { id: 'flask', kind: 'flask', name: 'Fit a flask chamber', cost: 65 + 25 * (flask.max - 3), limit: FLASK_CAP, capped: flask.max >= FLASK_CAP },
    ...upgrades, ...reforges, ...infusions
  ].map(offer => ({ ...offer, cost: price(offer.cost) }));
}
