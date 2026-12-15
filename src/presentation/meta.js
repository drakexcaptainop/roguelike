const KEY = 'hollow-cairn-record-v3';
const LEGACY_KEYS = ['hollow-cairn-record-v2', 'hollow-cairn-record-v1'];

export const CARD_FRAMES = Object.freeze([
  { id: 'iron', name: 'Cairn Iron', requirement: 'Available by default', unlocked: () => true },
  { id: 'moss', name: 'Whisperwood Jade', requirement: 'Chart 6 screens', unlocked: record => record.bestVisited >= 6 },
  { id: 'star', name: 'Stormspire Silver', requirement: 'Chart 13 screens', unlocked: record => record.bestVisited >= 13 },
  { id: 'kiln', name: 'Kiln Gold', requirement: 'Defeat Mother Gumroot', unlocked: record => record.gumrootWins > 0 }
]);

export function createMeta(storage) {
  const record = { journeys: 0, bestVisited: 0, bestKills: 0, gumrootWins: 0, unlocked: ['iron'], frame: 'iron' };
  const inherited = new Set();
  let saved;
  try {
    saved = JSON.parse(storage?.getItem(KEY));
    if (saved) {
      for (const key of ['journeys', 'bestVisited', 'bestKills', 'gumrootWins']) {
        if (Number.isSafeInteger(saved[key]) && saved[key] >= 0) record[key] = saved[key];
      }
      if (Array.isArray(saved.inherited)) for (const id of saved.inherited) inherited.add(id);
    } else {
      const legacy = LEGACY_KEYS.map(key => JSON.parse(storage?.getItem(key))).find(Boolean);
      if (legacy) {
        for (const id of Array.isArray(legacy.unlocked) ? legacy.unlocked : []) inherited.add(id);
        if (Array.isArray(legacy.inherited)) for (const id of legacy.inherited) inherited.add(id);
        if (legacy.bestFloor >= 2) inherited.add('moss');
        if (legacy.bestFloor >= 4) inherited.add('star');
        if (legacy.victories > 0) inherited.add('kiln');
        saved = { frame: legacy.frame };
      }
    }
  } catch {
    // Records remain available in memory when storage is blocked.
  }

  function refresh() {
    record.unlocked = CARD_FRAMES.filter(frame => inherited.has(frame.id) || frame.unlocked(record)).map(frame => frame.id);
  }

  function save() {
    refresh();
    try {
      storage?.setItem(KEY, JSON.stringify({ ...record, inherited: [...inherited] }));
    } catch {
      // Keep the record for this session.
    }
  }

  refresh();
  if (record.unlocked.includes(saved?.frame)) record.frame = saved.frame;
  return {
    record,
    equipFrame(id) {
      if (!record.unlocked.includes(id)) return false;
      record.frame = id;
      save();
      return true;
    },
    begin() {
      record.journeys++;
      save();
    },
    chart(count) {
      if (count <= record.bestVisited) return;
      record.bestVisited = count;
      save();
    },
    noteKills(count) {
      if (count <= record.bestKills) return;
      record.bestKills = count;
      save();
    },
    defeatGumroot() {
      record.gumrootWins++;
      save();
    }
  };
}
