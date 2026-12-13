// 🚇 The metro: two tracks side by side on an elevated loop around the edges of the Flatlands, one for each
// direction, with a station on each side. The platforms lie between the tracks. On the east side both tracks dive
// under the ground, to the Underground station. On the west side the inner track climbs into the sky, to the
// station in Frankie's Palace.
// Everything here is plain maths (route, timetable) plus the blocks of the viaduct and the stations;
// the trains themselves live in metro.js.
import { AIR, WATER, GRASS, LOG, LEAVES, COBBLE, STONE, BRICK, PLANKS, LAMP, MARBLE } from './blocks.js';
import { SKY } from './palace.js';

const OX = 512, OZ = 0;            // corner of the Flatlands (see REGIONS in world.js)
const LO = 52.5, HI = 459.5;       // the centre line runs this far from the corner, on block centres
const RAD = 50;                    // corner radius
const STRAIGHT = HI - LO - 2 * RAD;
const GAP = 10;                    // the second track runs this far inside the first
const MID = GAP / 2;               // the middle of the platforms, between the tracks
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
const STOP = 154;                  // where the station is along each straight: the middle
const BURIED = 1;                  // index of the station under the ground
const NAMES = ['Seaview', 'Underground', 'Desert Gate', 'Green Gate']; // top, right, bottom, left on the map

const DROP = 36;                   // how far below the viaduct's height the buried station lies

const mod = (a, n) => ((a % n) + n) % n;

/** every station: where the outer track passes it (world coordinates), the clockwise heading (f), and r = toward
 *  the inside of the loop, across the platform to the other track */
export const STATIONS = SIDES.map(({ x, z, fx, fz }, k) => (
  { name: NAMES[k], side: k, x: OX + x + fx * STOP, y: k === BURIED ? FLOOR - DROP : FLOOR, z: OZ + z + fz * STOP, fx, fz, rx: -fz, rz: fx }));
/** the palace's station: right above Green Gate */
const PALACE = 4;
STATIONS.push({ ...STATIONS[3], name: "Frankie's Palace", y: SKY + 1, palace: true });

const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
/** blocks along the line (measured r from the corners' centres) from the middle of the west side's platform to a local
 *  point in the western half. The loop is symmetric: for the east side pass LO + HI - x */
function fromMiddle(x, z, r) {
  const north = LO + RAD, south = HI - RAD, mid = STATIONS[PALACE].z - OZ;
  const end = z < mid ? mid - north : south - mid, over = z < mid ? north - z : z - south;
  if (x > (LO + HI) / 2) return Infinity;
  if (over <= 0) return Math.abs(z - mid);
  return x < north ? end + r * Math.atan2(over, north - x) : end + (Math.PI / 2) * r + x - north;
}

// The climb: how far the inner track is above the deck's normal height at a local point
const RISE = SKY + 1 - FLOOR, LEVEL = 58, SLOPE = 170; // level this far from the platform's middle, then this many blocks of slope
const climb = (x, z) => RISE * (1 - smooth((fromMiddle(x, z, RAD - GAP) - LEVEL) / SLOPE));

// The dive: both tracks go deep down into the ground on the east side (a negative rise)
const FLAT = 34, DIVE = 200;
const dive = (x, z) => -DROP * (1 - smooth((fromMiddle(LO + HI - x, z, RAD - MID) - FLAT) / DIVE));
/** y of the deck block in a local column (without the inner track's climb to the palace) */
const deckAt = (x, z) => DECK + Math.floor(Math.min(dive(x, z), dive(x, z + 1), dive(x + 1, z), dive(x + 1, z + 1)));
const CLEAR = 7;                   // a tunnel's ceiling is this far above its deck
const COVERED = 31;                // where the ceiling is at most this high there is ground on top of it everywhere
const covered = (x, z) => deckAt(x, z) + CLEAR <= COVERED;

// ---------------- timetable ----------------
// A train's position depends only on the time, so it never needs steering.
const DWELL = 10;                  // seconds at each stop
const OPEN_AT = 0.5, CLOSE_AT = DWELL - 2, DOOR_TIME = 1;

/** one track: off = blocks inside the outer track, dir = 1 clockwise or -1 counterclockwise,
 *  vmax and acc = its train's top speed (blocks/s) and acceleration (blocks/s^2),
 *  calls = the stations it stops at, climbs = it goes up to the palace */
