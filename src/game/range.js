// 🎯 Darts and archery in the palace's hall of physical games. Stand on a game's mat and face its target: the hand then
// holds a dart or a bow. Darts: click to throw. Bow: hold the button to draw it, and let go to shoot.
import * as THREE from 'three';
import { SKY, RANGES, spot } from './palace.js';
import { EYE } from './player.js';
import { boxes } from './carriage.js';

const X = new THREE.Vector3(1, 0, 0);
const VISIBLE = 50;
const ROUND = 3;                   // throws in a round
const SECTORS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5]; // clockwise from the top
const RINGS = ['#f4f1e6', '#f4f1e6', '#22252b', '#22252b', '#3d8fe0', '#3d8fe0', '#e23b3b', '#e23b3b', '#ffd83a', '#ffd83a']; // from the edge

// geometry along +x, tip forward
const dartShape = () => boxes([[-0.05, 0.05, -0.013, 0.013, -0.013, 0.013, 0x8d949c], [0.05, 0.11, -0.004, 0.004, -0.004, 0.004, 0xe6eaee], [-0.12, -0.05, -0.006, 0.006, -0.006, 0.006, 0x23262b], [-0.18, -0.11, -0.035, 0.035, -0.003, 0.003, 0xe02b2b], [-0.18, -0.11, -0.003, 0.003, -0.035, 0.035, 0xe02b2b]]);
const arrowShape = () => boxes([[-0.7, 0, -0.01, 0.01, -0.01, 0.01, 0xa9783f], [0, 0.07, -0.018, 0.018, -0.018, 0.018, 0xc9ced4], [-0.7, -0.56, -0.045, 0.045, -0.003, 0.003, 0x3d8fe0], [-0.7, -0.56, -0.003, 0.003, -0.045, 0.045, 0xffffff]]);

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const texture = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

function dartboard() {
  const c = canvas(512, 512), g = c.getContext('2d'), R = 205;
  g.translate(256, 256);
  const wedge = (k, r0, r1, colour) => {
    const a = ((k - 0.5) / 20) * Math.PI * 2 - Math.PI / 2, b = a + Math.PI / 10;
    g.fillStyle = colour; g.beginPath(); g.arc(0, 0, r1 * R, a, b); g.arc(0, 0, r0 * R, b, a, true); g.fill();
  };
  g.fillStyle = '#15171c'; g.beginPath(); g.arc(0, 0, 255, 0, 7); g.fill();
  g.fillStyle = '#ffffff'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  SECTORS.forEach((n, k) => {
    const dark = k % 2 === 0, a = (k / 20) * Math.PI * 2;
    wedge(k, 0.15, 1, dark ? '#1d1f24' : '#f2e6c8');
    for (const [r0, r1] of [[0.54, 0.66], [0.88, 1]]) wedge(k, r0, r1, dark ? '#d42a2a' : '#1f8f46');
    g.fillStyle = '#ffffff'; g.fillText(n, Math.sin(a) * 230, -Math.cos(a) * 230);
  });
  for (const [r, colour] of [[0.15, '#1f8f46'], [0.07, '#d42a2a']]) { g.fillStyle = colour; g.beginPath(); g.arc(0, 0, r * R, 0, 7); g.fill(); }
  return { map: texture(c), size: 512 / (2 * R) };
}

function archeryTarget() {
  const c = canvas(512, 512), g = c.getContext('2d');
  RINGS.forEach((colour, k) => {
    g.fillStyle = colour; g.strokeStyle = k === 2 || k === 3 ? '#ffffff' : '#22252b'; g.lineWidth = 2;
    g.beginPath(); g.arc(256, 256, (1 - k / 10) * 250, 0, 7); g.fill(); g.stroke();
  });
  return { map: texture(c), size: 512 / 500 };
}

/** points for a hit at (x, y), in target radii from the middle (x to the right, y up), and what to call it */
export function dartPoints(x, y) {
  const r = Math.hypot(x, y);
  if (r > 1) return [0, 'Missed the board'];
  if (r < 0.07) return [50, "Bull's eye! 50"];
  if (r < 0.15) return [25, 'The bull! 25'];
  const n = SECTORS[Math.round((Math.atan2(x, y) / (Math.PI * 2)) * 20 + 20) % 20];
  if (r > 0.88) return [n * 2, `Double ${n}! ${n * 2}`];
  if (r > 0.54 && r < 0.66) return [n * 3, `Triple ${n}! ${n * 3}`];
  return [n, `${n}`];
}
export function arrowPoints(x, y) {
  const n = Math.max(0, 10 - Math.floor(Math.hypot(x, y) * 10));
  return [n, n === 10 ? "Bull's eye! 10" : n ? `${n} ${n === 1 ? 'point' : 'points'}` : 'Missed the target'];
}

const KINDS = {
  darts: { title: 'DARTS', prop: 'dart', shape: dartShape, face: dartboard, points: dartPoints, gravity: 2.5, speed: () => 15, sway: () => 0.014, use: 'Click to throw a dart' },
  archery: {
    title: 'ARCHERY', prop: 'bow', shape: arrowShape, face: archeryTarget, points: arrowPoints, gravity: 4,
    speed: (draw) => 10 + draw * 20, sway: (draw) => 0.022 - draw * 0.016, use: 'Hold to draw the bow, let go to shoot',
  },
};

