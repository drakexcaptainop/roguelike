const point = (screen, x, y) => ({ screen, x, y });

export const NPCS = Object.freeze({
  fennick: { name: 'Fennick, the Kettle Smith', color: '#d69b68' },
  mara: { name: 'Mara, the Mapmaker', color: '#86b9ad', path: [
    point('M5', 631, 184), point('W6', 611, 306), point('R3', 253, 236), point('L4', 660, 340), point('D3', 420, 430)
  ], prompts: [
    ['The old screen draws the same road every time. What did you see in its glass?', 'A bus that never comes home.'],
    ['I marked this glade twice. The two marks disagreed. What are those bark strips at the Treeline?', 'Names turned toward the trees.'],
    ['The water is warm around the cistern and cold everywhere else. What did the survey plate say?', 'There are buried names where the numbers should be.'],
    ['I cannot make myself read the plaque at the Reed Gate. What does it count?', 'The bells of a city that sank.'],
    ['I will not go into the Card Hall. Tell me what is stamped on those cards.', 'Withdrawn. All of them.']
  ] },
  pim: { name: 'Pim, the Mushroom Squire', color: '#df926e', path: [
    point('M2', 243, 364), point('M4', 221, 267), point('W3', 732, 291), point('R4', 211, 270)
  ] },
  corvin: { name: 'Corvin, the Lantern Hunter', color: '#e8bd8b', path: [
    point('W6', 338, 212), point('W9', 626, 243), point('W4', 566, 305)
  ] },
  widow: { name: 'The Moth Widow', color: '#c7a0df', path: [
    point('R3', 730, 298), point('R5', 620, 317)
  ], archive: point('D8', 300, 330) },
  bram: { name: 'Bram', color: '#af9967' },
  bramble: { name: 'Bramble', color: '#d9c5b0', path: [point('M3', 638, 314)] },
  oss: { name: 'Oss, the Ferryman', color: '#7fc6c0',
    path: [point('L3', 268, 268), point('L7', 690, 152), point('G1', 330, 330)] },
  ilse: { name: 'Sister Ilse of the Last Candle', color: '#f1d9a0', path: [point('G3', 520, 262)] }
});

export const CHARTED_SECRETS = ['M10', 'W10', 'R5'];

