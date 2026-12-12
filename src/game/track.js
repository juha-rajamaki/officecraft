// 🚇 The metro: two tracks side by side on an elevated loop around the edges of the Flatlands, one for each
// direction, with a station on each side. The platforms lie between the tracks. On the west side the inner track
// climbs into the sky, to the station in Frankie's Palace.
// Everything here is plain maths (route, timetable) plus the blocks of the viaduct and the stations;
// the trains themselves live in metro.js.
import { AIR, WATER, GRASS, LOG, LEAVES, COBBLE, STONE, SNOW, BRICK, PLANKS, LAMP, MARBLE } from './blocks.js';
import { makeNoise2D, fbm2 } from './noise.js';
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
const HOLLOW = 1;                  // index of the station inside the mountain
const NAMES = ['Seaview', 'Mountain', 'Desert Gate', 'Green Gate']; // top, right, bottom, left on the map

const mod = (a, n) => ((a % n) + n) % n;

/** every station: where the outer track passes it (world coordinates), the clockwise heading (f), and r = toward
 *  the inside of the loop, across the platform to the other track */
export const STATIONS = SIDES.map(({ x, z, fx, fz }, k) => (
  { name: NAMES[k], side: k, x: OX + x + fx * STOP, y: FLOOR, z: OZ + z + fz * STOP, fx, fz, rx: -fz, rz: fx }));
/** the palace's station: right above Green Gate */
const PALACE = 4;
STATIONS.push({ ...STATIONS[3], name: "Frankie's Palace", y: SKY + 1, palace: true });

// The climb: how far the inner track is above the deck's normal height at a local point
const RISE = SKY + 1 - FLOOR, LEVEL = 58, SLOPE = 170; // level this far from the platform's middle, then this many blocks of slope
function climb(x, z) {
  const north = LO + RAD, south = HI - RAD, r = RAD - GAP, mid = STATIONS[PALACE].z - OZ;
  // blocks along the track from the middle of the platform
  const end = z < mid ? mid - north : south - mid, over = z < mid ? north - z : z - south;
  let along = over <= 0 ? Math.abs(z - mid) : x < north ? end + r * Math.atan2(over, north - x) : end + (Math.PI / 2) * r + x - north;
  if (x > (LO + HI) / 2) along = Infinity;
  const t = Math.max(0, Math.min(1, (along - LEVEL) / SLOPE));
  return RISE * (1 - t * t * (3 - 2 * t));
}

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
    out.rise = this.climbs ? climb(out.x - OX, out.z - OZ) : 0;
    return out;
  }

  /** where the train is at time t -> out: s, speed, station (last one), next, stopped, doors (0 shut .. 1 open), braking */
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
 *  The inner train is an express that only stops inside the mountain and at the palace */
export const LINES = [new Line(0, 1, 20, 3, [0, 1, 2, 3]), new Line(GAP, -1, 40, 5, [HOLLOW, PALACE], true)];

// ---------------- the mountain ----------------
// A big mountain covers the middle of the east side; the tracks run through it in two tunnels, with the
// station inside. From the foot of its stairs a passage leads out to the Flatlands.
const MX = 446, MZ = 256, MA = 64, MB = 130; // centre and half-axes (local blocks)
const FOOT = 36;                   // the Flatlands' ground level
const PEAK = 46;                   // height above it
const PASSAGE = [-39, -38, -37];   // where the passage runs, in blocks along the platform
const ridges = makeNoise2D(4711);  // always the same mountain, whatever the world's seed

/** how high the mountain stands at a local column whose own ground is at h */
function mountainTop(x, z, h) {
  const f = 1 - ((x + 0.5 - MX) / MA) ** 2 - ((z + 0.5 - MZ) / MB) ** 2;
  if (f <= 0) return h;
  const top = FOOT + PEAK * f ** 0.85 + fbm2(ridges, x / 26, z / 26, 4) * 22 * Math.min(1, f * 1.6);
  return Math.max(h, Math.min(86, Math.floor(h + (top - h) * Math.min(1, f * 4))));
}

/** how far from the outer track (in blocks) the passage comes out into the open */
const PASSAGE_END = (() => {
  const st = STATIONS[HOLLOW];
  let v = GAP;
  for (let u = GAP; u < 110; u++) for (const i of PASSAGE) {
    const x = Math.floor(st.x - OX + st.fx * i + st.rx * u), z = Math.floor(st.z - OZ + st.fz * i + st.rz * u);
    if (mountainTop(x, z, FOOT) > FOOT) v = u;
  }
  return v + 1;
})();

