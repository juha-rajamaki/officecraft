// The escalators of the Underground station: moving steps, handrails, and carrying whoever stands on them.
// Where they are is in track.js. Distances along them (d) are measured on the level, from the lower end.
import * as THREE from 'three';
import { PW } from './player.js';
import { ESCALATOR as E } from './track.js';
import { boxes } from './carriage.js';
import { signTexture } from './metro.js';

const SPEED = 2.4;                 // blocks per second, on the level
const STEP = 0.5;                  // how deep a step is; it is half as high
const VISIBLE = 110;
const GAP = 0.08;                  // half the thickness of the balustrade in the middle
const mod = (a, n) => ((a % n) + n) % n;

/** how high the player's feet are, d blocks along: level with the edge of the box that is furthest uphill */
const heightAt = (d) => E.y + Math.max(0, Math.min(E.rise, (d + PW + 0.2) / 2)); // a little more, to clear the top edge

export class Escalator {
  constructor(scene) {
    this.time = 0;
    this.on = false;               // is the player standing on it?
    this.mat = new THREE.MeshBasicMaterial({ vertexColors: true });
    this.group = new THREE.Group();
    this.group.position.set(E.x, E.y, E.z);
    this.group.rotation.y = Math.atan2(-E.dz, E.dx); // x = uphill
    this.group.visible = false;
    scene.add(this.group);

    // in the group z runs to the right when looking uphill; right = E.r or its opposite
    const right = { x: -E.dz, z: E.dx };
    this.turn = right.x * E.rx + right.z * E.rz > 0 ? 1 : -1;

    // the steps of each lane move along the slope by one step, over and over
    this.lanes = [-1, 1].map((side) => { // -1 = the outer track's side, which goes up
      const z0 = Math.min(side * GAP, side * (E.hw - GAP)), z1 = Math.max(side * GAP, side * (E.hw - GAP)), list = [];
      for (let k = -1; k < E.run / STEP; k++) {
        const x = k * STEP, y = (k * STEP) / 2;
        list.push([x, x + STEP, y - 0.5, y, z0, z1, 0x6f757d], [x, x + 0.05, y, y + 0.006, z0, z1, 0xf4c430]);
        for (let g = 1; g < 6; g++) { const z = z0 + ((z1 - z0) * g) / 6; list.push([x + 0.05, x + STEP, y, y + 0.004, z - 0.02, z + 0.02, 0x43484f]); }
      }
      const mesh = new THREE.Mesh(boxes(list), this.mat);
      this.group.add(mesh);
      return { mesh, dir: side * this.turn < 0 ? 1 : -1 };
    });

    // balustrades with black handrails and a line of light
    const list = [], tilt = Math.atan(0.5), len = Math.hypot(E.run, E.rise), mx = E.run / 2, my = E.rise / 2;
    for (const z of [-E.hw + 0.05, 0, E.hw - 0.05]) {
      const bar = (h0, h1, w, hex) => list.push([mx - len / 2, mx + len / 2, my + h0, my + h1, z - w, z + w, hex, 0, tilt]);
      bar(-0.35, 0.8, 0.03, 0xaab4bd); bar(0.8, 0.9, 0.07, 0x1b1d21); bar(0.16, 0.2, 0.05, 0x7fe3ff);
      for (const [x, y] of [[-0.35, 0], [E.run, E.rise]]) list.push([x, x + 0.35, y, y + 0.9, z - 0.07, z + 0.07, 0x1b1d21]);
    }
    this.group.add(new THREE.Mesh(boxes(list), this.mat));

    // which one is which, at both ends
    const signs = [['▲ UP', '#12813a'], ['▼ DOWN', '#b3232b']].map(([text, back]) => new THREE.MeshBasicMaterial({ map: signTexture(text, 256, 80, 50, back) }));
    const board = new THREE.PlaneGeometry(1.25, 0.39);
    this.lanes.forEach(({ dir }, k) => {
      for (const [x, y, turn] of [[-0.1, 2.75, -Math.PI / 2], [E.run + 0.1, E.rise + 2.75, Math.PI / 2]]) {
        const s = new THREE.Mesh(board, signs[dir > 0 ? 0 : 1]);
        s.position.set(x, y, (k ? 1 : -1) * 0.75);
        s.rotation.y = turn;
        this.group.add(s);
      }
    });
    const beam = boxes([-0.1, E.run + 0.1].flatMap((x) => { const y = x > 0 ? E.rise : 0; return [[x + (x > 0 ? -0.08 : 0.02), x + (x > 0 ? -0.02 : 0.08), y + 2.5, y + 3, -E.hw, E.hw, 0x23262b]]; }));
    this.group.add(new THREE.Mesh(beam, this.mat));
  }

  /** move the steps, and the player with them. Call after the player's own physics */
  update(dt, player, world, light) {
    const p = player.pos, v = player.vel;
    this.group.visible = Math.hypot(p.x - E.x - (E.dx * E.run) / 2, p.z - E.z - (E.dz * E.run) / 2) < VISIBLE;
    if (!this.group.visible) { this.on = false; return; }
    this.time += dt;
    this.mat.color.setScalar(0.75 + 0.25 * light);
    const phase = mod((this.time * SPEED) / STEP, 1);
    for (const { mesh, dir } of this.lanes) {
      const k = dir > 0 ? phase : 1 - phase;
      mesh.position.set(k * STEP, (k * STEP) / 2, 0);
    }

    const along = () => (p.x - E.x) * E.dx + (p.z - E.z) * E.dz;
    const across = (p.x - E.x) * E.rx + (p.z - E.z) * E.rz;
    let d = along();
    const was = this.on;
    this.on = false;
    if (player.flying || d < -PW || d > E.run + PW || Math.abs(across) > E.hw) return;
    const gap = p.y - heightAt(d);
    // stay on while walking down; someone jumping or falling lands when their feet get there
    if (gap < -1.6 || gap > (was && v.y <= 0 ? 0.45 : 0.01) || (v.y > 0 && gap > 0)) return;
    this.on = true;

    const move = (x, z) => {
      const { x: x0, y: y0, z: z0 } = p;
      p.x += x; p.z += z; p.y = Math.max(p.y, heightAt(along()));
      if (player.collides(world)) { p.x = x0; p.y = y0; p.z = z0; }
    };
    p.y = heightAt(d);
    const side = across < 0 ? -1 : 1;
    if (d > 0 && d < E.run && Math.abs(across) < GAP + PW) { // nobody walks through the middle balustrade
      const push = side * (GAP + PW) - across;
      move(E.rx * push, E.rz * push);
    }
    const dir = side < 0 ? 1 : -1; // the outer track's side goes up
    move(E.dx * dir * SPEED * dt, E.dz * dir * SPEED * dt);
    d = along();
    p.y = heightAt(d);
    if (!was && !player.onGround) player.lastFall = Math.max(0, player.airMaxY - p.y);
    player.onGround = true;
    player.startFall(p.y);
    if (v.y < 0) v.y = 0;
  }
}
