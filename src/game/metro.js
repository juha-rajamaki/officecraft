// 🚇 The metro trains: doors, riding, driving and signs. The route and timetable are in track.js, the carriages'
// looks and furniture in carriage.js.
// Inside a carriage the player moves in the carriage's own coordinates (u = forward, y = up from the
// floor, v = right, toward the platforms), so walking around works the same at any speed and in curves.
import * as THREE from 'three';
import { PW, PH, EYE } from './player.js';
import { STATIONS, LINES, DECK, FLOOR, platformSpot, beaconSpot } from './track.js';
import {
  HL, HW, END, SPACING, CEIL, ROOF, WALL, DOORS, DOOR_HW, GANG_HW, POLE, ORANGE, BLACK, BUTTON, HORN, CAB, TANK,
  boxes, carriage, doorGeometry, fishGeometry,
} from './carriage.js';

const CARS = 3;
const BOGIE = 4.5;                 // the bogies sit on the line; the carriage hangs between them
const PASSABLE = 0.6;              // how far open the doors must be to walk through
const VISIBLE = 150;               // blocks: trains, rails and signs beyond this aren't drawn
const HIT_SPEED = 3;               // a train faster than this hurts
const BRAKE = 0.3;                 // how fast the driver's button stops and starts a train (share of its speed per second)
const RESTOCK = 40;                // seconds until the kitchen brings new food
const DESERTED = 60;               // blocks: a train left standing at a station drives on when its driver is this far away

const mod = (a, n) => ((a % n) + n) % n;
const wrapAngle = (a) => mod(a + Math.PI, 2 * Math.PI) - Math.PI;

// delay = where in its round trip a train starts; the two orange ones are always half a loop apart.
// driven = there is a start/stop button in its first cab
const FLEET = [
  { name: 'Orange', look: ORANGE, line: LINES[0], delay: 0 },
  { name: 'Orange', look: ORANGE, line: LINES[0], delay: 0.5 },
  { name: 'Black', look: BLACK, line: LINES[1], delay: 0.5, driven: true },
];

