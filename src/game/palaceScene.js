// 🎬 What Frankie's Palace has besides blocks: its name in gold, the film in the cinema, the arcade's screens, clouds drifting below,
// and the rule that only the black train gets you in.
import * as THREE from 'three';
import { SKY, SCREEN, spot, inPalace } from './palace.js';
import { signTexture } from './metro.js';
import { boxes } from './carriage.js';
import { ARCADE } from './blocks.js';
import { GAMES, FRAMES } from './arcade.js';

const VISIBLE = 170;
const GOLD = 0xe8b93c;
const FILM_W = 300, FILM_H = 160;
const FRAME = 1 / 15;              // seconds per film frame
const SCENE = 9;                   // seconds per scene
const DEMO = 0.9;                  // seconds per picture on the arcade machines

// ---------------- the film: "The Black Express", four little scenes over and over ----------------
const skyline = (g, top, bottom) => {
  const s = g.createLinearGradient(0, 0, 0, FILM_H);
  s.addColorStop(0, top); s.addColorStop(1, bottom);
  g.fillStyle = s; g.fillRect(0, 0, FILM_W, FILM_H);
};
const caption = (g, text, y, size, colour = '#ffffff') => {
  g.font = `bold ${size}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#000000'; g.fillText(text, FILM_W / 2 + 2, y + 2);
  g.fillStyle = colour; g.fillText(text, FILM_W / 2, y);
};
function hills(g, t, speed, y, colour) {
  g.fillStyle = colour;
  for (let x = 0; x < FILM_W; x += 6) {
    const a = x + t * speed, h = Math.round((Math.sin(a * 0.021) * 12 + Math.sin(a * 0.047) * 7) / 4) * 4;
    g.fillRect(x, y - h, 6, FILM_H);
  }
}
function train(g, x, y, tilt = 0) {
  g.save();
  g.translate(x, y); g.rotate(tilt);
  for (let k = 0; k < 3; k++) {
    const a = -k * 64;
    g.fillStyle = '#17181c'; g.fillRect(a, 0, 60, 24);
    g.fillStyle = '#e8b93c'; g.fillRect(a, 16, 60, 2);
    g.fillStyle = '#ffe9b0'; for (let i = 0; i < 4; i++) g.fillRect(a + 6 + i * 13, 5, 9, 8);
    g.fillStyle = '#3a3c44'; g.fillRect(a + 8, 24, 12, 5); g.fillRect(a + 40, 24, 12, 5);
  }
  g.fillStyle = '#ffffff'; g.fillRect(58, 16, 4, 4);
  g.restore();
}
function dinosaur(g, x, y, step) {
  g.fillStyle = '#4f9d45';
  g.fillRect(x, y, 44, 22); g.fillRect(x + 36, y - 26, 12, 32); g.fillRect(x + 36, y - 32, 28, 16); g.fillRect(x - 24, y + 4, 26, 8);
  g.fillRect(x + 6, y + 20, 9, 16 - step * 5); g.fillRect(x + 28, y + 20, 9, 11 + step * 5);
  g.fillStyle = '#ffffff'; g.fillRect(x + 50, y - 28, 5, 5);
  g.fillStyle = '#000000'; g.fillRect(x + 52, y - 27, 3, 3);
}
const SCENES = [
  (g, t) => { // the title
    skyline(g, '#05060f', '#231040');
    g.fillStyle = '#ffffff';
    for (let k = 0; k < 60; k++) { const s = Math.sin(t * 3 + k) > 0.6 ? 2 : 1; g.fillRect((k * 73) % FILM_W, (k * 37) % FILM_H, s, s); }
    train(g, t * 46 - 80, 118);
    caption(g, 'THE BLACK EXPRESS', 50, 26, '#f4c430');
    caption(g, 'a film by Frankie', 78, 13);
  },
  (g, t) => { // through the hills
    skyline(g, '#4aa3e8', '#ffe2a8');
    g.fillStyle = '#fff3b0'; g.beginPath(); g.arc(230, 40, 16, 0, 7); g.fill();
    hills(g, t, 14, 100, '#5d8fb8'); hills(g, t, 40, 126, '#4f9a32');
    g.fillStyle = '#7d5132'; g.fillRect(0, 137, FILM_W, 4);
    train(g, 170 + Math.sin(t) * 10, 109);
  },
  (g, t) => { // a dinosaur wants to come along
    skyline(g, '#f08a4b', '#ffd9a0');
    hills(g, t, 50, 130, '#3c7a24');
    g.fillStyle = '#7d5132'; g.fillRect(0, 137, FILM_W, 4);
    train(g, 225, 109);
    dinosaur(g, 18 + t * 2, 102 - Math.abs(Math.sin(t * 7)) * 8, Math.sin(t * 12) > 0 ? 1 : 0);
    if (t > 1 && t < 7) caption(g, 'WAIT FOR ME!', 28, 20);
  },
  (g, t) => { // up to the palace
    skyline(g, '#2f6fd0', '#bfe6ff');
    g.fillStyle = '#ffffff';
    for (let k = 0; k < 6; k++) { const x = ((k * 67 - t * 12) % 360 + 360) % 360 - 50; g.fillRect(x, 95 + (k % 3) * 18, 46, 10); g.fillRect(x + 8, 89 + (k % 3) * 18, 26, 8); }
    g.fillStyle = '#f3f2ee'; g.fillRect(205, 42, 70, 32); g.fillRect(200, 30, 12, 44); g.fillRect(268, 30, 12, 44);
    g.fillStyle = '#3f9fd0'; for (const x of [206, 274]) { g.beginPath(); g.moveTo(x - 10, 30); g.lineTo(x, 10); g.lineTo(x + 10, 30); g.fill(); }
    g.fillStyle = '#f4c430'; g.beginPath(); g.arc(240, 42, 13, Math.PI, 0); g.fill();
    g.fillStyle = '#4f9a32'; g.fillRect(192, 74, 96, 6);
    train(g, 20 + t * 17, 128 - t * 9, -0.28);
    if (t > 5) caption(g, 'THE END', 140, 22, '#f4c430');
  },
];

export class PalaceScene {
  constructor(scene, world) {
    this.world = world;
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);
    this.time = 0; this.frameT = 0;
    this.guest = false;            // came by train (or was already here)
    this.last = null;              // the last place outside the palace's air space
    this.told = 0;
    this.bluey = false;            // Bluey is on (see cinema.js) instead of the film

    // the film
    const c = document.createElement('canvas');
    c.width = FILM_W; c.height = FILM_H;
    this.film = new THREE.CanvasTexture(c);
    this.film.colorSpace = THREE.SRGBColorSpace;
    this.film.magFilter = THREE.NearestFilter;
    const s = spot(SCREEN.v, SCREEN.j);
    this.screen = this.add(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), new THREE.MeshBasicMaterial({ map: this.film, fog: false }), s.x, SCREEN.y, s.z, Math.PI / 2);
    this.drawFilm();

    // the palace's name: over both doors, and large on the roof for both sides
    const sign = new THREE.MeshBasicMaterial({ map: signTexture("FRANKIE'S PALACE", 1024, 128, 92, '#2a0d1c', '#f4c430') });
    this.lit = [sign];
    const name = (w, v, y, turn) => { const p = spot(v, 0); this.add(new THREE.PlaneGeometry(w, w / 8), sign, p.x, y, p.z, turn); };
    name(6.4, 2.56, SKY + 6.5, Math.PI / 2);
    name(16, -30.56, SKY + 10.5, -Math.PI / 2);
    name(20, 2.56, SKY + 15.7, Math.PI / 2);
    name(20, 2.5, SKY + 15.7, -Math.PI / 2);

    // what's to eat
    const food = (text, w, v, j, y) => {
      const m = new THREE.MeshBasicMaterial({ map: signTexture(text, 512, 96, 64, '#a3162e', '#fff3d0') }), p = spot(v, j);
      this.lit.push(m);
      this.add(new THREE.PlaneGeometry(w, w * 0.1875), m, p.x, y, p.z, Math.PI);
    };
    food('POPCORN', 3, -20.5, -11.56, SKY + 3.6);
    food('JUICE & PIZZA', 5, -36, 21.44, SKY + 4.5);
    food('BUFFET', 3, -11, 4.44, SKY + 1.5);

    // signs to Frankie's bedroom: over its door, and at the maze's
    const bedroom = new THREE.MeshBasicMaterial({ map: signTexture("FRANKIE'S BEDROOM", 512, 80, 44, '#2c3f9e', '#ffe27a') });
    this.lit.push(bedroom);
    for (const [v, j, w] of [[-6, 24.44, 3.4], [-3, 9.44, 3]]) { const p = spot(v, j); this.add(new THREE.PlaneGeometry(w, w * 0.156), bedroom, p.x, SKY + 11.4, p.z, Math.PI); }

    // clouds around the island, a little below it
    const puff = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false });
    this.cloudMat = puff;
    this.clouds = Array.from({ length: 16 }, (_, k) => {
      const cloud = new THREE.Group();
      for (let i = 0; i < 4; i++) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(9 - i * 1.3, 2.2, 6 - i * 0.6), puff);
        b.position.set((i - 1.5) * 4.5, (i % 2) * 1.2, (i % 3) * 1.8 - 1.8);
        cloud.add(b);
      }
      this.group.add(cloud);
      return { cloud, a: (k / 16) * Math.PI * 2, r: 1.15 + (k % 4) * 0.16, y: SKY - 8 - (k % 5) * 2 };
    });
    this.centre = spot(-5, 0);
    this.buildArcade();
  }

  /** the arcade machines' screens, showing each game's own graphics, with its name above and the controls below */
  buildArcade() {
    const screen = new THREE.PlaneGeometry(1.72, 1.29), board = new THREE.PlaneGeometry(1.9, 0.42), loader = new THREE.TextureLoader();
    this.desk = new THREE.MeshBasicMaterial({ vertexColors: true });
    this.machines = GAMES.map((game) => {
      const map = loader.load(`${import.meta.env.BASE_URL}arcade/${game.slug}.jpg`);
      map.colorSpace = THREE.SRGBColorSpace;
      map.repeat.y = 1 / FRAMES;
      const p = spot(game.v, game.j), root = new THREE.Group(), accent = parseInt(game.accent.slice(1), 16);
      root.position.set(p.x + game.side * 0.5, SKY + 1, p.z + 0.5);
      root.rotation.y = (game.side * Math.PI) / 2; // z = out of the screen
      const add = (geometry, material, y, z) => { const m = new THREE.Mesh(geometry, material); m.position.set(0, y, z); root.add(m); };
      const rim = 0x17181c;
      add(boxes([
        [-1, 1, 0, 0.95, 0, 0.12, accent], [-1, 1, 0, 0.12, 0.12, 0.16, rim], [-1, 1, 0.95, 1.08, 0, 0.5, rim], [-1, 1, 0.82, 0.95, 0, 0.5, accent], // the body and the desk
        [-1, -0.86, 1.08, 3, 0, 0.14, accent], [0.86, 1, 1.08, 3, 0, 0.14, accent], [-0.86, 0.86, 1.08, 1.16, 0, 0.1, rim], [-0.86, 0.86, 2.45, 2.56, 0, 0.14, rim],
        [-0.86, 0.86, 2.56, 3, 0, 0.12, rim],
        [-0.56, -0.52, 1.08, 1.24, 0.26, 0.3, 0xd5dade], [-0.6, -0.48, 1.24, 1.35, 0.22, 0.34, 0xe02b2b], // the joystick
        [0.2, 0.32, 1.08, 1.12, 0.3, 0.42, 0xffd23a], [0.42, 0.54, 1.08, 1.12, 0.22, 0.34, 0x38b0ff], [0.64, 0.76, 1.08, 1.12, 0.3, 0.42, 0x4ee06a],
        [-0.12, 0.12, 0.35, 0.62, 0.12, 0.14, rim], [-0.02, 0.02, 0.42, 0.56, 0.14, 0.15, GOLD], // the coin slot
      ]), this.desk, 0, 0);
      add(screen, new THREE.MeshBasicMaterial({ map, fog: false }), 1.805, 0.06);
      const name = new THREE.MeshBasicMaterial({ map: signTexture(game.title, 512, 113, 56, game.accent) });
      add(board, name, 2.78, 0.15);
      this.group.add(root);
      return { game, root, map, x: Math.floor(p.x), z: Math.floor(p.z) };
    });
  }

  updateArcade(pos) {
    const near = Math.hypot(pos.x - this.machines[0].root.position.x, pos.y - SKY, pos.z - this.machines[0].root.position.z) < 45;
    const frame = Math.floor(this.time / DEMO);
    this.machines.forEach(({ root, map, x, z }, k) => {
      // a machine that someone took apart has no screen
      root.visible = near && [0, 1].every((b) => [1, 2, 3].every((y) => this.world.get(x, SKY + y, z + b) === ARCADE));
      map.offset.y = 1 - (((frame + k) % FRAMES) + 1) / FRAMES;
    });
  }

  add(geometry, material, x, y, z, turn) {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.rotation.y = turn;
    this.group.add(m);
    return m;
  }

  drawFilm() {
    const g = this.film.image.getContext('2d');
    if (this.bluey) { // the real thing is laid over the screen by cinema.js; this is what shows from outside the door
      skyline(g, '#173a6b', '#3f86c9');
      caption(g, 'NOW SHOWING', 52, 16, '#ffd9a0'); caption(g, 'BLUEY', 92, 44);
      this.film.needsUpdate = true;
      return;
    }
    const k = Math.floor(this.time / SCENE) % SCENES.length;
    SCENES[k](g, this.time % SCENE);
    this.film.needsUpdate = true;
  }

  update(dt, pos, light) {
    this.time += dt;
    const near = Math.hypot(pos.x - this.centre.x, pos.z - this.centre.z) < VISIBLE;
    this.group.visible = near;
    if (!near) return;
    for (const m of this.lit) m.color.setScalar(0.6 + 0.4 * light);
    this.desk.color.setScalar(0.75 + 0.25 * light);
    this.updateArcade(pos);
    this.cloudMat.color.setScalar(0.12 + 0.6 * light);
    for (const { cloud, a, r, y } of this.clouds) {
      const t = a + this.time * 0.006;
      cloud.position.set(this.centre.x + Math.cos(t) * 52 * r, y, this.centre.z + Math.sin(t) * 64 * r);
    }
    // the film only runs while someone is close enough to watch it
    this.frameT += dt;
    const s = this.screen.position;
    if (this.frameT >= FRAME && Math.hypot(pos.x - s.x, pos.y - s.y, pos.z - s.z) < 45) { this.frameT = 0; this.drawFilm(); }
  }

  /** the player was put somewhere (a new game, a respawn, another map): whoever wakes up in the palace may stay */
  arrive(pos) {
    this.wasRiding = this.arrived = false;
    this.inside = null;            // a guest's last place on the island
    this.guest = inPalace(pos);
    this.last = this.guest ? null : { ...pos };
  }

  /** after the player moved: keep out everyone who didn't come by train. Returns true when it turned someone back. */
  guard(player, riding, dt) {
    const p = player.pos, v = player.vel;
    this.told = Math.max(0, this.told - dt);
    if (riding) { this.guest = this.wasRiding = true; this.inside = null; return false; }
    if (this.wasRiding) { this.wasRiding = false; this.arrived = inPalace(p); } // just stepped off
    if (this.guest && inPalace(p)) { this.inside = { x: p.x, y: p.y, z: p.z }; return false; }
    if (this.guest && this.inside && !player.flying && p.y > SKY - 4) {
      // no walking out along the track: trains come there, and it is a long way down
      Object.assign(p, this.inside);
      v.x = v.z = 0;
      if (this.told > 0) return false;
      this.told = 4;
      return true;
    }
    this.inside = null;
    if (!inPalace(p)) { this.guest = false; this.last = { x: p.x, y: p.y, z: p.z }; return false; }
    if (!this.last) return false;
    if (!inPalace({ x: this.last.x, y: p.y, z: this.last.z })) { p.x = this.last.x; p.z = this.last.z; v.x = v.z = 0; }
    else { p.y = this.last.y; v.y = Math.min(0, v.y); }
    if (this.told > 0) return false;
    this.told = 4;
    return true;
  }
}
