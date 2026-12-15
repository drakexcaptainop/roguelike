// Oss, the Ferryman: crossings between L3 and L7 paid in sigils, the passenger he waits for and how it ends.
import { NPCS } from '../world/stage-two.js';

const PAGE = 4;
const reply = (text, step, more = {}) => ({ kind: 'oss', text, value: { step, ...more } });
const leave = { kind: 'close', text: 'Leave' };
const say = (text, replies) => ({ title: NPCS.oss.name, icon: 'oss', text, replies });

// Where the boat can go from here. The long river to Gallowmere opens as a reward and only while the ferry stands.
export function ferryDestinations(game) {
  const here = game.room.screen.id;
  const river = game.openedGates.has('ferry-to-gallowmere') && game.campaign.data.oss.state === 'waiting';
  if (here === 'L3') return ['L7', ...(river ? ['G1'] : [])];
  if (here === 'L7') return ['L3', ...(river ? ['G1'] : [])];
  return here === 'G1' && river ? ['L3'] : [];
}

const trip = (game, to) => to === 'G1' ? 'Take the long river to Gallowmere' :
  game.room.screen.id === 'G1' ? 'Cross back to the Lagoon' : 'Cross the water';

// The sigils Oss will take. He never takes the last one; once the price has dropped he takes a single level.
export function ferryPayments(game) {
  const { learned } = game.player;
  const reduced = game.campaign.data.oss.kept;
  return [...learned].filter(([, level]) => learned.size > 1 || (reduced && level > 1));
}

const price = (game, id) => {
  const name = game.catalog.abilities.get(id).name;
  return game.campaign.data.oss.kept && game.player.learned.get(id) > 1 ? 'one level of ' + name : name;
};

function rewardPage() {
  return say('At last he looks up, past you, to the stern. “There you are.” She has sat there the whole time. ' +
    '“The boat stops with us,” says Oss. “Take what I kept for the fare: the coin, or the trick of being in two places.”',
  [reply('Take the Passenger’s Coin', 'coin'), reply('Learn Shadow Swap', 'swap')]);
}

export function ferryPage(game, { step = 'main', page = 0, id, to } = {}) {
  const oss = game.campaign.data.oss;
  if (oss.state === 'parting') return rewardPage();
  const payments = ferryPayments(game);
  if (step === 'pay') {
    const pages = Math.max(1, Math.ceil(payments.length / PAGE));
    const shown = payments.slice(page % pages * PAGE, (page % pages + 1) * PAGE);
    return say('“Choose what stays in the boat. What you pay does not come back.”', [
      ...shown.map(([ability]) => reply('Give ' + price(game, ability), 'confirm', { id: ability, to })),
      ...(pages > 1 ? [reply('Show other sigils', 'pay', { page: page + 1, to })] : []),
      { kind: 'close', text: 'Not today' }
    ]);
  }
  if (step === 'confirm') {
    return say('“' + price(game, id) + '. You will not remember having it. Say so again.”',
      [reply('Pay and cross', 'cross', { id, to }), reply('Choose something else', 'pay', { to }), leave]);
  }
  if (step === 'truth') {
    return say('His pole stops in the water. “Careful. If you tell me, I will remember. Then I go, ' +
      'and the boat goes with me. There will be no more crossings.”',
    [reply('Tell him. Let the ferry end', 'tell'), { kind: 'close', text: 'Not yet' }]);
  }
  const replies = [];
  if (payments.length) {
    for (const destination of ferryDestinations(game)) replies.push(reply(trip(game, destination), 'pay', { to: destination }));
  }
  if (game.journal.has('passenger-ledger') && !oss.kept) {
    replies.push(reply('Tell him what the ledger says', 'truth'), reply('Keep it from him', 'keep'));
  }
  replies.push(leave);
  const greeting = step === 'kept' ?
    '“Nothing? No.” He works the pole. “You are kind to sit quiet. One level of a sigil will do for the fare now.”' :
    oss.crossings ? '“Across again?” He does not look up. “I still cannot think of the name.”' :
      '“Across costs a memory. You pick it.” He does not look up. “I am waiting for someone. I had their name once.”';
  return say(greeting + (payments.length ? '' : ' “You carry only one thing. I will not take the last.”'), replies);
}