export class Ranges {
  /** say(text, points, best) = tell the player how it went */
  constructor(scene, world, hand, say) {
    this.world = world;
    this.say = say;
    this.active = null;            // the game whose mat the player stands on, facing the target
    this.draw = 0;                 // how far the bow is drawn, 0..1
    this.time = 0;
    this.rest = 0;                 // seconds until the next throw
    this.flying = [];
    this.dir = new THREE.Vector3(); this.aim = new THREE.Vector3();
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);
    this.mat = new THREE.MeshBasicMaterial({ vertexColors: true });
    this.games = RANGES.map((r) => {
      const kind = KINDS[r.kind], c = spot(r.v, r.j), face = kind.face();
      const at = new THREE.Vector3(c.x + r.side * 0.53, SKY + 1 + r.h, c.z), turn = (r.side * Math.PI) / 2;
      const put = (geometry, material, x, y, z) => { const m = new THREE.Mesh(geometry, material); m.position.set(x, y, z); m.rotation.y = turn; this.group.add(m); return m; };
      put(new THREE.CircleGeometry(r.radius * face.size, 48), new THREE.MeshBasicMaterial({ map: face.map }), at.x, at.y, at.z);
      // the mat to stand on
      const a = spot(r.mat[0], r.mat[2]), b = spot(r.mat[1], r.mat[3]);
      this.group.add(new THREE.Mesh(boxes([[a.x, b.x, SKY + 1, SKY + 1.02, a.z, b.z, 0x23262b], [a.x + 0.1, b.x - 0.1, SKY + 1.02, SKY + 1.025, a.z + 0.1, b.z - 0.1, r.colour]]), this.mat));
      // the score board beside the target
      const board = texture(canvas(256, 192)), game = {
        kind, at, side: r.side, radius: r.radius, shape: kind.shape(), min: { x: a.x, z: a.z }, max: { x: b.x, z: b.z }, board, score: 0, thrown: 0, best: 0, stuck: [],
      };
      put(new THREE.PlaneGeometry(1.2, 0.9), new THREE.MeshBasicMaterial({ map: board }), at.x, at.y + r.boardUp, at.z + r.boardOff);
      this.paint(game);
      return game;
    });

