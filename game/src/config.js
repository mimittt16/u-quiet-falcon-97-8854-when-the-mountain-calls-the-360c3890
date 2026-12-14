// Static data: regions, quests, gear, hazards, enemy kinds, glyph colors.
export const MAP_W = 42;
export const MAP_H = 27;
export const TILE = 20;
export const PANEL_X = 880;

export const REGION_NAMES = [
  'Pinefoot Gate', 'Goat Stairs', 'Frozen Tarn', 'Lantern Hollow',
  'Mist Narrows', 'Rookery Shelf', 'Howling Col', 'Relic Deep', 'Summit Shrine',
];

export const QUESTS = [
  {
    id: 'relic', name: 'Recover the Sun Relic',
    goal: 'Take the Sun Relic (*) in region 8 and carry it back to region 1.',
    clue: 'Clue: the relic sleeps in the Relic Deep (8), past the howling wind.',
    objectiveGlyph: '*', objectiveName: 'Sun Relic',
  },
  {
    id: 'curse', name: 'Break the Bell Curse',
    goal: 'Ring the cursed bell (*) in region 8, then escape back to region 1.',
    clue: 'Clue: the bell tolls under the Summit Shrine (8); ward gear silences it.',
    objectiveGlyph: '*', objectiveName: 'Cursed Bell',
  },
  {
    id: 'beast', name: 'Drive Out the Pass Beast',
    goal: 'Slay the Pass Beast (B) in region 8, then return to region 1.',
    clue: 'Clue: the beast lairs in the Relic Deep (8); it fears fire and shoves.',
    objectiveGlyph: 'B', objectiveName: 'Pass Beast',
  },
];

// Gear found in the pass; each counters one hazard that gates progress.
export const GEAR = [
  { id: 'crampons', name: 'Crampons', glyph: '!', region: 2, counters: 'ice',
    blurb: 'grip on ice (Frozen Tarn)' },
  { id: 'lantern', name: 'Storm Lantern', glyph: '!', region: 4, counters: 'dark',
    blurb: 'light in the dark (Mist Narrows)' },
  { id: 'ward', name: 'Ward Charm', glyph: '!', region: 6, counters: 'mist',
    blurb: 'wards curse-mist (Howling Col)' },
];

export const HAZARDS = {
  ice: { glyph: '=', name: 'black ice', region: 3, need: 'crampons',
    warn: 'Black ice! Without crampons you slip and bleed.' },
  dark: { glyph: ':', name: 'darkness', region: 5, need: 'lantern',
    warn: 'Pitch dark! Without a lantern things bite from the black.' },
  mist: { glyph: '%', name: 'curse-mist', region: 7, need: 'ward',
    warn: 'Curse-mist! Without a ward charm it eats your strength.' },
};

export const ENEMY_KINDS = {
  goblin: { glyph: 'g', name: 'pass goblin', hp: 6, dmg: 2, speed: 1, color: '#7ee787' },
  wolf: { glyph: 'w', name: 'snow wolf', hp: 5, dmg: 3, speed: 1, color: '#c9d1d9' },
  archer: { glyph: 'a', name: 'rook archer', hp: 5, dmg: 2, speed: 1, color: '#ffa657', ranged: 5 },
  brute: { glyph: 'O', name: 'crag brute', hp: 14, dmg: 5, speed: 2, color: '#ff7b72' },
  beast: { glyph: 'B', name: 'Pass Beast', hp: 26, dmg: 6, speed: 1, color: '#f778ba' },
};

export const TILE_COLORS = {
  '#': '#46586e', '.': '#54677f', 'T': '#3fb950', '~': '#388bfd',
  '+': '#d29922', '>': '#f0c674', '<': '#f0c674', '=': '#a5d6ff',
  ':': '#484f58', '%': '#bc8cff', '^': '#8b949e', 'R': '#f85149',
  '!': '#ffd700', '?': '#ff7b72', '*': '#ffe873', '@': '#ffffff',
};

export const CREDITS = 'ASCII art drawn in code; no external assets. Built for make.fun.';
