/**
 * 1-Bit Pixel Art Sprite Matrices for Lambo Moon Jump
 * '.' = transparent
 * '#' = primary white (#FFFFFF)
 * 'B' = ink black (#000000)
 * 'G' = warm lunar gold accent (#F5D061) for rare/active highlights
 * 'C' = cool moonlight cyan-white accent (#8CE8FF) for ice/shield/magnet cues
 * 'U' = playful arcade blue accent (#4DA6FF) for the cute Blue Pogo Stick
 * 'R' = alert ember accent (#FF6B6B) for hazard telegraphs
 */

export type SpriteMatrix = readonly string[];

// Original Lambo — Frame 0: Normal / Midair (20x28 -> 40x56 at 2x)
export const LAMBO_NORMAL: SpriteMatrix = [
  '....######..........',
  '..##########........',
  '.############.......',
  '.#####B#B#####......',
  '.#####BBB###B##.....',
  '.###########B###....',
  '..##########B#B##...',
  '..##########B####B..',
  '...#########B###BB..',
  '....########B#B##...',
  '...###########BB....',
  '..############......',
  '.#############......',
  '.###B#B##B#B###.....',
  '.###B#B##B#B###.....',
  '###BBBB##BBBB##.....',
  '##B#B#B##B#B###.....',
  '###B###B#B#####.....',
  '.#############......',
  '..###########.......',
  '...#########........',
  '....##...##.........',
  '....##...##.........',
  '....##...##.........',
  '....##...##.........',
  '...B#B..B#B.........',
  '...BBB..BBB.........',
  '...B.B..B.B.........',
];

// Original Lambo — Frame 1: Compressed Bounce Frame
export const LAMBO_BOUNCE: SpriteMatrix = [
  '....................',
  '....................',
  '....######..........',
  '..##########........',
  '.############.......',
  '.#####B#B#####......',
  '.#####BBB###B##.....',
  '.###########B###....',
  '..##########B#B##...',
  '..##########B####B..',
  '...#########B###BB..',
  '....########B#B##...',
  '...###########BB....',
  '..############......',
  '.#############......',
  '.###B#B##B#B###.....',
  '.###B#B##B#B###.....',
  '###BBBB##BBBB##.....',
  '##B#B#B##B#B###.....',
  '###B###B#B#####.....',
  '.#############......',
  '..###########.......',
  '...#########........',
  '...##.....##........',
  '..##.......##.......',
  '..B#B.....B#B.......',
  '..BBB.....BBB.......',
  '..B.B.....B.B.......',
];

// Floating Donut Coin (10x10)
export const SPRITE_DONUT: SpriteMatrix = [
  '...####...',
  '.########.',
  '.##B##B##.',
  '###BBBB###',
  '##B....B##',
  '##B....B##',
  '###BBBB###',
  '.###B####.',
  '.########.',
  '...####...',
];

// Golden Star Donut (10x10) — worth 2x donuts!
export const SPRITE_GOLD_DONUT: SpriteMatrix = [
  '...GGGG...',
  '.GGGGGGGG.',
  '.GGBGGBGG.',
  'GGGBBBBGGG',
  'GGB....BGG',
  'GGB....BGG',
  'GGGBBBBGGG',
  '.GGGBGGGG.',
  '.GGGGGGGG.',
  '...GGGG...',
];

// Cinnamon Coffee Roll (13x13 -> 26x26 at 2x, slightly larger than donuts!)
// Warm swirled cinnamon spiral with crisp white icing glaze
export const SPRITE_COFFEE_ROLL: SpriteMatrix = [
  '....#####....',
  '..##GGGGG##..',
  '.#GGBBBBBGG#.',
  '.#GBGGGGG#G#.',
  '#GBG#BBB#GBG#',
  '#GBGBGGGBGBG#',
  '#GBGBG#GBGBG#',
  '#GBGBBBBGGBG#',
  '#GBGGGGGG#BG#',
  '.#G#BBBBBBG#.',
  '.#GGGGGGGGG#.',
  '..##GGGGG##..',
  '....#####....',
];

// French Cruller Donut (13x13 -> 26x26 at 2x, same size as Coffee Roll, unlocked at 1500m+)
// Scalloped twisted fluted pastry ring with bright glossy glaze highlights
export const SPRITE_FRENCH_CRULLER: SpriteMatrix = [
  '...##G#G##...',
  '..#GG###GG#..',
  '.#G##GGG##G#.',
  '#GG#GBBBG#GG#',
  '#G#GB...BG#G#',
  '##G#B...B#G##',
  '#GG#B...B#GG#',
  '##G#B...B#G##',
  '#G#GB...BG#G#',
  '#GG#GBBBG#GG#',
  '.#G##GGG##G#.',
  '..#GG###GG#..',
  '...##G#G##...',
];

