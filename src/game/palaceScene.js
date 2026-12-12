// 🎬 What Frankie's Palace has besides blocks: its name in gold, the film in the cinema, clouds drifting below,
// and the rule that only the black train gets you in.
import * as THREE from 'three';
import { SKY, SCREEN, spot, inPalace } from './palace.js';
import { signTexture } from './metro.js';

const VISIBLE = 170;
const FILM_W = 300, FILM_H = 160;
const FRAME = 1 / 15;              // seconds per film frame
const SCENE = 9;                   // seconds per scene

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
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);
    this.time = 0; this.frameT = 0;
    this.guest = false;            // came by train (or was already here)
    this.last = null;              // the last place outside the palace's air space
    this.told = 0;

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
  }

  add(geometry, material, x, y, z, turn) {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.rotation.y = turn;
    this.group.add(m);
    return m;
  }

  drawFilm() {
    const g = this.film.image.getContext('2d'), k = Math.floor(this.time / SCENE) % SCENES.length;
    SCENES[k](g, this.time % SCENE);
    this.film.needsUpdate = true;
  }

  update(dt, pos, light) {
    this.time += dt;
    const near = Math.hypot(pos.x - this.centre.x, pos.z - this.centre.z) < VISIBLE;
    this.group.visible = near;
    if (!near) return;
    for (const m of this.lit) m.color.setScalar(0.6 + 0.4 * light);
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
