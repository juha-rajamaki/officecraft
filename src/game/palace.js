// 🏰 Frankie's Palace: a floating island high above the Green Gate side of the Flatlands. The black train is the
// only way in. This file holds the palace's blocks and the zone around it; signs, the film and the clouds
// are in palaceScene.js.
import {
  AIR, GRASS, DIRT, STONE, COBBLE, LOG, LEAVES, WATER, PLANKS, GLASS, LAMP, LADDER, BED, MARBLE, GOLD_BLOCK, CARPET,
  POOL_TILE, CUSHION, BALLS, TRAMPOLINE, ARCADE, CHEST, APPLE, POPCORN, PIZZA, ICE_CREAM, CAKE, JUICE, DUPLO_RED, DUPLO_BLUE, DUPLO_YELLOW, DUPLO_GREEN, DUPLO_WHITE,
  DUPLO_ORANGE, DUPLO_BROWN, DUPLO_LIME,
} from './blocks.js';
import { makeNoise2D } from './noise.js';
import { GAMES } from './arcade.js';

const OX = 512;                    // corner of the Flatlands
// Palace coordinates: v = blocks east of the orange track (the black one passes at v = 10), j = blocks south
// of the middle of the platform. Cell (v, j) is the block column at local x = X0 + v, z = Z0 + j.
const X0 = 52, Z0 = 255;
export const SKY = 70;             // y of the ground blocks up there; people stand at SKY + 1
const G = SKY;
const TRACK = 10;                  // v of the black track

/** where a palace coordinate is in the world (the middle of the block) */
export const spot = (v, j) => ({ x: OX + X0 + v + 0.5, z: Z0 + j + 0.5 });

// the island's outline: a rounded rectangle; < 1 is inside, pad = extra blocks around it
const outline = (v, j, pad = 0) => Math.abs((v + 5) / (45 + pad)) ** 3 + Math.abs(j / (56 + pad)) ** 3;

/** is this world column over (or under) the palace's island? */
export const overPalace = (x, z) => outline(x - OX - X0 - 0.5, z - Z0 - 0.5) < 1;
/** is this point in the palace's air space, which only the black train may enter? */
export const inPalace = (p) => p.y > SKY - 19 && outline(p.x - OX - X0 - 0.5, p.z - Z0 - 0.5, 6) < 1;

// the building: walls at these v and j; the hall lies between the inner walls at j = -HALL and HALL
const V0 = -30, V1 = 2, J1 = 34, HALL = 10;
const UP = G + 7, ROOF = G + 13;   // the upper floor and the roof
const DOME_V = -14, DOME_R = 8.5;
// the cinema's screen, for the film: just in front of the west wall
export const SCREEN = { v: V0 + 1.55, j: -22, y: G + 6.9, w: 18, h: 9.6 };
const RAINBOW = [DUPLO_RED, DUPLO_ORANGE, DUPLO_YELLOW, DUPLO_LIME, DUPLO_GREEN, DUPLO_BLUE];

/** the middle of the claw machine (see claw.js): three by three blocks in the middle of the arcade */
export const CLAW = { v: -6, j: 21 };
/** is the block at (x, y, z) part of the claw machine? */
export const clawAt = (x, y, z) => y > G && y < G + 5 && Math.abs(x - OX - X0 - CLAW.v) < 2 && Math.abs(z - Z0 - CLAW.j) < 2;

/** darts and archery (see range.js), in the hall with the ball pit: the target hangs on the side of block column (v, j)
 *  that side points to, h above the floor; mat = [v0, v1, j0, j1], where to stand; boardUp/Off = where the score board is */
export const RANGES = [
  { kind: 'darts', v: -14, j: 17, side: -1, h: 1.75, radius: 0.55, mat: [-20, -17.4, 15.4, 18.6], colour: 0x2f6fe0, boardUp: 0.25, boardOff: -1.6 },
  { kind: 'archery', v: -29, j: 18, side: 1, h: 1.75, radius: 1.1, mat: [-17.2, -14.6, 16.2, 19.4], colour: 0xc0282f, boardUp: 1.9, boardOff: 0 },
];