// Returns false when refused, a page to show next, or true when the conversation is over.
export function ferryChoose(campaign, value) {
  const { game, data } = campaign;
  const oss = data.oss;
  const { step, id, page, to } = value;
  if (step === 'coin' || step === 'swap') {
    if (oss.state !== 'parting') return false;
    oss.state = 'gone';
    if (step === 'coin') {
      campaign.reward('relic', 'passenger-coin');
      campaign.note('ferry-coin');
    } else {
      game.learnMovement('shadow-swap');
      campaign.note('oss-swap');
    }
    return true;
  }
  if (oss.state !== 'waiting') return false;
  if (step === 'pay' || step === 'truth') return ferryPage(game, { step, page, to });
  if (step === 'confirm') {
    return ferryPayments(game).some(([ability]) => ability === id) && ferryPage(game, { step, id, to });
  }
  if (step === 'keep') {
    if (oss.kept || !game.journal.has('passenger-ledger')) return false;
    oss.kept = true;
    campaign.flag('ossKept');
    campaign.note('oss-kept');
    giveSwap(campaign);
    return ferryPage(game, { step: 'kept' });
  }
  if (step === 'tell') {
    if (oss.kept || !game.journal.has('passenger-ledger')) return false;
    oss.state = 'parting';
    campaign.flag('ossReleased');
    campaign.note('oss-released');
    return rewardPage();
  }
  if (step === 'cross') return cross(campaign, id, to);
  return false;
}

// Keeping him company earns Shadow Swap after the third crossing.
function giveSwap(campaign) {
  const { game, data: { oss } } = campaign;
  if (!oss.kept || oss.crossings < 3 || !game.learnMovement('shadow-swap')) return;
  campaign.note('oss-swap');
  campaign.notice('Oss shows you how he leaves himself on one bank. You learn Shadow Swap.');
}

function cross(campaign, id, to) {
  const { game, data: { oss } } = campaign;
  const destinations = ferryDestinations(game);
  const destination = destinations.includes(to) ? to : destinations[0];
  if (!destination || !ferryPayments(game).some(([ability]) => ability === id)) return false;
  const { player } = game;
  const level = player.learned.get(id);
  if (oss.kept && level > 1) {
    player.learned.set(id, level - 1);
    for (const slot of player.slots) if (slot?.id === id) slot.level = level - 1;
  } else {
    player.learned.delete(id);
    player.slots = player.slots.map(slot => slot?.id === id ? null : slot);
    // Losing the only equipped sigil leaves another one ready.
    if (!player.slots.some(Boolean)) {
      const [other, rank] = [...player.learned][0];
      player.slots[0] = { id: other, level: rank, remaining: 0 };
    }
  }
  game.emit('loadout', { slots: player.slots });
  oss.crossings++;
  campaign.note('oss-paid');
  game.opening = false;
  game.enterRoom(destination);
  const boat = NPCS.oss.path.find(point => point.screen === destination);
  game.room.entry = game.groundPoint({ x: boat.x - 34, y: boat.y + 30 }, player.radius);
  Object.assign(player, game.room.entry, { lastDryPoint: game.room.entry });
  campaign.notice('The boat grounds. Something you knew stays in it.');
  giveSwap(campaign);
  // After the third crossing the river itself is offered, as long as the ferry still runs.
  if (oss.crossings >= 3 && oss.state === 'waiting' && !game.openedGates.has('ferry-to-gallowmere')) {
    game.openedGates.add('ferry-to-gallowmere');
    campaign.note('oss-river');
    campaign.notice('“The river runs on,” says Oss, “past the lagoon, to a gate where the bells ring for the dead. I can take you there.”');
  }
  return true;
}
