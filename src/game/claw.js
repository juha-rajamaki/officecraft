// 🦾 The Claw: a big glass box full of prizes in the middle of the palace's arcade. Steer the claw above a prize and
// drop it; what it carries all the way to the chute is yours. The glass and the base are blocks (see palace.js);
// the claw and the prizes are here.
import * as THREE from 'three';
import { SKY, CLAW, spot } from './palace.js';
import { GLASS, PIZZA, ICE_CREAM, CAKE, POPCORN, JUICE, GOLDEN_APPLE, GOLD, DIAMOND } from './blocks.js';
import { voxelGeometry } from './hand.js';
import { itemPixels } from './textures.js';
import { boxes } from './carriage.js';
import { signTexture } from './metro.js';

const PRIZES = [CAKE, ICE_CREAM, PIZZA, GOLDEN_APPLE, DIAMOND, JUICE, GOLD, POPCORN, GOLDEN_APPLE, ICE_CREAM, DIAMOND, CAKE];
const FLOOR = SKY + 2, HOME = SKY + 3.6, LOW = FLOOR + 0.42; // y of the pit's floor, and of the claw up and down
const REACH = 1.12;                // how far the claw goes from the middle, both ways
const CHUTE = 0.95;                // the chute is in this corner (x and z from the middle)
const REST = 0.2;                  // the middle of a prize lying on the floor
const VISIBLE = 45, LEAVE = 5;     // blocks: not drawn beyond; someone this far away has stopped playing

export class ClawMachine {
  /** win(id) = give the player a prize; returns false if there is no room for it */
  constructor(scene, world, win) {
    this.world = world;
    this.win = win;
    this.playing = false;
    const c = spot(CLAW.v, CLAW.j);
    this.cx = c.x; this.cz = c.z;
    this.group = new THREE.Group();
    this.group.position.set(c.x, 0, c.z);
    this.group.visible = false;
    scene.add(this.group);
    this.mat = new THREE.MeshBasicMaterial({ vertexColors: true });
    const add = (geometry, parent = this.group) => { const m = new THREE.Mesh(geometry, this.mat); parent.add(m); return m; };

    // the pit: a soft floor, the chute, and a control panel and a sign on every side
    add(boxes([
      [-1.45, 1.45, FLOOR, FLOOR + 0.02, -1.45, 1.45, 0x7fd4f5],
      [CHUTE - 0.34, CHUTE + 0.34, FLOOR, FLOOR + 0.03, CHUTE - 0.34, CHUTE + 0.34, 0x0b0d12],
      ...[[-0.38, -0.34, -0.38, 0.38], [0.34, 0.38, -0.38, 0.38], [-0.38, 0.38, -0.38, -0.34], [-0.38, 0.38, 0.34, 0.38]]
        .map(([a, b, e, f]) => [CHUTE + a, CHUTE + b, FLOOR, FLOOR + 0.3, CHUTE + e, CHUTE + f, 0xf4c430]),
    ]));
    const panel = boxes([
      [-0.6, 0.6, FLOOR - 0.16, FLOOR, 1.5, 1.82, 0x23262b], [-0.62, 0.62, FLOOR - 0.2, FLOOR - 0.16, 1.5, 1.84, 0xf4c430],
      [-0.27, -0.23, FLOOR, FLOOR + 0.16, 1.64, 1.68, 0xd5dade], [-0.31, -0.19, FLOOR + 0.16, FLOOR + 0.27, 1.6, 1.72, 0xe02b2b],
      [0.16, 0.34, FLOOR, FLOOR + 0.05, 1.57, 1.75, 0x4ee06a],
    ]);
    const board = new THREE.PlaneGeometry(2.9, 0.83), sign = new THREE.MeshBasicMaterial({ map: signTexture('THE CLAW', 512, 146, 92, '#b3131f', '#ffe27a') });
    for (let k = 0; k < 4; k++) {
      const side = new THREE.Group();
      side.rotation.y = (k * Math.PI) / 2;
      add(panel, side);
      const s = new THREE.Mesh(board, sign);
      s.position.set(0, SKY + 4.5, 1.52);
      side.add(s);
      this.group.add(side);
    }

    // the claw: a cable, a head and four fingers
    this.cable = add(new THREE.BoxGeometry(0.04, 1, 0.04).setAttribute('color', new THREE.Float32BufferAttribute(new Array(72).fill(0.25), 3)));
    this.head = new THREE.Group();
    this.group.add(this.head);
    add(boxes([[-0.13, 0.13, 0, 0.16, -0.13, 0.13, 0xd5dade], [-0.17, 0.17, -0.04, 0, -0.17, 0.17, 0xf4c430]]), this.head);
    const finger = boxes([[0, 0.05, -0.2, 0, -0.035, 0.035, 0xd5dade], [-0.07, 0.05, -0.36, -0.2, -0.035, 0.035, 0xaab2ba]]);
    this.fingers = [0, 1, 2, 3].map((k) => {
      const turn = new THREE.Group(), joint = new THREE.Group();
      turn.rotation.y = (k * Math.PI) / 2;
      joint.position.set(0.12, -0.03, 0);
      add(finger, joint);
      turn.add(joint);
      this.head.add(turn);
      return joint;
    });

    this.shapes = new Map();       // item id -> geometry
    this.prizes = [];
    this.reset();
  }