// Coiled Spring (12x7)
export const SPRITE_SPRING_COILED: SpriteMatrix = [
  '.##########.',
  '############',
  '..##....##..',
  '.##########.',
  '..##....##..',
  '.##########.',
  '############',
];

// Extended Spring (12x13)
export const SPRITE_SPRING_EXTENDED: SpriteMatrix = [
  '.##########.',
  '############',
  '...##..##...',
  '..##....##..',
  '.##########.',
  '...##..##...',
  '..##....##..',
  '.##########.',
  '...##..##...',
  '..##....##..',
  '.##########.',
  '..##....##..',
  '############',
];

// Lunar Trampoline Pad (18x7)
export const SPRITE_TRAMPOLINE: SpriteMatrix = [
  '..GGGGGGGGGGGGGG..',
  '.################.',
  '##BBBBBBBBBBBBBB##',
  '..##....##....##..',
  '..##...####...##..',
  '.###..##..##..###.',
  '.###..........###.',
];

// Rocket Boost Pickup / Jetpack (10x15)
export const SPRITE_ROCKET: SpriteMatrix = [
  '....##....',
  '...####...',
  '..######..',
  '..##BB##..',
  '..#B##B#..',
  '..##BB##..',
  '..######..',
  '.########.',
  '##########',
  '##.####.##',
  '##.####.##',
  '#..####..#',
  '...#..#...',
  '..##..##..',
  '..........',
];

// Enemy Shield Pickup (12x12) — cyan combat crest (stackable up to 3 total shields)
export const SPRITE_SHIELD: SpriteMatrix = [
  '...CCCCCC...',
  '.CC######CC.',
  '.C#BBBBBB#C.',
  'C#B##CC##B#C',
  'C#B#CCCC#B#C',
  'C#B#C##C#B#C',
  'C#B#CCCC#B#C',
  'C#B##CC##B#C',
  '.C#BBBBBB#C.',
  '.CC######CC.',
  '...CCCCCC...',
  '............',
];

// Fall Shield Pickup (12x12) — golden winged rescue shield (max 1 held at once)
export const SPRITE_FALL_SHIELD: SpriteMatrix = [
  '....GGGG....',
  '..GG####GG..',
  '#G#G#GG#G#G#',
  '##G#G##G#G##',
  '.#G######G#.',
  '..G#BBBB#G..',
  '..G#B##B#G..',
  '...G#GG#G...',
  '....G##G....',
  '.....GG.....',
  '....G..G....',
  '............',
];

// Donut Magnet Pickup (12x12)
export const SPRITE_MAGNET: SpriteMatrix = [
  '.###....###.',
  '.#G#....#G#.',
  '.###....###.',
  '.###....###.',
  '.###....###.',
  '.###....###.',
  '.###....###.',
  '.####..####.',
  '..########..',
  '...######...',
  '....####....',
  '............',
];

// Propeller Beanie Pickup (14x10)
export const SPRITE_PROPELLER: SpriteMatrix = [
  'GGGGGGGGGGGGGG',
  '......##......',
  '......##......',
  '....######....',
  '..##########..',
  '.####BBBB####.',
  '.###B####B###.',
  '.############.',
  '##############',
  '..............',
];

// Spinning Propeller Hat worn on Lambo (14x5, 2 frames)
export const SPRITE_PROPELLER_HAT_A: SpriteMatrix = [
  'GGGGGGGGGGGGGG',
  '......##......',
  '....######....',
  '..##########..',
  '.############.',
];

export const SPRITE_PROPELLER_HAT_B: SpriteMatrix = [
  '....GGGGGG....',
  '......##......',
  '....######....',
  '..##########..',
  '.############.',
];

// Rare 750m+ Golden Helicopter Pickup (16x11)
export const SPRITE_GOLD_HELICOPTER: SpriteMatrix = [
  'GGGGGGGGGGGGGGGG',
  '.......GG.......',
  '......G##G......',
  '....GGGGGGGG....',
  '..GG###BB###GG..',
  '.GG#B######B#GG.',
  'GGGG#BBBBBB#GGGG',
  '.GGGGGGGGGGGGGG.',
  '..GG........GG..',
  '.GGGGGGGGGGGGGG.',
  '................',
];

