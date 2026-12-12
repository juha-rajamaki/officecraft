// 🚇 The metro line: an elevated loop around the edges of the Flatlands with four stations on each side.
// Everything here is plain maths (route, timetable) plus the blocks of the viaduct and the stations;
// the trains themselves live in metro.js.
import { AIR, WATER, GRASS, LOG, LEAVES, COBBLE, STONE, BRICK, PLANKS, LAMP } from './blocks.js';

const OX = 512, OZ = 0;            // corner of the Flatlands (see REGIONS in world.js)
const LO = 52.5, HI = 459.5;       // the centre line runs this far from the corner, on block centres
const RAD = 40;                    // corner radius
const STRAIGHT = HI - LO - 2 * RAD, ARC = (Math.PI / 2) * RAD, SIDE = STRAIGHT + ARC;
export const LENGTH = 4 * SIDE;    // blocks once around
export const DECK = 41;            // y of the viaduct's deck blocks
export const FLOOR = DECK + 2;     // y the platforms and the train floors are level with
const PLATFORM = 24;               // half a platform's length

// clockwise: north side heading east, east side heading south, south side heading west, west side heading north
const SIDES = [
  { x: LO + RAD, z: LO, fx: 1, fz: 0 },
  { x: HI, z: LO + RAD, fx: 0, fz: 1 },
  { x: HI - RAD, z: HI, fx: -1, fz: 0 },
  { x: LO, z: HI - RAD, fx: 0, fz: -1 },
];
const STOPS = [41, 123, 205, 287]; // along each straight
const NAMES = [
  'Harbour', 'Lighthouse', 'Seaview', 'North Cape', 'Sunrise', 'Windmill', 'Orchard', 'Long Beach',
  'Desert Gate', 'Dune Road', 'Cactus Corner', 'Market', 'Old Town', 'Bridge Street', 'Willow Park', 'Green Gate',
];

const mod = (a, n) => ((a % n) + n) % n;

/** the point s blocks along the line -> out.x, out.z (world coordinates) */
export function pointAt(s, out) {
  s = mod(s, LENGTH);
  const { x, z, fx, fz } = SIDES[Math.min(3, Math.floor(s / SIDE))];
  const a = s % SIDE, rx = -fz, rz = fx; // r = to the right, the inside of the loop
  if (a <= STRAIGHT) { out.x = OX + x + fx * a; out.z = OZ + z + fz * a; return out; }
  const t = (a - STRAIGHT) / RAD, along = STRAIGHT + Math.sin(t) * RAD, in_ = (1 - Math.cos(t)) * RAD;
  out.x = OX + x + fx * along + rx * in_;
  out.z = OZ + z + fz * along + rz * in_;
  return out;
}

/** every stop: position on the line, world position of the track there, heading (f) and platform side (r) */
export const STATIONS = SIDES.flatMap(({ fx, fz }, k) => STOPS.map((a, j) => {
  const s = k * SIDE + a, p = pointAt(s, {});
  return { name: NAMES[k * 4 + j], s, x: p.x, z: p.z, fx, fz, rx: -fz, rz: fx };
}));

/** a safe place to stand on a station's platform */
export const platformSpot = (st) => ({ x: st.x + st.rx * 5, y: FLOOR, z: st.z + st.rz * 5 });

// ---------------- timetable ----------------
// A train's position depends only on the time, so trains keep their distance and never need steering.
const VMAX = 20, ACC = 3;          // blocks/s, blocks/s^2
const DWELL = 10;                  // seconds at each stop
const OPEN_AT = 0.5, CLOSE_AT = DWELL - 2, DOOR_TIME = 1;
const LEGS = [];
let total = 0;
STATIONS.forEach((st, i) => {
  const dist = mod(STATIONS[(i + 1) % STATIONS.length].s - st.s, LENGTH);
  const v = Math.min(VMAX, Math.sqrt(ACC * dist)), ta = v / ACC;
  const cruise = (dist - v * ta) / v;
  LEGS.push({ from: st.s, dist, v, ta, cruise, start: total, run: 2 * ta + cruise });
  total += DWELL + 2 * ta + cruise;
});
export const CYCLE = total;        // seconds once around

/** where a train is at time t -> out: s, speed, station (last one), stopped, doors (0 shut .. 1 open), braking */
export function trainAt(t, out) {
  t = mod(t, CYCLE);
  let i = LEGS.length - 1;
  while (i > 0 && LEGS[i].start > t) i--;
  const l = LEGS[i], at = t - l.start, m = at - DWELL;
  out.station = i;
  out.stopped = m < 0;
  out.braking = false;
  out.doors = 0;
  out.chime = at > CLOSE_AT - 1.2 && m < 0;
  if (m < 0) {
    out.s = l.from; out.speed = 0;
    out.doors = Math.max(0, Math.min(1, (at - OPEN_AT) / DOOR_TIME, 1 - (at - CLOSE_AT) / DOOR_TIME));
  } else if (m < l.ta) { out.speed = ACC * m; out.s = l.from + (ACC * m * m) / 2; }
  else if (m < l.ta + l.cruise) { out.speed = l.v; out.s = l.from + (l.v * l.ta) / 2 + l.v * (m - l.ta); }
  else {
    const left = l.run - m;
    out.braking = true;
    out.speed = ACC * left; out.s = l.from + l.dist - (ACC * left * left) / 2;
  }
  return out;
}

