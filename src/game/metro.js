// 🚇 The metro trains: models, doors, riding and signs. The route and timetable are in track.js.
// Inside a carriage the player moves in the carriage's own coordinates (u = forward, y = up from the
// floor, v = right, toward the platforms), so walking around works the same at any speed and in curves.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PW, PH } from './player.js';
import { STATIONS, LENGTH, CYCLE, DECK, FLOOR, pointAt, trainAt, arrivesIn, platformSpot } from './track.js';

const TRAINS = 8, CARS = 3;
const SPACING = 15;                // carriage centres, along the line
const HL = 7, HW = 2.45;           // half length and half width of a carriage
const END = SPACING / 2;           // where one carriage's gangway meets the next
const CEIL = 2.7, ROOF = 3;        // ceiling and roof above the floor
const WALL = 2.25;                 // inner face of the side walls
const DOORS = [-3.5, 3.5], DOOR_HW = 1, DOOR_H = 2.2;
const GANG_HW = 0.8;               // half width of the gangway between carriages
const BOGIE = 4.5;                 // the bogies sit on the line; the carriage hangs between them
const PASSABLE = 0.6;              // how far open the doors must be to walk through
const VISIBLE = 150;               // blocks: trains, rails and signs beyond this aren't drawn
const HIT_SPEED = 3;               // a train faster than this hurts

const mod = (a, n) => ((a % n) + n) % n;
const wrapAngle = (a) => mod(a + Math.PI, 2 * Math.PI) - Math.PI;

// seats: [u0, u1, v0, v1], solid up to SEAT_H
const SEAT_H = 0.5;
const SEATS = [[-6, -0.8, -WALL, -1.65], [0.8, 6, -WALL, -1.65], [-2, 2, 1.65, WALL]];

// ---------------- geometry ----------------
const SHADE = [0.8, 0.8, 1, 0.5, 0.65, 0.65]; // BoxGeometry order: +x -x +y -y +z -z

