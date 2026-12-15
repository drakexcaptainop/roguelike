const subscriptions = new WeakMap();

function listenForRun(game, player, listeners) {
  let stops = subscriptions.get(player);
  if (!stops) {
    stops = [];
    subscriptions.set(player, stops);
    const stopRun = () => {
      for (const stop of stops) stop();
      subscriptions.delete(player);
    };
    stops.push(game.on('start', stopRun), game.on('mode', ({ mode }) => {
      if (mode === 'select') stopRun();
    }));
  }
  for (const [name, listener] of Object.entries(listeners)) {
    stops.push(game.on(name, event => {
      if (game.player === player && player.hp > 0) listener(event);
    }));
  }
}

function relic(id, name, icon, color, description, source, activate) {
  return {
    id, name, icon, color, description, kind: 'relic', ...source,
    collect({ game, player }) {
      player.relics ??= new Set();
      if (player.relics.has(id)) return false;
      player.relics.add(id);
      activate({ game, player, modify: (key, change) => game.modify(player, key, { ...change, source: id }) });
      return true;
    }
  };
}

function randomRelic(id, name, icon, color, description, minFloor, activate) {
  return relic(id, name, icon, color, description, { minFloor }, activate);
}

function ward(game, player, power, duration = 12) {
  game.applyStatus(player, 'shield', duration, { source: player, power });
}

export function grantGold(player, amount) {
  player.gold = (player.gold ?? 0) + amount;
}

