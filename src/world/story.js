export const OPENING_LINE = 'You wake beside a cairn. The moon is cracked, and the stones answer before your name does.';

export const JOURNAL_NOTES = Object.freeze({
  waking: { title: 'Waking at the Old Cairn', source: 'Old Cairn', text: OPENING_LINE },
  choir: { title: 'A name given to the moon', source: 'Old Cairn',
    text: 'The Moon Choir once laid stones like these to call back memories entrusted to the moon. If the cairn knows my name, it has yet to say it.' },
  'loud-age': { title: 'The last bus', source: 'Sleeping Screen',
    text: 'The glass shows a bus arriving at a street that no longer exists. Someone has scratched HOME into the handrail. The Meadows kept that feeling long after the city fell.' },
  'forest-secrets': { title: 'The names turned inward', source: 'Treeline',
    text: 'Each strip of bark carries a name on the side facing the trunk. In Whisperwood even a name can be a secret. Whoever hung them wanted the trees to remember.' },
  'buried-memories': { title: 'The Surveyor’s marks', source: 'Root Stair',
    text: 'The old survey plate marks buried names where there should be measurements. Below the forest, things people tried to forget still make their way through the roots.' },
  'fennick-keeping': { title: 'What the Choir would not let go', source: 'Fennick',
    text: 'Fennick says the Choir put the dead, their grudges and their nightmares in the moon. The Keeper refused to let any of it go. Then the moon cracked. Fennick thinks his missing bellows are in a Rootways cache.' },
  'fennick-mother': { title: 'A heart from the Meadows', source: 'Fennick',
    text: 'Fennick knew what the Jam Heart was by its warmth. The Meadows took the memories of childhood, and Mother Gumroot had been holding on to more than she could bear.' },
  'fennick-surveyor': { title: 'A shard from the Rootways', source: 'Fennick',
    text: 'Fennick says the Surveyor’s shard is part of the cracked moon. Three such fragments can open the way to the Cathedral.' },
  'fennick-both': { title: 'The way to the Cathedral', source: 'Fennick',
    text: 'The Jam Heart and the Surveyor’s shard came from very different memories. Fennick says three moon shards are enough to open the way to the Cathedral.' },
  'sunk-city': { title: 'The city under the water', source: 'Reed Gate',
    text: 'The plaque counts the bells of a city by name. The Lagoon soaked up the memory of losing it, and the roofs still break the surface where the bells hung.' },
  'filed-away': { title: 'Withdrawn from circulation', source: 'Card Hall',
    text: 'Every card is stamped WITHDRAWN. Someone’s bad night, someone’s brother, a whole winter. The Archive is where people put what they tried to bury.' },
  unfiled: { title: 'The index of the unfiled', source: 'Reading Stair',
    text: 'The terminal lists what has no shelf yet. The last line is updated with today’s date and reads VISITOR, STILL REMEMBERING.' },
  'passenger-ledger': { title: 'The passenger ledger', source: 'Quiet Desk',
    text: 'Ferryman: Oss. Passenger: his daughter, Ila. Boarded. Arrival never entered. A later note says that she sits in the stern still, and that he has not looked up.' },
  'fennick-vane': { title: 'A shard from the Lagoon', source: 'Fennick',
    text: 'Fennick turned the Dial’s shard over twice. The moon, he says, had been keeping the drowning of a whole city in it.' },
  'fennick-catalog': { title: 'A shard from the Archive', source: 'Fennick',
    text: 'Fennick would not touch the Catalog’s shard. Everything anyone filed away was filed against it, he says.' },
  'fennick-three': { title: 'Three shards', source: 'Fennick',
    text: 'With three moon shards, Fennick says, the way to the Cathedral will open. He could not say when.' },
  'fennick-kiln': { title: 'A shard from the Cellars', source: 'Fennick',
    text: 'Fennick would not look at the Last Kiln’s shard for long. “That is what the city burned and could not bury,” he says. He does not say the Cathedral is any nearer.' },
  mourners: { title: 'The mourners’ register', source: 'Mourners’ Gate',
    text: 'The register at the gate lists every name that passed through to be mourned. After the first hundred the hand changes, and the entries stop giving a cause. Gallowmere soaked up the grief of people who would not stop.' },
  'last-candle': { title: 'The Last Candle', source: 'Chapel Square',
    text: 'A single candle sits in the chapel window and has never been allowed to go out. The wax around it is pale, and a little warm to the touch. Sister Ilse says it keeps the street from forgetting.' },
  mausoleum: { title: 'The quiet vault', source: 'Quiet Mausoleum',
    text: 'The vault tablets list the dead of Gallowmere with a bell for each. Under the last one someone has scratched: THEY STILL ARE RINGING. The mourners who would not stop became beasts, and the bells would not stop either.' },
  ossuary: { title: 'Tags on the shelves', source: 'Ossuary Hall',
    text: 'Every skull on the shelves wears a tag with a name and a date, and a second tag with a street. What Gallowmere would not bury, it sent here to be kept in order, and then to be burned.' },
  'why-kiln': { title: 'Why the kiln was lit', source: 'Cold Hearth',
    text: 'The hearth stones are scorched through. A note under the ashes explains it plainly: the bells would not stop, the dead would not lie still, and no one could bear to let the grief go. So they lit the kiln to burn all of it. The fire is the one thing in Gallowmere that never went out.' }
});

