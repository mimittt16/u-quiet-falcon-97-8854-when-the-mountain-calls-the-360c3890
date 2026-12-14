// Canvas rendering: ASCII map, side panel (seed/quest/clue/gear), screens.
import { MAP_W, MAP_H, TILE, PANEL_X, TILE_COLORS, ENEMY_KINDS, GEAR, CREDITS } from './config.js';

const BG = '#0b0e14';
const INK = '#e6edf3';
const DIM = '#8b949e';
const ACCENT = '#f0c674';

function text(ctx, str, x, y, color = INK, size = 16, bold = false) {
  ctx.fillStyle = color;
  ctx.font = `${bold ? 'bold ' : ''}${size}px ui-monospace, Menlo, Consolas, monospace`;
  ctx.textBaseline = 'top';
  ctx.fillText(str, x, y);
}

function wrap(ctx, str, x, y, maxWidth, color, size = 15, lineH = 20) {
  const words = str.split(' ');
  let line = '', cy = y;
  ctx.font = `${size}px ui-monospace, Menlo, Consolas, monospace`;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxWidth && line) {
      text(ctx, line, x, cy, color, size); cy += lineH; line = '';
    }
    line += word + ' ';
  }
  if (line.trim()) { text(ctx, line, x, cy, color, size); cy += lineH; }
  return cy;
}

function drawMap(ctx, state) {
  const region = state.regions[state.region];
  const p = state.player;
  ctx.font = `bold ${TILE - 3}px ui-monospace, Menlo, Consolas, monospace`;
  ctx.textBaseline = 'top';
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const dist = Math.hypot(x - p.x, y - p.y);
      const seen = dist <= state.viewRadius;
      const explored = region.explored.has(x + ',' + y);
      if (!seen && !explored) continue;
      const glyph = region.map[y][x];
      ctx.globalAlpha = seen ? 1 : 0.32;
      ctx.fillStyle = TILE_COLORS[glyph] || DIM;
      ctx.fillText(glyph, 16 + x * TILE, 52 + y * TILE);
    }
  }
  ctx.globalAlpha = 1;
  for (const item of region.items) {
    if (Math.hypot(item.x - p.x, item.y - p.y) > state.viewRadius) continue;
    ctx.fillStyle = TILE_COLORS[item.glyph] || '#ffd700';
    ctx.fillText(item.glyph, 16 + item.x * TILE, 52 + item.y * TILE);
  }
  for (const e of region.enemies) {
    if (Math.hypot(e.x - p.x, e.y - p.y) > state.viewRadius) continue;
    const kind = ENEMY_KINDS[e.kind];
    ctx.fillStyle = kind.color;
    ctx.fillText(kind.glyph, 16 + e.x * TILE, 52 + e.y * TILE);
    // HP pips above wounded enemies make tactical choice readable.
    if (e.hp < e.maxHp) {
      ctx.fillStyle = '#f85149';
      ctx.fillRect(16 + e.x * TILE, 50 + e.y * TILE, TILE * (e.hp / e.maxHp), 3);
    }
  }
  // Player with a soft halo so @ reads at a glance.
  ctx.fillStyle = 'rgba(240,198,116,0.25)';
  ctx.beginPath();
  ctx.arc(16 + p.x * TILE + 9, 52 + p.y * TILE + 10, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText('@', 16 + p.x * TILE, 52 + p.y * TILE);
}

function drawPanel(ctx, state) {
  const x = PANEL_X + 18;
  const w = 1280 - x - 16;
  let y = 20;
  text(ctx, 'WHEN THE', x, y, ACCENT, 26, true); y += 30;
  text(ctx, 'MOUNTAIN CALLS', x, y, ACCENT, 26, true); y += 40;
  text(ctx, `Seed ${state.seed}   Turn ${state.turn}`, x, y, DIM, 15); y += 24;
  const region = state.regions[state.region];
  text(ctx, `Region ${state.region + 1}/9: ${region.name}`, x, y, INK, 17, true); y += 26;
  // Region strip: nine boxes, current lit, objective region marked.
  for (let i = 0; i < 9; i++) {
    const bx = x + i * 40;
    ctx.strokeStyle = i === state.region ? ACCENT : '#30363d';
    ctx.fillStyle = i === state.region ? 'rgba(240,198,116,0.2)' : '#11161f';
    ctx.fillRect(bx, y, 34, 26); ctx.strokeRect(bx, y, 34, 26);
    text(ctx, i === 7 ? '*' : String(i + 1), bx + 12, y + 5, i === state.region ? ACCENT : DIM, 15, true);
  }
  y += 38;
  text(ctx, 'QUEST', x, y, ACCENT, 14, true); y += 20;
  y = wrap(ctx, state.quest.name + (state.objectiveDone ? ' — done, return west!' : ''), x, y, w, INK, 16);
  y = wrap(ctx, state.quest.clue, x, y + 2, w, '#a5d6ff', 15);
  y += 8;
  const p = state.player;
  text(ctx, `HP ${p.hp}/${p.maxHp}`, x, y, p.hp <= 6 ? '#f85149' : '#7ee787', 17, true);
  ctx.fillStyle = '#21262d'; ctx.fillRect(x + 110, y + 3, 200, 12);
  ctx.fillStyle = p.hp <= 6 ? '#f85149' : '#3fb950';
  ctx.fillRect(x + 110, y + 3, 200 * Math.max(0, p.hp / p.maxHp), 12);
  y += 26;
  text(ctx, `Potions ? x${p.potions} (q)   Kills ${state.kills}`, x, y, INK, 15); y += 26;
  text(ctx, 'GEAR (gates danger)', x, y, ACCENT, 14, true); y += 20;
  for (const g of GEAR) {
    const have = p.gear.includes(g.id);
    text(ctx, `${have ? '[x]' : '[ ]'} ${g.name}`, x, y, have ? '#ffd700' : DIM, 15, have);
    y += 19;
    y = wrap(ctx, '    ' + g.blurb, x, y, w, DIM, 13, 16);
  }
  y += 6;
  text(ctx, 'ABILITIES', x, y, ACCENT, 14, true); y += 20;
  const ab = state.abilities;
  text(ctx, `1 Shove ${ab.shove ? '(' + ab.shove + ')' : 'ready'}  2 Dash ${ab.dash ? '(' + ab.dash + ')' : 'ready'}`, x, y, INK, 15); y += 20;
  text(ctx, `3 Ward ${ab.ward ? '(' + ab.ward + ')' : 'ready'}   . wait  g grab`, x, y, INK, 15); y += 28;
  text(ctx, 'LOG', x, y, ACCENT, 14, true); y += 20;
  for (const line of state.log.slice(-6)) y = wrap(ctx, line, x, y, w, '#c9d1d9', 14, 18);
}