/** one geometry out of many coloured boxes: [x0, x1, y0, y1, z0, z1, colour, yaw?] */
function boxes(list) {
  const c = new THREE.Color();
  return mergeGeometries(list.map(([x0, x1, y0, y1, z0, z1, hex, yaw = 0]) => {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
    const col = [];
    c.setHex(hex);
    for (let i = 0; i < 24; i++) { const k = SHADE[i >> 2]; col.push(c.r * k, c.g * k, c.b * k); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    if (yaw) g.rotateY(yaw);
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    return g;
  }));
}

const ORANGE = 0xf26a1b, CREAM = 0xe9e4d8, DARK = 0x23262b, GREY = 0x8d949c, SEAT = 0x2f62b5, POLE = 0xf4c430, FLOOR_COL = 0x565c64;

/** front / back: this end is a closed cab, otherwise a gangway leads to the next carriage */
function carGeometry(front, back) {
  const shell = [], inner = [], glass = [], light = [], red = [];
  shell.push([-HL, HL, -0.35, -0.05, -HW, HW, DARK], [-HL, HL, CEIL + 0.05, ROOF, -HW, HW, GREY]);
  inner.push([-HL, HL, -0.05, 0, -HW, HW, FLOOR_COL], [-HL, HL, CEIL, CEIL + 0.05, -HW, HW, CREAM]);
  for (const b of [-BOGIE, BOGIE]) shell.push([b - 1.4, b + 1.4, -0.75, -0.35, -1.3, 1.3, 0x15171a]);

  // side walls: a panel, a band of windows between posts, and a strip above
  const wall = (side, u0, u1) => {
    const out = (a, b) => (side > 0 ? [a, b] : [-b, -a]);
    const band = (list, y0, y1, a, b, hex, x0 = u0, x1 = u1) => list.push([x0, x1, y0, y1, ...out(a, b), hex]);
    band(shell, 0, 1, 2.32, HW, ORANGE); band(inner, 0, 1, WALL, 2.32, CREAM);
    band(shell, 2.1, CEIL, 2.32, HW, ORANGE); band(inner, 2.1, CEIL, WALL, 2.32, CREAM);
    band(glass, 1, 2.1, 2.33, 2.37, 0xa9d4e8);
    const n = Math.max(1, Math.round((u1 - u0) / 2.5));
    for (let i = 0; i <= n; i++) {
      const u = u0 + ((u1 - u0 - 0.2) * i) / n;
      band(shell, 1, 2.1, 2.32, HW, ORANGE, u, u + 0.2); band(inner, 1, 2.1, WALL, 2.32, CREAM, u, u + 0.2);
    }
  };
  wall(-1, -HL, HL);
  wall(1, -HL, DOORS[0] - DOOR_HW); wall(1, DOORS[0] + DOOR_HW, DOORS[1] - DOOR_HW); wall(1, DOORS[1] + DOOR_HW, HL);
  for (const u of DOORS) {
    shell.push([u - DOOR_HW, u + DOOR_HW, DOOR_H, CEIL, 2.32, HW, ORANGE]);
    inner.push([u - DOOR_HW, u + DOOR_HW, DOOR_H, CEIL, WALL, 2.32, CREAM], [u - DOOR_HW, u + DOOR_HW, 0, 0.01, 2.05, HW, POLE]);
    for (const s of [-1, 1]) inner.push([u + s * 1.15 - 0.03, u + s * 1.15 + 0.03, 0, CEIL, 1.4, 1.46, POLE]);
  }

  for (const [u0, u1, v0, v1] of SEATS) {
    inner.push([u0, u1, 0.3, SEAT_H, v0, v1, SEAT], [u0, u1, 0, 0.3, v0 + 0.1, v1 - 0.1, DARK]);
    const back0 = v0 < 0 ? v0 : v1 - 0.1;
    inner.push([u0, u1, SEAT_H, 1, back0, back0 + 0.1, SEAT]);
  }
  light.push([-HL + 0.6, HL - 0.6, CEIL - 0.04, CEIL, -0.9, -0.65, 0xffffff], [-HL + 0.6, HL - 0.6, CEIL - 0.04, CEIL, 0.65, 0.9, 0xffffff]);

  // the ends
  for (const [s, cab] of [[1, front], [-1, back]]) {
    const u = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
    const O = u(HL - 0.08, HL), I = u(HL - 0.15, HL - 0.08);
    const slab = (y0, y1, v0, v1) => { shell.push([...O, y0, y1, v0, v1, ORANGE]); inner.push([...I, y0, y1, v0, v1, CREAM]); };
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
  return { shell: boxes(shell), inner: boxes(inner), glass: boxes(glass), light: boxes(light), red: red.length ? boxes(red) : null };
}

/** one sliding door leaf, with a window, centred on its own origin */
function doorGeometry() {
  const h = DOOR_HW / 2;
  return {
    solid: boxes([
      [-h, h, 0, 1, 2.36, 2.43, CREAM], [-h, h, 1.9, DOOR_H, 2.36, 2.43, CREAM],
      [-h, -h + 0.14, 1, 1.9, 2.36, 2.43, CREAM], [h - 0.14, h, 1, 1.9, 2.36, 2.43, CREAM],
    ]),
    glass: boxes([[-h + 0.14, h - 0.14, 1, 1.9, 2.38, 2.41, 0xa9d4e8]]),
  };
}

/** a canvas sign: white text on blue */
function signTexture(text, w, h, font) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#12398c'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#ffffff'; g.lineWidth = h * 0.05; g.strokeRect(h * 0.07, h * 0.07, w - h * 0.14, h - h * 0.14);
  g.fillStyle = '#ffffff'; g.font = `bold ${font}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, w / 2, h * 0.54, w * 0.9);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export class Metro {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.time = 0;
    this.ride = null;     // { train, car, u, y, v, yaw } while the player is inside a carriage
    this.hitT = 0;
    this.lightLevel = -1;
    this.p = {}; this.q = {};

    const mat = (opts) => new THREE.MeshBasicMaterial({ vertexColors: true, ...opts });
    this.shellMat = mat();
    this.innerMat = mat();     // lit from inside, so it never gets really dark
    this.glassMat = mat({ transparent: true, opacity: 0.22, depthWrite: false });
    this.lightMat = mat();
    this.lightMat.color.setScalar(1.6);
    this.scenery = [];         // rails and signs: { mesh, x, z }, drawn only near the player
    this.signMats = [];

    const doors = doorGeometry();
    const kinds = { lead: carGeometry(true, false), mid: carGeometry(false, false), tail: carGeometry(false, true) };
    this.trains = Array.from({ length: TRAINS }, (_, k) => ({
      offset: (CYCLE * k) / TRAINS,
      state: {}, wasDoors: 0, wasChime: false, clack: 0, squeal: 0,
      cars: Array.from({ length: CARS }, (_, i) => {
        const g = i === 0 ? kinds.lead : i === CARS - 1 ? kinds.tail : kinds.mid;
        const root = new THREE.Group();
        root.add(new THREE.Mesh(g.shell, this.shellMat), new THREE.Mesh(g.inner, this.innerMat), new THREE.Mesh(g.light, this.lightMat));
        if (g.red) root.add(new THREE.Mesh(g.red, this.lightMat));
        const glass = new THREE.Mesh(g.glass, this.glassMat);
        glass.renderOrder = 2;
        root.add(glass);
        const leaves = DOORS.flatMap((u) => [-1, 1].map((side) => {
          const leaf = new THREE.Group();
          const pane = new THREE.Mesh(doors.glass, this.glassMat);
          pane.renderOrder = 2;
          leaf.add(new THREE.Mesh(doors.solid, this.innerMat), pane);
          root.add(leaf);
          return { leaf, side, u: u + side * (DOOR_HW / 2) };
        }));
        root.visible = false;
        scene.add(root);
        return { root, leaves, x: 0, z: 0, yaw: 0 };
      }),
    }));
    this.buildScenery();
    this.place();
  }

  // ---------------- rails and signs ----------------
  buildScenery() {
    const a = {}, b = {};
    const STEP = 2, PART = 64;
    for (let from = 0; from < LENGTH; from += PART) {
      pointAt(from + PART / 2, a);
      const cx = a.x, cz = a.z, list = [];
      for (let s = from; s < Math.min(LENGTH, from + PART); s += STEP) {
        pointAt(s, a); pointAt(Math.min(LENGTH, s + STEP), b);
        const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz), yaw = Math.atan2(-dz, dx);
        const mx = (a.x + b.x) / 2 - cx, mz = (a.z + b.z) / 2 - cz, rx = -dz / len, rz = dx / len;
        const bar = (off, l, w, y0, y1, hex) => {
          const x = mx + rx * off, z = mz + rz * off;
          list.push([x - l / 2, x + l / 2, y0, y1, z - w / 2, z + w / 2, hex, yaw]);
        };
        bar(0, 0.4, 3, 0, 0.1, 0x5b4632);                                  // sleeper
        for (const side of [-1, 1]) bar(side * 0.95, len + 0.06, 0.14, 0.1, 0.25, 0xb9c0c7); // rail
      }
      const mesh = new THREE.Mesh(boxes(list), this.shellMat);
      mesh.position.set(cx, DECK + 1, cz);
      this.addScenery(mesh);
    }

    const beacon = this.signMat(signTexture('M', 128, 128, 96));
    const cube = new THREE.BoxGeometry(2, 2, 2), board = new THREE.PlaneGeometry(7, 0.9);
    for (const st of STATIONS) {
      const yaw = Math.atan2(-st.fz, st.fx);
      const at = (i, v) => [st.x + st.fx * i + st.rx * v, st.z + st.fz * i + st.rz * v];
      // a blue M above the canopy, to find the station from afar
      const m = new THREE.Mesh(cube, beacon);
      let [x, z] = at(0, 5);
      m.position.set(x, DECK + 8.2, z);
      m.rotation.y = yaw;
      this.addScenery(m);
      // name boards under the canopy, facing the train
      const name = this.signMat(signTexture(st.name, 512, 66, 46));
      for (const i of [-12, 0, 12]) {
        const s = new THREE.Mesh(board, name);
        [x, z] = at(i, 6.4);
        s.position.set(x, DECK + 5.3, z);
        s.rotation.y = yaw + Math.PI; // a plane faces +z, which is v: turn it to face the track
        this.addScenery(s);
      }
      // the yellow line along the platform edge
      const line = new THREE.Mesh(boxes([[-24.5, 24.5, 0, 0.02, 2.75, 2.95, POLE]]), this.shellMat);
      line.position.set(st.x, FLOOR, st.z);
      line.rotation.y = yaw;
      this.addScenery(line);
    }
  }

  signMat(map) {
    const m = new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide });
    this.signMats.push(m);
    return m;
  }

  addScenery(mesh) {
    mesh.visible = false;
    this.scene.add(mesh);
    this.scenery.push({ mesh, x: mesh.position.x, z: mesh.position.z });
  }

  // ---------------- every frame ----------------
  /** a new game, or a save was loaded */
  reset() {
    this.ride = null;
    this.time = 0;
    this.place();
  }

  /** move every carriage to where the timetable has it */
  place() {
    for (const t of this.trains) {
      trainAt(this.time + t.offset, t.state);
      t.cars.forEach((c, i) => {
        const s = t.state.s + (1 - i) * SPACING; // the middle carriage stops at the middle of the platform
        const f = pointAt(s + BOGIE, this.p), b = pointAt(s - BOGIE, this.q);
        c.x = (f.x + b.x) / 2; c.z = (f.z + b.z) / 2;
        c.yaw = Math.atan2(-(f.z - b.z), f.x - b.x);
        c.root.position.set(c.x, FLOOR, c.z);
        c.root.rotation.y = c.yaw;
      });
    }
  }

  toLocal(c, x, z) {
    const cos = Math.cos(c.yaw), sin = Math.sin(c.yaw), dx = x - c.x, dz = z - c.z;
    return { u: dx * cos - dz * sin, v: dx * sin + dz * cos };
  }

  toWorld(c, u, v, pos) {
    const cos = Math.cos(c.yaw), sin = Math.sin(c.yaw);
    pos.x = c.x + u * cos + v * sin;
    pos.z = c.z - u * sin + v * cos;
  }

  /** advance the trains; call before moving the player */
  update(dt, player, light) {
    this.time += dt;
    this.hitT = Math.max(0, this.hitT - dt);
    this.place();
    const p = player.pos;

    for (const t of this.trains) {
      const st = t.state, mid = t.cars[1], pos = { x: mid.x, y: FLOOR + 1, z: mid.z };
      t.dist = Math.hypot(mid.x - p.x, mid.z - p.z);
      const near = t.dist < VISIBLE;
      for (const c of t.cars) {
        c.root.visible = near;
        if (near) for (const l of c.leaves) l.leaf.position.x = l.u + l.side * st.doors * (DOOR_HW - 0.05);
      }
      // sounds: chime, doors, wheels on the rail joints, brakes
      const mine = this.ride?.train === t, at = mine ? null : pos;
      if (mine || t.dist < 40) {
        if (st.chime && !t.wasChime) this.sfx?.metroChime(at);
        if (st.doors !== t.wasDoors && (t.wasDoors === 0 || t.wasDoors === 1)) this.sfx?.metroDoors(t.wasDoors === 1, at);
        t.clack += st.speed * dt;
        if (t.clack > 12) { t.clack = 0; this.sfx?.metroClack(st.speed / 20, at); }
        t.squeal -= dt;
        if (st.braking && st.speed < 6 && st.speed > 2 && t.squeal <= 0) { t.squeal = 4; this.sfx?.metroBrake(at); }
      }
      t.wasChime = st.chime; t.wasDoors = st.doors;
    }
    for (const s of this.scenery) s.mesh.visible = Math.abs(s.x - p.x) < VISIBLE && Math.abs(s.z - p.z) < VISIBLE;

    if (Math.abs(light - this.lightLevel) > 0.005) {
      this.lightLevel = light;
      this.shellMat.color.setScalar(light);
      this.innerMat.color.setScalar(0.7 + 0.3 * light);
      for (const m of this.signMats) m.color.setScalar(0.6 + 0.4 * light);
    }
  }

  /** the loudest train for the rumble: { speed 0..1, dist }; dist 0 = on board */
  rumble() {
    if (this.ride) return { speed: this.ride.train.state.speed / 20, dist: 0 };
    let best = null;
    for (const t of this.trains) if (!best || t.dist < best.dist) best = t;
    return { speed: best.state.speed / 20, dist: best.dist ?? Infinity };
  }

  // ---------------- riding ----------------
  /** is the player's box at (u, y, v) inside something solid? */
  blocked(r, u, y, v) {
    const { train, car } = r;
    if (v - PW < -WALL) return true;
    if (v + PW > WALL && v - PW < HW) {
      // the platform side: only open doors let you through
      const inDoor = DOORS.some((d) => Math.abs(u - d) + PW <= DOOR_HW);
      if (!inDoor || train.state.doors < PASSABLE) return true;
    }
    const end = Math.abs(u) + PW - (HL - 0.15);
    if (end > 0) {
      const cab = u > 0 ? car === 0 : car === CARS - 1;
      if (cab || Math.abs(v) + PW > GANG_HW) return true;
    }
    for (const [u0, u1, v0, v1] of SEATS) if (y < SEAT_H && u + PW > u0 && u - PW < u1 && v + PW > v0 && v - PW < v1) return true;
    return false;
  }

  board(train, car, u, v, player) {
    this.ride = { train, car, u, v, y: Math.max(0, player.pos.y - FLOOR), yaw: train.cars[car].yaw };
    // pull the player clear of the door posts
    const d = DOORS.reduce((a, b) => (Math.abs(b - u) < Math.abs(a - u) ? b : a));
    this.ride.u = Math.max(d - DOOR_HW + PW, Math.min(d + DOOR_HW - PW, u));
  }

  /** step off wherever the player is (dying, respawning) */
  leave() { this.ride = null; }

  /** player physics inside a carriage; replaces Player.update while riding */
  move(dt, input, player) {
    const r = this.ride, v = player.vel;
    const car = r.train.cars[r.car];
    // turn with the carriage
    player.yaw += wrapAngle(car.yaw - r.yaw);
    r.yaw = car.yaw;

    const a = player.yaw - car.yaw; // facing, relative to the carriage (0 looks to the left wall)
    let mu = -Math.sin(a) * input.forward + Math.cos(a) * input.strafe;
    let mv = -Math.cos(a) * input.forward - Math.sin(a) * input.strafe;
    const len = Math.hypot(mu, mv);
    if (len > 1) { mu /= len; mv /= len; }
    const speed = input.sprint && input.forward > 0 ? 5.8 : 4.3;
    const k = Math.min(1, (player.onGround ? 16 : 5) * dt);
    r.vu = (r.vu ?? 0) + (mu * speed - (r.vu ?? 0)) * k;
    r.vv = (r.vv ?? 0) + (mv * speed - (r.vv ?? 0)) * k;
    v.y = Math.max(-30, v.y - 30 * dt);
    if (input.jump && player.onGround) v.y = 7;

    const steps = Math.max(1, Math.ceil((Math.max(Math.abs(r.vu), Math.abs(r.vv), Math.abs(v.y)) * dt) / 0.15)), sdt = dt / steps;
    player.onGround = false;
    for (let i = 0; i < steps; i++) {
      // doors that shut on someone in the doorway nudge them inside
      if (r.train.state.doors < PASSABLE && r.v + PW > WALL) r.v = WALL - PW;
      const u = r.u + r.vu * sdt;
      if (this.blocked(r, u, r.y, r.v)) r.vu = 0; else r.u = u;
      const w = r.v + r.vv * sdt;
      if (this.blocked(r, r.u, r.y, w)) r.vv = 0; else r.v = w;
      const y = r.y + v.y * sdt;
      if (y <= 0) { r.y = 0; v.y = 0; player.onGround = true; }
      else if (y + PH > CEIL) v.y = Math.min(0, v.y);
      else if (v.y < 0 && this.blocked(r, r.u, y, r.v)) { r.y = Math.max(y, SEAT_H); v.y = 0; player.onGround = true; }
      else r.y = y;
      // through the gangway into the next carriage
      if (r.u > END && r.car > 0) this.change(r, -1);
      else if (r.u < -END && r.car < CARS - 1) this.change(r, 1);
    }

    const now = r.train.cars[r.car];
    player.yaw += wrapAngle(now.yaw - r.yaw);
    r.yaw = now.yaw;
    this.toWorld(now, r.u, r.v, player.pos);
    player.pos.y = FLOOR + r.y;
    // walking velocity in world directions (the train's own speed isn't the player's)
    const cos = Math.cos(now.yaw), sin = Math.sin(now.yaw);
    v.x = r.vu * cos + r.vv * sin;
    v.z = -r.vu * sin + r.vv * cos;
    player.lastFall = 0;
    player.airMaxY = player.pos.y;
    if (r.v > HW + 0.05) this.ride = null; // out of the door, onto the platform
  }

  change(r, dir) {
    r.car += dir;
    r.u += dir * SPACING;
  }

  /** after normal player physics: get on through open doors, and don't walk through trains.
   *  returns 'board', 'hit' (run into by a moving train) or null */
  touch(player) {
    const p = player.pos;
    for (const t of this.trains) {
      if (t.dist > 40) continue;
      for (let i = 0; i < CARS; i++) {
        const c = t.cars[i], { u, v } = this.toLocal(c, p.x, p.z), y = p.y - FLOOR;
        if (Math.abs(u) > END + PW || Math.abs(v) > HW + PW || y > ROOF || y + PH < -0.75) continue;
        const doorway = v > 0 && y > -0.1 && y < 0.6 && DOORS.some((d) => Math.abs(u - d) < DOOR_HW - 0.1);
        if (doorway && t.state.doors >= PASSABLE) {
          if (v < HW - 0.05) { this.board(t, i, u, v, player); return 'board'; }
          return null; // standing in the open doorway
        }
        if (y > ROOF - 0.6) { // on the roof: it slides away underneath
          p.y = FLOOR + ROOF;
          player.vel.y = Math.max(0, player.vel.y);
          player.onGround = true;
          player.lastFall = 0;
          player.airMaxY = p.y;
          return null;
        }
        // push out to the side: the nearer one, or whichever has room; else up onto the platform
        const out = HW + PW + 0.02, side = v >= 0 ? 1 : -1;
        this.toWorld(c, u, side * out, p);
        if (player.collides(this.world)) {
          this.toWorld(c, u, -side * out, p);
          if (player.collides(this.world)) { this.toWorld(c, u, out, p); p.y = FLOOR; player.airMaxY = p.y; }
        }
        // brushing the side from the platform is harmless; standing on the track isn't
        if (t.state.speed > HIT_SPEED && this.hitT <= 0 && Math.abs(v) < HW - 0.2) { this.hitT = 1; return 'hit'; }
        return null;
      }
    }
    return null;
  }

  // ---------------- information ----------------
  nearestStation(pos) {
    let best = null, bd = Infinity;
    for (const st of STATIONS) { const d = Math.hypot(st.x - pos.x, st.z - pos.z); if (d < bd) { bd = d; best = st; } }
    return { station: best, index: STATIONS.indexOf(best), dist: bd };
  }

  /** where to put a player who saves on board: the nearest platform */
  saveSpot(pos) { return platformSpot(this.nearestStation(pos).station); }

  /** for the HUD: riding, waiting on a platform, or null */
  info(pos) {
    if (this.ride) {
      const s = this.ride.train.state;
      const at = s.stopped ? s.station : (s.station + 1) % STATIONS.length;
      return { riding: true, stopped: s.stopped, name: STATIONS[at].name, kmh: Math.round(s.speed * 3.6) };
    }
    if (Math.abs(pos.y - FLOOR) > 3) return null;
    const { station, index, dist } = this.nearestStation(pos);
    if (dist > 27) return null;
    const here = this.trains.find((t) => t.state.stopped && t.state.station === index);
    const open = !!here && here.state.doors >= PASSABLE;
    const wait = Math.ceil(Math.min(...this.trains.map((t) => arrivesIn(this.time + t.offset, index))));
    return { riding: false, name: station.name, open, wait };
  }
}