// Spinning Golden Helicopter Rotor Cap worn on Lambo (18x7, 2 frames)
export const SPRITE_GOLD_HELI_HAT_A: SpriteMatrix = [
  'GGGGGGGGGGGGGGGGGG',
  '..##....GG....##..',
  '........GG........',
  '.....GGGGGGGG.....',
  '...GG###BB###GG...',
  '..GGGGGGGGGGGGGG..',
  '.GG#GGGGGGGGGG#GG.',
];

export const SPRITE_GOLD_HELI_HAT_B: SpriteMatrix = [
  '....GG######GG....',
  '........GG........',
  '........GG........',
  '.....GGGGGGGG.....',
  '...GG###BB###GG...',
  '..GGGGGGGGGGGGGG..',
  '.GG#GGGGGGGGGG#GG.',
];

// Lambo Horns Pickup & Corner Icon (14x10) — sleek, thin, sharply pointed horns
export const SPRITE_HORNS: SpriteMatrix = [
  '.G..........G.',
  '.#..........#.',
  '#G..........G#',
  '##..........##',
  '.##........##.',
  '..##......##..',
  '...###..###...',
  '....######....',
  '..............',
  '..............',
];

// Sleek, thin, sharply pointed Lambo Horns worn on top of Lambo's head (16x7)
export const SPRITE_LAMBO_HORNS_WORN: SpriteMatrix = [
  '.G............G.',
  '.#............#.',
  '#G............G#',
  '##............##',
  '.##..........##.',
  '..###......###..',
  '................',
];

// Moon Boots Pickup & HUD Icon (14x12) — lunar boot with spring sole
export const SPRITE_MOON_BOOTS: SpriteMatrix = [
  '....#####.....',
  '....#CCC#.....',
  '....#####.....',
  '....#BBB#.....',
  '....#####.....',
  '....#######...',
  '...#########..',
  '...CCCCCCCC#..',
  '....##..##....',
  '...########...',
  '....##..##....',
  '...GGGGGGGG...',
];

// Animated Coiled Hoof Springs attached to the ends of Lambo's hooves during Moon Boots!
export const SPRITE_HOOF_SPRING_COILED: SpriteMatrix = [
  'CCCCC',
  '.#.#.',
  '#####',
  '.GGG.',
];

export const SPRITE_HOOF_SPRING_EXTENDED: SpriteMatrix = [
  'CCCCC',
  '..#..',
  '.###.',
  '..#..',
  '#####',
  '.GGG.',
];

// Lunar Time-Slow Hourglass Pickup (10x12)
export const SPRITE_SLOWMO: SpriteMatrix = [
  '##########',
  '.#BBBBBB#.',
  '..#CCCC#..',
  '...#CC#...',
  '....##....',
  '....##....',
  '...#CC#...',
  '..#C##C#..',
  '.#CCCCCC#.',
  '.#BBBBBB#.',
  '##########',
  '..........',
];

// Night Bat — Frame A (wings up) (16x10)
export const SPRITE_BAT_A: SpriteMatrix = [
  '#..............#',
  '##............##',
  '###...#..#...###',
  '####.######.####',
  '.####B#BB#B####.',
  '..############..',
  '...###B##B###...',
  '....########....',
  '.....##..##.....',
  '................',
];

// Night Bat — Frame B (wings down) (16x10)
export const SPRITE_BAT_B: SpriteMatrix = [
  '................',
  '......#..#......',
  '.....######.....',
  '...###B##B###...',
  '..############..',
  '.#####B##B#####.',
  '####.######.####',
  '###...####...###',
  '##....#..#....##',
  '#..............#',
];

// Spiky Storm Cloud (20x12)
export const SPRITE_STORM_CLOUD: SpriteMatrix = [
  '.....######.........',
  '...##########.......',
  '..#####BB#####......',
  '.####BBBBBB####.###.',
  '####B######B########',
  '###B##B##B##B#######',
  '###B########B#######',
  '####BBBBBBBB########',
  '.##################.',
  '..###..####..####...',
  '....#...##....#.....',
  '....................',
];

