// 🛝 The water slide of Frankie's Palace: from the top of a striped tower (see palace.js) round a bend into the pool.
// Whoever steps into its upper end is carried down by the water.
import * as THREE from 'three';
import { SKY, SLIDE, spot } from './palace.js';
import { boxes } from './carriage.js';

const R = 0.8;                     // radius of the half pipe
const VISIBLE = 130;
const COLOURS = [0x2f86ea, 0xffd23a];

export class WaterSlide {
  constructor(scene) {
    this.riding = false;
    this.s = this.speed = this.time = 0;
    const base = SKY + 1;
    this.path = new THREE.CatmullRomCurve3(SLIDE.map(([v, j, h]) => { const p = spot(v, j); return new THREE.Vector3(p.x, base + h, p.z); }), false, 'centripetal');
    this.path.arcLengthDivisions = 400;
    this.length = this.path.getLength();
    this.p = new THREE.Vector3(); this.q = new THREE.Vector3();
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);

    // the pipe: an open half circle drawn along the path, in two colours, with a rim
    const N = 110, M = 10, pos = [], col = [], colour = new THREE.Color(), film = [], uv = [];
    const ring = (i, r, angles) => {
      this.path.getPointAt(i / N, this.p); this.path.getTangentAt(i / N, this.q);
      const l = Math.hypot(this.q.x, this.q.z), rx = -this.q.z / l, rz = this.q.x / l;
      return angles.map((a) => [this.p.x + rx * Math.sin(a) * r, this.p.y + R - Math.cos(a) * r, this.p.z + rz * Math.sin(a) * r]);
    };
    const quad = (out, a, b, c, d) => out.push(...a, ...b, ...c, ...b, ...d, ...c);
    const arc = Array.from({ length: M + 1 }, (_, k) => (k / M - 0.5) * Math.PI * 1.05), wet = [-0.75, -0.35, 0, 0.35, 0.75];
    for (let i = 0; i < N; i++) {
      for (const [r, dark] of [[R, 1], [R + 0.07, 0.7]]) { // the inside, and a darker outside
        const a = ring(i, r, arc), b = ring(i + 1, r, arc);
        for (let k = 0; k < M; k++) {
          quad(pos, a[k], a[k + 1], b[k], b[k + 1]);
          const edge = k === 0 || k === M - 1;
          colour.setHex(edge ? 0xff5a36 : COLOURS[Math.floor(i / 5) % 2]).multiplyScalar(dark * (0.72 + 0.28 * Math.abs(k / (M - 1) - 0.5) * 2));
          for (let n = 0; n < 6; n++) col.push(colour.r, colour.g, colour.b);
        }
      }
      const a = ring(i, R - 0.04, wet), b = ring(i + 1, R - 0.04, wet);
      for (let k = 0; k < wet.length - 1; k++) {
        quad(film, a[k], a[k + 1], b[k], b[k + 1]);
        const u = k / 4, u1 = (k + 1) / 4, v = i / 6, v1 = (i + 1) / 6;
        uv.push(u, v, u1, v, u, v1, u1, v, u1, v1, u, v1);
      }
    }
    const pipe = new THREE.BufferGeometry();
    pipe.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    pipe.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    this.mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.group.add(new THREE.Mesh(pipe, this.mat));

    // the water running down it
    const water = new THREE.BufferGeometry();
    water.setAttribute('position', new THREE.Float32BufferAttribute(film, 3));
    water.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const c = document.createElement('canvas');
    c.width = 32; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(120, 205, 255, 0.55)'; g.fillRect(0, 0, 32, 64);
    g.fillStyle = 'rgba(255, 255, 255, 0.8)';
    for (let k = 0; k < 16; k++) g.fillRect((k * 11) % 32, (k * 23) % 64, 2, 5 + (k % 4) * 3);
    this.flow = new THREE.CanvasTexture(c);
    this.flow.colorSpace = THREE.SRGBColorSpace;
    this.flow.wrapS = this.flow.wrapT = THREE.RepeatWrapping;
    this.flow.magFilter = THREE.NearestFilter;
    this.waterMat = new THREE.MeshBasicMaterial({ map: this.flow, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.group.add(new THREE.Mesh(water, this.waterMat));

    // posts down to the terrace
    const posts = [];
    for (const t of [0.2, 0.38, 0.55, 0.72]) {
      this.path.getPointAt(t, this.p);
      posts.push([this.p.x - 0.1, this.p.x + 0.1, base, this.p.y - 0.05, this.p.z - 0.1, this.p.z + 0.1, 0xd5dade]);
    }
    this.group.add(new THREE.Mesh(boxes(posts), this.mat));
    this.start = this.path.getPointAt(0); this.end = this.path.getPointAt(1);
  }

  /** every frame; true = the player is on the slide, which then moves them instead of their own physics */
  update(dt, player, light) {
    const p = player.pos;
    this.group.visible = Math.hypot(p.x - this.start.x, p.z - this.start.z) < VISIBLE;
    if (!this.group.visible) { this.riding = false; return false; }
    this.time += dt;
    this.flow.offset.y = -this.time * 1.4;
    this.mat.color.setScalar(light);
    this.waterMat.color.setScalar(light);

    if (!this.riding) {
      if (player.flying || Math.abs(p.y - this.start.y) > 0.6 || Math.hypot(p.x - this.start.x, p.z - this.start.z) > 0.75) return false;
      this.riding = true;
      this.s = 0; this.speed = 2;
    }
    const t = Math.min(1, this.s / this.length);
    this.path.getTangentAt(t, this.q);
    this.speed = Math.max(2, Math.min(12, this.speed + (-this.q.y * 22 - this.speed * 0.35) * dt)); // downhill is faster
    this.s += this.speed * dt;
    this.path.getPointAt(Math.min(1, this.s / this.length), this.p);
    p.x = this.p.x; p.y = this.p.y + 0.06; p.z = this.p.z;
    player.vel.x = this.q.x * this.speed; player.vel.y = this.q.y * this.speed; player.vel.z = this.q.z * this.speed;
    player.lastFall = 0;
    player.onGround = false;
    player.startFall(p.y);
    if (this.s >= this.length) this.riding = false; // splash!
    return true;
  }

  /** put somewhere else (a respawn, another map) */
  leave() { this.riding = false; }
}