function drawBanner(ctx, state) {
  if (!state.banner) return;
  ctx.fillStyle = 'rgba(20,14,4,0.92)';
  ctx.fillRect(90, 640, 700, 38);
  ctx.strokeStyle = ACCENT; ctx.strokeRect(90, 640, 700, 38);
  text(ctx, state.banner, 106, 650, ACCENT, 17, true);
}

function drawStart(ctx, state) {
  ctx.fillStyle = 'rgba(5,8,13,0.82)';
  ctx.fillRect(0, 0, 1280, 720);
  let y = 120;
  text(ctx, 'WHEN THE MOUNTAIN CALLS', 240, y, ACCENT, 44, true); y += 64;
  text(ctx, 'An ASCII roguelike of nine regions, one quest, and the way back.', 240, y, INK, 19); y += 48;
  y = wrap(ctx, `Seed ${state.seed} — Quest: ${state.quest.name}. ${state.quest.goal}`, 240, y, 800, '#a5d6ff', 19, 26);
  y = wrap(ctx, state.quest.clue, 240, y + 6, 800, '#7ee787', 19, 26);
  y += 18;
  const lines = [
    'Move WASD / arrows (bump to attack)    . wait     g grab gear',
    '1 Shove   2 Dash   3 Ward   q potion   m mute   r restart',
    'Gear found in the pass gates its dangers: ice, dark, curse-mist.',
    'Finish the quest deep in the pass — then survive the changed way back.',
  ];
  for (const line of lines) { text(ctx, line, 240, y, INK, 18); y += 30; }
  y += 26;
  text(ctx, 'Press any key to climb', 240, y, ACCENT, 22, true); y += 70;
  text(ctx, CREDITS, 240, y, DIM, 15);
}

function drawEnd(ctx, state) {
  ctx.fillStyle = 'rgba(5,8,13,0.85)';
  ctx.fillRect(0, 0, 1280, 720);
  let y = 150;
  const won = state.phase === 'won';
  text(ctx, won ? 'THE PASS LETS YOU GO' : 'THE MOUNTAIN KEEPS YOU', 240, y, won ? '#7ee787' : '#f85149', 42, true);
  y += 70;
  const lines = [
    `Outcome: ${won ? 'quest complete, home again' : 'death in region ' + (state.region + 1) + ' — ' + state.regions[state.region].name}`,
    `Quest: ${state.quest.name} (${state.objectiveDone ? 'fulfilled' : 'unfinished'})`,
    `Seed ${state.seed}   Turns ${state.turn}   Kills ${state.kills}`,
    `Gear carried: ${state.player.gear.length ? state.player.gear.join(', ') : 'none'}`,
  ];
  for (const line of lines) { text(ctx, line, 240, y, INK, 20); y += 36; }
  y += 30;
  text(ctx, 'Press R to climb again (new seed)', 240, y, ACCENT, 22, true); y += 70;
  text(ctx, CREDITS, 240, y, DIM, 15);
}

export function render(ctx, state) {
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, 1280, 720);
  ctx.strokeStyle = '#30363d';
  ctx.strokeRect(PANEL_X, 12, 1280 - PANEL_X - 12, 696);
  text(ctx, `Region ${state.region + 1}/9 — ${state.regions[state.region].name}` +
    (state.changed ? '  (the pass has changed)' : ''), 16, 14, ACCENT, 19, true);
  text(ctx, 'WASD move/attack · 1 shove · 2 dash · 3 ward · q potion · g grab', 16, 688, DIM, 15);
  drawMap(ctx, state);
  drawPanel(ctx, state);
  drawBanner(ctx, state);
  if (state.phase === 'start') drawStart(ctx, state);
  if (state.phase === 'won' || state.phase === 'dead') drawEnd(ctx, state);
}
