// 👁 The Gloom: a tall shadow creature with one glowing violet eye.
// Spawns at night on the surface and in dark caves by day. Walks toward the player
// (same physics as the player), jumps ledges, hits for 1.5 hearts. Only a sword hurts it.
// Surface Glooms dissolve when the sun comes up.
import * as THREE from 'three';
import { Player } from './player.js';
import { mulberry32 } from './noise.js';
import { W, D, H } from './world.js';
import { onLine } from './track.js';
import { overPalace } from './palace.js';
import { AIR, WATER } from './blocks.js';

//
// In the Duplo world the Glooms are replaced by dinosaurs: quick little Raptors and big, slow
// T-Rexes. Dinosaurs roam the surface by day and night (daylight doesn't hurt them).
const MAX = 10;
export const GLOOM_HP = 12;
const ATTACK_COOLDOWN = 1.1;
const AGGRO = 22;

// hp, speed (blocks/s), dmg (half-hearts), range, hit box half-width + height, model scale
export const KINDS = {
  gloom: { name: 'Gloom', icon: '👁', hp: GLOOM_HP, speed: 3.3, dmg: 3, range: 1.5, hw: 0.35, h: 2.0 },
  raptor: { name: 'Raptor', icon: '🦖', hp: 10, speed: 4.4, dmg: 2, range: 1.6, hw: 0.4, h: 1.45, scale: 0.55 },
  rex: { name: 'T-Rex', icon: '🦖', hp: 26, speed: 3.0, dmg: 5, range: 2.4, hw: 0.6, h: 2.6, scale: 1 },
};

