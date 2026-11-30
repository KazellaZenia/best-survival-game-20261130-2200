// EMBERFALL tuning: day length, survival costs, spawn rates, HUD strings.
// Every number the rest of the game reads lives here, so balancing is one file.

export const TILE = 32;
export const WORLD_TILES = 64;
export const WORLD_PX = TILE * WORLD_TILES;

export const DAY_SECONDS = 90; // one full day/night cycle in real seconds
export const WIN_DAY = 12; // survive 12 days to win

export const PLAYER_SPEED = 150; // px per second, walking
export const PLAYER_SPRINT = 235; // px per second while sprinting
export const PLAYER_RADIUS = 13;

export const HUNGER_DRAIN_DAY = 100 / 150; // hunger points per second, day
export const HUNGER_DRAIN_NIGHT = 100 / 95; // hunger drains faster at night
export const HUNGER_DRAIN_SPRINT = 100 / 120; // extra drain while sprinting
export const STAMINA_MAX = 100;
export const STAMINA_SPRINT_DRAIN = 26; // per second
export const STAMINA_REGEN = 18; // per second while not sprinting
export const HEALTH_REGEN_CAMPFIRE = 1.6; // hp per second near a lit fire, hunger > 0
export const HEALTH_STARVE_DRAIN = 2.2; // hp per second while hunger is 0
export const HEALTH_COLD_DRAIN = 1.1; // hp per second at night, away from fire

export const GATHER_RANGE = 56; // px from the player to chop / mine / pick
export const CHOP_HITS = 3; // axe swings to fell one pine
export const MINE_HITS = 4; // swings to crack one rock
export const AXE_MULTIPLIER = 2; // stone axe gathers twice the wood/stone per hit
export const FISH_SECONDS = 6; // seconds of fishing per fish, by hand

export const WOLF_HP = 30;
export const WOLF_SPEED = 118;
export const WOLF_DAMAGE = 9;
export const WOLF_ATTACK_SECONDS = 1.1;
export const WOLVES_PER_NIGHT = 3;
export const WOLF_MEAT_DROP = 2;

export const RECIPES = [
  { id: 'campfire', name: 'Campfire', key: 'F', cost: { wood: 5, stone: 3 }, blurb: 'light + warmth, cook here' },
  { id: 'torch', name: 'Torch', key: 'T', cost: { wood: 2 }, blurb: 'carry light into the night' },
  { id: 'wall', name: 'Wooden wall', key: 'G', cost: { wood: 8 }, blurb: 'a shelter wall, wolves hate it' },
  { id: 'axe', name: 'Stone axe', key: 'X', cost: { wood: 3, stone: 2 }, blurb: 'gather 2x wood and stone' },
  { id: 'cookedfish', name: 'Cooked fish', key: 'K', cost: { fish: 1 }, blurb: 'needs a lit campfire nearby' },
];

export const FOOD = {
  berry: { hunger: 14, label: 'Berries' },
  fish: { hunger: 18, label: 'Raw fish' },
  cookedfish: { hunger: 38, label: 'Cooked fish' },
  meat: { hunger: 26, label: 'Wolf meat' },
};

export const SLOTS = ['wood', 'stone', 'berry', 'fish', 'meat'];
export const SLOT_LABEL = { wood: 'Wood', stone: 'Stone', berry: 'Berries', fish: 'Fish', meat: 'Meat' };
export const SLOT_COLOR = { wood: '#b07a3e', stone: '#9aa0a8', berry: '#d84a6e', fish: '#5fb8d8', meat: '#c65a4a' };

export const OBJECTIVE_LINES = [
  'Survive 12 days — gather wood and stone before dark',
  'Build a campfire before nightfall',
  'Night falls: stay near the fire, watch for wolves',
  'Cook fish at the fire — hunger is the real enemy',
];

export const TERRAIN = {
  grass: '#5d8a46',
  grassDry: '#7d9a4a',
  forest: '#3f6b34',
  sand: '#d9c07a',
  rock: '#8d8d94',
  water: '#3f7fa8',
  deepWater: '#2c5f84',
};

export const PALETTE = {
  pineTrunk: '#6b4a2b',
  pine: '#2e5d2a',
  pineSnow: '#3a6b35',
  bush: '#4a7a3a',
  berryDot: '#e14a6e',
  rockFace: '#8d8d94',
  rockDark: '#6e6e75',
  playerCoat: '#c65a3a',
  playerSkin: '#e8b98a',
  wolfFur: '#7a7d84',
  wolfEye: '#ff3b30',
  fireCore: '#ffd23e',
  fireMid: '#ff8a2a',
  fireEdge: '#e14a1e',
  nightOverlay: 'rgba(8, 12, 34, 0.72)',
  duskOverlay: 'rgba(64, 28, 8, 0.28)',
};