class Line {
  constructor(off, dir, vmax, acc, calls, climbs = false) {
    this.climbs = climbs;
    this.acc = acc;
    this.off = off;
    this.dir = dir;
    this.rad = RAD - off;
    this.side = STRAIGHT + (Math.PI / 2) * this.rad;
    this.length = 4 * this.side;   // blocks once around
    const stops = calls.map((k) => ({ station: k, s: mod(dir * (STATIONS[k].side * this.side + STOP), this.length) })).sort((a, b) => a.s - b.s);
    let start = 0;
    this.legs = stops.map(({ station, s }, i) => {
      const to = stops[(i + 1) % stops.length], dist = mod(to.s - s, this.length) || this.length; // a single stop: once around
      const v = Math.min(vmax, Math.sqrt(acc * dist)), ta = v / acc, cruise = (dist - v * ta) / v;
      const leg = { station, next: to.station, from: s, dist, v, ta, cruise, start, run: 2 * ta + cruise };
      start += DWELL + leg.run;
      return leg;
    });
    this.cycle = start;            // seconds once around
  }

  /** the point s blocks along the track -> out.x, out.z (world coordinates), out.rise (blocks above the normal height) */
  pointAt(s, out) {
    s = mod(this.dir * s, this.length);
    const { x, z, fx, fz } = SIDES[Math.min(3, Math.floor(s / this.side))];
    const a = s % this.side, rx = -fz, rz = fx;
    let along = a, across = this.off;
    if (a > STRAIGHT) {
      const t = (a - STRAIGHT) / this.rad;
      along = STRAIGHT + Math.sin(t) * this.rad;
      across += (1 - Math.cos(t)) * this.rad;
    }
    out.x = OX + x + fx * along + rx * across;
    out.z = OZ + z + fz * along + rz * across;
    out.rise = dive(out.x - OX, out.z - OZ) + (this.climbs ? climb(out.x - OX, out.z - OZ) : 0);
    return out;
  }

  /** where the train is at time t -> out: s, speed, station (last one), next, stopped, doors (0 shut .. 1 open), leaving, braking */
  trainAt(t, out) {
    t = mod(t, this.cycle);
    let i = this.legs.length - 1;
    while (i > 0 && this.legs[i].start > t) i--;
    const ACC = this.acc, l = this.legs[i], at = t - l.start, m = at - DWELL;
    out.station = l.station;
    out.next = l.next;
    out.stopped = m < 0;
    out.braking = false;
    out.doors = 0;
    out.leaving = m < 0 && at > CLOSE_AT; // the doors are closing, or shut already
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

  /** seconds until the train, now at time t, next pulls into station k; null if it doesn't stop there */
  arrivesIn(t, k) {
    const leg = this.legs.find((l) => l.station === k);
    return leg ? mod(leg.start - t, this.cycle) : null;
  }
}

/** the outer track runs clockwise, the inner one counterclockwise: both have the platforms on their right.
 *  The inner train is an express that only stops under the ground and at the palace */
export const LINES = [new Line(0, 1, 20, 3, [0, 1, 2, 3]), new Line(GAP, -1, 40, 5, [BURIED, PALACE], true)];

// ---------------- the escalators ----------------
// Two escalators, side by side between the tunnels, join the north end of the buried platform to the grass.
const LAWN = 35;                   // y of the ground where they come out
const FIRST = DECK - DROP + 1;     // y of the platform's blocks
const RUN = 2 * (LAWN - FIRST);    // their length in blocks, measured along the ground: they climb one block in two
const EXIT = RUN + 1;              // the first block of solid ground beyond them, counted from the platform's end
/** origin = the middle of their lower end, at platform height; (dx, dz) = uphill, (rx, rz) = across, toward the inner
 *  track; hw = half the width of the two together. The one on the outer track's side goes up, the other one down */
export const ESCALATOR = (() => {
  const st = STATIONS[BURIED], i = -PLATFORM - 0.5;
  return {
    x: st.x + st.fx * i + st.rx * MID, y: st.y, z: st.z + st.fz * i + st.rz * MID,
    dx: -st.fx, dz: -st.fz, rx: st.rx, rz: st.rz, run: RUN, rise: RUN / 2, hw: 1.5,
  };
})();

/** where each station's blue M goes: above its canopy, or over the top of the escalators */
export const beaconSpot = (st) => {
  if (st.palace) return { x: st.x + st.rx * 15, y: st.y + 11, z: st.z }; // over the sky terrace
  const buried = st === STATIONS[BURIED], i = buried ? -PLATFORM - EXIT : 0;
  return { x: st.x + st.fx * i + st.rx * MID, y: buried ? LAWN + 6.5 : DECK + 8.2, z: st.z + st.fz * i + st.rz * MID };
};

/** a safe place to stand on a station's platform */
export const platformSpot = (st) => ({ x: st.x + st.rx * MID, y: st.y, z: st.z + st.rz * MID });

// ---------------- blocks ----------------
/** distance from the outer track at a local point: positive on the inside of the loop */
function inside(x, z) {
  const c = (LO + HI) / 2, h = (HI - LO) / 2 - RAD;
  const qx = Math.abs(x - c) - h, qz = Math.abs(z - c) - h;
  return RAD - Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) - Math.min(Math.max(qx, qz), 0);
}