export class Enemies {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.list = [];
    this.spawnTimer = 2;
    this.rnd = mulberry32((Date.now() >> 3) & 0xffff);
    this.box = new THREE.BoxGeometry(1, 1, 1);
    this.bodyMat = new THREE.MeshBasicMaterial({ color: 0x1a1426 });
    this.limbMat = new THREE.MeshBasicMaterial({ color: 0x0f0b18 });
    this.eyeMat = new THREE.MeshBasicMaterial({ color: 0xc77dff });
    this.pupilMat = new THREE.MeshBasicMaterial({ color: 0x14001f });
    this.hurtMat = new THREE.MeshBasicMaterial({ color: 0xff3344 });
    this.dinos = false;
    // dinosaur skins: [base colour, belly, stripes]; the materials are dimmed with daylight every frame
    const mat = (c) => { const m = new THREE.MeshBasicMaterial({ color: c }); m.userData.hex = c; return m; };
    this.dinoMats = {
      raptor: { skin: mat(0xc07a35), belly: mat(0xe8c48a), stripe: mat(0x6b3a17) },
      rex: { skin: mat(0x4f7d33), belly: mat(0xa9c271), stripe: mat(0x2c4a1c) },
    };
    this.toothMat = mat(0xf4f1e4);
    this.dinoEyeMat = mat(0xffd23a);
    this.dinoPupilMat = mat(0x111111);
    this.litMats = [...Object.values(this.dinoMats).flatMap((m) => Object.values(m)), this.toothMat];
    this.litLevel = -1;
  }

  /** 'duplo' = dinosaurs instead of Glooms */
  setMode(mode) {
    if (this.dinos !== (mode === 'duplo')) this.clear();
    this.dinos = mode === 'duplo';
  }

  nameOf(e) { return KINDS[e.kind].name; }

  /** a blocky dinosaur facing +z, feet at y = 0 (T-Rex size; Raptors are scaled down) */
  makeDino(kind) {
    const M = this.dinoMats[kind];
    const root = new THREE.Group();
    const model = new THREE.Group(); root.add(model);
    model.scale.setScalar(KINDS[kind].scale);
    const parts = [];
    const add = (mat, sx, sy, sz, x, y, z, parent = model) => {
      const m = new THREE.Mesh(this.box, mat);
      m.scale.set(sx, sy, sz); m.position.set(x, y, z);
      parent.add(m); parts.push(m);
      return m;
    };
    const pivot = (x, y, z, parent = model) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
    const legs = [-1, 1].map((s) => {
      const p = pivot(s * 0.3, 1.25, -0.1);
      add(M.skin, 0.34, 0.7, 0.5, 0, -0.35, 0, p);        // thigh
      add(M.skin, 0.24, 0.6, 0.24, 0, -0.95, 0.05, p);    // shin
      add(M.stripe, 0.32, 0.12, 0.5, 0, -1.19, 0.15, p);  // foot
      return p;
    });
    add(M.skin, 0.85, 0.9, 1.5, 0, 1.6, 0);               // body
    add(M.belly, 0.7, 0.3, 1.2, 0, 1.18, 0.05);
    for (const z of [-0.45, 0, 0.45]) add(M.stripe, 0.87, 0.12, 0.18, 0, 2.0, z); // back stripes
    add(M.skin, 0.55, 0.65, 0.5, 0, 2.05, 0.75);          // neck
    const head = pivot(0, 2.3, 0.95);
    add(M.skin, 0.72, 0.55, 1.0, 0, 0.05, 0.4, head);     // skull
    add(this.toothMat, 0.62, 0.08, 0.75, 0, -0.24, 0.48, head);
    for (const s of [-1, 1]) {
      add(this.dinoEyeMat, 0.06, 0.14, 0.14, s * 0.37, 0.15, 0.45, head);
      add(this.dinoPupilMat, 0.03, 0.08, 0.06, s * 0.4, 0.15, 0.47, head);
    }
    const jaw = pivot(0, -0.2, 0.05, head);
    add(M.belly, 0.62, 0.2, 0.9, 0, -0.12, 0.42, jaw);
    add(this.toothMat, 0.52, 0.07, 0.65, 0, 0.0, 0.45, jaw);
    const arms = [-1, 1].map((s) => {
      const p = pivot(s * 0.42, 1.75, 0.6);
      add(M.skin, 0.12, 0.36, 0.12, 0, -0.15, 0.08, p);
      return p;
    });
    const tail = pivot(0, 1.65, -0.75);
    add(M.skin, 0.62, 0.62, 0.9, 0, 0, -0.45, tail);
    add(M.skin, 0.42, 0.42, 0.8, 0, -0.1, -1.2, tail);
    add(M.stripe, 0.26, 0.26, 0.7, 0, -0.2, -1.85, tail);
    return { root, parts, legs, arms, head, jaw, tail };
  }

  makeModel() {
    const root = new THREE.Group();
    const parts = [];
    const add = (mat, sx, sy, sz, x, y, z, parent = root) => {
      const m = new THREE.Mesh(this.box, mat);
      m.scale.set(sx, sy, sz); m.position.set(x, y, z);
      parent.add(m); parts.push(m);
      return m;
    };
    // legs pivot at the hip
    const legs = [-1, 1].map((s) => {
      const pivot = new THREE.Group(); pivot.position.set(s * 0.14, 0.75, 0); root.add(pivot);
      add(this.limbMat, 0.18, 0.75, 0.18, 0, -0.375, 0, pivot);
      return pivot;
    });
    add(this.bodyMat, 0.55, 0.75, 0.32, 0, 1.12, 0);                    // torso
    const head = new THREE.Group(); head.position.set(0, 1.72, 0); root.add(head);
    add(this.bodyMat, 0.56, 0.5, 0.5, 0, 0, 0, head);                    // head
    add(this.eyeMat, 0.3, 0.22, 0.04, 0, 0.02, 0.26, head);              // the eye
    add(this.pupilMat, 0.08, 0.16, 0.03, 0, 0.02, 0.285, head);
    for (const s of [-1, 1]) add(this.limbMat, 0.08, 0.2, 0.08, s * 0.2, 0.33, 0, head).rotation.z = -s * 0.35; // horns
    // long arms reaching forward
    const arms = [-1, 1].map((s) => {
      const pivot = new THREE.Group(); pivot.position.set(s * 0.37, 1.42, 0); root.add(pivot);
      add(this.limbMat, 0.14, 0.14, 0.75, 0, -0.05, 0.33, pivot);
      return pivot;
    });
    return { root, parts, legs, arms, head };
  }

  spawnAt(x, y, z, underground, kind = 'gloom') {
    const body = new Player();
    body.pos = { x, y, z };
    const model = kind === 'gloom' ? this.makeModel() : this.makeDino(kind);
    const e = {
      body, ...model, kind, hp: KINDS[kind].hp, cooldown: 0, hurt: 0, walk: 0,
      underground, dying: 0, wander: this.rnd() * Math.PI * 2, wanderT: 0,
    };
    model.root.position.set(x, y, z);
    this.scene.add(model.root);
    this.list.push(e);
  }

  // find a 2-tall air gap with solid ground below
  trySpawn(px, pz, night) {
    const w = this.world;
    const a = this.rnd() * Math.PI * 2, r = 18 + this.rnd() * 26;
    const x = Math.floor(px + Math.cos(a) * r), z = Math.floor(pz + Math.sin(a) * r);
    if (x < 2 || z < 2 || x >= W - 2 || z >= D - 2) return;
    if (onLine(x, z) || overPalace(x, z)) return; // not on the metro line, where people wait, nor at the palace
    const top = w.tops[z * W + x];
    if (this.dinos) {
      // dinosaurs live on the surface, day and night
      const g = w.get(x, top, z);
      if (g === WATER || g === AIR || w.get(x, top + 1, z) !== AIR || w.get(x, top + 2, z) !== AIR) return;
      this.spawnAt(x + 0.5, top + 1, z + 0.5, false, this.rnd() < 0.7 ? 'raptor' : 'rex');
    } else if (night && this.rnd() < 0.7) {
      // surface
      const g = w.get(x, top, z);
      if (g === WATER || g === AIR || w.get(x, top + 1, z) !== AIR || w.get(x, top + 2, z) !== AIR) return;
      this.spawnAt(x + 0.5, top + 1, z + 0.5, false);
    } else {
      // cave: random y well below the surface
      const y = 5 + Math.floor(this.rnd() * Math.max(1, top - 10));
      if (y >= top - 4) return;
      if (w.isSolid(x, y - 1, z) && w.get(x, y, z) === AIR && w.get(x, y + 1, z) === AIR)
        this.spawnAt(x + 0.5, y, z + 0.5, true);
    }
  }

  raycast(origin, dir, maxD) {
    let best = null;
    const box = new THREE.Box3(), ray = new THREE.Ray(origin, dir), hit = new THREE.Vector3();
    for (const e of this.list) {
      if (e.dying) continue;
      const p = e.body.pos, k = KINDS[e.kind];
      box.min.set(p.x - k.hw, p.y, p.z - k.hw);
      box.max.set(p.x + k.hw, p.y + k.h, p.z + k.hw);
      if (ray.intersectBox(box, hit)) {
        const d = hit.distanceTo(origin);
        if (d <= maxD && (!best || d < best.dist)) best = { enemy: e, dist: d };
      }
    }
    return best;
  }

  /** returns true if it died */
  damage(e, amount, fromPos) {
    e.hp -= amount;
    e.hurt = 0.25;
    const dx = e.body.pos.x - fromPos.x, dz = e.body.pos.z - fromPos.z;
    const l = Math.hypot(dx, dz) || 1;
    e.body.vel.x = (dx / l) * 9; e.body.vel.z = (dz / l) * 9; e.body.vel.y = 5;
    e.stun = 0.35;
    // a dinosaur that gets hit gives up the hunt: it runs off for a moment, then just wanders
    if (e.kind !== 'gloom') { e.calm = true; e.flee = 3; }
    if (e.hp <= 0) { e.dying = 0.6; return true; }
    return false;
  }

  remove(i) {
    this.scene.remove(this.list[i].root);
    this.list.splice(i, 1);
  }

  clear() {
    for (let i = this.list.length - 1; i >= 0; i--) this.remove(i);
  }

  /** onHit(damage, fromPos) is called when a Gloom lands a hit on the player */
  update(dt, player, day, onHit) {
    const pp = player.pos;
    this.clock = (this.clock || 0) + dt;
    const night = day < 0.35;

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = this.dinos ? (night ? 2.5 : 3.5) : night ? 1.5 : 4;
      if (this.list.length < MAX) this.trySpawn(pp.x, pp.z, night);
    }

    for (let i = this.list.length - 1; i >= 0; i--) {
      const e = this.list[i];
      const b = e.body;
      const dx = pp.x - b.pos.x, dz = pp.z - b.pos.z, dy = pp.y - b.pos.y;
      const dist = Math.hypot(dx, dz);

      if (dist > 90) { this.remove(i); continue; }

      // dying: shrink and sink into shadow
      if (e.dying) {
        e.dying -= dt;
        const s = Math.max(0.01, e.dying / 0.6);
        e.root.scale.set(s, s, s);
        e.root.rotation.z += dt * 6;
        if (e.dying <= 0) this.remove(i);
        continue;
      }
      // surface Glooms dissolve in daylight
      if (!e.underground && day > 0.6 && e.kind === 'gloom') {
        e.dying = 0.6;
        this.sfx?.enemyDie({ x: b.pos.x, y: b.pos.y + 1, z: b.pos.z }, true);
        continue;
      }

      e.cooldown = Math.max(0, e.cooldown - dt);
      e.hurt = Math.max(0, e.hurt - dt);
      e.stun = Math.max(0, (e.stun || 0) - dt);

      // --- brain ---
      const k = KINDS[e.kind];
      let forward = 0, jump = false;
      e.flee = Math.max(0, (e.flee || 0) - dt);
      const chasing = !e.calm && dist < AGGRO && Math.abs(dy) < 8;
      if (chasing && e.stun <= 0) {
        e.growlT = (e.growlT ?? this.rnd() * 2) - dt;
        if (e.growlT <= 0) {
          e.growlT = 3 + this.rnd() * 4;
          this.sfx?.growl({ x: b.pos.x, y: b.pos.y + 1.5, z: b.pos.z });
        }
      }
      if (e.stun > 0) {
        forward = 0;
      } else if (e.flee > 0) {
        b.yaw = Math.atan2(dx, dz); // straight away from the player
        forward = k.speed / 4.3;
        jump = b.hitWall;
      } else if (chasing) {
        b.yaw = Math.atan2(-dx, -dz); // Player.update moves along -sin/-cos(yaw)
        forward = dist > Math.max(1.1, k.range - 0.5) ? k.speed / 4.3 : 0;
        jump = b.hitWall;
        if (dist < k.range && Math.abs(dy) < 1.6 && e.cooldown <= 0) {
          e.cooldown = ATTACK_COOLDOWN;
          e.lunge = 0.25;
          this.sfx?.enemyAttack({ x: b.pos.x, y: b.pos.y + 1.5, z: b.pos.z });
          onHit(k.dmg, b.pos, e);
        }
      } else {
        e.wanderT -= dt;
        if (e.wanderT <= 0) { e.wander = this.rnd() * Math.PI * 2; e.wanderT = 2 + this.rnd() * 3; }
        b.yaw = e.wander;
        forward = 0.4;
        jump = b.hitWall;
      }

      const savedVx = b.vel.x, savedVz = b.vel.z;
      b.update(dt, { forward, strafe: 0, jump, sprint: false }, this.world);
      if (e.stun > 0) { b.vel.x = savedVx * 0.92; b.vel.z = savedVz * 0.92; } // keep knockback

      // --- animation ---
      const speed = Math.hypot(b.vel.x, b.vel.z);
      e.walk += dt * speed * 2.4;
      const swing = Math.sin(e.walk) * Math.min(1, speed / 2) * 0.7;
      e.legs[0].rotation.x = swing; e.legs[1].rotation.x = -swing;
      e.lunge = Math.max(0, (e.lunge || 0) - dt);
      const reach = e.lunge > 0 ? -0.6 : 0;
      e.arms[0].rotation.x = -swing * 0.3 + reach; e.arms[1].rotation.x = swing * 0.3 + reach;
      if (e.jaw) {
        e.jaw.rotation.x = e.lunge > 0 ? 0.6 : 0.08 + Math.max(0, Math.sin(this.clock * 1.3 + e.wander)) * 0.15; // snap!
        e.tail.rotation.y = Math.sin(e.walk * 0.5) * 0.25;
        e.head.rotation.x = Math.sin(e.walk) * 0.05;
      } else e.head.rotation.z = Math.sin(e.walk * 0.5) * 0.08; // creepy head tilt
      e.root.position.set(b.pos.x, b.pos.y, b.pos.z);
      e.root.rotation.y = b.yaw + Math.PI; // model faces +z, movement faces -z
      const hurtNow = e.hurt > 0;
      if (hurtNow !== !!e.wasHurt) for (const m of e.parts) {
        if (m.material === this.eyeMat || m.material === this.pupilMat || m.material === this.dinoPupilMat) continue;
        const base = m.userData.base ?? (m.userData.base = m.material);
        m.material = hurtNow ? this.hurtMat : base;
      }
      e.wasHurt = hurtNow;
    }

    // dinosaurs are lit like the world around them
    if (this.dinos) {
      const light = 0.15 + 0.85 * day;
      if (Math.abs(light - this.litLevel) > 0.005) {
        this.litLevel = light;
        for (const m of this.litMats) m.color.setHex(m.userData.hex).multiplyScalar(light);
      }
      this.dinoEyeMat.color.setHex(0xffd23a).multiplyScalar(0.6 + (1 - day) * 1.8); // eyes shine at night
    }
    // the eye always glows (strongly at night so bloom catches it)
    this.eyeMat.color.setHex(0xc77dff).multiplyScalar(1.4 + (1 - day) * 2.5);
  }
}