const note = (source, title, text) => ({ source, title, text });
export const STAGE_TWO_NOTES = Object.freeze({
  'bellows-hint': note('Fennick', 'The missing bellows', 'Fennick still turns toward the shelf when he needs more air. He thinks his old bellows are in a Rootways cache.'),
  'bellows-returned': note('Fennick', 'A forge that breathes', 'The bellows are back at the kettle forge. Fennick has dropped his prices and offered to infuse my weapon or reforge my relics.'),
  'bellows-sold': note('Fennick', 'A cold hearth', 'The Widow took the bellows. Fennick says every fire will cost more from here on.'),
  'jar-warning': note('The Moth Widow', 'Something inside the jar', 'The jar clicks from the inside when Fennick’s name is spoken. I could keep its seal shut.'),
  'jar-delivered': note('Fennick', 'Ash in the forge', 'Something slipped out of the jar into the fire. The forge still opens, but Fennick has to spend more to keep it lit.'),
  'mara-meadows': note('Mara', 'Ink on old glass', 'Mara is mapping roads that the Meadows remember. She headed for the lanterns in Whisperwood.'),
  'mara-wood': note('Mara', 'Names along the edge', 'Mara leaves blank space for secrets that belong to other people. She thinks the old survey plates lie below the Hollow Trunk.'),
  'mara-under': note('Mara', 'The other side of the paper', 'Mara drew three places that were easy to miss. Her additions now appear on my chart.'),
  'mara-warning': note('Mara', 'A map pinned to a branch', 'Mara has waited once already. The ink is still wet. She says another missed meeting and she will go down alone.'),
  'mara-missing': note('Mara', 'The empty stool', 'The stool at the glade is empty. Mara took her lamp and went down alone.'),
  'mara-lost': note('Mara’s satchel', 'The last point on the map', 'Mara’s satchel was caught on a cistern rung. It holds three unfinished maps and a pen wrapped in dry cloth. Mara is gone.'),
  'pim-first': note('Pim', 'A shield with holes', 'Pim says the holes in the colander are for breathing. They want to test it in the Flower Ring.'),
  'pim-home': note('Pim', 'Home before the lanterns', 'Pim went back to Lanternrest. The colander rattled on every step until we were out of earshot.'),
  'pim-warning': note('Pim', 'A split colander', 'Pim’s shield is split. If they fall in the Beetle Tunnels, I need to go back for them.'),
  'pim-lost': note('Pim', 'A quiet colander', 'I left Pim down in the Beetle Tunnels. The colander was still there when the tunnels went quiet.'),
  'pim-complete': note('Pim', 'A knight’s keepsake', 'Pim stood their ground. They gave me the first rivet from their shield, polished with the edge of a sleeve.'),
  'corvin-first': note('Corvin', 'The borrowed stance', 'Corvin recognized the way my hands settled on a weapon. They asked me to meet them at the Thorn Gate.'),
  'corvin-warning': note('Corvin', 'The lowered lantern', 'Corvin yielded at the Thorn Gate. Their lantern was on the ground. I had time to decide.'),
  'corvin-killed': note('Corvin', 'A lantern with no hand', 'I took Corvin’s lantern after ending the duel. There will be no second conversation.'),
  'corvin-spared': note('Corvin', 'A hand left open', 'I spared Corvin. They still remember the person who taught me to stand like this.'),
  'corvin-invasion': note('Corvin', 'A light in the fallen giant', 'Corvin is waiting at the Fallen Giant. They remember what I said in the glade and intend to settle it.'),
  'widow-warning': note('The Moth Widow', 'Moths in the seams', 'At my second refusal, moths pushed through the Widow’s sleeves. She said one more no would open the curtain.'),
  'widow-defeated': note('The Moth Widow', 'The empty sleeves', 'The Widow’s sleeves fell in a heap. The roots stopped humming when I took her brooch.'),
  'goat-warning': note('Bram', 'The bell in the bus', 'Bramble’s bell is snagged in a dead bus. Bram says the scavengers will get there if I rest again or leave an open cage behind.'),
  'goat-rescued': note('Bramble', 'A bell that argues back', 'Bramble insists the rescue was a negotiation. Bram only says the bell sounds like itself again.'),
  'goat-lost': note('Bram', 'One voice at the stall', 'Bram came back without the goat. He lays out two cups before putting one away.'),
  'mara-lost-deep': note('Mara’s satchel', 'The last point on the map', 'Mara’s satchel was floating between the flooded stacks. It holds unfinished maps and a pen wrapped in dry cloth. Mara is gone.'),
  'mara-lagoon': note('Mara', 'A map with the water left white', 'Mara waits by the statue heads. She draws the roofs of the Lagoon and leaves the streets under them blank.'),
  'mara-archive': note('Mara', 'Ink among the shelves', 'Mara has set up in the flooded stacks. She will not read a single label, so she asks me to.'),
  'mara-rope': note('Mara', 'The surveying line', 'Mara gave me her surveying line and hook. “I am done going first.” I can Grapple to anchor posts.'),
  'oss-first': note('Oss', 'A fare paid in memory', 'Oss ferries between the landing and Idol Inlet for one sigil, which is forgotten for good. He waits for someone whose name he has paid away. The Archive may have written it down.'),
  'oss-paid': note('Oss', 'What stayed in the boat', 'I paid Oss and crossed. I know there was something else I could do.'),
  'oss-kept': note('Oss', 'Sitting quiet', 'I did not tell Oss what the ledger says. The ferry goes on, and costs less.'),
  'oss-released': note('Oss', 'He looked up', 'I told Oss about Ila. She was in the stern. The ferry will not run again.'),
  'oss-swap': note('Oss', 'Both banks', 'Oss taught me to leave a likeness behind and return to it: Shadow Swap.'),
  'oss-river': note('Oss', 'The long river', 'Oss says the river runs on past the Lagoon to a gate where bells ring for the dead. He can take me there for the usual fare.'),
  'ilse-first': note('Sister Ilse', 'A candle with no wax', 'Sister Ilse keeps the Last Candle in a chapel window in Gallowmere. She needs moonwax, three times, and says it is for the street.'),
  'ilse-fed': note('Sister Ilse', 'A brighter flame', 'I gave Sister Ilse wax. The candle is brighter and her smile arrived a moment after her face.'),
  'ilse-warning': note('Sister Ilse', 'The third feeding', 'Her flame burns a different color. One more piece of wax would bind the candle to her for good, and Gallowmere would pay for it. I could let it go out instead.'),
  'ilse-kept': note('Sister Ilse', 'A candle that stays lit', 'I fed the candle a third time. Ilse is herself, still, and the mourners of Gallowmere walk a little harder than they did.'),
  'ilse-out': note('Sister Ilse', 'The flame goes out', 'I let the Last Candle go out. Ilse turned toward the window, and what looked back was not a sister.'),
  'ilse-slain': note('Sister Ilse', 'What was left in the window', 'Sister Ilse is gone. The candle burns down to its dish, and the mourners are no harder than before.'),
  'ilse-gift': note('Sister Ilse', 'A parting gift', 'Ilse’s gift is mine to carry. The Last Candle will not need me to keep it.'),
  'ember-found': note('The Last Kiln', 'A coal that never cools', 'The Last Kiln left a black ember. Fennick would know what it is, and what it would cost him.'),
  'ember-given': note('Fennick', 'The last thing he forged', 'Fennick took the black ember in bare hands and made a hammer from it. The forge is cold and so is the kettle. There will be no more smith.'),
  'ember-kept': note('Fennick', 'He would not take it', 'Fennick would not forge the black ember. I keep it, warm in my pack, for whatever comes at the end.'),
  'bell-warden-down': note('Bell Warden', 'A lift with its chain cut', 'The Bell Warden has fallen. The bell tower lift hums, but its chain is cut above. I cannot go up it yet.'),
  'ferry-coin': note('Oss', 'The last fare', 'Oss gave me the coin he had kept for the fare, and pushed off.')
});