    // what the hand holds
    hand.props.dart = new THREE.Group();
    const dart = new THREE.Mesh(this.games.find((g) => g.kind === KINDS.darts).shape, hand.colorMat);
    dart.rotation.y = Math.PI / 2; dart.scale.setScalar(1.6); dart.position.set(-0.1, 0.12, 0);
    hand.props.dart.add(dart);
    const limb = (y0, y1, z0, z1) => [-0.015, 0.015, y0, y1, z0, z1, 0x8a5a2b];
    this.bow = new THREE.Group();
    this.bow.add(new THREE.Mesh(boxes([
      limb(-0.1, 0.1, -0.02, 0.02), limb(0.1, 0.24, 0, 0.035), limb(-0.24, -0.1, 0, 0.035), limb(0.24, 0.36, 0.03, 0.065), limb(-0.36, -0.24, 0.03, 0.065), limb(0.36, 0.42, 0.06, 0.1), limb(-0.42, -0.36, 0.06, 0.1),
    ]), hand.colorMat));
    this.strings = [1, -1].map((s) => { const m = new THREE.Mesh(boxes([[-0.003, 0.003, 0, 1, -0.003, 0.003, 0xf2ead8]]), hand.colorMat); m.position.set(0, s * 0.41, 0.09); this.bow.add(m); return m; });
    this.arrow = new THREE.Mesh(this.games.find((g) => g.kind === KINDS.archery).shape, hand.colorMat);
    this.arrow.rotation.y = Math.PI / 2; this.arrow.scale.setScalar(0.7);
    this.bow.add(this.arrow);
    this.bow.position.set(-0.22, 0.2, 0); this.bow.rotation.z = -0.25;
    hand.props.bow = new THREE.Group();
    hand.props.bow.add(this.bow);
    this.poseBow();
  }

  /** the string and the arrow follow the hand */
  poseBow() {
    const z = 0.09 + this.draw * 0.22;
    this.strings.forEach((m, k) => { const s = k ? -1 : 1, dy = -s * 0.41, dz = z - 0.09; m.scale.y = Math.hypot(dy, dz); m.rotation.x = Math.atan2(dz, dy); });
    this.arrow.position.set(0, 0, z - 0.49);
    this.arrow.visible = this.rest <= 0;
  }

  paint(game) {
    const c = game.board.image, g = c.getContext('2d');
    g.fillStyle = '#12151c'; g.fillRect(0, 0, 256, 192);
    g.strokeStyle = '#f4c430'; g.lineWidth = 6; g.strokeRect(3, 3, 250, 186);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#f4c430'; g.font = 'bold 34px sans-serif'; g.fillText(game.kind.title, 128, 34);
    g.fillStyle = '#ffffff'; g.font = 'bold 64px sans-serif'; g.fillText(game.score, 128, 94);
    g.font = 'bold 22px sans-serif'; g.fillStyle = '#9fd8ff';
    g.fillText(`${game.thrown} / ${ROUND}   ·   best ${game.best}`, 128, 156);
    game.board.needsUpdate = true;
  }

  get hint() { return this.active?.kind.use ?? null; }
  get prop() { return this.active?.kind.prop ?? null; }

  /** pressed = the button went down just now, held = it is down. Returns true when something was thrown */
  update(dt, player, camera, pressed, held, light) {
    const p = player.pos;
    this.time += dt;
    const far = Math.hypot(p.x - this.games[0].at.x, p.y - SKY, p.z - this.games[0].at.z);
    this.group.visible = far < VISIBLE;
    if (!this.group.visible) { this.active = null; return false; }
    this.mat.color.setScalar(0.5 + 0.5 * light);
    this.rest = Math.max(0, this.rest - dt);
    if (this.flying.some((f) => f.last)) this.rest = Math.max(this.rest, 0.1); // the round isn't over until it lands
    this.fly(dt);

    camera.getWorldDirection(this.dir);
    const before = this.active;
    this.active = this.games.find((g) => {
      if (player.flying || p.y < SKY + 0.9 || p.y > SKY + 2.5 || p.x < g.min.x || p.x > g.max.x || p.z < g.min.z || p.z > g.max.z) return false;
      this.aim.set(g.at.x - p.x, g.at.y - p.y - EYE, g.at.z - p.z).normalize();
      return this.aim.dot(this.dir) > 0.86;
    }) ?? null;
    if (this.active !== before) this.draw = 0;
    const game = this.active;
    let shot = false;
    if (game?.kind === KINDS.darts) {
      if (pressed && this.rest <= 0) { this.shoot(game, p, 1); shot = true; }
    } else if (game) {
      if (held && this.rest <= 0) this.draw = Math.min(1, this.draw + dt / 0.8);
      else if (this.draw > 0) { if (this.draw > 0.15) { this.shoot(game, p, this.draw); shot = true; } this.draw = 0; }
    }
    this.poseBow();
    return shot;
  }

  shoot(game, p, draw) {
    if (game.thrown >= ROUND) { // a new round: pull the old ones out
      for (const m of game.stuck) this.group.remove(m);
      game.stuck = []; game.thrown = game.score = 0;
    }
    game.thrown++;
    this.rest = 0.6;
    // nobody's hand is perfectly still
    const sway = game.kind.sway(draw), up = Math.sin(this.time * 2.3) * sway, side = Math.cos(this.time * 1.7) * sway, l = Math.hypot(this.dir.x, this.dir.z) || 1;
    const dir = this.dir.clone();
    dir.x -= (this.dir.z / l) * side; dir.z += (this.dir.x / l) * side; dir.y += up;
    dir.normalize();
    const mesh = new THREE.Mesh(game.shape, this.mat);
    mesh.position.set(p.x, p.y + EYE - 0.06, p.z);
    mesh.quaternion.setFromUnitVectors(X, dir);
    this.group.add(mesh);
    game.stuck.push(mesh);
    this.flying.push({ game, mesh, vel: dir.multiplyScalar(game.kind.speed(draw)), life: 3, last: game.thrown === ROUND });
    this.paint(game);
  }

  fly(dt) {
    for (const f of [...this.flying]) {
      const q = f.mesh.position, { game, vel } = f, steps = Math.max(1, Math.ceil((vel.length() * dt) / 0.2)), h = dt / steps;
      let landed = null;
      f.life -= dt;
      for (let i = 0; i < steps && landed === null; i++) {
        const x0 = q.x;
        vel.y -= game.kind.gravity * h;
        q.addScaledVector(vel, h);
        if ((x0 - game.at.x) * game.side > 0 && (q.x - game.at.x) * game.side <= 0) { // through the target's plane
          const t = (x0 - game.at.x) / (x0 - q.x), y = q.y - vel.y * h * (1 - t), z = q.z - vel.z * h * (1 - t);
          const right = (z - game.at.z) * -game.side, high = y - game.at.y;
          if (Math.hypot(right, high) <= game.radius) { q.set(game.at.x, y, z); landed = game.kind.points(right / game.radius, high / game.radius); break; }
        }
        if (f.life <= 0 || this.world.isSolid(Math.floor(q.x), Math.floor(q.y), Math.floor(q.z))) { q.addScaledVector(vel, -h); landed = game.kind.points(9, 9); }
      }
      if (landed === null) { f.mesh.quaternion.setFromUnitVectors(X, this.aim.copy(vel).normalize()); continue; }
      this.flying.splice(this.flying.indexOf(f), 1);
      game.score += landed[0];
      const best = f.last && game.score > game.best;
      if (f.last) game.best = Math.max(game.best, game.score);
      this.paint(game);
      this.say(f.last ? `${landed[1]} · Round: ${game.score}${best ? ' · New record!' : ''}` : landed[1], landed[0], best, q);
    }
  }
}
