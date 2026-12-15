import { CHARTED_SECRETS, NPCS } from '../world/stage-two.js';
import { LOCK_LABEL } from '../world/world.js';
import { LOCKS } from '../world/scene/movement.js';

const vertical = ['up', 'down'];
const directionName = dir => dir[0].toUpperCase() + dir.slice(1);
// Movement locks inside a screen that the map records once the screen has been seen.
const charted = ['tide-dive', 'blink', 'grapple'];
function screenLocks(node) {
  const found = new Set((node.locks ?? []).map(entry => entry.lock));
  return charted.filter(id => found.has(id));
}
const opens = (abilities, id) => abilities.has(id) || (id === 'grapple' && abilities.has('gale-glide'));
const kindName = { npc: 'Settlement', quiet: 'Quiet', combat: 'Combat', ambush: 'Ambush', treasure: 'Treasure', boss: 'Boss' };

export function worldMap(game, { element, button, layer, switchLayer }) {
  const body = element('div', 'world-map');
  const toolbar = element('div', 'map-toolbar');
  const tabs = element('div', 'map-tabs');
  tabs.setAttribute('aria-label', 'Map layers');
  for (const [id, name] of [['surface', 'Surface'], ['under', 'Underground']]) {
    const tab = button(name, () => switchLayer(id));
    tab.dataset.mapLayer = id;
    tab.setAttribute('aria-pressed', String(id === layer));
    tabs.append(tab);
  }
  toolbar.append(tabs, button('Close map', () => game.togglePause()));
  body.append(toolbar);

  const campaign = game.campaign.data;
  const discoveries = campaign.endings.maraRemember || campaign.endings.maraSatchel ? CHARTED_SECRETS : [];
  const knownNodes = new Set([...game.visited, ...discoveries.filter(id => game.world[id])]);
  const nodes = [...knownNodes].map(id => game.world[id]).filter(node => node.layer === layer);
  if (!nodes.length) {
    body.append(element('p', 'map-empty', 'No passages charted on this layer.'));
    return body;
  }
  const viewport = element('div', 'map-viewport');
  const chart = element('div', 'map-chart');
  chart.setAttribute('aria-label', layer === 'surface' ? 'Surface map' : 'Underground map');
  const xMin = Math.min(...nodes.map(node => node.x));
  const yMin = Math.min(...nodes.map(node => node.y));
  const cols = Math.max(...nodes.map(node => node.x)) - xMin + 1;
  const rows = Math.max(...nodes.map(node => node.y)) - yMin + 1;
  chart.style.gridTemplateColumns = 'repeat(' + cols + ', minmax(5.35rem, 6.85rem))';
  chart.style.gridTemplateRows = 'repeat(' + rows + ', minmax(4.05rem, auto))';
  chart.style.minWidth = (cols * 5.35 + 2.5) + 'rem';
  viewport.append(chart);

  const details = element('section', 'map-detail');
  const links = new Map();
  let selected;
  function show(node) {
    if (selected) links.get(selected)?.setAttribute('aria-pressed', 'false');
    selected = node.id;
    links.get(selected)?.setAttribute('aria-pressed', 'true');
    const heading = element('div', 'map-detail-heading');
    heading.append(element('strong', '', node.name),
      element('span', '', game.catalog.biomes.get(node.region).name + ' · ' + (kindName[node.type] ?? node.type)));
    const paths = element('ul', 'map-paths');
    for (const [dir, exit] of Object.entries(node.exits)) {
      const status = game.exitStatus(dir, node);
      const lock = status && (LOCK_LABEL[exit.lock] ?? status);
      const destination = knownNodes.has(exit.to) ? game.world[exit.to].name : exit.label ?? 'Uncharted';
      const direction = directionName(dir) + (exit.oneWay ? ' (one way)' : '');
      const text = [direction, ...new Set([lock, destination].filter(Boolean))].join(' · ');
      paths.append(element('li', status ? 'map-path-locked' : '', text));
    }
    if (node.secret?.lock) {
      const unlocked = game.movementAbilities.has('root-leap');
      paths.append(element('li', unlocked ? '' : 'map-path-locked',
        node.secret.label + (unlocked ? '' : ' · ' + LOCK_LABEL[node.secret.lock])));
    }
    for (const id of game.visited.has(node.id) ? screenLocks(node) : []) {
      const learned = opens(game.movementAbilities, id);
      paths.append(element('li', learned ? '' : 'map-path-locked',
        (id === 'grapple' ? 'Anchor posts' : id === 'blink' ? 'Iron grate' : 'Deep water') + ' · ' + LOCKS[id].name));
    }
    const info = element('div', 'map-detail-actions');
    const isHere = node.id === game.room.screen.id;
    for (const [id, lastSeen] of Object.entries(campaign.met)) {
      if (lastSeen === node.id) info.append(element('span', 'map-npc', NPCS[id].name + ' · last seen here'));
    }
    if (!game.visited.has(node.id)) info.append(element('span', '', 'Charted from Mara’s notes'));
    if (game.checkpoint === node.id) info.append(element('span', '', 'Return point'));
    if (game.echoMarker?.screen === node.id) info.append(element('span', 'map-echo', game.echoMarker.amount + ' lost echoes'));
    if (node.waycairn && !game.lit.has(node.id)) info.append(element('span', '', 'Unlit Waycairn'));
    if (node.waycairn && game.lit.has(node.id) && !isHere) {
      const travel = button('Travel to ' + node.name, () => game.travel(node.id), true);
      travel.disabled = !game.canTravel();
      info.append(travel);
    }
    details.replaceChildren(heading, paths, info);
  }

  for (const node of nodes) {
    const cell = element('div', 'map-cell');
    cell.style.gridColumn = node.x - xMin + 1;
    cell.style.gridRow = node.y - yMin + 1;
    for (const [dir, exit] of Object.entries(node.exits)) {
      const lock = game.exitStatus(dir, node);
      const known = knownNodes.has(exit.to);
      const path = element('span', 'map-link map-link-' + dir + (lock ? ' locked' : known ? ' known' : ' stub'),
        vertical.includes(dir) ? (dir === 'up' ? '↑' : '↓') : undefined);
      path.setAttribute('aria-hidden', 'true');
      cell.append(path);
    }
    const isHere = node.id === game.room.screen.id;
    const echo = game.echoMarker?.screen === node.id;
    const tile = button('', () => show(node));
    tile.className = 'map-node';
    tile.dataset.region = node.region;
    tile.dataset.node = node.id;
    if (isHere) tile.setAttribute('aria-current', 'location');
    const symbols = [
      [isHere, '◉', 'You'], [node.waycairn, game.lit.has(node.id) ? '✦' : '◇', 'Waycairn'],
      [echo, '◈', 'Lost echoes'], [node.type === 'boss', game.deadBosses.has(node.encounter) ? '✓' : '⚔', 'Boss'],
      [node.treasure && !game.claimedTreasure.has(node.id), '✧', 'Treasure'],
      [node.secret?.lock || game.visited.has(node.id) &&
        screenLocks(node).some(id => !opens(game.movementAbilities, id)), '╸', 'Locked crossing']
    ].filter(([visible]) => visible);
    const icons = element('span', 'map-symbols', symbols.map(([, icon]) => icon).join(' '));
    icons.setAttribute('aria-hidden', 'true');
    tile.setAttribute('aria-label', [node.name, ...symbols.map(([, , label]) => label)].join(', '));
    tile.setAttribute('aria-pressed', 'false');
    tile.append(icons, element('span', 'map-name', node.name));
    links.set(node.id, tile);
    cell.append(tile);
    chart.append(cell);
  }
  const legend = element('p', 'map-legend', '◉ You   ✦ Lit Waycairn   ◇ Unlit   ◈ Lost echoes   ┄ Uncharted   ╸ Locked');
  if (!game.canTravel()) legend.textContent += '  ·  Stand at a lit Waycairn to travel.';
  body.append(viewport, details, legend);
  const met = Object.entries(campaign.met).filter(([id, last]) => NPCS[id] && game.world[last]);
  if (met.length) {
    const roster = element('p', 'map-legend map-npc',
      'Last seen · ' + met.map(([id, last]) => NPCS[id].name + ' in ' + game.world[last].name).join(' / '));
    body.append(roster);
  }
  show(nodes.find(node => node.id === game.room.screen.id) ?? nodes[0]);
  return body;
}