const event = (name, model, color, announce, text, options, extra = {}) =>
  ({ name, model, color, announce, text, options, ...extra });

export const INCIDENTS = Object.freeze({
  traveler: event('Wounded traveler', 'traveler', '#cda990', 'A torn sleeve stirs beside the path.',
    'The traveler holds a strip of cloth over a wound. The cloth is dry. Their other hand is beneath a pile of leaves.',
    ['Offer a flask charge', 'Take the loose purse'], { enemies: ['bramble-stalker','rust-tinker'], reward: ['echoes', 35] }),
  duel: event('Duelist’s circle', 'circle', '#e7b785', 'Someone has hammered a blade into a ring of flat stones.',
    '“One fight,” says the old duelist. “No bell and no audience. If you win, take my spear.”',
    ['Enter the ring'], { enemies: ['lantern-duelist'], reward: ['weapon', 'spear'] }),
  shrine: event('Shrine of bargains', 'shrine', '#b397d9', 'The stone shrine breathes in when you breathe out.',
    'A carved mouth opens. Give up 10 maximum HP and it will part with a Moonlight infusion.',
    ['Offer 10 maximum HP'], { reward: ['infusion', 'moonlight'] }),
  caravan: event('Caravan under attack', 'cart', '#d9a577', 'A wagon wheel turns in the air. Someone is calling for a hand.',
    'The trader is under the overturned axle. Break the raiders’ hold before they finish pulling the wagon apart.',
    ['Guard the wagon', 'Collect the spilled crate'], { enemies: ['rust-tinker','bramble-stalker'], reward: ['discount', 55] }),
  chest: event('Singing chest', 'chest', '#f0c582', 'A chest is singing the last note of a song.',
    'The lock rattles in time. Something in the grass is answering its tune.',
    ['Unlatch the chest'], { enemies: ['gumroot','bramble-stalker'], reward: ['ability', 'spore-lamp'] }),
  child: event('Lost child’s echo', 'echo', '#94c9e8', 'Small wet footprints stop halfway across the ground.',
    'The echo asks where the stones are. Walk it to the memory of a Waycairn at the far side of the screen.',
    ['Walk with the echo'], { enemies: ['bramble-stalker'], reward: ['infusion', 'frost'] }),
  mirror: event('Mirror stranger', 'mirror', '#c5a9e7', 'Your reflection takes one step after you stop.',
    'It carries your weapon and the same sigils. The glass bows outward as it waits for you to touch it.',
    ['Touch the mirror'], { reward: ['ability', 'glassbound-seam'] }),
  moonfall: event('Moonfall', 'moonfall', '#bce8d5', 'A pale fragment cuts a furrow in the ground.',
    'The fragment is small enough to hold. Its light has drawn a hungry ring around the impact.',
    ['Hold the crater'], { enemies: ['shellback','bog-witch','bramble-stalker'], reward: ['ability', 'starfall'] })
});

const reply = (kind, text, value) => ({ kind, text, value });
const leave = reply('close', 'Leave');
const offer = (npc, text, ...replies) => ({ title: NPCS[npc].name, icon: npc, text, replies });
const inspect = (title, icon, text, ...replies) => ({ title, icon, text, replies });
const bramShop = reply('market', 'Look at the goods', 'bram');