// Electrified Storm Cloud (20x12)
export const SPRITE_STORM_CLOUD_CHARGED: SpriteMatrix = [
  '.....GGGGGG.........',
  '...GGGGGGGGGG.......',
  '..GGGGG##GGGGG......',
  '.GGGG######GGGG.GGG.',
  'GGGG#GGGGGG#GGGGGGGG',
  'GGG#GG#GG#GG#GGGGGGG',
  'GGG#GGGGGGGG#GGGGGGG',
  'GGGG########GGGGGGGG',
  '.GGGGGGGGGGGGGGGGGG.',
  '..GGG..GGGG..GGGG...',
  '....G...GG....G.....',
  '....................',
];

// Saucer UFO (20x11)
export const SPRITE_UFO: SpriteMatrix = [
  '.......######.......',
  '.....##########.....',
  '....###BBBBBB###....',
  '....##B######B##....',
  '..################..',
  '.##################.',
  '###BB##BB##BB##BB###',
  '####################',
  '..################..',
  '....###......###....',
  '....................',
];

// Falling Meteorite (12x14)
export const SPRITE_METEOR: SpriteMatrix = [
  '....R...R...',
  '...R.R.R....',
  '..R..R..R...',
  '...#####....',
  '..#######...',
  '.###BB####..',
  '####B#####R.',
  '###B###B###.',
  '######BB###.',
  '.####B####..',
  '..#######...',
  '...#####....',
  '....###.....',
  '............',
];

// Spiked Lunar Mine (14x14 — cannot be stomped!)
export const SPRITE_MINE: SpriteMatrix = [
  '......RR......',
  '......##......',
  '..R...##...R..',
  '...#.####.#...',
  '....######....',
  '...##BBBB##...',
  'RR###B##B###RR',
  'RR###B##B###RR',
  '...##BBBB##...',
  '....######....',
  '...#.####.#...',
  '..R...##...R..',
  '......##......',
  '......RR......',
];

// Void Vortex / Black Hole (16x16)
export const SPRITE_VORTEX: SpriteMatrix = [
  '.....######.....',
  '...###....###...',
  '..##..####..##..',
  '.##..##..##..##.',
  '.#..##.BB.##..#.',
  '#..##.BBBB.##..#',
  '#..#.BBBBBB.#..#',
  '#..#.BBBBBB.#..#',
  '#..#.BBBBBB.#..#',
  '#..#.BBBBBB.#..#',
  '#..##.BBBB.##..#',
  '.#..##.BB.##..#.',
  '.##..##..##..##.',
  '..##..####..##..',
  '...###....###...',
  '.....######.....',
];

// Rare Flamethrower Pack Pickup (14x14) — backpack canister + curved hose + flame nozzle
export const SPRITE_FLAMETHROWER: SpriteMatrix = [
  '....RRRR......',
  '...RGGGR......',
  '....RGR..####.',
  '.....R..#BBBB#',
  '..#####.#B##B#',
  '.##GG###B#GG#B',
  '..#####.#B##B#',
  '....#...#BRRB#',
  '....#...#B##B#',
  '....#...#BBBB#',
  '....##..#####.',
  '.....######...',
  '..............',
  '..............',
];

// Protective Goggles worn by Lambo during Flamethrower (12x5)
export const SPRITE_FLAME_GOGGLES: SpriteMatrix = [
  '..BBBBBBBB..',
  'BB#CC##CC#BB',
  'BB#CC##CC#BB',
  '..BBBBBBBB..',
  '............',
];

// Pressurized Backpack Fuel Tank strapped on Lambo's back (8x12)
export const SPRITE_FLAME_TANK: SpriteMatrix = [
  '..####..',
  '.#BBBB#.',
  '.#B##B#.',
  '.#BGG#B.',
  '.#B##B#.',
  '.#BRRB#.',
  '.#B##B#.',
  '.#BGG#B.',
  '.#B##B#.',
  '.#BBBB#.',
  '..####..',
  '........',
];

// Mr. Fuzz — Doodle-Faithful Potted Plant Head (Idle, facing left) (15x14)
// Pointed D-shaped snout, ringed pupil eye, closed toothy smile, upright crest & scalloped back petals
export const SPRITE_MR_FUZZ_HEAD: SpriteMatrix = [
  '........###....',
  '........#B#....',
  '........######.',
  '......###B###B#',
  '....#####B####.',
  '...###B##B####.',
  '..###B#B#B###B#',
  '.#####B##B####.',
  '##BBBB###B###B#',
  '.#B#B####B####.',
  '..#######B###B#',
  '...######B####.',
  '.....#####B##..',
  '........###....',
];