/** the water slide (see slide.js): points along it, as [v, j, height above the terrace], from its tower into the pool */
export const SLIDE = [[-41.3, -24, 8], [-38.5, -24.2, 7.3], [-36, -22, 6.2], [-36.6, -18.6, 5], [-40, -17.2, 3.9], [-42.6, -15.3, 2.8], [-42.8, -12, 1.5], [-41.6, -9, 0.35]];

/** is this point inside the cinema? */
export const inCinema = (p) => {
  const v = p.x - OX - X0, j = p.z - Z0;
  return v > V0 + 1 && v < V1 && j > -J1 + 1 && j < -HALL && p.y >= G && p.y < ROOF;
};

/** the arcade machine that the block at (x, y, z) belongs to, or undefined */
export const machineAt = (x, y, z) => y > G && y < G + 4
  ? GAMES.find((m) => x === OX + X0 + m.v && (z === Z0 + m.j || z === Z0 + m.j + 1)) : undefined;

/** build the palace. Returns the voxel indices of its glass, which stays glass in the Duplo world too. */
export function buildPalace(world, W, H) {
  const d = world.data;
  const at = (v, j, y) => ((Z0 + j) * W + OX + X0 + v) * H + y;
  const put = (v, j, y, b) => { d[at(v, j, y)] = b; };
  const get = (v, j, y) => d[at(v, j, y)];
  const box = (v0, v1, j0, j1, y0, y1, b) => {
    for (let j = j0; j <= j1; j++) for (let v = v0; v <= v1; v++) for (let y = y0; y <= y1; y++) put(v, j, y, b);
  };
  const lamp = (v, j, y) => { put(v, j, y, LAMP); world.addLight(OX + X0 + v, y, Z0 + j); };
  const isle = (v, j) => outline(v, j) < 1;
  const built = (v, j) => v >= V0 && v <= V1 && Math.abs(j) <= J1;

  // ---- the floating island: a garden on top, rock below ----
  const noise = makeNoise2D(7177);
  for (let j = -57; j <= 57; j++) for (let v = -51; v <= 41; v++) {
    if (!isle(v, j)) continue;
    const e = outline(v, j), low = G - 4 - Math.round(11 * (1 - e) ** 0.7 + (noise(v / 7, j / 7) + 1) * 1.2);
    for (let y = low; y <= G; y++) put(v, j, y, y === G ? GRASS : y > G - 3 ? DIRT : STONE);
    for (let y = G + 1; y < H; y++) put(v, j, y, AIR);
    const edge = !isle(v + 1, j) || !isle(v - 1, j) || !isle(v, j + 1) || !isle(v, j - 1);
    if (!edge) continue;
    // a glass fence on a marble rim, and creepers hanging down below it
    put(v, j, G, MARBLE); put(v, j, G + 1, GLASS); put(v, j, G + 2, GLASS);
    if ((v * 7 + j * 13) % 3 === 0) for (let y = low - 1; y > low - 2 - Math.abs((v * 5 + j * 3) % 4); y--) put(v, j, y, LEAVES);
  }

  // ---- the station: the track's trench and the platform ----
  box(TRACK - 3, TRACK + 3, -60, 60, G, G + 6, AIR);
  box(TRACK - 3, TRACK + 3, -60, 60, G - 1, G - 1, COBBLE);
  for (let j = -50; j <= 50; j++) for (const v of [TRACK - 4, TRACK + 4]) put(v, j, G, MARBLE);
  box(3, 7, -24, 24, G, G, MARBLE);
  for (let j = -50; j <= 50; j++) if (Math.abs(j) > 24) { put(6, j, G + 1, GLASS); put(6, j, G + 2, GLASS); }

  // ---- the sky terrace: over the platform and the track, on columns, reached from the upper floor ----
  box(3, 28, -24, 24, UP, UP, MARBLE);
  for (let j = -24; j <= 24; j++) for (let v = 3; v <= 28; v++) {
    if (v === 28 || Math.abs(j) === 24) { put(v, j, UP + 1, GLASS); put(v, j, UP + 2, GLASS); }
    else if (v > 4 && v < 27 && Math.abs(j) < 23 && (Math.floor(v / 2) + Math.floor(j / 2)) % 2) put(v, j, UP, POOL_TILE);
  }
  for (let j = -24; j <= 24; j += 8) for (const v of [5, 15, 27]) box(v, v, j, j, G + 1, UP - 1, MARBLE);
  for (let j = -18; j <= 18; j += 6) { lamp(4, j, UP - 1); lamp(21, j, UP - 1); }

  // ---- the building's shell ----
  box(V0, V1, -J1, J1, G + 1, ROOF - 1, AIR);
  box(V0, V1, -J1, J1, ROOF, ROOF, MARBLE);
  for (let j = -J1; j <= J1; j++) for (let v = V0; v <= V1; v++) {
    const ew = v === V0 || v === V1, ns = Math.abs(j) === J1;
    if (!ew && !ns) continue;
    const t = ew ? j + 100 : v + 100, dark = j < -HALL; // the cinema has no windows
    for (let y = G + 1; y < ROOF; y++) {
      const pane = !dark && t % 4 > 1 && ((y > G + 1 && y < UP - 1) || (y > UP + 1 && y < ROOF - 1)) && !(ew && Math.abs(j) < 9);
      put(v, j, y, y === UP ? GOLD_BLOCK : pane ? GLASS : MARBLE);
    }
    put(v, j, ROOF, GOLD_BLOCK);
    if (t % 2) put(v, j, ROOF + 1, MARBLE); // battlements
  }
  const floor = (v0, v1, j0, j1, y, a, b) => {
    for (let j = j0; j <= j1; j++) for (let v = v0; v <= v1; v++) put(v, j, y, (Math.floor((v + 60) / 2) + Math.floor((j + 60) / 2)) % 2 ? a : b);
  };

  // ---- four round towers with blue roofs ----
  for (const tv of [V0, V1]) for (const tj of [-J1, J1]) for (let b = -5; b <= 5; b++) for (let a = -5; a <= 5; a++) {
    const r = Math.hypot(a, b), v = tv + a, j = tj + b;
    for (let y = G; y < H; y++) {
      if (built(v, j) && y <= ROOF) continue; // keep the rooms clear
      if (y <= G + 17) { if (r < 4.3) put(v, j, y, y === UP || y === ROOF || y === G + 17 ? GOLD_BLOCK : MARBLE); }
      else if (r < 4.9 - (y - G - 18) * 0.75) put(v, j, y, y >= G + 23 ? GOLD_BLOCK : POOL_TILE);
    }
  }

  // ---- the grand hall, under a glass dome ----
  floor(V0 + 1, V1 - 1, -HALL + 1, HALL - 1, G, MARBLE, POOL_TILE);
  for (const s of [-1, 1]) box(V0 + 1, V1 - 1, s * HALL, s * HALL, G + 1, ROOF - 1, MARBLE);
  for (let j = -9; j <= 9; j++) for (let v = DOME_V - 9; v <= DOME_V + 9; v++) for (let y = ROOF; y < H; y++) {
    const r = Math.hypot(v - DOME_V, j, y - ROOF), flat = Math.hypot(v - DOME_V, j);
    if (y === ROOF && flat < DOME_R - 0.5) put(v, j, y, AIR);
    if (Math.abs(r - DOME_R) < 0.55) put(v, j, y, v === DOME_V || j === 0 || y === ROOF ? GOLD_BLOCK : GLASS);
  }
  box(DOME_V, DOME_V, 0, 0, G + 14, G + 22, GOLD_BLOCK);                       // the chandelier on its chain
  for (const [a, b] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]) lamp(DOME_V + a, b, G + 13);
  for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(DOME_V + a, b, G + 13, GOLD_BLOCK);
  // red carpet from the train, through the hall and out to the pool
  box(-34, 6, -1, 1, G, G, CARPET);
  for (const v of [V0, V1]) { // the front and back doors
    box(v, v, -3, 3, G + 1, G + 5, GOLD_BLOCK);
    box(v, v, -2, 2, G + 1, G + 4, AIR);
  }
  // two staircases up to the gallery, which leads to the sky terrace
  for (const s of [-1, 1]) {
    for (let k = 1; k <= 7; k++) for (let a = 0; a < 2; a++) for (let j = 7; j <= 9; j++) {
      const v = -20 + 2 * k + a - 1;
      for (let y = G + 1; y <= G + k; y++) put(v, s * j, y, y === G + k && j === 8 ? CARPET : MARBLE);
    }
    box(-5, 1, Math.min(s * 5, s * 9), Math.max(s * 5, s * 9), UP, UP, MARBLE);
  }
  box(-2, 1, -9, 9, UP, UP, MARBLE);
  const gallery = (v, j) => v <= 1 && Math.abs(j) <= 9 && (v >= -2 || (v >= -5 && Math.abs(j) >= 5));
  for (let j = -9; j <= 9; j++) for (let v = -5; v <= 1; v++) {
    const open = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => v + a < 2 && Math.abs(j + b) < 10 && !gallery(v + a, j + b));
    if (gallery(v, j) && open && !(v === -5 && Math.abs(j) >= 7)) put(v, j, UP + 1, GLASS);
  }
  for (const s of [-1, 1]) for (let j = 6; j <= 8; j++) box(V1, V1, s * j, s * j, UP + 1, UP + 4, AIR); // out to the sky terrace
  for (const j of [-4, 4]) for (const v of [-26, -21]) { // potted palms' little cousins
    put(v, j, G + 1, GOLD_BLOCK); put(v, j, G + 2, LEAVES); put(v, j, G + 3, LEAVES);
  }
  const door = (v0, v1, j, y) => box(v0, v1, j, j, y, y + 2, AIR);

  // ---- the cinema: rows of red seats that climb from the screen to the gallery's height ----
  const C0 = -J1 + 1, C1 = -HALL - 1;
  box(V0 + 1, V1 - 1, C0, C1, G, G, CARPET);
  box(V0 + 1, V0 + 1, C0, C1, G + 1, ROOF - 1, CARPET);
  for (const j of [C0, C1]) box(V0 + 1, V1 - 1, j, j, G + 1, ROOF - 1, CARPET);
  for (let v = -17; v < V1; v++) {
    const row = Math.min(7, Math.floor((v + 17) / 2) + 1);
    for (let j = C0 + 1; j < C1; j++) {
      for (let y = G + 1; y <= G + row; y++) put(v, j, y, y === G + row && Math.abs(j + 22) > 1 ? PLANKS : CARPET);
      if (v % 2 === 0 && row < 7 && Math.abs(j + 22) > 1 && j > C0 + 1 && j < C1 - 1) put(v, j, G + row + 1, CUSHION);
    }
  }
  for (let j = C0; j <= C1; j++) for (let v = V0 + 1; v < V1; v++) put(v, j, ROOF - 1, CARPET);
  for (const v of [-22, -12, -2]) for (const j of [C0, C1]) lamp(v, j, G + 10);
  door(-26, -24, -HALL, G + 1); door(-26, -24, C1, G + 1);       // from the hall, beside the screen
  door(-4, -2, -HALL, UP + 1); door(-4, -2, C1, UP + 1);         // from the gallery, at the back

  // ---- playroom 1: ball pit, slide, trampolines and a rainbow ----
  const P0 = HALL + 1, P1 = J1 - 1, MIDW = -14;
  for (let j = P0; j <= P1; j++) {
    for (let y = G + 1; y < ROOF; y++) put(MIDW, j, y, RAINBOW[(y - G - 1) % 6]);
    for (let v = V0 + 1; v < MIDW; v++) put(v, j, G, RAINBOW[(((v + 60) >> 1) + ((j + 60) >> 1)) % 6]);
  }
  box(-28, -21, 23, 32, G - 1, G - 1, DUPLO_BLUE);
  box(-28, -21, 23, 32, G, G, BALLS);
  box(-19, -17, 26, 28, G + 1, G + 6, DUPLO_BLUE);                              // the climbing tower
  for (let y = G + 1; y <= G + 6; y++) put(-16, 27, y, LADDER);
  for (const j of [26, 28]) box(-19, -17, j, j, G + 7, G + 7, DUPLO_YELLOW);
  for (let k = 0; k < 5; k++) {                                                 // the slide, down into the balls
    box(-20 - k, -20 - k, 26, 28, G + 5 - k, G + 5 - k, DUPLO_RED);
    for (const j of [26, 28]) put(-20 - k, j, G + 6 - k, DUPLO_YELLOW);
  }
  box(-28, -24, 12, 16, G, G, TRAMPOLINE);
  for (let v = -29; v < MIDW; v++) for (let y = G + 1; y <= G + 7; y++) {
    const r = Math.round(Math.hypot(v + 22, y - G));
    if (r >= 4 && r <= 7) put(v, 20, y, RAINBOW[7 - r]);
  }
  box(-29, -29, 16, 20, G + 1, G + 4, PLANKS);                                   // behind the archery target (see RANGES)
  lamp(-29, 18, G + 5); lamp(MIDW, 17, G + 5);                                   // light on both targets
  door(-26, -24, HALL, G + 1);

  // ---- playroom 2: the arcade ----
  floor(MIDW + 1, V1 - 1, P0, P1, G, DUPLO_BLUE, DUPLO_YELLOW);
  box(MIDW + 1, V1 - 1, P0, P1, UP, UP, PLANKS);
  for (const { v, j, side } of GAMES) { // the machines; their screens and names are in palaceScene.js
    box(v, v, j, j + 1, G + 1, G + 3, ARCADE);
    box(v + side * 2, v + side * 2, j, j + 1, G + 1, G + 1, CUSHION);
  }
  box(CLAW.v - 1, CLAW.v + 1, CLAW.j - 1, CLAW.j + 1, G + 1, G + 1, DUPLO_RED);  // the claw machine: prizes behind glass
  box(CLAW.v - 1, CLAW.v + 1, CLAW.j - 1, CLAW.j + 1, G + 2, G + 3, GLASS);
  box(CLAW.v - 1, CLAW.v + 1, CLAW.j - 1, CLAW.j + 1, G + 4, G + 4, DUPLO_RED);
  lamp(CLAW.v, CLAW.j, G + 4);
  door(-4, -2, HALL, G + 1); door(MIDW, MIDW, 12, G + 1);
  for (const v of [-10, -2]) for (const j of [14, 22, 30]) lamp(v, j, UP);

  // ---- playroom 3, upstairs: a colourful maze, with Frankie's bedroom behind it ----
  floor(MIDW + 1, V1 - 1, P0, P1, UP, DUPLO_LIME, DUPLO_GREEN);
  [[13, 1], [16, 0], [19, 1], [22, 0]].forEach(([j, east], k) => {
    const b = RAINBOW[k];
    for (let v = MIDW + 1; v < V1; v++) if (east ? v > MIDW + 2 : v < V1 - 2) box(v, v, j, j, UP + 1, UP + 2, b);
    for (const v of [-9, -3]) box(v, v, j + 1, j + 1, UP + 1, UP + 2, b); // dead ends
  });
  door(-4, -2, HALL, UP + 1);
  box(MIDW + 1, V1 - 1, 25, 25, UP + 1, ROOF - 1, MARBLE);
  door(-7, -5, 25, UP + 1);
  box(MIDW + 1, V1 - 1, 26, P1, UP, UP, CARPET);
  for (const v of [-1, 0]) put(v, 32, UP + 1, BED);
  box(-12, -10, 30, 32, UP + 1, UP + 1, BED);                                   // Frankie's own big bed
  box(-12, -10, P1, P1, UP + 1, UP + 2, GOLD_BLOCK);
  for (const v of [-13, -9, -2, 1]) { put(v, 32, UP + 1, GOLD_BLOCK); put(v, 32, UP + 2, LAMP); world.addLight(OX + X0 + v, UP + 2, Z0 + 32); }
  for (const v of [-10, -2]) for (const j of [12, 18, 28]) lamp(v, j, ROOF);
  for (const j of [14, 22, 30]) lamp(-22, j, ROOF);

  // ---- the pool terrace, facing the sea in the west ----
  for (let j = -25; j <= 25; j++) for (let v = -48; v < V0; v++) if (isle(v, j) && get(v, j, G) === GRASS) put(v, j, G, PLANKS);
  box(-46, -36, -14, 14, G - 3, G, POOL_TILE);
  box(-45, -37, -13, 13, G - 2, G, WATER);
  for (const j of [-10, 0, 10]) for (const v of [-43, -39]) lamp(v, j, G - 3);  // lights under water
  box(-41, -41, 15, 15, G + 1, G + 2, MARBLE);                                  // the diving board
  box(-41, -41, 11, 15, G + 3, G + 3, DUPLO_WHITE);
  put(-41, 16, G + 1, MARBLE); put(-42, 15, G + 2, MARBLE); put(-42, 15, G + 1, MARBLE); put(-42, 16, G + 1, MARBLE);
  for (let y = G + 1; y <= G + 8; y++) {                                        // the water slide's tower
    box(-44, -42, -24, -22, y, y, RAINBOW[(y - G - 1) % 6]);
    put(-43, -25, y, LADDER);
  }
  box(-44, -42, -22, -22, G + 9, G + 9, DUPLO_WHITE); box(-44, -44, -24, -22, G + 9, G + 9, DUPLO_WHITE); put(-42, -23, G + 9, DUPLO_WHITE);
  const parasol = (v, j, y, colour) => {
    box(v, v, j, j, y + 1, y + 3, LOG);
    box(v - 1, v + 1, j - 1, j + 1, y + 4, y + 4, colour);
    put(v, j, y + 5, DUPLO_WHITE);
  };
  [-21, -13, 8, 16].forEach((j, k) => {
    parasol(-33, j + 2, G, RAINBOW[(k * 2) % 6]);
    for (const b of [0, 4]) for (const v of [-34, -33]) put(v, j + b, G + 1, CUSHION);
  });
  box(-38, -34, 23, 23, G + 1, G + 1, PLANKS);                                  // the juice bar
  for (const v of [-38, -34]) box(v, v, 23, 23, G + 2, G + 3, LOG);
  box(-39, -33, 22, 24, G + 4, G + 4, DUPLO_ORANGE);
  lamp(-36, 23, G + 4);

  // the sky terrace's seats look east, over the Flatlands
  for (const j of [-15, -5, 5, 15]) {
    parasol(19, j, UP, RAINBOW[(j + 15) / 10]);
    for (const b of [-2, 2]) for (const v of [23, 24]) put(v, j + b, UP + 1, CUSHION);
  }

  // ---- palm trees and garden lights ----
  const palm = (v, j, y, tall, lean) => {
    if (y === G && (!isle(v, j) || get(v, j, G + 1) !== AIR)) return;
    put(v, j, y, GRASS);
    let x = v;
    for (let k = 1; k <= tall; k++) { if (k === tall - 2) x += lean; put(x, j, y + k, LOG); }
    const top = y + tall + 1;
    const frond = (a, b, h) => { if (top + h < H && !built(x + a, j + b) && get(x + a, j + b, top + h) === AIR) put(x + a, j + b, top + h, LEAVES); };
    frond(0, 0, 0);
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      frond(a, b, 0); frond(a * 2, b * 2, 0); frond(a * 3, b * 3, -1); frond(a * 4, b * 4, -2);
    }
    for (const a of [-1, 1]) for (const b of [-1, 1]) { frond(a, b, 0); frond(a * 2, b * 2, -1); frond(a * 3, b * 3, -2); }
  };
  for (const [v, j] of [[-47, -17], [-47, 17], [-39, 30], [-38, -32], [-33, -28], [-22, -44], [-12, 44], [-4, -44], [-22, 44], [2, 46], [20, -36], [21, 36], [30, -29], [31, 29], [32, -22], [32, 22], [20, -46], [19, 47]]) {
    palm(v, j, G, 6 + Math.abs(v + j) % 3, (v + j) % 2 ? 1 : -1);
  }
  for (const j of [-20, -10, 0, 10, 20]) palm(10, j, UP, 5, 0);
  for (const [v, j] of [[-47, -8], [-47, 8], [-35, -25], [-35, 27], [-14, -41], [-14, 40], [17, -30], [17, 30], [34, -14], [34, 14], [36, -5], [36, 9]]) {
    if (!isle(v, j) || get(v, j, G + 1) !== AIR) continue;
    put(v, j, G + 1, MARBLE); put(v, j, G + 2, MARBLE); lamp(v, j, G + 3);
  }

  // ---- apple trees all over the garden; their apples are in orchard.js ----
  world.apples = [];
  const appleTree = (v, j) => {
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) {
      if (!isle(v + a, j + b) || get(v + a, j + b, G) !== GRASS) return false;
      for (let y = G + 1; y <= G + 8; y++) if (get(v + a, j + b, y) !== AIR) return false;
    }
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) {
      const corner = Math.abs(a) === 2 && Math.abs(b) === 2;
      for (const y of [G + 4, G + 5]) if (!corner) put(v + a, j + b, y, LEAVES);
      if (Math.abs(a) + Math.abs(b) < 3 && Math.max(Math.abs(a), Math.abs(b)) < 2) put(v + a, j + b, G + 6, LEAVES);
      if (a === 0 || b === 0) { if (Math.abs(a + b) < 2) put(v + a, j + b, G + 7, LEAVES); }
      if (!corner && (a || b) && (a * 3 + b * 5 + v + j + 100) % 3 === 0) { const p = spot(v + a, j + b); world.apples.push({ x: p.x, y: G + 3.78, z: p.z }); }
    }
    box(v, v, j, j, G + 1, G + 5, LOG);
    return true;
  };
  // rows, each tree moved a little if something is in its way
  for (let j = -52; j <= 52; j += 7) for (let v = -46; v <= 38; v += 7) {
    [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 1], [-2, -1]].some(([a, b]) => appleTree(v + a, j + b));
  }

  // ---- food, in chests: they are filled up again whenever someone arrives ----
  const chest = (v, j, y, ...items) => { put(v, j, y, CHEST); world.pantry.push([at(v, j, y), items]); };
  world.pantry = [];
  box(-13, -9, 5, 5, G + 1, G + 1, MARBLE);                                     // the buffet in the hall
  chest(-12, 5, G + 2, [PIZZA, 8], [APPLE, 8]);
  chest(-10, 5, G + 2, [CAKE, 4], [JUICE, 8]);
  put(-11, 5, G + 2, GOLD_BLOCK);
  box(-22, -19, -12, -12, G + 1, G + 1, DUPLO_RED);                             // popcorn at the cinema
  chest(-21, -12, G + 2, [POPCORN, 16], [JUICE, 8]);
  chest(-37, 23, G + 2, [JUICE, 16], [ICE_CREAM, 8]);                           // the juice bar
  chest(-35, 23, G + 2, [PIZZA, 8], [ICE_CREAM, 8]);
  chest(-6, 33, UP + 1, [CAKE, 4], [POPCORN, 8]);                               // a midnight snack in the bedroom
  world.stockPantry();

  const glass = [];
  for (let j = -60; j <= 60; j++) for (let v = -51; v <= 41; v++) for (let y = G; y < H; y++) if (get(v, j, y) === GLASS) glass.push(at(v, j, y));
  return glass;
}
