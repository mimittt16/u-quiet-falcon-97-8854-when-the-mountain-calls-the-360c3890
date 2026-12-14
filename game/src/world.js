// Seeded pass generation: nine connected regions, gear, hazards, objective.
import { MAP_W, MAP_H, REGION_NAMES, QUESTS, GEAR, HAZARDS, ENEMY_KINDS } from './config.js';
import { makeRng, randInt, pick } from './rng.js';

export function questForSeed(seed) {
  return QUESTS[Math.abs(seed) % QUESTS.length];
}

function blankMap(fill) {
  return Array.from({ length: MAP_H }, () => Array(MAP_W).fill(fill));
}

function carveRoom(map, x, y, w, h) {
  for (let j = y; j < y + h; j++)
    for (let i = x; i < x + w; i++)
      if (i > 0 && j > 0 && i < MAP_W - 1 && j < MAP_H - 1) map[j][i] = '.';
}

function carveCorridor(map, x1, y1, x2, y2) {
  let x = x1, y = y1;
  while (x !== x2) { map[y][x] = '.'; x += Math.sign(x2 - x); }
  while (y !== y2) { map[y][x] = '.'; y += Math.sign(y2 - y); }
  map[y][x] = '.';
}

function scatter(map, rng, glyph, count, onFloorOnly = true) {
  let placed = 0, guard = 0;
  while (placed < count && guard++ < 800) {
    const x = randInt(rng, 1, MAP_W - 2), y = randInt(rng, 1, MAP_H - 2);
    if (onFloorOnly && map[y][x] !== '.') continue;
    map[y][x] = glyph; placed++;
  }
}

function freeTile(map, rng, taken) {
  for (let guard = 0; guard < 900; guard++) {
    const x = randInt(rng, 2, MAP_W - 3), y = randInt(rng, 2, MAP_H - 3);
    if (map[y][x] === '.' && !taken.has(x + ',' + y)) return { x, y };
  }
  return { x: 3, y: 3 };
}

export function generatePass(seed) {
  const rng = makeRng(seed * 2654435761);
  const quest = questForSeed(seed);
  const regions = [];

  for (let r = 0; r < 9; r++) {
    const map = blankMap('#');
    const rooms = [];
    const roomCount = randInt(rng, 7, 9);
    for (let i = 0; i < roomCount; i++) {
      const w = randInt(rng, 8, 14), h = randInt(rng, 5, 9);
      const x = randInt(rng, 1, MAP_W - w - 2), y = randInt(rng, 1, MAP_H - h - 2);
      carveRoom(map, x, y, w, h);
      rooms.push({ x: x + (w >> 1), y: y + (h >> 1) });
    }
    for (let i = 1; i < rooms.length; i++)
      carveCorridor(map, rooms[i - 1].x, rooms[i - 1].y, rooms[i].x, rooms[i].y);

    // West entry and east exit on the middle rows, always connected.
    const midY = MAP_H >> 1;
    carveCorridor(map, 1, midY, rooms[0].x, rooms[0].y);
    carveCorridor(map, rooms[rooms.length - 1].x, rooms[rooms.length - 1].y, MAP_W - 2, midY);
    map[midY][1] = '<';
    map[midY][MAP_W - 2] = '>';

    // Scenery by altitude: pines low, rock and snow high.
    scatter(map, rng, 'T', Math.max(0, 26 - r * 4));
    scatter(map, rng, '^', 4 + r * 3);
    if (r === 2 || r === 5) scatter(map, rng, '~', 14);

    const taken = new Set();
    const items = [];
    const gearHere = GEAR.find((g) => g.region === r + 1);
    if (gearHere) {
      const p = freeTile(map, rng, taken); taken.add(p.x + ',' + p.y);
      items.push({ x: p.x, y: p.y, glyph: '!', kind: 'gear', gear: gearHere });
    }
    const potions = randInt(rng, 1, 2);
    for (let i = 0; i < potions; i++) {
      const p = freeTile(map, rng, taken); taken.add(p.x + ',' + p.y);
      items.push({ x: p.x, y: p.y, glyph: '?', kind: 'potion' });
    }

    // Hazard band across the region's east half gates the way onward.
    const hazard = Object.values(HAZARDS).find((h) => h.region === r + 1);
    if (hazard) {
      for (let y = 1; y < MAP_H - 1; y++)
        for (let x = MAP_W - 12; x < MAP_W - 4; x++)
          if (map[y][x] === '.' && rng() < 0.75) map[y][x] = hazard.glyph;
    }

    const enemies = [];
    if (r > 0) {
      const kinds = ['goblin', 'wolf'];
      if (r >= 3) kinds.push('archer');
      if (r >= 5) kinds.push('brute');
      const count = 2 + Math.floor(r * 0.8);
      for (let i = 0; i < count; i++) {
        const kind = pick(rng, kinds);
        const p = freeTile(map, rng, taken); taken.add(p.x + ',' + p.y);
        const base = ENEMY_KINDS[kind];
        enemies.push({ x: p.x, y: p.y, kind, hp: base.hp + Math.floor(r / 3),
          maxHp: base.hp + Math.floor(r / 3), wait: 0 });
      }
    }

    let objective = null;
    if (r === 7) {
      const p = freeTile(map, rng, taken);
      if (quest.id === 'beast') {
        const base = ENEMY_KINDS.beast;
        enemies.push({ x: p.x, y: p.y, kind: 'beast', hp: base.hp, maxHp: base.hp, wait: 0 });
        objective = { x: p.x, y: p.y, kind: 'beast' };
      } else {
        objective = { x: p.x, y: p.y, kind: 'item' };
        items.push({ x: p.x, y: p.y, glyph: '*', kind: 'objective' });
      }
    }

    regions.push({
      index: r, name: REGION_NAMES[r], map, items, enemies, objective,
      explored: new Set(), changed: false,
    });
  }
  return { quest, regions };
}

// The return journey: storm, rockfall and hunters change the pass.
export function changePass(regions, rng) {
  for (const region of regions) {
    region.changed = true;
    scatter(region.map, rng, 'R', 10);
    scatter(region.map, rng, '%', 8);
    if (region.index >= 1 && region.index <= 6) {
      const taken = new Set(region.enemies.map((e) => e.x + ',' + e.y));
      for (let i = 0; i < 2; i++) {
        const p = freeTile(region.map, rng, taken);
        const base = ENEMY_KINDS.wolf;
        region.enemies.push({ x: p.x, y: p.y, kind: 'wolf', hp: base.hp, maxHp: base.hp, wait: 0 });
      }
    }
  }
}