// Mr. Fuzz — Proximity Bite Head (Wide serrated toothy jaws, facing left) (15x14)
export const SPRITE_MR_FUZZ_HEAD_CHOMP: SpriteMatrix = [
  '........###....',
  '........#B#....',
  '........######.',
  '......###B###B#',
  '....#####B####.',
  '...###B##B####.',
  '..###B#B#B###B#',
  '.#B###B##B####.',
  '#.R#B####B###B#',
  '..BBRR###B####.',
  '.#B#B####B###B#',
  '..#######B####.',
  '....######B##..',
  '........###....',
];

// Mr. Fuzz — Crisp Geometric Trapezoid Flower Pot with Wide Rim (16x8)
export const SPRITE_MR_FUZZ_POT: SpriteMatrix = [
  '################',
  '#BBBBBBBBBBBBBB#',
  '################',
  '..#BBBBBBBBBB#..',
  '..############..',
  '...#BBBBBBBB#...',
  '...##########...',
  '....########....',
];

// Mr. Fuzz — Complete Field Guide Icon with Horizontal Swaying Tendrils (18x20)
export const SPRITE_MR_FUZZ_ICON: SpriteMatrix = [
  '.........##.......',
  '.........#####....',
  '.......##B###B#...',
  '.....####B####....',
  '....##B##B###B#...',
  '...##R###B####....',
  '....BBR##B###B#...',
  '.....####B####....',
  '.......###B#......',
  '.........#..#.....',
  '..#..#...#........',
  '######..##........',
  '....####..........',
  '........#..#..#...',
  '........########..',
  '.........#........',
  '.....##########...',
  '.....#BBBBBBBB#...',
  '......########....',
  '.......######.....',
];

// Cute Little Blue Pogo Stick — Pickup & HUD Icon (12x16)
export const SPRITE_POGO_STICK: SpriteMatrix = [
  '..BBBBBBBB..',
  '.BCCCCCCCCB.',
  '.BUUUUUUUUB.',
  '..BBBBBBBB..',
  '....BUUB....',
  '....BCUB....',
  '....BUUB....',
  '..BBUUUBBB..',
  '.BCUUUUUUCB.',
  '..BBBUUBBB..',
  '....B##B....',
  '...B#CC#B...',
  '....B##B....',
  '...B#CC#B...',
  '....BUUB....',
  '.....BB.....',
];

// Cute Blue Pogo Stick — Worn/Ridden Beneath Lambo's Hooves (Extended, 12x11)
export const SPRITE_POGO_RIDDEN_EXTENDED: SpriteMatrix = [
  '..BBUUUBBB..',
  '.BCUUUUUUCB.',
  '..BBBUUBBB..',
  '....BUUB....',
  '....B##B....',
  '...B#CC#B...',
  '....B##B....',
  '...B#CC#B...',
  '....BUUB....',
  '....BUUB....',
  '.....BB.....',
];

// Cute Blue Pogo Stick — Worn/Ridden Beneath Lambo's Hooves (Compressed Bounce, 12x8)
export const SPRITE_POGO_RIDDEN_COMPRESSED: SpriteMatrix = [
  '..BBUUUBBB..',
  '.BCUUUUUUCB.',
  '..BBBUUBBB..',
  '...B#CC#B...',
  '...B####B...',
  '...B#CC#B...',
  '....BUUB....',
  '.....BB.....',
];

export const PALETTE: Record<string, string> = {
  '#': '#FFFFFF',
  B: '#000000',
  G: '#F5D061',
  C: '#8CE8FF',
  U: '#4DA6FF',
  R: '#FF6B6B',
};

export function drawSpriteMatrix(
  ctx: CanvasRenderingContext2D,
  matrix: SpriteMatrix,
  x: number,
  y: number,
  scale: number,
  flipX = false,
  overrideWhite?: string
): void {
  const rows = matrix.length;
  const cols = matrix[0].length;
  const px = Math.round(x);
  const py = Math.round(y);
  for (let r = 0; r < rows; r++) {
    const row = matrix[r];
    for (let c = 0; c < cols; c++) {
      const ch = row[c];
      if (ch === '.') continue;
      ctx.fillStyle = ch === '#' && overrideWhite ? overrideWhite : PALETTE[ch] ?? '#FFFFFF';
      const dc = flipX ? cols - 1 - c : c;
      ctx.fillRect(px + dc * scale, py + r * scale, scale, scale);
    }
  }
}