/** where each station's blue M goes: above its canopy, or over the mouth of the passage */
export const beaconSpot = (st) => {
  if (st.palace) return { x: st.x + st.rx * 15, y: st.y + 11, z: st.z }; // over the sky terrace
  const inMountain = st === STATIONS[HOLLOW], i = inMountain ? PASSAGE[1] : 0, v = inMountain ? PASSAGE_END : MID;
  return { x: st.x + st.fx * i + st.rx * v, y: inMountain ? FOOT + 6.5 : DECK + 8.2, z: st.z + st.fz * i + st.rz * v };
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
  const inMountain = (x, z, pad) => ((x - MX) / (MA + pad)) ** 2 + ((z - MZ) / (MB + pad)) ** 2 < 1;
  const lamp = (x, y, z) => { d[col(x, z) + y] = LAMP; world.addLight(OX + x, y, OZ + z); };

  for (const [x0, z0, size] of footprints) {
    let near = false;
    for (const x of [x0, x0 + size / 2, x0 + size]) for (const z of [z0, z0 + size / 2, z0 + size]) if (Math.abs(inside(x, z) - MID) < 19 || inMountain(x, z, 4)) near = true;
    if (!near) continue;
    for (let z = z0 - 1; z <= z0 + size; z++) for (let x = x0 - 1; x <= x0 + size; x++) {
      const c = col(x, z), h = ground(x, z);
      d[c + h] = GRASS;
      for (let y = h + 1; y < H; y++) d[c + y] = AIR;
    }
  }

  // raise the mountain over whatever was there: grass at the foot, bare rock, snow on top
  const z1 = Math.min(R - 1, MZ + MB);
  for (let z = MZ - MB; z <= z1; z++) for (let x = MX - MA; x < Math.min(R, MX + MA); x++) {
    const h = ground(x, z), top = mountainTop(x, z, h), c = col(x, z);
    if (top <= h) continue;
    for (let y = h + 1; y < H; y++) d[c + y] = y <= top ? STONE : AIR;
    const n = ridges(x / 9, z / 9) * 5;
    if (top > 66 + n) d[c + top] = SNOW;
    else if (top < 50 + n && top > 33) d[c + top] = GRASS;
    heights[(OZ + z) * W + OX + x] = top;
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
    const rock = (y0) => { for (let y = y0; y <= DECK + 7; y++) if (y <= top) d[c + y] = BRICK; };
    if (w > MID + 4.5) { rock(DECK); continue; } // the tunnels' outer walls
    d[c + DECK] = COBBLE;
    for (let y = DECK + 1; y < DECK + (top >= DECK + 7 ? 7 : 9); y++) d[c + y] = AIR;
    rock(a > 4.5 ? DECK + 1 : DECK + 7);           // the wall between the tunnels, or a ceiling
    if (a > 3.5) d[c + DECK + 1] = BRICK;          // parapets
  }

  const climbAt = (line, x, z) => (line.climbs ? climb(x, z) : 0);
  // pillars under both tracks, and lamps along the tunnels' ceilings
  const p = {};
  for (const line of LINES) {
    for (let s = 0; s < line.length - 6; s += 12) {
      line.pointAt(s, p);
      const px = Math.floor(p.x - OX), pz = Math.floor(p.z - OZ);
      if (p.rise > RISE - 0.5) continue; // the palace floats
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) support(px + dx, pz + dz, DECK + Math.floor(climbAt(line, px + dx, pz + dz)) - 1, p.rise > 6 ? MARBLE : BRICK);
    }
    for (let s = 0; s < line.length; s += 9) {
      line.pointAt(s, p);
      const px = Math.floor(p.x - OX), pz = Math.floor(p.z - OZ);
      if (d[col(px, pz) + DECK + 7] === BRICK) lamp(px, DECK + 7, pz);
    }
  }

  for (const st of STATIONS) {
    if (st.palace) continue; // palace.js builds that one
    const under = st === STATIONS[3]; // the inner track passes high above: a wall there instead
    const hollow = st === STATIONS[HOLLOW];
    // i = blocks along the platform from its middle, v = blocks from the track's centre line
    const at = (i, v) => [Math.floor(st.x - OX + st.fx * i + st.rx * v), Math.floor(st.z - OZ + st.fz * i + st.rz * v)];
    const put = (i, v, y, b) => { const [x, z] = at(i, v); d[col(x, z) + y] = b; };
    for (let i = -PLATFORM; i <= PLATFORM; i++) {
      for (let v = 3; v <= 7; v++) {
        for (let y = DECK + 2; y < DECK + 6; y++) put(i, v, y, AIR);
        put(i, v, DECK, COBBLE);
        put(i, v, DECK + 1, STONE);
        put(i, v, DECK + 6, PLANKS); // canopy
        if (under && v === 7) { put(i, v, DECK + 2, BRICK); put(i, v, DECK + 3, BRICK); }
        if (i === PLATFORM && v > 3 && v < 7) put(i, v, DECK + 2, BRICK); // the closed end
      }
      if (i % 8 === 0 && i > -PLATFORM) { // never in front of a train door, nor of the stairs
        for (let y = DECK + 2; y < DECK + 6; y++) put(i, MID, y, LOG);
        const [x, z] = at(i, MID);
        support(x, z, DECK - 1, BRICK);
      }
      if (Math.abs(i) % 6 === 3) { const [x, z] = at(i, MID); lamp(x, DECK + 6, z); }
    }
    // stairs from the other end down between the tracks to the ground. Every step is two blocks
    // deep, so walking down is a row of small drops and not one long fall
    for (let j = 1; j < 28; j++) {
      const i = -PLATFORM - j, level = DECK + 1 - Math.ceil(j / 2);
      let reached = true;
      for (const v of [4, 5, 6]) {
        const [x, z] = at(i, v);
        if (level <= (hollow ? FOOT - 1 : ground(x, z))) continue;
        reached = false;
        for (let y = level + 1; y < DECK + 6; y++) put(i, v, y, AIR);
        support(x, z, level, COBBLE);
      }
      if (reached && level < DECK - 4) break;
      // railings on both sides of the stairwell
      for (const v of [3, 7]) { put(i, v, DECK + 1, BRICK); put(i, v, DECK + 2, BRICK); }
    }
    if (hollow) {
      // the way out of the mountain: a lit passage from the foot of the stairs, under the inner track
      for (let v = 4; v <= PASSAGE_END; v++) for (const i of PASSAGE) {
        put(i, v, FOOT, COBBLE);
        const [x, z] = at(i, v);
        for (let y = FOOT + 1; y <= FOOT + 3; y++) d[col(x, z) + y] = AIR;
        if (ground(x, z) > FOOT + 3) d[col(x, z) + FOOT + 4] = PLANKS;
        if (v % 8 === 4 && i === PASSAGE[1] && ground(x, z) > FOOT + 4) lamp(x, FOOT + 4, z);
      }
    }
  }
}
