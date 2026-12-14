// Game state, turns, combat, abilities, hazards, quest flow, shot staging.
import { MAP_W, MAP_H, ENEMY_KINDS, HAZARDS } from './config.js';
import { generatePass, changePass } from './world.js';
import { makeRng } from './rng.js';
import { render } from './render.js';
import { sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let seed = parseInt(params.get('seed') || '7', 10) || 7;

let state;
let lastDir = { x: 1, y: 0 };

function newGame(seedValue) {
  const { quest, regions } = generatePass(seedValue);
  state = {
    seed: seedValue, quest, regions, region: 0, turn: 0, kills: 0,
    phase: shot ? 'play' : 'start', objectiveDone: false, changed: false,
    banner: '', viewRadius: 15,
    player: { x: 2, y: MAP_H >> 1, hp: 24, maxHp: 24, potions: 2, gear: [] },
    abilities: { shove: 0, dash: 0, ward: 0 }, warded: 0,
    log: ['The mountain calls. ' + quest.clue],
    rng: makeRng(seedValue * 97 + 13),
  };
  markExplored();
  return state;
}

function region() { return state.regions[state.region]; }
function tileAt(x, y) {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return '#';
  return region().map[y][x];
}
function enemyAt(x, y) { return region().enemies.find((e) => e.x === x && e.y === y); }
function log(msg) { state.log.push(msg); }
function markExplored() {
  const p = state.player;
  for (let y = 0; y < MAP_H; y++)
    for (let x = 0; x < MAP_W; x++)
      if (Math.hypot(x - p.x, y - p.y) <= state.viewRadius)
        region().explored.add(x + ',' + y);
}

function damagePlayer(amount, source) {
  if (state.warded > 0) { log(`Your ward turns aside ${source}.`); return; }
  state.player.hp -= amount;
  sfx.hurt();
  log(`${source} hits you for ${amount}. HP ${Math.max(0, state.player.hp)}.`);
  if (state.player.hp <= 0) {
    state.phase = 'dead';
    sfx.death();
    log('You die. The mountain keeps you.');
  }
}

function killEnemy(e) {
  region().enemies = region().enemies.filter((x) => x !== e);
  state.kills++;
  log(`You slay the ${ENEMY_KINDS[e.kind].name}.`);
  if (e.kind === 'beast') completeObjective('The Pass Beast falls!');
}

function completeObjective(msg) {
  if (state.objectiveDone) return;
  state.objectiveDone = true;
  state.changed = true;
  changePass(state.regions, state.rng);
  state.banner = 'THE PASS HAS CHANGED — storm, rockfall, hunters. Go west!';
  log(msg);
  log('Rockfall and storm remake the pass. Return to region 1!');
  sfx.quest();
}

function hazardCheck() {
  const glyph = tileAt(state.player.x, state.player.y);
  for (const hazard of Object.values(HAZARDS)) {
    if (glyph !== hazard.glyph) continue;
    if (state.player.gear.includes(hazard.need)) {
      log(`Your gear carries you over the ${hazard.name}.`);
    } else {
      log(hazard.warn);
      damagePlayer(2, 'The ' + hazard.name);
    }
  }
  if (glyph === 'R') damagePlayer(1, 'Falling rock');
}

function travel(dx) {
  if (dx > 0 && state.region < 8) {
    state.region++;
    state.player.x = 2; state.player.y = MAP_H >> 1;
    log(`You climb into region ${state.region + 1}: ${region().name}.`);
    const hazard = Object.values(HAZARDS).find((h) => h.region === state.region + 1);
    if (hazard && !state.player.gear.includes(hazard.need)) log(hazard.warn);
  } else if (dx < 0 && state.region > 0) {
    state.region--;
    state.player.x = MAP_W - 3; state.player.y = MAP_H >> 1;
    log(`You descend to region ${state.region + 1}: ${region().name}.`);
  } else if (dx < 0 && state.region === 0 && state.objectiveDone) {
    state.phase = 'won';
    sfx.quest();
  } else {
    log(dx < 0 ? 'The gate home. Finish the quest first.' : 'The summit wind turns you back.');
    return false;
  }
  markExplored();
  return true;
}

function tryMove(dx, dy) {
  lastDir = { x: dx, y: dy };
  const p = state.player;
  const nx = p.x + dx, ny = p.y + dy;
  const foe = enemyAt(nx, ny);
  if (foe) {
    const dmg = 3 + Math.floor(state.rng() * 4);
    foe.hp -= dmg;
    sfx.hit();
    log(`You strike the ${ENEMY_KINDS[foe.kind].name} for ${dmg} (HP ${Math.max(0, foe.hp)}).`);
    if (foe.hp <= 0) killEnemy(foe);
    return true;
  }
  const glyph = tileAt(nx, ny);
  if (glyph === '>' && dx > 0) return travel(1);
  if (glyph === '<' && dx < 0) return travel(-1);
  if (glyph === '#' || glyph === '^' || glyph === 'T' || glyph === '~') {
    log('Blocked.');
    return false;
  }
  p.x = nx; p.y = ny;
  sfx.step();
  hazardCheck();
  markExplored();
  return true;
}

function grab() {
  const p = state.player;
  const idx = region().items.findIndex((i) => i.x === p.x && i.y === p.y);
  if (idx < 0) { log('Nothing here to grab.'); return false; }
  const item = region().items.splice(idx, 1)[0];
  if (item.kind === 'gear') {
    p.gear.push(item.gear.id);
    log(`You take the ${item.gear.name}: ${item.gear.blurb}.`);
  } else if (item.kind === 'potion') {
    p.potions++;
    log('You pocket a potion (?). Press q to drink.');
  } else if (item.kind === 'objective') {
    completeObjective(`You claim the ${state.quest.objectiveName}!`);
  }
  sfx.pickup();
  return true;
}

function ability(n) {
  const p = state.player;
  if (n === 1 && state.abilities.shove === 0) {
    const foe = enemyAt(p.x + lastDir.x, p.y + lastDir.y) ||
      region().enemies.find((e) => Math.abs(e.x - p.x) + Math.abs(e.y - p.y) === 1);
    if (!foe) { log('Shove: no foe beside you.'); return false; }
    const dx = Math.sign(foe.x - p.x), dy = Math.sign(foe.y - p.y);
    let moved = 0;
    while (moved < 3 && !'#^T~'.includes(tileAt(foe.x + dx, foe.y + dy)) &&
           !enemyAt(foe.x + dx, foe.y + dy)) { foe.x += dx; foe.y += dy; moved++; }
    foe.hp -= 2 + moved;
    log(`You shove the ${ENEMY_KINDS[foe.kind].name} ${moved} tiles for ${2 + moved}.`);
    if (foe.hp <= 0) killEnemy(foe);
    state.abilities.shove = 5;
    sfx.hit();
    return true;
  }
  if (n === 2 && state.abilities.dash === 0) {
    let steps = 0;
    while (steps < 3) {
      const nx = p.x + lastDir.x, ny = p.y + lastDir.y;
      if ('#^T~'.includes(tileAt(nx, ny)) || enemyAt(nx, ny)) break;
      p.x = nx; p.y = ny; steps++;
    }
    if (!steps) { log('Dash: blocked.'); return false; }
    log(`You dash ${steps} tiles.`);
    state.abilities.dash = 6;
    hazardCheck(); markExplored();
    return true;
  }
  if (n === 3 && state.abilities.ward === 0) {
    state.warded = 3;
    state.abilities.ward = 8;
    log('A ward of mountain light surrounds you (3 turns).');
    sfx.pickup();
    return true;
  }
  log('That ability is still recovering.');
  return false;
}

function enemyTurn() {
  const p = state.player;
  for (const e of region().enemies.slice()) {
    if (state.phase !== 'play') return;
    const kind = ENEMY_KINDS[e.kind];
    const dist = Math.abs(e.x - p.x) + Math.abs(e.y - p.y);
    if (dist > 12) continue;
    if (kind.ranged && dist <= kind.ranged && dist > 2) {
      damagePlayer(kind.dmg, 'The ' + kind.name + ' shoots');
      continue;
    }
    if (dist === 1) {
      damagePlayer(kind.dmg, 'The ' + kind.name);
      continue;
    }
    if (kind.speed === 2 && state.turn % 2 === 0) continue; // brutes lumber
    const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .map(([dx, dy]) => ({ x: e.x + dx, y: e.y + dy }))
      .filter((t) => !'#^T~'.includes(tileAt(t.x, t.y)) && !enemyAt(t.x, t.y) &&
        !(t.x === p.x && t.y === p.y))
      .sort((a, b) => (Math.abs(a.x - p.x) + Math.abs(a.y - p.y)) -
                      (Math.abs(b.x - p.x) + Math.abs(b.y - p.y)));
    if (opts.length && Math.abs(opts[0].x - p.x) + Math.abs(opts[0].y - p.y) < dist) {
      e.x = opts[0].x; e.y = opts[0].y;
    }
  }
}

function endTurn() {
  state.turn++;
  for (const k of Object.keys(state.abilities))
    if (state.abilities[k] > 0) state.abilities[k]--;
  if (state.warded > 0) state.warded--;
  enemyTurn();
  draw();
}

function draw() { render(ctx, state); }

const KEYS = {
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  arrowup: [0, -1], arrowdown: [0, 1], arrowleft: [-1, 0], arrowright: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
};

window.addEventListener('keydown', (ev) => {
  const key = ev.key.toLowerCase();
  if (state.phase === 'start') { state.phase = 'play'; draw(); return; }
  if (state.phase === 'won' || state.phase === 'dead') {
    if (key === 'r') { seed += 1; newGame(seed); state.phase = 'play'; draw(); }
    return;
  }
  if (key === 'm') { log(toggleMute() ? 'Muted.' : 'Sound on.'); draw(); return; }
  if (key === 'r') { newGame(seed); state.phase = 'play'; draw(); return; }
  let acted = false;
  if (KEYS[key]) { ev.preventDefault(); acted = tryMove(KEYS[key][0], KEYS[key][1]); }
  else if (key === '.') { log('You wait, listening to the wind.'); acted = true; }
  else if (key === 'g') acted = grab();
  else if (key === 'q') {
    if (state.player.potions > 0 && state.player.hp < state.player.maxHp) {
      state.player.potions--;
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + 10);
      log('You quaff a potion. HP ' + state.player.hp + '.');
      sfx.pickup(); acted = true;
    } else log('No potion needed or none left.');
  }
  else if (key === '1') acted = ability(1);
  else if (key === '2') acted = ability(2);
  else if (key === '3') acted = ability(3);
  if (acted && state.phase === 'play') endTurn();
  else draw();
});