/** is this world column part of the metro line (track, platforms, stairs)? */
export const onLine = (x, z) => x >= OX && Math.abs(inside(x - OX, z - OZ) - MID) < 16;

/** build the viaduct and the stations into a generated world.
 *  footprints = [x0, z0, size] of the Flatlands' buildings: the ones in the way are removed whole */
export function buildLine(world, heights, footprints, W, H, R) {
  const d = world.data;
  const col = (x, z) => ((OZ + z) * W + OX + x) * H; // local block coordinates
  const ground = (x, z) => heights[(OZ + z) * W + OX + x];
  const lamp = (x, y, z) => { d[col(x, z) + y] = LAMP; world.addLight(OX + x, y, OZ + z); };

  for (const [x0, z0, size] of footprints) {
    let near = false;
    for (const x of [x0, x0 + size / 2, x0 + size]) for (const z of [z0, z0 + size / 2, z0 + size]) if (Math.abs(inside(x, z) - MID) < 19) near = true;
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
    const v = inside(x + 0.5, z + 0.5), w = Math.abs(v - MID);
    if (w > 18) continue;
    const c = col(x, z), top = ground(x, z);
    // trees in the way
    for (let y = top + 1; y < H; y++) if (d[c + y] === LOG || d[c + y] === LEAVES) d[c + y] = AIR;
    if (w > MID + 5.5) continue;
    const up = v > MID + 0.5 ? Math.floor(climb(x, z)) : 0;
    if (up > 0) { // the inner track's way up to the palace: solid at first, then on pillars
      if (w > MID + 4.5) continue;
      for (let y = DECK; y < DECK + up; y++) d[c + y] = up < 6 ? BRICK : AIR;
      d[c + DECK + up] = COBBLE;
      if (Math.abs(v - GAP) > 3.5) d[c + DECK + up + 1] = BRICK;
      continue;
    }
    const a = Math.min(Math.abs(v), Math.abs(v - GAP)); // distance from the nearer track
    const deck = deckAt(x, z), tunnel = covered(x, z);
    if (w > MID + 4.5) { // the outer walls of the tunnels, and of the cuttings that lead to them
      for (let y = deck; y <= (tunnel ? deck + CLEAR : top + 1); y++) d[c + y] = BRICK;
    } else {
      d[c + deck] = COBBLE;
      for (let y = deck + 1; y < (tunnel ? deck + CLEAR : DECK + 9); y++) d[c + y] = AIR;
      if (tunnel) d[c + deck + CLEAR] = BRICK;
      if (a > 3.5) d[c + deck + 1] = BRICK;        // parapets
      if (tunnel && a > 4.5) for (let y = deck + 1; y < deck + CLEAR; y++) d[c + y] = BRICK; // between the tunnels
    }
    // the tunnels' mouths: a brick front with a railing on top
    if (tunnel && !(covered(x, z - 1) && covered(x, z + 1))) for (let y = deck + CLEAR; y <= top + 1; y++) d[c + y] = BRICK;
  }

  const deckOf = (line, x, z) => deckAt(x, z) + (line.climbs ? Math.floor(climb(x, z)) : 0);
  // pillars under both tracks, and lamps along the tunnels' ceilings
  const p = {};
  for (const line of LINES) {
    for (let s = 0; s < line.length - 6; s += 12) {
      line.pointAt(s, p);
      const px = Math.floor(p.x - OX), pz = Math.floor(p.z - OZ);
      if (p.rise > RISE - 0.5) continue; // the palace floats
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) support(px + dx, pz + dz, deckOf(line, px + dx, pz + dz) - 1, p.rise > 6 ? MARBLE : BRICK);
    }
    for (let s = 0; s < line.length; s += 9) {
      line.pointAt(s, p);
      const px = Math.floor(p.x - OX), pz = Math.floor(p.z - OZ);
      if (covered(px, pz)) lamp(px, deckAt(px, pz) + CLEAR, pz);
    }
  }

  /** the buried station's escalators: a lit brick shaft that opens up toward the grass. The moving steps are in
   *  metro.js; the blocks below them are a staircase that stays out of their way */
  const shaft = (at, put) => {
    for (let j = 1; j <= EXIT; j++) {
      const i = -PLATFORM - j, level = FIRST + Math.floor((j - 1) / 2), top = j === EXIT;
      const roof = level + 6, open = roof >= LAWN;
      const [cx, cz] = at(i, MID);
      for (const v of [4, 5, 6]) {
        for (let y = deckAt(cx, cz) + 1; y < level; y++) put(i, v, y, BRICK);
        put(i, v, level, top ? COBBLE : AIR);
        for (let y = level + 1; y < (open ? LAWN + 7 : roof); y++) put(i, v, y, AIR);
        if (!open) put(i, v, roof, BRICK);
        if (roof === LAWN - 1 && j % 2 === 0) put(i, v, LAWN + 1, BRICK); // a railing above the lintel
      }
      if (!top) for (const v of [3, 7]) for (let y = level - 1; y <= (open ? LAWN + 1 : roof); y++) put(i, v, y, BRICK);
      if (!open && j % 5 === 3) lamp(cx, roof, cz);
    }
    // a lamp post on each side of the top
    for (const v of [3, 7]) {
      const [x, z] = at(-PLATFORM - RUN, v);
      lamp(x, LAWN + 2, z);
    }
  };

  for (const st of STATIONS) {
    if (st.palace) continue; // palace.js builds that one
    const under = st === STATIONS[3]; // the inner track passes high above: a wall there instead
    const buried = st === STATIONS[BURIED], deck = st.y - 2;
    // i = blocks along the platform from its middle, v = blocks from the track's centre line
    const at = (i, v) => [Math.floor(st.x - OX + st.fx * i + st.rx * v), Math.floor(st.z - OZ + st.fz * i + st.rz * v)];
    const put = (i, v, y, b) => { const [x, z] = at(i, v); d[col(x, z) + y] = b; };
    for (let i = -PLATFORM; i <= PLATFORM; i++) {
      for (let v = 3; v <= 7; v++) {
        for (let y = deck + 2; y < deck + 6; y++) put(i, v, y, AIR);
        put(i, v, deck, COBBLE);
        put(i, v, deck + 1, STONE);
        put(i, v, deck + 6, PLANKS); // canopy
        if (under && v === 7) { put(i, v, deck + 2, BRICK); put(i, v, deck + 3, BRICK); }
        if (i === PLATFORM && v > 3 && v < 7) put(i, v, deck + 2, BRICK); // the closed end
      }
      if (i % 8 === 0 && i > -PLATFORM) { // never in front of a train door, nor of the stairs
        for (let y = deck + 2; y < deck + 6; y++) put(i, MID, y, LOG);
        const [x, z] = at(i, MID);
        support(x, z, deck - 1, BRICK);
      }
      if (Math.abs(i) % 6 === 3) { const [x, z] = at(i, MID); lamp(x, deck + 6, z); }
    }
    if (buried) { shaft(at, put); continue; }
    // stairs from the other end down between the tracks to the ground. Every step is two blocks
    // deep, so walking down is a row of small drops and not one long fall
    for (let j = 1; j < 28; j++) {
      const i = -PLATFORM - j, level = DECK + 1 - Math.ceil(j / 2);
      let reached = true;
      for (const v of [4, 5, 6]) {
        const [x, z] = at(i, v);
        if (level <= ground(x, z)) continue;
        reached = false;
        for (let y = level + 1; y < DECK + 6; y++) put(i, v, y, AIR);
        support(x, z, level, COBBLE);
      }
      if (reached && level < DECK - 4) break;
      // railings on both sides of the stairwell
      for (const v of [3, 7]) { put(i, v, DECK + 1, BRICK); put(i, v, DECK + 2, BRICK); }
    }
  }
}
