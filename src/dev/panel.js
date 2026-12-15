import { eliteAffixes } from '../encounters/behaviors.js';
import { qualities } from '../heroes/weapons.js';
import { SLOT_KEYS } from '../engine/game.js';
import { emptyLoadout } from './sandbox.js';
import { enemyGroups } from '../encounters/lands/index.js';
import { roleStyle } from '../presentation/role-style.js';
import { eliteStyle } from '../presentation/elite-style.js';

function node(tag, props = {}, ...children) {
  const element = Object.assign(document.createElement(tag), props);
  element.append(...children);
  return element;
}

export function createPanel(game, root, { workshop, prefs, save, arena }) {
  const { catalog } = game;
  const mine = new Set(Object.values(workshop).flat().map(entry => entry.id));
  const label = entry => (mine.has(entry.id) ? '★ ' : '') + entry.name;
  const entries = registry => registry.list.map(entry => [entry.id, label(entry)]);
  const done = () => {
    if (!game.player) return;
    Object.assign(prefs, { classId: game.player.definition.id, arena: game.startScreen,
      loadout: game.loadout, options: game.options });
    save();
    document.activeElement?.blur();
    arena.focus({ preventScroll: true });
  };

  function select(options, value, onChange) {
    const box = node('select');
    // An entry `{ group, items }` becomes an optgroup of [id, text] pairs.
    const option = ([id, text]) => node('option', { value: id, textContent: text });
    for (const entry of options) {
      if (Array.isArray(entry)) box.append(option(entry));
      else box.append(node('optgroup', { label: entry.group }, ...entry.items.map(option)));
    }
    box.value = value;
    if (box.selectedIndex < 0) box.selectedIndex = 0;
    box.addEventListener('change', () => { if (game.player) onChange(box.value); done(); });
    return box;
  }
  const button = (text, act) => node('button', { type: 'button', textContent: text,
    onclick: () => { if (game.player) act(); done(); } });
  const row = (title, ...controls) => node('label', { className: 'dev-row' }, node('span', { textContent: title }), ...controls);
  const section = (title, ...children) => node('section', {}, node('h2', { textContent: title }), ...children);
  function toggle(title, key) {
    const box = node('input', { type: 'checkbox', checked: game.options[key] });
    box.addEventListener('change', () => { game.options[key] = box.checked; done(); });
    return node('label', { className: 'dev-check' }, box, title);
  }

  // The class dash first, then every movement in the catalog, workshop ones included.
  function movements(player) {
    const known = [...(catalog.movement?.values?.() ?? catalog.movement?.list ?? [])];
    const own = new Set(['class-dash', player.definition.dash.id, ...catalog.classes.list.map(hero => hero.dash.id)]);
    const others = known.filter(entry => !own.has(entry.id)).map(entry => [entry.id, label(entry)]);
    return [['class-dash', 'Class dash · ' + player.definition.dash.name],
      ...(others.length ? others : [['root-leap', 'Root Leap']])];
  }

  const readout = node('pre', { className: 'dev-readout' });
  const bossReadout = node('pre', { className: 'dev-readout' });
  let noticed;
  game.on('bossRead', ({ habit, label: line }) => { noticed = { habit, line, at: game.time }; });
  game.on('room', () => { noticed = undefined; });
  // Enemies grouped by land, each tagged with its role; old and test enemies follow in their own groups.
  const enemyLabel = entry => label(entry) + (roleStyle(entry.role) ? ' · ' + roleStyle(entry.role).label : '');
  const landed = new Set();
  const enemyIds = [...enemyGroups().map(land => {
    const items = land.ids.filter(id => catalog.enemies.has(id)).map(id => {
      landed.add(id);
      return [id, enemyLabel(catalog.enemies.get(id))];
    });
    return { group: land.name, items };
  }).filter(group => group.items.length),
  { group: 'Other', items: catalog.enemies.list.filter(entry => !landed.has(entry.id)).map(entry => [entry.id, label(entry)]) }]
    .filter(group => Array.isArray(group) || group.items.length);
  const enemyFlat = enemyIds.flatMap(group => group.items ?? [group]);
  const bossIds = entries(catalog.bosses);
  if (!catalog.enemies.has(prefs.enemy)) prefs.enemy = enemyFlat.some(([id]) => id === 'dummy-plain') ? 'dummy-plain' : enemyFlat[0][0];
  if (!catalog.bosses.has(prefs.boss)) prefs.boss = bossIds[0][0];
  prefs.count ??= 1;
  prefs.elite ??= '';
  prefs.danger ??= 2;
  prefs.last ??= prefs.enemy;
  game.setDanger(prefs.danger);

  const spawn = (id, at) => {
    prefs.last = id;
    const boss = catalog.bosses.has(id);
    game.spawn(id, { at, count: boss ? 1 : prefs.count, elite: boss ? '' : prefs.elite });
  };

  function build() {
    const player = game.player;
    const slots = player.slots.map((slot, index) => {
      const level = select([[1, 'I'], [2, 'II'], [3, 'III']], slot?.level ?? 1,
        value => game.setSlot(index, player.slots[index]?.id, Number(value)));
      return row(SLOT_KEYS[index], select([['', '— empty —'], ...entries(catalog.abilities)], slot?.id ?? '', id => {
        game.setSlot(index, id, Number(level.value));
        build();
      }), level);
    });
    root.replaceChildren(
      node('h1', { textContent: 'Test room' }),
      section('Character',
        row('Class', select(entries(catalog.classes), player.definition.id, id => {
          game.loadout = { ...emptyLoadout(), relics: game.loadout.relics };
          game.start(id);
          build();
        })),
        row('Weapon', select(entries(catalog.weapons), player.weapon.id,
          id => game.equipWeapon(id, game.loadout.quality))),
        row('Quality', select(Object.entries(qualities).map(([id, q]) => [id, q.name]), player.weapon.quality,
          quality => game.equipWeapon(player.weapon.id, quality))),
        row('Infusion', select([['', 'None'], ...entries(catalog.infusions)], player.infusion ?? '',
          id => game.equipInfusion(id))),
        row('Movement', select(movements(player), game.movementSkill, id => game.setMovement(id)))),
      section('Abilities', ...slots),
      section('Relics',
        row('Add', select([['', 'choose…'], ...entries(catalog.relics)], '', id => { game.addRelic(id); build(); })),
        node('p', { className: 'dev-note', textContent: [...player.relics].map(id => catalog.relics.get(id).name).join(', ') || 'None' }),
        button('Remove all relics', () => { game.loadout.relics = []; game.start(player.definition.id); build(); })),
      section('Enemies',
        row('Enemy', select(enemyIds, prefs.enemy, id => { prefs.enemy = prefs.last = id; })),
        row('Count', select([1, 2, 3, 5, 8].map(n => [n, n]), prefs.count, n => { prefs.count = Number(n); })),
        row('Elite', select([['', 'No'], ...eliteAffixes.map(a => [a.id, eliteStyle(a).tag + ' · ' + eliteStyle(a).line])], prefs.elite, id => { prefs.elite = id; })),
        row('Danger', select([1, 2, 3, 4, 5].map(n => [n, n]), prefs.danger, n => {
          prefs.danger = Number(n);
          game.setDanger(prefs.danger);
        })),
        button('Spawn enemy', () => spawn(prefs.enemy))),
      section('Bosses',
        row('Boss', select(bossIds, prefs.boss, id => { prefs.boss = prefs.last = id; })),
        button('Spawn boss', () => spawn(prefs.boss)),
        node('div', { className: 'dev-buttons' },
          ...[0, 1, 2].map(phase => button('Phase ' + (phase + 1), () => game.setBossPhase?.(phase)))),
        bossReadout),
      section('Room',
        row('Arena', select(Object.values(game.world).map(room => [room.id, room.name]), game.startScreen,
          id => game.setArena(id))),
        node('div', { className: 'dev-buttons' },
          button('Same fight again (G)', () => game.replay()),
          button('Clear room', () => game.clear()),
          button('Heal', () => { game.player.hp = game.stat(game.player, 'maxHp'); }),
          button('Reset meter', () => game.resetMeter())),
        toggle('God mode', 'god'), toggle('No cooldowns', 'noCooldown'),
        toggle('Freeze enemies', 'freeze'), toggle('Enemies drop loot', 'loot'),
        row('Speed', select([[.25, '¼'], [.5, '½'], [1, 'Normal'], [2, '2×']], game.options.speed,
          value => { game.options.speed = Number(value); }))),
      section('Meter', readout),
      node('p', { className: 'dev-note', textContent: 'T spawns your last pick at the cursor. G repeats the fight. ★ marks content from src/dev/workshop.js.' })
    );
  }

  function draw() {
    const { meter } = game;
    const enemies = game.room?.enemies ?? [];
    const target = enemies.find(enemy => enemy.isBoss) ?? enemies[0];
    readout.textContent = [
      'DPS        ' + game.dps.toFixed(1),
      'Dealt      ' + Math.round(meter.total) + ' in ' + meter.hits + ' hits',
      'Last hit   ' + (meter.latest ? meter.latest.amount.toFixed(1) + ' ' + meter.latest.type.toLowerCase() : '—'),
      'Taken      ' + Math.round(meter.taken),
      'Falls      ' + game.deaths,
      'Alive      ' + enemies.length,
      target ? target.definition.name + '\n  ' + Math.ceil(target.hp) + '/' + target.maxHp + ' HP · ' +
        Math.round(game.stat(target, 'armor')) + ' armor · ' + Math.round(game.stat(target, 'resist')) + ' resist' : ''
    ].join('\n');
    const boss = enemies.find(enemy => enemy.isBoss && enemy.hp > 0);
    bossReadout.textContent = !boss ? 'No live boss' : [
      'Move       ' + (boss.bossState?.move ?? '—'),
      'Phase      ' + ((boss.bossState?.phase ?? boss.phase ?? 0) + 1),
      'Noticed    ' + (noticed ? noticed.habit + ' · ' + noticed.line + ' (' +
        Math.max(0, game.time - noticed.at).toFixed(0) + 's ago)' : '—'),
      'Open       ' + (game.time < boss.openUntil ? 'yes, ' + (boss.openUntil - game.time).toFixed(1) + 's' : 'no')
    ].join('\n');
  }

  build();
  return { build, draw, spawnAtCursor(point) { if (point) spawn(prefs.last, point); } };
}