/** a canvas sign: white text on blue, or in other colours */
export function signTexture(text, w, h, font, back = '#12398c', ink = '#ffffff') {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = back; g.fillRect(0, 0, w, h);
  g.strokeStyle = ink; g.lineWidth = h * 0.05; g.strokeRect(h * 0.07, h * 0.07, w - h * 0.14, h - h * 0.14);
  g.fillStyle = ink; g.font = `bold ${font}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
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
    this.time = 0;        // for the fish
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

    this.trains = FLEET.map(({ name, look, line, delay, driven }) => ({
      name, line, colour: `#${look.paint.toString(16).padStart(6, '0')}`,
      offset: line.cycle * delay, clock: line.cycle * delay, // clock = where it is in the timetable, in seconds
      driven, halted: false, power: 1, // power: 1 = keeps to the timetable, 0 = the driver has stopped it
      state: {}, wasDoors: 0, wasChime: false, clack: 0, squeal: 0,
      cars: Array.from({ length: CARS }, (_, i) => {
        const g = carriage(look, i, i === 0, i === CARS - 1), doors = doorGeometry(look.door);
        const root = new THREE.Group();
        root.rotation.order = 'YZX'; // turn, then tilt on slopes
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
        const fish = g.fish.map((f) => {
          const mesh = new THREE.Mesh(fishGeometry(f.colour), this.innerMat);
          root.add(mesh);
          return { ...f, mesh };
        });
        const food = g.food.map((f) => {
          const mesh = new THREE.Mesh(boxes(f.boxes), this.innerMat);
          mesh.position.set(f.u, f.y, f.v);
          root.add(mesh);
          return { id: f.id, u: f.u, y: f.y, v: f.v, r: f.r, h: Math.max(...f.boxes.map((b) => b[3])), mesh, back: 0 }; // back = when it is there again
        });
        if (driven && i === 0) this.buildButton(root);
        root.visible = false;
        scene.add(root);
        return { root, leaves, fish, food, solids: g.solids, x: 0, y: FLOOR, z: 0, yaw: 0, pitch: 0 };
      }),
    }));
    this.buildScenery();
    this.place();
  }

  /** the driver's button, and the sign behind it: red STOP while the train runs, green START while it stands */
  buildButton(root) {
    const { u, y, v } = BUTTON;
    const look = (text, back, colour) => ({
      cap: new THREE.MeshBasicMaterial({ color: colour }), sign: new THREE.MeshBasicMaterial({ map: signTexture(text, 256, 80, 54, back) }),
    });
    this.buttonLooks = { stop: look('STOP', '#b3131f', 0xff2a2a), start: look('START', '#0f8a35', 0x2aff5a) };
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.12, 20), this.buttonLooks.stop.cap);
    cap.position.set(u, y, v);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.25), this.buttonLooks.stop.sign);
    sign.position.set(u + 0.3, y + 0.28, v);
    sign.rotation.y = -Math.PI / 2; // facing the driver
    root.add(cap, sign);
    this.button = { cap, sign };
    const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.1, 16), new THREE.MeshBasicMaterial({ color: 0xffd23a }));
    horn.position.set(HORN.u, HORN.y, HORN.v);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.17), new THREE.MeshBasicMaterial({ map: signTexture('HORN', 216, 80, 54, '#23262b', '#ffd23a') }));
    label.position.set(HORN.u + 0.17, HORN.y + 0.36, HORN.v);
    label.rotation.y = -Math.PI / 2;
    root.add(horn, label);
  }

  // ---------------- rails and signs ----------------
  buildScenery() {
    const a = {}, b = {};
    const STEP = 2, PART = 64;
    for (const line of LINES) for (let from = 0; from < line.length; from += PART) {
      line.pointAt(from + PART / 2, a);
      const cx = a.x, cz = a.z, list = [];
      for (let s = from; s < Math.min(line.length, from + PART); s += STEP) {
        line.pointAt(s, a); line.pointAt(Math.min(line.length, s + STEP), b);
        const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz), yaw = Math.atan2(-dz, dx);
        const my = (a.rise + b.rise) / 2, pitch = Math.atan2(b.rise - a.rise, len);
        const mx = (a.x + b.x) / 2 - cx, mz = (a.z + b.z) / 2 - cz, rx = -dz / len, rz = dx / len;
        const bar = (off, l, w, y0, y1, hex) => {
          const x = mx + rx * off, z = mz + rz * off;
          list.push([x - l / 2, x + l / 2, my + y0, my + y1, z - w / 2, z + w / 2, hex, yaw, pitch]);
        };
        if (pitch) bar(0, len + 0.1, 3.4, -1.1, 0, 0x55585e);              // a ramp over the deck's steps
        bar(0, 0.4, 3, 0, 0.1, 0x5b4632);                                  // sleeper
        for (const side of [-1, 1]) bar(side * 0.95, len + 0.06, 0.14, 0.1, 0.25, 0xb9c0c7); // rail
      }
      const mesh = new THREE.Mesh(boxes(list), this.shellMat);
      mesh.position.set(cx, DECK + 1, cz);
      this.addScenery(mesh);
    }

    // one picture shared by every platform display: only the nearest station's can be seen
    const screen = document.createElement('canvas');
    screen.width = 512; screen.height = 184;
    this.display = new THREE.CanvasTexture(screen);
    this.display.colorSpace = THREE.SRGBColorSpace;
    this.display.anisotropy = 4;
    const displayMat = new THREE.MeshBasicMaterial({ map: this.display }), panel = new THREE.PlaneGeometry(3.6, 1.29);

    const beacon = this.signMat(signTexture('M', 128, 128, 96));
    const cube = new THREE.BoxGeometry(2, 2, 2), board = new THREE.PlaneGeometry(6.5, 0.9);
    for (const st of STATIONS) {
      const yaw = Math.atan2(-st.fz, st.fx);
      const at = (i, v) => [st.x + st.fx * i + st.rx * v, st.z + st.fz * i + st.rz * v];
      // a blue M, to find the station from afar
      const m = new THREE.Mesh(cube, beacon);
      const spot = beaconSpot(st);
      m.position.set(spot.x, spot.y, spot.z);
      m.rotation.y = yaw;
      this.addScenery(m);
      // name boards under the canopy, one side facing each track
      const name = this.signMat(signTexture(st.name, 512, 71, 48));
      for (const i of [-12, 4, 20]) for (const side of [-1, 1]) {
        const s = new THREE.Mesh(board, name);
        const [x, z] = at(i, 5 + side * 0.05);
        s.position.set(x, st.y + (st.palace ? 4.9 : 3.3), z);
        s.rotation.y = yaw + (side < 0 ? Math.PI : 0); // a plane faces +z, which is v
        this.addScenery(s);
      }
      // displays with the next trains, on the pillars, where no name board hides them
      for (const [i, side] of [[-16, -1], [-8, 1], [0, -1], [8, 1], [16, -1]]) {
        const s = new THREE.Mesh(panel, displayMat);
        const [x, z] = at(i + side * 0.53, 5);
        s.position.set(x, st.y + (st.palace ? 4.9 : 3.3), z);
        s.rotation.y = yaw + (side * Math.PI) / 2; // facing along the platform
        this.addScenery(s);
      }
      // the yellow lines along the platform's edges
      const line = new THREE.Mesh(boxes([[-24.5, 24.5, 0, 0.02, 2.75, 2.95, POLE], [-24.5, 24.5, 0, 0.02, 7.05, 7.25, POLE]]), this.shellMat);
      line.position.set(st.x, st.y, st.z);
      line.rotation.y = yaw;
      this.addScenery(line);
    }
  }

  signMat(map) {
    const m = new THREE.MeshBasicMaterial({ map });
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
    for (const t of this.trains) { t.clock = t.offset; t.halted = false; t.power = 1; for (const c of t.cars) for (const f of c.food) { f.back = 0; f.mesh.visible = true; } }
    this.place();
    this.showButton();
  }

  // ---------------- driving ----------------
  /** advance a train's clock: the driver's button slows it down to a standstill, and back up again */
  run(t, dt) {
    const s = t.state;
    // nobody on board to start it again: it drives on by itself, so it can never get lost
    if (t.halted && this.ride?.train !== t && (!s.stopped || t.dist > DESERTED)) { t.halted = false; this.showButton(); }
    if (s.stopped) { // at a station a halted train waits with its doors open (and opens them again if they were closing)
      t.power = 1;
      t.clock += !t.halted ? dt : s.doors === 1 ? 0 : s.leaving ? -dt : dt;
      return;
    }
    t.power = Math.max(0, Math.min(1, t.power + (t.halted ? -BRAKE : BRAKE) * dt));
    t.clock += dt * t.power;
  }

  /** is the player in the driver's cab? */
  driving() { const r = this.ride; return !!r && !!r.train.driven && r.car === 0 && r.u > CAB; }

  /** is the player looking at the button, close enough to press it? */
  atButton(player) {
    return this.driving() && this.aim(player, [BUTTON.u - 0.25, BUTTON.y - 0.15, BUTTON.v - 0.45], [BUTTON.u + 0.35, BUTTON.y + 0.45, BUTTON.v + 0.45]) < Infinity;
  }

  /** is the player looking at the horn's button, close enough to press it? */
  atHorn(player) {
    return this.driving() && this.aim(player, [HORN.u - 0.18, HORN.y - 0.12, HORN.v - 0.2], [HORN.u + 0.2, HORN.y + 0.46, HORN.v + 0.24]) < Infinity;
  }

  /** the food on board that the player is looking at, or null */
  foodAt(player) {
    if (!this.ride) return null;
    let best = null, near = Infinity;
    for (const f of this.ride.train.cars[this.ride.car].food) {
      if (!f.mesh.visible) continue;
      const r = f.r + 0.04, d = this.aim(player, [f.u - r, f.y - 0.03, f.v - r], [f.u + r, f.y + f.h + 0.05, f.v + r]);
      if (d < near) { near = d; best = f; }
    }
    return best;
  }

  /** it has been eaten: the plate stays empty for a while */
  take(f) { f.mesh.visible = false; f.back = this.time + RESTOCK; }

  /** how far away the box lo..hi (in the carriage's coordinates) is in the direction the player looks; Infinity = not
   *  in sight, or out of reach */
  aim(player, lo, hi) {
    const r = this.ride, c = r.train.cars[r.car], cos = Math.cos(c.yaw), sin = Math.sin(c.yaw), level = Math.cos(player.pitch);
    const dx = -Math.sin(player.yaw) * level, dz = -Math.cos(player.yaw) * level;
    const du = dx * cos - dz * sin, dir = [du, Math.sin(player.pitch) - du * Math.tan(c.pitch), dx * sin + dz * cos];
    const from = [r.u, r.y + EYE, r.v];
    let near = 0, far = 3;
    for (let k = 0; k < 3; k++) {
      if (Math.abs(dir[k]) < 1e-6) { if (from[k] < lo[k] || from[k] > hi[k]) return Infinity; continue; }
      const a = (lo[k] - from[k]) / dir[k], b = (hi[k] - from[k]) / dir[k];
      near = Math.max(near, Math.min(a, b)); far = Math.min(far, Math.max(a, b));
    }
    return near <= far ? near : Infinity;
  }

  /** press the button, if the player is looking at it. Returns 'stop', 'start' or null */
  press(player) {
    if (!this.atButton(player)) return null;
    const t = this.ride.train;
    t.halted = !t.halted;
    this.showButton();
    return t.halted ? 'stop' : 'start';
  }

  showButton() {
    const halted = this.trains.some((t) => t.halted), look = this.buttonLooks[halted ? 'start' : 'stop'];
    this.button.cap.material = look.cap;
    this.button.cap.position.y = BUTTON.y - (halted ? 0.04 : 0);
    this.button.sign.material = look.sign;
  }

  /** can someone at u (with this much room needed on both sides) walk through an open door? */
  wayOut(t, u, room) {
    return t.state.doors >= PASSABLE && DOORS.some((d) => Math.abs(u - d) + room <= DOOR_HW);
  }

  /** move every carriage to where the timetable has it */
  place() {
    for (const t of this.trains) {
      t.line.trainAt(t.clock, t.state);
      t.state.speed *= t.power;
      if (t.halted && t.power > 0 && !t.state.stopped) t.state.braking = true;
      t.cars.forEach((c, i) => {
        const s = t.state.s + (1 - i) * SPACING; // the middle carriage stops at the middle of the platform
        const f = t.line.pointAt(s + BOGIE, this.p), b = t.line.pointAt(s - BOGIE, this.q);
        c.x = (f.x + b.x) / 2; c.z = (f.z + b.z) / 2;
        c.y = FLOOR + (f.rise + b.rise) / 2;
        c.yaw = Math.atan2(-(f.z - b.z), f.x - b.x);
        c.pitch = Math.atan2(f.rise - b.rise, Math.hypot(f.x - b.x, f.z - b.z));
        c.root.position.set(c.x, c.y, c.z);
        c.root.rotation.set(0, c.yaw, c.pitch);
      });
    }
  }

  /** how high a carriage's floor is at u, on a slope too */
  floorAt(c, u) { return c.y + u * Math.tan(c.pitch); }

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
    for (const t of this.trains) this.run(t, dt);
    this.place();
    const p = player.pos;

    for (const t of this.trains) {
      const st = t.state, mid = t.cars[1], pos = { x: mid.x, y: mid.y + 1, z: mid.z };
      t.dist = Math.hypot(mid.x - p.x, mid.y - p.y, mid.z - p.z);
      const near = t.dist < VISIBLE;
      for (const c of t.cars) {
        c.root.visible = near;
        if (near) for (const l of c.leaves) l.leaf.position.x = l.u + l.side * st.doors * (DOOR_HW - 0.05);
        for (const f of c.food) if (!f.mesh.visible && this.time >= f.back) f.mesh.visible = true;
        if (near) for (const f of c.fish) {
          const a = this.time * f.speed + f.phase;
          f.mesh.position.set(Math.sin(a) * TANK.hu, f.y + Math.sin(a * 2.3) * 0.12, TANK.v + f.v);
          f.mesh.rotation.y = Math.cos(a) > 0 ? 0 : Math.PI; // nose first
        }
      }
      // sounds: chime, doors, wheels on the rail joints, brakes
      const mine = this.ride?.train === t, at = mine ? null : pos;
      if (mine || t.dist < 40) {
        if (st.chime && !t.wasChime) this.sfx?.metroChime(at);
        if (st.doors !== t.wasDoors && (t.wasDoors === 0 || t.wasDoors === 1)) this.sfx?.metroDoors(t.wasDoors === 1, at);
        t.clack += st.speed * dt;
        if (t.clack > 12) { t.clack = 0; this.sfx?.metroClack(Math.min(1, st.speed / 20), at); }
        t.squeal -= dt;
        if (st.braking && st.speed < 6 && st.speed > 2 && t.squeal <= 0) { t.squeal = 4; this.sfx?.metroBrake(at); }
      }
      t.wasChime = st.chime; t.wasDoors = st.doors;
    }
    this.updateDisplays(p);
    for (const s of this.scenery) s.mesh.visible = Math.abs(s.x - p.x) < VISIBLE && Math.abs(s.z - p.z) < VISIBLE;

    if (Math.abs(light - this.lightLevel) > 0.005) {
      this.lightLevel = light;
      this.shellMat.color.setScalar(light);
      this.innerMat.color.setScalar(0.7 + 0.3 * light);
      for (const m of this.signMats) m.color.setScalar(0.6 + 0.4 * light);
    }
  }

  /** the loudest train for the rumble: { speed 0..2 (1 = the orange train's top speed), dist }; dist 0 = on board */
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
      if (!this.wayOut(train, u, PW)) return true;
    }
    const end = Math.abs(u) + PW - (HL - 0.15);
    if (end > 0) {
      const cab = u > 0 ? car === 0 : car === CARS - 1;
      if (cab || Math.abs(v) + PW > GANG_HW) return true;
    }
    for (const [u0, u1, v0, v1, top] of train.cars[car].solids) if (y < top && u + PW > u0 && u - PW < u1 && v + PW > v0 && v - PW < v1) return true;
    return false;
  }

  /** the top of the furniture below the player at height y */
  topBelow(r, u, y, v) {
    let best = y;
    for (const [u0, u1, v0, v1, top] of r.train.cars[r.car].solids) if (y < top && u + PW > u0 && u - PW < u1 && v + PW > v0 && v - PW < v1) best = Math.max(best, top);
    return best;
  }

  board(train, car, u, v, player) {
    this.ride = { train, car, u, v, y: Math.max(0, player.pos.y - this.floorAt(train.cars[car], u)), yaw: train.cars[car].yaw };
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
      if (r.v + PW > WALL && !this.wayOut(r.train, r.u, PW - 0.01)) r.v = WALL - PW;
      const u = r.u + r.vu * sdt;
      if (this.blocked(r, u, r.y, r.v)) r.vu = 0; else r.u = u;
      const w = r.v + r.vv * sdt;
      if (this.blocked(r, r.u, r.y, w)) r.vv = 0; else r.v = w;
      const y = r.y + v.y * sdt;
      if (y <= 0) { r.y = 0; v.y = 0; player.onGround = true; }
      else if (y + PH > CEIL) v.y = Math.min(0, v.y);
      else if (v.y < 0 && this.blocked(r, r.u, y, r.v)) { r.y = this.topBelow(r, r.u, y, r.v); v.y = 0; player.onGround = true; }
      else r.y = y;
      // through the gangway into the next carriage
      if (r.u > END && r.car > 0) this.change(r, -1);
      else if (r.u < -END && r.car < CARS - 1) this.change(r, 1);
    }

    const now = r.train.cars[r.car];
    this.toWorld(now, r.u, r.v, player.pos);
    player.pos.y = this.floorAt(now, r.u) + r.y;
    // walking velocity in world directions (the train's own speed isn't the player's)
    const cos = Math.cos(now.yaw), sin = Math.sin(now.yaw);
    v.x = r.vu * cos + r.vv * sin;
    v.z = -r.vu * sin + r.vv * cos;
    player.lastFall = 0;
    player.startFall(player.pos.y);
    if (r.v > HW + 0.05) this.ride = null; // out of the door, onto the platform
  }

  change(r, dir) {
    r.car += dir;
    r.u += dir * SPACING;
    r.yaw = r.train.cars[r.car].yaw; // in a curve the next carriage points elsewhere: don't swing the view with it
  }

  /** after normal player physics: get on through open doors, and don't walk through trains.
   *  returns 'board', 'hit' (run into by a moving train) or null */
  touch(player) {
    const p = player.pos;
    for (const t of this.trains) {
      if (t.dist > 40) continue;
      for (let i = 0; i < CARS; i++) {
        const c = t.cars[i], { u, v } = this.toLocal(c, p.x, p.z), floor = this.floorAt(c, u), y = p.y - floor;
        if (Math.abs(u) > END + PW || Math.abs(v) > HW + PW || y > ROOF || y + PH < -0.75) continue;
        const doorway = v > 0 && y > -0.1 && y < 0.6 && this.wayOut(t, u, 0.1);
        if (doorway) {
          if (v < HW - 0.05) { this.board(t, i, u, v, player); return 'board'; }
          return null; // standing in the open doorway
        }
        if (y > ROOF - 0.6) { // on the roof: it slides away underneath
          p.y = floor + ROOF;
          player.vel.y = Math.max(0, player.vel.y);
          player.onGround = true;
          player.lastFall = 0;
          player.startFall(p.y);
          return null;
        }
        // push out to the side: the nearer one, or whichever has room; else up onto the platform
        const out = HW + PW + 0.02, side = v >= 0 ? 1 : -1;
        this.toWorld(c, u, side * out, p);
        if (player.collides(this.world)) {
          this.toWorld(c, u, -side * out, p);
          if (player.collides(this.world)) { this.toWorld(c, u, out, p); p.y = floor; player.startFall(p.y); }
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
    for (const st of STATIONS) { const d = Math.hypot(st.x - pos.x, (st.y - pos.y) * 2, st.z - pos.z); if (d < bd) { bd = d; best = st; } }
    return { station: best, index: STATIONS.indexOf(best), dist: bd };
  }

  /** where to put a player who saves on board: the nearest platform */
  saveSpot(pos) { return platformSpot(this.nearestStation(pos).station); }

  /** for the HUD: riding, waiting on a platform, or null */
  info(pos) {
    if (this.ride) {
      const t = this.ride.train, s = t.state;
      return {
        riding: true, train: t.name, stopped: s.stopped, name: STATIONS[s.stopped ? s.station : s.next].name, kmh: Math.round(s.speed * 3.6),
        button: this.driving() ? (t.halted ? 'start' : 'stop') : null, halted: t.halted,
      };
    }
    const { station, index, dist } = this.nearestStation(pos);
    if (dist > 27 || Math.abs(pos.y - station.y) > 3) return null;
    return { riding: false, name: station.name, trains: this.departures(index) };
  }

  /** what the trains of each line are doing as seen from station k: [{ name, colour, text }] */
  departures(k) {
    const rows = new Map(); // one row per line: the train that is there, or else the next one
    for (const t of this.trains) {
      const here = t.state.stopped && t.state.station === k, wait = t.line.arrivesIn(t.clock, k);
      const row = rows.get(t.line);
      if (!row || here || (!row.here && wait !== null && wait < row.wait)) rows.set(t.line, { t, here, wait });
    }
    return [...rows.values()].map(({ t, here, wait }) => {
      const text = here ? (t.state.doors >= PASSABLE ? 'doors open' : 'at the platform')
        : wait === null ? 'does not stop here' : t.halted ? 'standing still' : wait <= 10 ? `arriving, ${Math.ceil(wait)} s` : `${Math.ceil(wait)} s`;
      return { name: t.name, colour: t.colour, text };
    });
  }

  /** redraw the platform displays for the station the player is near, whenever their text changes */
  updateDisplays(pos) {
    const { index, dist } = this.nearestStation(pos);
    if (dist > VISIBLE) return;
    const rows = this.departures(index), key = rows.map((r) => r.text).join('|');
    if (key === this.displayKey) return;
    this.displayKey = key;
    const c = this.display.image, g = c.getContext('2d');
    g.fillStyle = '#0b0d12'; g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = '#8d949c'; g.lineWidth = 6; g.strokeRect(3, 3, c.width - 6, c.height - 6);
    g.textBaseline = 'middle';
    g.fillStyle = '#ffffff'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center';
    g.fillText('NEXT TRAINS', c.width / 2, 34);
    rows.forEach((r, i) => {
      const y = 88 + i * 56;
      g.fillStyle = r.colour; g.fillRect(24, y - 18, 36, 36);
      g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.strokeRect(24, y - 18, 36, 36);
      g.fillStyle = '#ffb52e'; g.font = 'bold 38px sans-serif';
      g.textAlign = 'left'; g.fillText(r.name, 76, y);
      g.textAlign = 'right'; g.fillText(r.text, c.width - 24, y, 245);
    });
    this.display.needsUpdate = true;
  }
}
