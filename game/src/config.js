// Every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };
export const CELL = 20;
export const MAP_COLS = 44;
export const MAP_ROWS = 21;
export const MAP_X = 16;
export const MAP_Y = 16;
export const PANEL_X = 912;
export const LOG_X = 16;
export const LOG_Y = 452;

export const PLAYER_MAX_HP = 20;
export const PLAYER_ATK = 3;
export const DAGGER_BONUS = 2;
export const HERB_HEAL = 8;
export const SIGHT_DARK = 3;
export const SIGHT_NORMAL = 9;

export const QUESTS = ['relic', 'curse', 'beast'];
export const QUEST_LABEL = {
  relic: 'Recover the Sun Relic',
  curse: 'Break the Stone Curse',
  beast: 'Drive out the Pale Beast',
};

export const REGION_NAMES = [
  'Trailhead Meadow',
  'Pinewood Ascent',
  'River Crossing',
  'Dark Hollow',
  'Cold Peak',
  'Shrine Ruins',
  'Beast Den',
  'Sealed Vault',
  'The Summit',
];

export const ITEMS = {
  torch: { glyph: 'i', name: 'Torch', desc: 'light for the Dark Hollow; scares wolves' },
  rope: { glyph: 'r', name: 'Rope', desc: 'cross the chasm at the River Crossing' },
  cloak: { glyph: 'c', name: 'Warm Cloak', desc: 'endure the Cold Peak' },
  key: { glyph: 'k', name: 'Iron Key', desc: 'opens the Sealed Vault' },
  herbs: { glyph: 'h', name: 'Herbs', desc: 'press H to heal 8 HP' },
  dagger: { glyph: 'd', name: 'Dagger', desc: '+2 attack' },
};

export const ENEMIES = {
  wolf: { glyph: 'w', name: 'Mountain Wolf', hp: 5, atk: 2, speed: 1 },
  sprite: { glyph: 's', name: 'Rock Sprite', hp: 8, atk: 2, speed: 1 },
  bat: { glyph: 'b', name: 'Cave Bat', hp: 3, atk: 1, speed: 2 },
  beast: { glyph: 'B', name: 'Pale Beast', hp: 14, atk: 3, speed: 1 },
};

export const PALETTE = {
  backdrop: '#0d1117',
  panel: '#161d27',
  panelLine: '#2a3442',
  text: '#e8edf3',
  muted: '#8b93a3',
  dim: '#5b6472',
  title: '#f2c94c',
  player: '#ffd75e',
  wall: '#6b7a90',
  floor: '#232c3a',
  floorAlt: '#1e2632',
  grass: '#3d5a3a',
  pine: '#2f6b4f',
  water: '#2a6b8a',
  chasm: '#101820',
  shrine: '#c9a86a',
  relic: '#ffd75e',
  enemy: '#e5534b',
  beast: '#ff7a6b',
  item: '#4fc3f7',
  stairs: '#9adcff',
  log: '#c8d0dc',
  good: '#7dd87d',
  bad: '#ff8a7a',
  quest: '#f2c94c',
};