canvas.addEventListener('click', (ev) => {
  if (state.phase !== 'play') return;
  const rect = canvas.getBoundingClientRect();
  const tx = Math.floor(((ev.clientX - rect.left) * 1280 / rect.width - 16) / 20);
  const ty = Math.floor(((ev.clientY - rect.top) * 720 / rect.height - 52) / 20);
  const dx = Math.sign(tx - state.player.x), dy = Math.sign(ty - state.player.y);
  if (Math.abs(tx - state.player.x) >= Math.abs(ty - state.player.y) && dx) {
    if (tryMove(dx, 0)) endTurn();
  } else if (dy && tryMove(0, dy)) endTurn();
});

// Deterministic staged scenes for screenshots: ?shot=play|fight|return|end|start
function stageShot(name) {
  const p = state.player;
  if (name === 'start') { state.phase = 'start'; return; }
  state.phase = 'play';
  if (name === 'play') {
    state.region = 4; p.x = 14; p.y = 13; p.gear = ['crampons', 'lantern'];
    p.hp = 19; state.turn = 87; state.kills = 6;
    log('Region 5: Mist Narrows. Your lantern pushes back the dark.');
    log('Gear check: crampons + lantern carried; ward charm still ahead.');
  } else if (name === 'fight') {
    state.region = 5; p.x = 18; p.y = 13; p.gear = ['crampons', 'lantern'];
    p.hp = 14; state.turn = 121; state.kills = 9;
    const r = region();
    r.enemies = [
      { x: 19, y: 13, kind: 'brute', hp: 9, maxHp: 14, wait: 0 },
      { x: 16, y: 11, kind: 'wolf', hp: 5, maxHp: 5, wait: 0 },
      { x: 23, y: 10, kind: 'archer', hp: 5, maxHp: 5, wait: 0 },
      { x: 15, y: 16, kind: 'goblin', hp: 3, maxHp: 6, wait: 0 },
    ];
    for (const [x, y] of [[19, 13], [16, 11], [23, 10], [15, 16], [18, 13]])
      r.map[y][x] = '.';
    log('Brute beside you, archer ranging, wolf circling: choose!');
    log('1 Shove the brute east, 2 Dash north, or 3 Ward and drink?');
  } else if (name === 'return') {
    state.region = 6; p.x = 20; p.y = 13;
    p.gear = ['crampons', 'lantern', 'ward'];
    p.hp = 11; state.turn = 203; state.kills = 14;
    completeObjective('Quest fulfilled deep in the pass!');
    log('Storm and rockfall (R) remake the way back. Wolves hunt you.');
  } else if (name === 'end') {
    state.region = 0; p.gear = ['crampons', 'lantern', 'ward'];
    state.objectiveDone = true; state.changed = true;
    state.turn = 261; state.kills = 17; p.hp = 8;
    state.phase = 'won';
  }
  markExplored();
}

newGame(seed);
if (shot) stageShot(shot);
draw();
window.__shotReady = true;