export const STAGE_PAGES = Object.freeze({
  bellows: inspect('Fennick’s bellows', 'bellows', 'A kettle is stamped into the leather. A warm breath lifts the dust from one fold.',
    reply('bellows', 'Take the bellows'), leave),
  'mara-warning': inspect('Mara’s pinned map', 'mara', STAGE_TWO_NOTES['mara-warning'].text, leave),
  'mara-satchel': inspect('Mara’s satchel', 'mara', STAGE_TWO_NOTES['mara-lost'].text,
    reply('satchel', 'Study the unfinished charts'), leave),
  'mara-charted': offer('mara', 'Use the empty margins. The things worth finding seldom sit on a straight road. I am going on to the water next.', leave),
  'mara-roped': offer('mara', 'You kept every meeting. The hook will hold on any anchor post. Go on; I am drawing.', leave),
  'forge-cold': inspect('The cold forge', 'fennick', 'The anvil is clean. The bellows hang open. A scorch on the floor has the shape of someone who stood very still. There is no smith now.', leave),
  'fennick-ember': inspect('Fennick, the Kettle Smith', 'fennick',
    'Fennick holds the black ember to the light and does not blink. “I know this coal. It lit the kiln that burned the city’s grief. I could forge a hammer from it that would break nearly anything.” ' +
    'He sets it down. “The coal would take my hands and then the rest of me. No more kettles, no more forge. I will not do it unless you ask me to. And I would rather you did not.”',
    reply('ember-insist', 'Ask him to forge it anyway'), reply('ember-keep', 'Keep the ember'), leave),
  'forge-soot': inspect('Soot on the tools', 'fennick', STAGE_TWO_NOTES['jar-delivered'].text, leave),
  'pim-meeting': offer('pim', 'Fennick made holes in my shield on purpose. We can test them in the Flower Ring!',
    reply('pim-come', 'Come with me'), reply('pim-home', 'Stay where it’s safe'), leave),
  'pim-home': offer('pim', 'I am teaching the square what a victory march sounds like. It needs practice.', leave),
  'pim-down': offer('pim', '“I can still stand. Here, give me the arm without the shield.”',
    reply('pim-revive', 'Help Pim up'), leave),
  'pim-memorial': inspect('The quiet colander', 'pim', STAGE_TWO_NOTES['pim-lost'].text, leave),
  'corvin-meeting': offer('corvin', 'I know that stance. I knew the person who taught it. Meet me at the Thorn Gate before I forget the difference.',
    reply('corvin-trust', 'I’ll come. You can tell me more.'), reply('corvin-threat', 'Come armed.'), leave),
  'corvin-challenged': offer('corvin', 'To the yield. I want to know whether your hands remember that too.',
    reply('corvin-fight', 'Draw'), leave),
  'corvin-yielded': offer('corvin', 'Enough. Look at my hand. Nothing in it but light.',
    reply('corvin-spare', 'Offer a hand'), reply('corvin-kill', 'Take the lantern'), leave),
  'corvin-invasion': offer('corvin', 'You asked me to come armed. I yielded once. This time the lantern stays in my hand.',
    reply('corvin-fight', 'Face Corvin'), leave),
  'corvin-busy': offer('corvin', 'I said a duel. Clear the ground and we can settle it properly.', leave),
  'widow-hunt': offer('widow', 'One more step and you may see what is filling the sleeves.',
    reply('widow-fight', 'Step behind the curtain'), leave),
  'widow-refused': offer('widow', 'I heard you. Come back when the stones have had time to remember.',
    reply('market', 'Inspect the cursed relics', 'widow'), leave),
  'widow-carried': offer('widow', 'Keep the jar upright. It knows the difference between a furnace and daylight.',
    reply('market', 'Inspect the cursed relics', 'widow'), leave),
  'widow-delivered': offer('widow', 'I smell a kettle on you. You have done what the jar asked.',
    reply('market', 'Inspect the cursed relics', 'widow'), leave),
  'widow-bargain': offer('widow', 'Would you carry a sealed jar to the smith? His fire is very good at remembering names.',
    reply('market', 'Inspect the cursed relics', 'widow'), reply('widow-jar', 'Take the jar'), reply('widow-refuse', 'Refuse the jar')),
  'widow-warning': offer('widow', 'The moths have heard you twice. Say no again and we will see who opens the curtain.',
    reply('market', 'Inspect the cursed relics', 'widow'), reply('widow-jar', 'Take the jar'), reply('widow-refuse', 'Refuse the jar')),
  'bram-meeting': offer('bram', 'That goat has gone looking for the bus at the Graveyard. If his bell stops, he is in trouble.',
    bramShop, reply('goat-invite', 'Ask where Bramble went'), leave),
  'bram-saved': offer('bram', 'Bramble set the prices. I took a little off when his back was turned.', bramShop, leave),
  'bram-lost': offer('bram', 'The little cup is for sale too. I do not know why I keep putting it on the counter.', bramShop, leave),
  bramble: offer('bramble', 'Ask him about the prices. Ask me about their value. Those are two different conversations.', leave),
  'goat-cage': inspect('Bramble’s cage', 'bramble',
    'Bramble is wedged behind a bus door. A scavenger is trying its luck at the window.', reply('goat-rescue', 'Open the cage'), leave),
  'goat-bell': inspect('Bramble’s bell', 'bramble', STAGE_TWO_NOTES['goat-lost'].text, leave)
});
