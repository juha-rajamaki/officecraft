// 🚃 The metro's carriages: their shape, colours and furniture, as merged geometry in the carriage's own
// coordinates (u = forward, y = up from the floor, v = right, toward the platforms).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PIZZA, ICE_CREAM, CAKE } from './blocks.js';

export const SPACING = 15;                // carriage centres, along the line
export const HL = 7, HW = 2.45;           // half length and half width of a carriage
export const END = SPACING / 2;           // where one carriage's gangway meets the next
export const CEIL = 2.7, ROOF = 3;        // ceiling and roof above the floor
export const WALL = 2.25;                 // inner face of the side walls
export const DOORS = [-3.5, 3.5], DOOR_HW = 1;
const DOOR_H = 2.2;
export const GANG_HW = 0.8;               // half width of the gangway between carriages

// ---------------- geometry ----------------
const SHADE = [0.8, 0.8, 1, 0.5, 0.65, 0.65]; // BoxGeometry order: +x -x +y -y +z -z

/** one geometry out of many coloured boxes: [x0, x1, y0, y1, z0, z1, colour, yaw?, pitch?] */
export function boxes(list) {
  const c = new THREE.Color();
  return mergeGeometries(list.map(([x0, x1, y0, y1, z0, z1, hex, yaw = 0, pitch = 0]) => {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
    const col = [];
    c.setHex(hex);
    for (let i = 0; i < 24; i++) { const k = SHADE[i >> 2]; col.push(c.r * k, c.g * k, c.b * k); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    if (pitch) g.rotateZ(pitch);
    if (yaw) g.rotateY(yaw);
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    return g;
  }));
}

// ---------------- looks ----------------
const DARK = 0x23262b;
export const POLE = 0xf4c430;
const GOLD = 0xe8b93c, WHITE = 0xd9d5ca, WOOD = 0x5b3a24;
// What the trains look like. wall = inner walls, strip = a line along them, trim = thresholds
// the orange trains are bright and airy: cream walls, a wooden floor, orange and teal seats around little tables
export const ORANGE = {
  paint: 0xf26a1b, roof: 0xd9560f, wall: 0xf5ecd9, strip: 0xf26a1b, floor: 0xb98955, ceil: 0xfdf9f0, pole: 0xd5dade, trim: 0xf26a1b,
  door: 0xf58a3c, lamp: 0xfff4e0, rooms: [commuter, commuter, commuter],
};
// the express is a grand hotel on wheels: marble, emerald walls and gold, and something else in every carriage
export const BLACK = {
  paint: 0x17181c, roof: 0x2b2d33, wall: 0x14524a, strip: GOLD, floor: 0xece6d8, ceil: 0x101a3c, pole: GOLD, trim: GOLD,
  door: 0x14524a, lamp: 0xffe2b0, rooms: [lounge, diner, aquarium],
};

// ---------------- furniture ----------------
// Every room gets a kit to build with: inner, glass, light = lists of boxes; solid(u0, u1, v0, v1, top) = the player
// can't walk through this, but can stand on it. The way between the gangways (|v| < 0.8) and the doors on the right
// (u around -3.5 and 3.5) must stay free.
const SEAT_H = 0.5;

/** a seat with its back toward 'u-', 'u+', 'v-' or 'v+' */
function seat(kit, u0, u1, v0, v1, back, colour, base = DARK) {
  const { inner, solid } = kit, t = 0.13;
  inner.push([u0 + 0.06, u1 - 0.06, 0, 0.3, v0 + 0.06, v1 - 0.06, base], [u0, u1, 0.3, SEAT_H, v0, v1, colour]);
  const b = { 'u-': [u0, u0 + t, v0, v1], 'u+': [u1 - t, u1, v0, v1], 'v-': [u0, u1, v0, v0 + t], 'v+': [u0, u1, v1 - t, v1] }[back];
  inner.push([b[0], b[1], SEAT_H, 1.15, b[2], b[3], colour]);
  solid(u0, u1, v0, v1, SEAT_H);
}

/** a table on one leg */
function table(kit, u0, u1, v0, v1, colour, leg) {
  const u = (u0 + u1) / 2, v = (v0 + v1) / 2;
  kit.inner.push([u0, u1, 0.7, 0.76, v0, v1, colour], [u - 0.05, u + 0.05, 0, 0.7, v - 0.05, v + 0.05, leg]);
  kit.solid(u0, u1, v0, v1, 0.76);
}

/** the orange trains: groups of four seats on the left, a bench on the right */
function commuter(kit) {
  const { inner, light, solid } = kit, TEAL = 0x1c9c97, ORANGE_SEAT = 0xf0702a;
  for (let v = -2.25, k = 0; v < 2.2; v += 0.5, k++) if (k % 2) inner.push([-HL + 0.15, HL - 0.15, 0, 0.006, v, v + 0.5, 0xa97a48]); // floorboards
  [-4.4, 0, 4.4].forEach((c, k) => {
    const a = k % 2 ? ORANGE_SEAT : TEAL, b = k % 2 ? TEAL : ORANGE_SEAT;
    seat(kit, c - 1.75, c - 1, -WALL, -1, 'u-', a); seat(kit, c + 1, c + 1.75, -WALL, -1, 'u+', b);
    table(kit, c - 0.35, c + 0.35, -WALL, -1.25, WHITE, 0xd5dade);
    // a little plant on every table
    inner.push([c - 0.08, c + 0.08, 0.76, 0.9, -2.1, -1.94, 0xc8552b], [c - 0.14, c + 0.14, 0.9, 1.08, -2.16, -1.88, 0x3f9d3a], [c - 0.06, c + 0.06, 1.08, 1.2, -2.08, -1.96, 0x62c455]);
  });
  seat(kit, -2, -0.03, 1.6, WALL, 'v+', TEAL); seat(kit, 0.03, 2, 1.6, WALL, 'v+', ORANGE_SEAT);
  // rails with hanging straps
  for (const v of [-0.85, 0.85]) {
    inner.push([-6.4, 6.4, 2.38, 2.42, v - 0.02, v + 0.02, 0xd5dade]);
    for (let u = -6; u <= 6.01; u += 1) inner.push([u - 0.02, u + 0.02, 2.14, 2.38, v - 0.01, v + 0.01, 0x55585e], [u - 0.08, u + 0.08, 2.04, 2.14, v - 0.015, v + 0.015, 0xf26a1b]);
  }
  // the line's map above the doors: four stations on an orange line
  for (const d of DOORS) {
    inner.push([d - 0.95, d + 0.95, 2.28, 2.56, WALL - 0.02, WALL, WHITE], [d - 0.75, d + 0.75, 2.4, 2.44, WALL - 0.03, WALL - 0.02, 0xf26a1b]);
    [0x2f7fe0, 0x8a5a34, 0xe8b93c, 0x3f9d3a].forEach((hex, k) => inner.push([d - 0.8 + k * 0.5, d - 0.7 + k * 0.5, 2.37, 2.47, WALL - 0.04, WALL - 0.03, hex]));
  }
  // light along the middle of the ceiling and its edges
  light.push([-HL + 0.4, HL - 0.4, CEIL - 0.03, CEIL, -0.2, 0.2, 0xfff4e0]);
  for (const v of [-WALL, WALL - 0.06]) light.push([-HL + 0.2, HL - 0.2, CEIL - 0.1, CEIL - 0.04, v, v + 0.06, 0xffa45c]);
}

/** what all of the express's carriages share: a marble floor, a carpet, golden arches and a starry ceiling */
function grand({ inner, light }, carpet, glow) {
  const N = 18, M = 6, du = (2 * HL - 0.3) / N, dv = (2 * WALL) / M;
  for (let i = 0; i < N; i++) for (let k = 0; k < M; k++) if ((i + k) % 2) inner.push([-HL + 0.15 + i * du, -HL + 0.15 + (i + 1) * du, 0, 0.005, -WALL + k * dv, -WALL + (k + 1) * dv, 0x2a2d35]);
  inner.push([-HL + 0.2, HL - 0.2, 0, 0.012, -0.62, 0.62, carpet]);
  for (const v of [-0.7, 0.62]) inner.push([-HL + 0.2, HL - 0.2, 0, 0.014, v, v + 0.08, GOLD]);
  for (let u = -5.8; u <= 5.81; u += 2.32) {
    inner.push([u - 0.06, u + 0.06, CEIL - 0.08, CEIL, -WALL, WALL, GOLD], [u - 0.06, u + 0.06, 0, CEIL, -WALL, -WALL + 0.05, GOLD]);
    for (const s of [-1, 1]) inner.push([u - 0.05, u + 0.05, CEIL - 0.2, CEIL - 0.08, s * 1.95 - 0.3, s * 1.95 + 0.3, GOLD]);
  }
  for (const v of [-WALL, WALL - 0.07]) light.push([-HL + 0.2, HL - 0.2, CEIL - 0.16, CEIL - 0.09, v, v + 0.07, glow]);
  for (const v of [-0.74, 0.7]) light.push([-HL + 0.2, HL - 0.2, 0, 0.02, v, v + 0.04, glow]);
  for (let k = 0; k < 60; k++) {
    const u = ((k * 0.618034) % 1) * 13.2 - 6.6, v = ((k * 0.754878) % 1) * 3.6 - 1.8, r = k % 5 ? 0.012 : 0.024;
    light.push([u - r, u + r, CEIL - 0.008, CEIL, v - r, v + r, k % 3 ? 0xffffff : 0xffe2a0]);
  }
  for (const u of [-4.64, 0, 4.64]) { // chandeliers
    inner.push([u - 0.03, u + 0.03, CEIL - 0.2, CEIL, -0.03, 0.03, GOLD], [u - 0.35, u + 0.35, CEIL - 0.24, CEIL - 0.2, -0.35, 0.35, GOLD]);
    for (const a of [-0.26, 0.26]) for (const b of [-0.26, 0.26]) light.push([u + a - 0.06, u + a + 0.06, CEIL - 0.34, CEIL - 0.24, b - 0.06, b + 0.06, 0xffe2b0]);
  }
}

// ---- the first carriage: purple armchairs, and the driver's cab at the very front ----
export const CAB = 4.97;                              // the cab starts here
const DESK = 6.1, DESK_H = 0.95;
export const BUTTON = { u: 6.35, y: DESK_H + 0.1, v: 0 }; // the middle of the start/stop button
export const HORN = { u: 6.3, y: DESK_H + 0.08, v: 0.66 };  // and of the horn's, to the right of it
function lounge(kit) {
  const { inner, light, glass, solid } = kit, PURPLE = 0x6b3fc0;
  grand(kit, 0x3d1f78, 0xc9a2ff);
  for (const c of [-5.9, -3.7, -1.5, 0.7, 2.9]) {
    seat(kit, c - 0.45, c + 0.45, -WALL, -1.3, 'v-', PURPLE, GOLD);
    for (const a of [-0.45, 0.35]) inner.push([c + a, c + a + 0.1, SEAT_H, 0.78, -WALL, -1.35, PURPLE]);
    if (c > 2) continue;
    const l = c + 1.1; // a lamp on a side table between the chairs
    table(kit, l - 0.28, l + 0.28, -2.15, -1.6, WOOD, GOLD);
    inner.push([l - 0.02, l + 0.02, 0.76, 1, -1.9, -1.86, GOLD]); light.push([l - 0.1, l + 0.1, 1, 1.18, -1.98, -1.78, 0xffd48a]);
  }
  seat(kit, -2, 2, 1.45, WALL, 'v+', PURPLE, GOLD);

  // the cab: a glass wall with a way through, and the driver's desk below the window
  for (const s of [-1, 1]) {
    const v0 = s < 0 ? -WALL : 0.8, v1 = s < 0 ? -0.8 : WALL;
    inner.push([CAB - 0.1, CAB, 0, 0.9, v0, v1, WOOD], [CAB - 0.1, CAB, 0.9, 0.96, v0, v1, GOLD], [CAB - 0.1, CAB, 2.25, CEIL, v0, v1, WOOD]);
    inner.push([CAB - 0.1, CAB, 0.96, 2.25, s * 0.8 - (s < 0 ? 0.08 : 0), s * 0.8 + (s < 0 ? 0 : 0.08), GOLD]);
    glass.push([CAB - 0.07, CAB - 0.03, 0.96, 2.25, v0, v1, 0xd8c8ff]);
    solid(CAB - 0.1, CAB, v0, v1, CEIL);
  }
  inner.push([CAB - 0.1, CAB, 2.25, CEIL, -0.8, 0.8, WOOD]);
  inner.push([DESK, HL - 0.15, 0, DESK_H - 0.05, -WALL, WALL, 0x2b2f38], [DESK - 0.05, HL - 0.15, DESK_H - 0.05, DESK_H, -WALL, WALL, 0x3b414d], [DESK - 0.06, DESK - 0.05, DESK_H - 0.06, DESK_H, -WALL, WALL, GOLD]);
  solid(DESK - 0.05, HL, -WALL, WALL, DESK_H);
  for (const [v, hex] of [[-1.55, 0x38d6ff], [-0.85, 0x5cff8a], [0.85, 0xffc53a], [1.55, 0x38d6ff]]) { // screens
    inner.push([6.5, 6.56, DESK_H, 1.3, v - 0.3, v + 0.3, 0x15171c]);
    light.push([6.49, 6.5, DESK_H + 0.06, 1.25, v - 0.26, v + 0.26, 0x0c2a3a]);
    for (let k = 0; k < 4; k++) light.push([6.485, 6.49, DESK_H + 0.09 + k * 0.05, DESK_H + 0.115 + k * 0.05, v - 0.22, v - 0.1 + ((k * 7 + 3) % 5) * 0.07, hex]);
  }
  for (const v of [-1.7, -1.5, -1.3, 1.3, 1.5, 1.7]) light.push([6.2, 6.27, DESK_H, DESK_H + 0.03, v, v + 0.07, v < 0 ? 0xff7a3a : 0x7affc0]);
  inner.push([6.2, 6.4, DESK_H, DESK_H + 0.03, -0.69, -0.55, 0x15171c], [6.28, 6.32, DESK_H, 1.15, -0.64, -0.6, 0xd5dade], [6.25, 6.35, 1.15, 1.23, -0.67, -0.57, 0xc0282f]); // a lever
  inner.push([HORN.u - 0.16, HORN.u + 0.16, DESK_H, DESK_H + 0.04, HORN.v - 0.16, HORN.v + 0.16, GOLD]);
  inner.push([BUTTON.u - 0.24, BUTTON.u + 0.24, DESK_H, DESK_H + 0.05, -0.24, 0.24, GOLD]);
}

/** the second carriage: a restaurant, with a bar full of cake. The food can be eaten: it is drawn by itself, around the
 *  middle of its plate */
function diner(kit) {
  const { inner, light, solid, food } = kit, RED = 0xc4304f;
  grand(kit, 0x7d1730, 0xffa6b8);
  for (const c of [-4.4, 0, 4.4]) {
    seat(kit, c - 1.75, c - 1, -WALL, -0.95, 'u-', RED, GOLD); seat(kit, c + 1, c + 1.75, -WALL, -0.95, 'u+', RED, GOLD);
    table(kit, c - 0.5, c + 0.5, -WALL, -1.05, WHITE, GOLD);
    for (const s of [-1, 1]) { // two plates: pizza and cake
      const u = c + s * 0.28;
      inner.push([u - 0.16, u + 0.16, 0.76, 0.775, -1.6, -1.28, 0xffffff]);
      if (s < 0) food.push({ id: PIZZA, u, y: 0.775, v: -1.44, r: 0.14, boxes: [[-0.13, 0.13, 0, 0.03, -0.13, 0.13, 0xd9963a], [-0.11, 0.11, 0.03, 0.04, -0.11, 0.11, 0xf2c14a], ...[[-0.06, -0.06], [0.05, 0.02], [-0.04, 0.06], [0.06, -0.07]].map(([a, b]) => [a - 0.025, a + 0.025, 0.04, 0.05, b - 0.025, b + 0.025, 0xc0282f])] });
      else food.push({ id: CAKE, u, y: 0.775, v: -1.44, r: 0.12, boxes: [[-0.07, 0.07, 0, 0.12, -0.09, 0.09, 0x7a4526], [-0.07, 0.07, 0.12, 0.155, -0.09, 0.09, 0xffb3cf]] });
    }
    inner.push([c - 0.04, c + 0.04, 0.76, 0.95, -2.04, -1.96, GOLD]); light.push([c - 0.025, c + 0.025, 0.95, 1.04, -2.025, -1.975, 0xffd48a]); // a candle
  }
  // the bar
  inner.push([-2, 2, 0, 0.95, 1.6, WALL, WOOD], [-2.05, 2.05, 0.95, 1, 1.5, WALL, WHITE], [-2, 2, 0.08, 0.12, 1.58, 1.6, GOLD], [-2, 2, 0.85, 0.89, 1.58, 1.6, GOLD]);
  solid(-2.05, 2.05, 1.5, WALL, 1);
  light.push([-1.95, 1.95, 0.9, 0.94, 1.57, 1.6, 0xffa6b8]);
  [0x3f9d3a, 0xd2502d, 0x2f7fe0, 0xe8b93c, 0x8a3fc0].forEach((hex, k) => inner.push([-1.85 + k * 0.17, -1.75 + k * 0.17, 1, 1.26, 2.08, 2.18, hex], [-1.82 + k * 0.17, -1.78 + k * 0.17, 1.26, 1.36, 2.11, 2.15, hex]));
  inner.push([-0.15, 0.55, 1, 1.04, 1.53, 2.21, GOLD]);
  food.push({ id: CAKE, u: 0.2, y: 1.04, v: 1.87, r: 0.3, boxes: [ // a cake in three tiers
    ...[[0.3, 0xffb3cf], [0.22, 0xffffff], [0.14, 0xffb3cf]].map(([r, hex], k) => [-r, r, k * 0.13, 0.13 + k * 0.13, -r, r, hex]), [-0.04, 0.04, 0.39, 0.47, -0.04, 0.04, 0xc0282f]] });
  for (const [u, hex] of [[1.05, 0xffb3cf], [1.35, 0xfff1c0], [1.65, 0x9b6238]]) food.push({ id: ICE_CREAM, u, y: 1, v: 1.85, r: 0.11, boxes: [[-0.05, 0.05, 0, 0.14, -0.05, 0.05, 0xd9a05b], [-0.08, 0.08, 0.14, 0.28, -0.08, 0.08, hex]] });
}

/** the last carriage: a long aquarium, with sofas to watch it from */
export const TANK = { hu: 4.6, v: -1.98 };            // the fish swim this far both ways, around this v
function aquarium(kit) {
  const { inner, light, glass, solid, fish } = kit, CORAL = 0xdb5f3a, U = 5.2, F = -1.7;
  grand(kit, 0x0f4a78, 0x8fe6ff);
  inner.push([-U, U, 0, 0.5, -WALL, F, WOOD], [-U, U, 0.5, 0.55, -WALL, F, GOLD], [-U, U, 2.1, CEIL, -WALL, F, WOOD], [-U, U, 2.1, 2.15, F, F + 0.02, GOLD]);
  for (const s of [-1, 1]) inner.push([s * U - 0.06, s * U + 0.06, 0.5, 2.15, -WALL, F + 0.01, GOLD]);
  inner.push([-U, U, 0.55, 2.1, -WALL, -WALL + 0.06, 0x1a78b8], [-U, U, 0.55, 0.64, -WALL + 0.06, F - 0.04, 0xe6d08a]);
  light.push([-U + 0.1, U - 0.1, 2.06, 2.1, -2.1, -1.9, 0xc8f4ff]);
  glass.push([-U, U, 0.55, 2.1, F - 0.03, F, 0x8fdcff]);
  solid(-U, U, -WALL, F, CEIL);
  for (let k = 0; k < 13; k++) { // weeds, corals and stones
    const u = -4.8 + k * 0.8, v = -2.1 + (k % 3) * 0.1, h = 0.35 + ((k * 5) % 4) * 0.16;
    if (k % 3 === 0) inner.push([u - 0.13, u + 0.13, 0.64, 0.78, v, v + 0.16, 0x8a8f98], [u - 0.07, u + 0.07, 0.78, 0.87, v + 0.02, v + 0.14, 0x747983]);
    else if (k % 3 === 1) for (const a of [-0.1, 0, 0.1]) inner.push([u + a - 0.025, u + a + 0.025, 0.64, 0.64 + h + a, v, v + 0.05, 0x2fa05a]);
    else inner.push([u - 0.04, u + 0.04, 0.64, 1, v, v + 0.08, 0xff6f91], [u - 0.17, u + 0.17, 0.82, 0.89, v, v + 0.08, 0xff6f91], [u + 0.1, u + 0.17, 0.89, 1.05, v, v + 0.08, 0xff6f91], [u - 0.17, u - 0.1, 0.89, 0.98, v, v + 0.08, 0xff6f91]);
  }
  [0xff8a1f, 0xffd23a, 0xff4f6d, 0x9b5cff, 0xff8a1f, 0x5cffb0, 0xfff1f1, 0xffd23a].forEach((colour, k) => fish.push(
    { colour, phase: k * 2.4, speed: 0.16 + (k % 4) * 0.045, y: 0.98 + ((k * 3) % 7) * 0.13, v: ((k % 3) - 1) * 0.07 }));
  for (const c of [-3.3, 0, 3.3]) seat(kit, c - 1.2, c + 1.2, F + 0.02, -1.05, 'v-', CORAL, GOLD);
  seat(kit, -2, 2, 1.45, WALL, 'v+', CORAL, GOLD);
}

/** a fish, swimming toward +u */
export const fishGeometry = (colour) => boxes([
  [-0.12, 0.12, -0.07, 0.07, -0.025, 0.025, colour], [0.12, 0.17, -0.04, 0.04, -0.02, 0.02, colour], [-0.22, -0.12, -0.08, 0.08, -0.012, 0.012, colour],
  [-0.04, 0.02, -0.07, 0.07, -0.028, 0.028, 0xffffff], [0.09, 0.115, 0.01, 0.035, -0.03, 0.03, 0x101010],
]);

// ---------------- the carriage ----------------
/** look = its colours; index = which carriage of the train; front / back: this end is a closed cab, otherwise a
 *  gangway leads to the next carriage. Returns the geometries, the solid furniture, the fish and the food */
export function carriage(look, index, front, back) {
  const { paint } = look;
  const shell = [], inner = [], glass = [], light = [], red = [], solids = [], fish = [], food = [];
  shell.push([-HL, HL, -0.35, -0.05, -HW, HW, DARK], [-HL, HL, CEIL + 0.05, ROOF, -HW, HW, look.roof]);
  inner.push([-HL, HL, -0.05, 0, -HW, HW, look.floor], [-HL, HL, CEIL, CEIL + 0.05, -HW, HW, look.ceil]);
  for (const b of [-4.5, 4.5]) shell.push([b - 1.4, b + 1.4, -0.75, -0.35, -1.3, 1.3, 0x15171a]); // bogies

  // side walls: a panel, a band of windows between posts, and a strip above
  const wall = (side, u0, u1) => {
    const out = (a, b) => (side > 0 ? [a, b] : [-b, -a]);
    const band = (list, y0, y1, a, b, hex, x0 = u0, x1 = u1) => list.push([x0, x1, y0, y1, ...out(a, b), hex]);
    band(shell, 0, 1, 2.32, HW, paint); band(inner, 0, 1, WALL, 2.32, look.wall); band(inner, 0.9, 1, WALL - 0.03, WALL, look.strip);
    band(shell, 2.1, CEIL, 2.32, HW, paint); band(inner, 2.1, CEIL, WALL, 2.32, look.wall); band(inner, 2.1, 2.16, WALL - 0.03, WALL, look.strip);
    band(glass, 1, 2.1, 2.33, 2.37, 0xa9d4e8);
    const n = Math.max(1, Math.round((u1 - u0) / 2.5));
    for (let i = 0; i <= n; i++) {
      const u = u0 + ((u1 - u0 - 0.2) * i) / n;
      band(shell, 1, 2.1, 2.32, HW, paint, u, u + 0.2); band(inner, 1, 2.1, WALL, 2.32, look.wall, u, u + 0.2);
    }
  };
  wall(-1, -HL, HL);
  wall(1, -HL, DOORS[0] - DOOR_HW); wall(1, DOORS[0] + DOOR_HW, DOORS[1] - DOOR_HW); wall(1, DOORS[1] + DOOR_HW, HL);
  for (const u of DOORS) {
    shell.push([u - DOOR_HW, u + DOOR_HW, DOOR_H, CEIL, 2.32, HW, paint]);
    inner.push([u - DOOR_HW, u + DOOR_HW, DOOR_H, CEIL, WALL, 2.32, look.wall], [u - DOOR_HW, u + DOOR_HW, 0, 0.01, 2.05, HW, look.trim]);
    for (const s of [-1, 1]) inner.push([u + s * 1.15 - 0.03, u + s * 1.15 + 0.03, 0, CEIL, 1.4, 1.46, look.pole]);
  }

  look.rooms[index]({ inner, glass, light, fish, food, solid: (...box) => solids.push(box) });

  // the ends
  for (const [s, cab] of [[1, front], [-1, back]]) {
    const u = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
    const O = u(HL - 0.08, HL), I = u(HL - 0.15, HL - 0.08);
    const slab = (y0, y1, v0, v1) => { shell.push([...O, y0, y1, v0, v1, paint]); inner.push([...I, y0, y1, v0, v1, look.wall]); };
    if (cab) {
      slab(0, 1, -HW, HW); slab(2.2, CEIL, -HW, HW);
      for (const v of [-HW, -0.1, HW - 0.2]) slab(1, 2.2, v, v + 0.2);
      glass.push([...u(HL - 0.1, HL - 0.06), 1, 2.2, -HW, HW, 0xa9d4e8]);
      for (const v of [-1.7, 1.7]) (s > 0 ? light : red).push([...u(HL, HL + 0.06), 0.35, 0.65, v - 0.25, v + 0.25, s > 0 ? 0xffffff : 0xff2020]);
    } else {
      slab(0, CEIL, -HW, -GANG_HW); slab(0, CEIL, GANG_HW, HW); slab(DOOR_H, CEIL, -GANG_HW, GANG_HW);
      const G = u(HL, END + 0.15);
      shell.push([...G, -0.1, 0, -GANG_HW, GANG_HW, DARK], [...G, DOOR_H, DOOR_H + 0.1, -GANG_HW - 0.1, GANG_HW + 0.1, DARK]);
      for (const v of [-GANG_HW - 0.1, GANG_HW]) shell.push([...G, 0, DOOR_H, v, v + 0.1, DARK]);
    }
  }
  return { shell: boxes(shell), inner: boxes(inner), glass: boxes(glass), light: boxes(light), red: red.length ? boxes(red) : null, solids, fish, food };
}

/** one sliding door leaf, with a window, centred on its own origin */
export function doorGeometry(colour) {
  const h = DOOR_HW / 2;
  return {
    solid: boxes([
      [-h, h, 0, 1, 2.36, 2.43, colour], [-h, h, 1.9, DOOR_H, 2.36, 2.43, colour],
      [-h, -h + 0.14, 1, 1.9, 2.36, 2.43, colour], [h - 0.14, h, 1, 1.9, 2.36, 2.43, colour],
    ]),
    glass: boxes([[-h + 0.14, h - 0.14, 1, 1.9, 2.38, 2.41, 0xa9d4e8]]),
  };
}
