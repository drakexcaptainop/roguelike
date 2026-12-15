// Sister Ilse of the Last Candle: three requests for moonwax, a warning, and a choice between feeding the
// candle for good and letting it go out. Pages and choices go through the existing dialogue mechanism.
import { NPCS } from '../world/stage-two.js';

const REWARDS = ['flask', 'candle'];
const reply = (text, step, more = {}) => ({ kind: 'ilse', text, value: { step, ...more } });
const leave = { kind: 'close', text: 'Leave' };
const say = (text, replies) => ({ title: NPCS.ilse.name, icon: 'ilse', text, replies });

const ASKS = [
  '“A moment, traveler. The Last Candle is nearly down to the dish and I have no wax left. Moonwax, the pale kind, still a little warm. Would you bring me some? Only a little.”',
  '“You came back. Thank you.” Her smile arrives a moment after her face does. “It is brighter, is it not? Can you hear the street asking for its names? Bring me more. The candle is hungry.”',
  'Her hands will not stay still. “The last of it. It has to be the last, or it will never be the last.” The flame leans toward you. “Warning, traveler: feed it again and it is bound to me for good. It will not go out, and the street will pay for it. Or let it burn down. I would rather you chose.”'
];

const rewardPage = () => say('“Take what the candle can spare. One of them is yours, and the other is the street’s to keep.”',
  [reply('The blessed flask: it heals more', 'reward', { kind: 'flask' }), reply('Her candle: a weapon', 'reward', { kind: 'candle' }), leave]);

export function ilsePage(game, remains = false) {
  const { ilse } = game.campaign.data;
  if (remains) {
    return ilse.reward ? say('A cooling dish where the candle was. Nothing in it answers.', [leave]) :
      say('She is gone. In the dish the Last Candle burns very low, still warm, and something of hers is left beside it.',
        [reply('Take the flask she saved', 'reward', { kind: 'flask' }), reply('Take her candle', 'reward', { kind: 'candle' }), leave]);
  }
  if (ilse.state === 'kept') {
    return ilse.reward ? say('“The candle is steady. So am I.” She does not blink. “Gallowmere will go on. Thank you for staying.”', [leave]) :
      rewardPage();
  }
  if (ilse.state === 'out') {
    return say('The window is dark. What stands in front of it is wearing her habit and her face.',
      [reply('Face her', 'fight'), leave]);
  }
  const wax = game.campaign.data.ilse.wax;
  const note = wax ? '' : ' You carry no moonwax.';
  const feed = step => wax ? [reply('Give her moonwax (' + wax + ')', step)] : [];
  const letGo = ilse.fed >= 1 ? [reply('Let the candle go out', 'confirm-out')] : [];
  if (ilse.fed === 2) return say(ASKS[2] + note, [...(wax ? [reply('Give her the last moonwax', 'confirm-feed')] : []), ...letGo, leave]);
  return say(ASKS[ilse.fed] + note, [...feed('feed'), ...letGo, leave]);
}

// Returns false when refused, a page to show next, or true when the conversation is over.
export function ilseChoose(campaign, value) {
  const { game, data } = campaign;
  const { ilse } = data;
  const { step, kind } = value;
  if (step === 'reward') {
    if (!REWARDS.includes(kind) || ilse.reward || !['kept', 'dead'].includes(ilse.state)) return false;
    ilse.reward = kind;
    campaign.flag(kind === 'flask' ? 'ilseFlask' : 'ilseCandle');
    campaign.note('ilse-gift');
    if (kind === 'candle') campaign.reward('weapon', 'last-candle');
    else campaign.notice('Ilse presses a small flask into your hands. “Warm to the last swallow.”');
    return true;
  }
  if (ilse.state !== 'asking' && step !== 'fight') return false;
  if (step === 'feed') {
    if (ilse.fed >= 2 || ilse.wax < 1) return false;
    ilse.wax--;
    ilse.fed++;
    campaign.note('ilse-fed');
    if (ilse.fed === 2) {
      campaign.note('ilse-warning');
      campaign.notice('The candle burns a different color now. The next feeding cannot be undone.');
    }
    return ilsePage(game);
  }
  if (step === 'confirm-feed') {
    if (ilse.fed !== 2 || ilse.wax < 1) return false;
    return say('Her fingers close around yours. “It will not go out again. Neither will anything it is keeping.” ' +
      'She means the grief of the whole street. “If that is what you want, give it the wax.”',
    [reply('Feed the candle for good', 'keep'), leave]);
  }
  if (step === 'keep') {
    if (ilse.fed !== 2 || ilse.wax < 1) return false;
    ilse.wax--;
    ilse.fed = 3;
    ilse.state = 'kept';
    campaign.flag('ilseFed');
    campaign.flag('ilseKept');
    campaign.note('ilse-kept');
    campaign.notice('The flame stands straight and still. Along the street, something unseen draws a breath.');
    return rewardPage();
  }
  if (step === 'confirm-out') {
    if (ilse.fed < 1) return false;
    return say('“If it goes out, so do I,” she says, very quietly. “Or something does.” Her eyes do not leave the flame. “Think of the street.”',
      [reply('Let it go out', 'out'), leave]);
  }
  if (step === 'out') {
    if (ilse.fed < 1) return false;
    ilse.state = 'out';
    campaign.flag('ilseLetGo');
    campaign.note('ilse-out');
    campaign.notice('You snuff the Last Candle. Ilse turns toward the window.');
    campaign.ilseFight();
    return true;
  }
  if (step === 'fight') return ilse.state === 'out' && campaign.ilseFight();
  return false;
}
