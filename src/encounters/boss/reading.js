// What a boss notices about the player. One data-driven piece for every boss: the boss supplies the
// answers ({ healing, spamming, range }: { move, label }) and may override any number below.
export const READING = {
  // Never answer sooner than this after noticing, and forget a habit that could not be answered in time.
  delay: .4, expires: 2.2, settle: 1.2,
  healing: { cooldown: 9 },
  spamming: { cooldown: 8, casts: 3, castWindow: 11, attacks: 6, attackWindow: 6, spot: 55 },
  range: { cooldown: 7, far: 260, hold: 2.5 }
};

export const newReading = () => ({ drinking: false, castAt: -Infinity, attackedAt: -Infinity, casts: [], attacks: [],
  farSince: null, pending: null, ready: {} });

const unseen = player => player.hidden || player.submerged || player.isDecoy;

function notice(game, reading, habit, tune) {
  if (game.time < (reading.ready[habit] ?? 0) || (reading.pending && habit !== 'healing') ||
    reading.pending?.habit === habit) return;
  reading.pending = { habit, due: game.time + tune.delay, expires: game.time + tune.expires };
}

// Call every step, also while the boss is busy. `player` is the quarry: a decoy, a diver or a hidden
// player gives nothing away. Dodges are never read.
export function watchPlayer(game, enemy, reading, player, tune = READING) {
  const drinking = player.drinking > 0;
  const drank = drinking && !reading.drinking;
  const cast = player.castAt > reading.castAt;
  const attacked = player.attackedAt > reading.attackedAt;
  reading.drinking = drinking;
  if (cast) reading.castAt = player.castAt;
  if (attacked) reading.attackedAt = player.attackedAt;
  if (unseen(player) || game.time < game.room.enteredAt + tune.settle) {
    reading.farSince = null;
    return;
  }
  if (drank) notice(game, reading, 'healing', tune);
  const { casts: needed, castWindow, attacks, attackWindow, spot } = tune.spamming;
  if (cast) {
    reading.attacks = [];
    reading.casts = [...reading.casts.filter(entry => game.time - entry.at <= castWindow),
      { id: player.castId, at: game.time }];
    if (reading.casts.filter(entry => entry.id === player.castId).length >= needed) {
      reading.casts = [];
      notice(game, reading, 'spamming', tune);
    }
  }
  if (attacked) {
    reading.attacks = reading.attacks.filter(entry => game.time - entry.at <= attackWindow &&
      Math.hypot(entry.x - player.x, entry.y - player.y) <= spot);
    reading.attacks.push({ x: player.x, y: player.y, at: game.time });
    if (reading.attacks.length >= attacks) {
      reading.attacks = [];
      notice(game, reading, 'spamming', tune);
    }
  }
  if (Math.hypot(player.x - enemy.x, player.y - enemy.y) <= tune.range.far) reading.farSince = null;
  else {
    reading.farSince ??= game.time;
    if (game.time - reading.farSince >= tune.range.hold) {
      reading.farSince = game.time;
      notice(game, reading, 'range', tune);
    }
  }
}

// Call when the boss is free to act. Returns the answer to perform now, or null.
export function claimHabit(game, enemy, reading, player, answers, tune = READING) {
  const { pending } = reading;
  if (!pending) return null;
  if (game.time > pending.expires) reading.pending = null;
  if (!reading.pending || game.time < pending.due || unseen(player)) return null;
  reading.pending = null;
  const answer = answers[pending.habit];
  if (!answer) return null;
  reading.ready[pending.habit] = game.time + tune[pending.habit].cooldown;
  game.emit('bossRead', { boss: enemy, habit: pending.habit, label: answer.label });
  return answer;
}