const LINES = {
  first: 'If you came to have your head mended, find a priest. If you came with echoes, put them on the bench.',
  mother: 'That Jam Heart still feels warm. Meadows remember being children. Mother Gumroot held more of it than she could bear.',
  surveyor: 'Set that shard down gently. The Surveyor dug up a piece of the moon. Find three pieces and the Cathedral will open.',
  both: 'Jam in one pocket, moon in the other. The heart will keep you on your feet. Three shards will get you to the Cathedral.',
  keeping: 'The Choir began by keeping names. Then it kept the dead, the grudges, the nightmares. The Keeper would let nothing go. You can see how that ended.',
  shop: 'I can strengthen your frame, fit another flask charge, or sharpen a sigil you already know.',
  vane: 'A second kind of damp on you. That shard drank a drowned city. Handle it like it could still weep.',
  catalog: 'Paper dust and a moon shard. Whatever got filed down there, you have let some of it out.',
  three: 'Three shards. So the way to the Cathedral will open. Do not ask me when; I mend kettles.',
  kiln: 'That shard is still warm. The Last Kiln burned what the city could not bear to bury. Four pieces of the moon now. I will not say the way is any closer.',
  ask: 'What happened to the moon?',
  browse: 'Show me the forge',
  leave: 'Leave',
  back: 'Back',
  close: 'Close'
};
const browse = { line: 'browse', action: 'shop' };
const leave = { line: 'leave', action: 'close' };
const hello = (line, note) => ({ line, note, replies: [browse, { line: 'ask', to: 'keeping' }, leave] });

export const STORY_FEATURES = Object.freeze({
  fennick: {
    name: 'Fennick, the Kettle Smith', label: 'Talk to Fennick', model: 'fennick', color: '#d69b68',
    starts: [
      { to: 'kiln', bosses: ['last-kiln'] },
      { to: 'three', bosses: ['root-surveyor', 'drowned-vane', 'unbound-catalog'] },
      { to: 'catalog', bosses: ['unbound-catalog'] },
      { to: 'vane', bosses: ['drowned-vane'] },
      { to: 'both', bosses: ['mother-gumroot', 'root-surveyor'] },
      { to: 'surveyor', bosses: ['root-surveyor'] },
      { to: 'mother', bosses: ['mother-gumroot'] },
      { to: 'first' }
    ],
    nodes: {
      first: hello('first'),
      mother: hello('mother', 'fennick-mother'),
      surveyor: hello('surveyor', 'fennick-surveyor'),
      both: hello('both', 'fennick-both'),
      vane: hello('vane', 'fennick-vane'),
      catalog: hello('catalog', 'fennick-catalog'),
      three: hello('three', 'fennick-three'),
      kiln: hello('kiln', 'fennick-kiln'),
      keeping: { line: 'keeping', note: 'fennick-keeping',
        replies: [browse, { line: 'back', to: 'start' }, leave] }
    }
  },
  'choir-rubbing': { name: 'Choir rubbing', label: 'Examine the rubbing', model: 'tablet', note: 'choir' },
  'sleeping-glass': { name: 'Sleeping glass', label: 'Examine the glass', model: 'terminal', note: 'loud-age' },
  'name-strips': { name: 'Bark names', label: 'Read the bark names', model: 'tags', note: 'forest-secrets' },
  'survey-plate': { name: 'Buried survey plate', label: 'Read the survey plate', model: 'plate', note: 'buried-memories' },
  'drowned-plaque': { name: 'Drowned bell plaque', label: 'Read the plaque', model: 'plate', note: 'sunk-city' },
  'withdrawn-card': { name: 'Withdrawn cards', label: 'Read the cards', model: 'tags', note: 'filed-away' },
  'index-terminal': { name: 'Index terminal', label: 'Examine the terminal', model: 'terminal', note: 'unfiled' },
  'passenger-ledger': { name: 'Passenger ledger', label: 'Read the ledger', model: 'ledger', note: 'passenger-ledger' },
  'mourners-register': { name: 'Mourners’ register', label: 'Read the register', model: 'tablet', note: 'mourners' },
  'candle-window': { name: 'Chapel window', label: 'Look at the window', model: 'candle-window', note: 'last-candle' },
  'mausoleum-tablet': { name: 'Vault tablet', label: 'Read the tablet', model: 'plate', note: 'mausoleum' },
  'ossuary-tags': { name: 'Skull tags', label: 'Read the tags', model: 'tags', note: 'ossuary' },
  'cold-hearth': { name: 'Cold hearth', label: 'Read the note in the ash', model: 'terminal', note: 'why-kiln' }
});

export const FORGE_LINE = LINES.shop;

export function storyStart(id, defeated) {
  const feature = STORY_FEATURES[id];
  return feature.starts?.find(entry => (entry.bosses ?? []).every(boss => defeated.has(boss)))?.to ?? 'read';
}

export function storyPage(id, nodeId) {
  const feature = STORY_FEATURES[id];
  const node = feature.nodes?.[nodeId];
  if (node) return {
    title: feature.name, icon: feature.model, text: LINES[node.line], note: node.note,
    replies: node.replies.map(reply => ({ ...reply, text: LINES[reply.line] }))
  };
  if (nodeId === 'read' && feature.note) return {
    title: feature.name, icon: feature.model, text: JOURNAL_NOTES[feature.note].text,
    note: feature.note, replies: [{ action: 'close', text: LINES.close }]
  };
}