/** seconds until a train at time t next pulls into station i */
export const arrivesIn = (t, i) => mod(LEGS[i].start - t, CYCLE);

// ---------------- blocks ----------------
/** distance from the centre line at a local point: positive on the inside of the loop */
function inside(x, z) {
  const c = (LO + HI) / 2, h = (HI - LO) / 2 - RAD;
  const qx = Math.abs(x - c) - h, qz = Math.abs(z - c) - h;
  return RAD - Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) - Math.min(Math.max(qx, qz), 0);
}

/** is this world column part of the metro line (track, platforms, stairs)? */
export const onLine = (x, z) => x >= OX && Math.abs(inside(x - OX, z - OZ)) < 11;

/** build the viaduct and the stations into a generated world.
 *  footprints = [x0, z0, size] of the Flatlands' buildings: the ones in the way are removed whole */
export function buildLine(world, heights, footprints, W, H, R) {
  const d = world.data;
  const col = (x, z) => ((OZ + z) * W + OX + x) * H; // local block coordinates
  const ground = (x, z) => heights[(OZ + z) * W + OX + x];

  for (const [x0, z0, size] of footprints) {
    let near = false;
    for (const x of [x0, x0 + size / 2, x0 + size]) for (const z of [z0, z0 + size / 2, z0 + size]) if (Math.abs(inside(x, z)) < 14) near = true;
    if (!near) continue;
    for (let z = z0 - 1; z <= z0 + size; z++) for (let x = x0 - 1; x <= x0 + size; x++) {
      const c = col(x, z), h = ground(x, z);
      d[c + h] = GRASS;
      for (let y = h + 1; y < H; y++) d[c + y] = AIR;
    }
  }

  /** a solid support from y down to the ground */
  const support = (x, z, y, block) => {
    const c = col(x, z);
    for (; y > 0 && (y > ground(x, z) || d[c + y] === AIR || d[c + y] === WATER); y--) d[c + y] = block;
  };

  for (let z = 0; z < R; z++) for (let x = 0; x < R; x++) {
    const v = inside(x + 0.5, z + 0.5), a = Math.abs(v);
    if (a > 13) continue;
    const c = col(x, z);
    // trees in the way
    for (let y = ground(x, z) + 1; y < H; y++) if (d[c + y] === LOG || d[c + y] === LEAVES) d[c + y] = AIR;
    if (a > 4.5) continue;
    for (let y = DECK + 1; y < DECK + 9; y++) d[c + y] = AIR;
    d[c + DECK] = COBBLE;
    if (a > 3.5) d[c + DECK + 1] = BRICK; // parapet
  }

  // pillars under the middle of the deck
  const p = {};
  for (let s = 0; s < LENGTH - 6; s += 12) {
    pointAt(s, p);
    const px = Math.floor(p.x - OX), pz = Math.floor(p.z - OZ);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) support(px + dx, pz + dz, DECK - 1, BRICK);
  }

  for (const st of STATIONS) {
    // i = blocks along the platform from its middle, v = blocks from the track's centre line
    const at = (i, v) => [Math.floor(st.x - OX + st.fx * i + st.rx * v), Math.floor(st.z - OZ + st.fz * i + st.rz * v)];
    const put = (i, v, y, b) => { const [x, z] = at(i, v); d[col(x, z) + y] = b; };
    for (let i = -PLATFORM; i <= PLATFORM; i++) {
      const end = Math.abs(i) === PLATFORM, pillar = Math.abs(i) % 8 === 4;
      for (let v = 3; v <= 8; v++) {
        for (let y = DECK + 2; y < DECK + 9; y++) put(i, v, y, AIR);
        put(i, v, DECK, COBBLE);
        put(i, v, DECK + 1, v === 8 ? BRICK : STONE);
        if (v < 8) put(i, v, DECK + 6, PLANKS); // canopy
        // a wall along the back and at both ends, open where the stairs start
        if ((v === 8 && i !== -1 && i !== -2) || (end && v > 3)) put(i, v, DECK + 2, BRICK);
      }
      if (pillar) {
        for (let y = DECK + 2; y < DECK + 6; y++) put(i, 7, y, LOG);
        const [x, z] = at(i, 7);
        support(x, z, DECK - 1, BRICK);
      }
      if (Math.abs(i) % 6 === 3) {
        put(i, 5, DECK + 6, LAMP);
        const [x, z] = at(i, 5);
        world.addLight(OX + x, DECK + 6, OZ + z);
      }
    }
    // stairs down to the ground behind the platform: a landing, then one block per step
    for (let i = -2; i < 14; i++) for (const v of [8, 9]) {
      const [x, z] = at(i, v), level = i < 0 ? DECK + 1 : DECK - i;
      if (level <= ground(x, z)) continue;
      for (let y = level + 1; y < DECK + 6; y++) put(i, v, y, AIR);
      support(x, z, level, COBBLE);
    }
    // a railing around the landing, so nobody runs off the far side
    for (const [i, v] of [[-3, 9], [-2, 10], [-1, 10]]) { put(i, v, DECK + 1, BRICK); put(i, v, DECK + 2, BRICK); }
    // keep people on the platform from stepping into the stairwell's deep end by accident
    for (let i = 3; i < 14; i++) { const [x, z] = at(i, 7); if (d[col(x, z) + DECK + 2] === AIR) d[col(x, z) + DECK + 2] = BRICK; }
  }
}