export const relics = [
  relic('passenger-coin', 'The Passenger’s Coin', '◎', '#ffe38a',
    'Legendary. +20 max HP, +12% damage and +8 armor and magic resist. Oss kept it for the fare.', {},
    ({ game, player, modify }) => {
      modify('maxHp', { add: 20 }); modify('damage', { mult: 1.12 });
      modify('armor', { add: 8 }); modify('resist', { add: 8 });
      game.heal(player, 20);
    }),
  relic('pim-rivet', 'Colander Rivet', '✦', '#efa682', '+7 armor. Pim polished this rivet on a sleeve.', {},
    ({ modify }) => modify('armor', { add: 7 })),
  relic('corvin-lantern', 'Corvin’s Lantern', '✦', '#ffd290', '+10 magic resist and 6% attack speed.', {}, ({ modify }) => {
    modify('resist', { add: 10 }); modify('attackSpeed', { mult: 1.06 });
  }),
  relic('widow-brooch', 'Empty Sleeve Brooch', '✦', '#e1b6f7', '+12 magic resist and 8% lifesteal.', {}, ({ modify }) => {
    modify('resist', { add: 12 }); modify('lifesteal', { add: .08 });
  }),
  relic('moth-promise', 'Moth Promise', '✦', '#dbb5f9', '+22% base damage. Lose 12 maximum HP.', {}, ({ modify }) => {
    modify('damage', { mult: 1.22 }); modify('maxHp', { add: -12 });
  }),
  relic('hushed-coil', 'Hushed Coil', '✦', '#9edfe2', '+24% attack speed. Lose 13 armor.', {}, ({ modify }) => {
    modify('attackSpeed', { mult: 1.24 }); modify('armor', { add: -13 });
  }),
  relic('jam-heart', 'Jam Heart', '♥', '#ffad91', '+8 max HP. A warm stone from Mother Gumroot.',
    { boss: 'mother-gumroot' }, ({ game, player, modify }) => {
      modify('maxHp', { add: 8 });
      game.heal(player, 8);
    }),
  relic('seed-compass', 'Seed Compass', '✥', '#a8ed8b', '+12 max HP. Heal 12 HP on pickup.',
    { boss: 'root-surveyor' }, ({ game, player, modify }) => {
      modify('maxHp', { add: 12 });
      game.heal(player, 12);
    }),
  relic('counterweight-pin', 'Counterweight Pin', '⚓', '#dfb77a', '+12 armor.',
    { boss: 'drowned-vane' }, ({ modify }) => modify('armor', { add: 12 })),
  relic('open-index', 'Open Index', '▤', '#a8c3ff', 'Ability cooldowns are 10% shorter.',
    { boss: 'unbound-catalog' }, ({ game, player }) => listenForRun(game, player, {
      cast({ caster, ability }) {
        if (caster !== player) return;
        const slot = player.slots.find(entry => entry?.id === ability.id);
        if (slot) slot.remaining *= 0.9;
      }
    })),
  relic('warden-bell', 'Warden’s Clapper', '♪', '#e3c98a',
    'Enter every room with 14 Ward for 8 seconds, and +8 magic resist.', { boss: 'bell-warden' },
    ({ game, player, modify }) => {
      modify('resist', { add: 8 });
      listenForRun(game, player, { room() { ward(game, player, 14, 8); } });
    }),
  relic('kiln-heart', 'Kiln Heart', '✹', '#ff9b62', '+10% damage and +10 armor. It never cools.',
    { boss: 'last-kiln' }, ({ modify }) => {
      modify('damage', { mult: 1.1 }); modify('armor', { add: 10 });
    }),
  randomRelic('raincoil', 'Raincoil', '⌁', '#91dcd0', '+8% movement speed.', 3,
    ({ modify }) => modify('speed', { mult: 1.08 })),
  randomRelic('salt-glass', 'Salt Glass', '◇', '#c6d6f0', '+14 resistance.', 3,
    ({ modify }) => modify('resist', { add: 14 })),
  randomRelic('red-bead', 'Red Bead', '●', '#fd9294', '+10% weapon damage.', 4,
    ({ player }) => {
      const { weapon } = player.definition;
      player.definition = { ...player.definition, weapon: { ...weapon, damage: weapon.damage * 1.1 } };
    }),
  randomRelic('empty-ladle', 'Empty Ladle', '◕', '#e1bc87',
    'Once per room, a hit that leaves you below 35% HP heals you for 15% of max HP.', 4, ({ game, player }) => {
      let usedRoom;
      listenForRun(game, player, {
        damage({ target }) {
          const maxHp = game.stat(player, 'maxHp', player.maxHp);
          if (target === player && game.room !== usedRoom && player.hp < maxHp * 0.35) {
            usedRoom = game.room;
            game.heal(player, maxHp * 0.15);
          }
        }
      });
    }),
  randomRelic('monogram-stone', 'Monogram Stone', 'ᛟ', '#cab0fb',
    'Your first damaging ability each room deals 18% more raw damage.', 5, () => {}),
  randomRelic('kiln-pearl', 'Kiln Pearl', '◉', '#ffe0ad', 'Enter boss encounters with 30 Ward for 12 seconds.', 6,
    ({ game, player }) => listenForRun(game, player, {
      room({ room }) { if (room.boss) ward(game, player, 30); }
    })),
  randomRelic('swift-fletching', 'Swift Fletching', '➶', '#e2cf90', '+12% weapon attack speed.', 3,
    ({ modify }) => modify('attackSpeed', { mult: 1.12 })),
  randomRelic('marionette-knot', 'Marionette Knot', '∞', '#df97aa', '+6% lifesteal.', 5,
    ({ modify }) => modify('lifesteal', { add: 0.06 })),
  randomRelic('amber-lung', 'Amber Lung', '⬡', '#f2b960', 'Enter each room with 8 Ward for 6 seconds.', 3,
    ({ game, player }) => listenForRun(game, player, { room() { ward(game, player, 8, 6); } })),
  randomRelic('soot-ribbon', 'Soot Ribbon', '≈', '#cdc2b9', 'Dashing grants 20% movement speed for 1.5 seconds.', 3,
    ({ game, player, modify }) => listenForRun(game, player, {
      dash() { modify('speed', { mult: 1.2, duration: 1.5 }); }
    })),
  randomRelic('orchard-receipt', 'Orchard Receipt', '✿', '#d1eca2', 'Killing an enemy restores 2 HP.', 3,
    ({ game, player }) => listenForRun(game, player, {
      kill({ source, target }) { if (source === player && target.side === 'enemy') game.heal(player, 2); }
    })),
  randomRelic('tithe-button', 'Tithe Button', '⊙', '#f3ce70', 'Killing an enemy awards 1 gold.', 3,
    ({ game, player }) => listenForRun(game, player, {
      kill({ source, target }) { if (source === player && target.side === 'enemy') grantGold(player, 1); }
    })),
  randomRelic('chime-harness', 'Chime Harness', '♢', '#adcfeb',
    'Every third ability cast grants 10 armor and resistance for 4 seconds.', 5, ({ game, player, modify }) => {
      let casts = 0;
      listenForRun(game, player, {
        cast({ caster }) {
          if (caster !== player || ++casts % 3 !== 0) return;
          modify('armor', { add: 10, duration: 4 });
          modify('resist', { add: 10, duration: 4 });
        }
      });
    }),
  randomRelic('flint-mantle', 'Flint Mantle', '▴', '#f2ac82', 'Taking physical HP damage grants 12 armor for 2 seconds.', 5,
    ({ game, player, modify }) => listenForRun(game, player, {
      damage({ target, type }) {
        if (target === player && type === 'PHYSICAL') modify('armor', { add: 12, duration: 2 });
      }
    })),
  randomRelic('lacquer-ring', 'Lacquer Ring', '◌', '#b2a5df', 'Your first magical hit each room grants 12 Ward for 5 seconds.', 4,
    ({ game, player }) => {
      let usedRoom;
      listenForRun(game, player, {
        damage({ source, target, type }) {
          if (source !== player || target.side !== 'enemy' || type !== 'MAGICAL' || game.room === usedRoom) return;
          usedRoom = game.room;
          ward(game, player, 12, 5);
        }
      });
    }),
  randomRelic('moth-ledger', 'Moth Ledger', '❧', '#d1d6a0', 'Clearing a room restores 8% of max HP.', 5,
    ({ game, player }) => listenForRun(game, player, {
      clear() { game.heal(player, game.stat(player, 'maxHp', player.maxHp) * 0.08); }
    })),
  randomRelic('pilgrim-clasp', 'Pilgrim Clasp', '⊚', '#f6d7b1', 'Dashing below half HP grants 10 Ward for 4 seconds.', 4,
    ({ game, player }) => listenForRun(game, player, {
      dash() { if (player.hp < game.stat(player, 'maxHp', player.maxHp) / 2) ward(game, player, 10, 4); }
    })),
  randomRelic('echo-thimble', 'Echo Thimble', '⌂', '#a3e4db', 'Kills shave 0.25 seconds off active ability cooldowns.', 6,
    ({ game, player }) => listenForRun(game, player, {
      kill({ source, target }) {
        if (source !== player || target.side !== 'enemy') return;
        for (const slot of player.slots) {
          if (slot) slot.remaining = Math.max(0, slot.remaining - 0.25);
        }
      }
    }))
];

export { castWithRelics } from './monogram.js';