  reset() {
    this.playing = false;
    this.state = 'aim';
    this.t = 0;
    this.x = this.z = 0;
    this.y = HOME;
    this.open = 1;
    this.held = null;              // the prize in the claw
    for (const p of this.prizes) this.group.remove(p.mesh);
    this.prizes = [];
    for (const id of PRIZES) this.addPrize(id, true);
  }

  addPrize(id, lying = false) {
    if (!this.shapes.has(id)) this.shapes.set(id, voxelGeometry(itemPixels(id)));
    const mesh = new THREE.Mesh(this.shapes.get(id), this.mat);
    mesh.scale.setScalar(0.034);
    mesh.rotation.set(-0.75, Math.random() * Math.PI * 2, 0, 'YXZ');
    this.group.add(mesh);
    const p = { id, mesh, x: 0, y: lying ? FLOOR + REST : HOME, z: 0, vy: 0 };
    // the emptiest of some random places, clear of the chute
    let best = -1;
    for (let k = 0; k < 30; k++) {
      const x = (Math.random() * 2 - 1) * REACH, z = (Math.random() * 2 - 1) * REACH;
      if (x > CHUTE - 0.65 && z > CHUTE - 0.65) continue;
      const room = Math.min(3, ...this.prizes.map((o) => Math.hypot(o.x - x, o.z - z)));
      if (room > best) { best = room; p.x = x; p.z = z; }
    }
    this.prizes.push(p);
  }

  /** is the machine still in one piece? */
  get whole() { return this.world.get(Math.floor(this.cx), FLOOR, Math.floor(this.cz)) === GLASS; }

  /** the big button */
  drop() {
    if (this.state !== 'aim') return false;
    this.state = 'down';
    return true;
  }

  /** what to tell the player */
  get hint() {
    return this.state === 'aim' ? 'WASD: move the claw · Space: grab! · Right click: stop playing' : this.held ? 'Got something! Hold on…' : 'Here it goes…';
  }

  /** move = { x, z }, where the player steers the claw (world directions, at most 1 long) */
  update(dt, pos, move) {
    const far = Math.hypot(pos.x - this.cx, pos.y - SKY, pos.z - this.cz);
    this.group.visible = far < VISIBLE && this.whole;
    if (far > LEAVE || !this.group.visible) this.playing = false;
    if (!this.group.visible) return;
    const clamp = (v) => Math.max(-REACH, Math.min(REACH, v));
    const toward = (v, to, step) => (Math.abs(to - v) <= step ? to : v + Math.sign(to - v) * step);
    switch (this.state) {
      case 'aim':
        this.open = toward(this.open, 1, dt * 3);
        if (this.playing) { this.x = clamp(this.x + move.x * 1.1 * dt); this.z = clamp(this.z + move.z * 1.1 * dt); }
        break;
      case 'down':
        this.y = toward(this.y, LOW, dt * 1.5);
        if (this.y === LOW) this.state = 'close';
        break;
      case 'close':
        this.open = toward(this.open, 0, dt * 2.2);
        if (this.open > 0) break;
        this.grab();
        this.state = 'up';
        break;
      case 'up':
        this.y = toward(this.y, HOME, dt * 1.2);
        if (this.y === HOME) this.state = this.held ? 'carry' : 'aim';
        break;
      case 'carry':
        this.x = toward(this.x, CHUTE, dt * 0.9); this.z = toward(this.z, CHUTE, dt * 0.9);
        if (this.x === CHUTE && this.z === CHUTE) { if (this.held) this.held.won = true; this.letGo(); this.state = 'aim'; }
        break;
    }
    if (this.held) {
      this.slip -= dt;
      if (this.slip <= 0) { this.letGo(); this.sfx?.bonk?.({ x: this.cx, y: this.y, z: this.cz }); if (this.state === 'carry') this.state = 'aim'; }
      else Object.assign(this.held, { x: this.x, y: this.y - 0.32, z: this.z });
    }
    for (const p of [...this.prizes]) {
      const floor = p.won ? FLOOR - 0.1 : FLOOR + REST;
      if (p !== this.held && p.y > floor) { p.vy -= 12 * dt; p.y = Math.max(floor, p.y + p.vy * dt); }
      else p.vy = 0;
      p.mesh.position.set(p.x, p.y, p.z);
      if (!p.won || p.y > floor) continue;
      this.prizes.splice(this.prizes.indexOf(p), 1);
      this.group.remove(p.mesh);
      // a new prize for the next round, or the same one again if the player couldn't carry it
      this.addPrize(this.win(p.id) ? PRIZES[Math.floor(Math.random() * PRIZES.length)] : p.id);
    }
    const top = SKY + 4;
    this.head.position.set(this.x, this.y, this.z);
    this.cable.position.set(this.x, (top + this.y) / 2, this.z);
    this.cable.scale.y = top - this.y;
    for (const f of this.fingers) f.rotation.z = 0.15 + this.open * 0.65;
  }

  /** close around the nearest prize. Right above it the claw holds nearly always; at the edge it often slips */
  grab() {
    let near = null, d = 0.34;
    for (const p of this.prizes) { const e = Math.hypot(p.x - this.x, p.z - this.z); if (!p.won && e < d) { d = e; near = p; } }
    if (!near) return;
    this.held = near;
    this.slip = Math.random() < (d < 0.18 ? 0.92 : 0.5) ? Infinity : 0.5 + Math.random() * 1.3;
  }

  letGo() {
    if (!this.held) return;
    const p = this.held;
    this.held = null;
    if (!p.won && p.x > CHUTE - 0.4 && p.z > CHUTE - 0.4) p.won = true; // slipped, but right into the chute
  }
}
