// 📺 The cinema plays Bluey: the official channel's own playlist of full episodes, in YouTube's player, laid over the
// cinema's screen in 3D. A web page can't be painted into the 3D world itself, so the player lies on top of the
// picture; it is only shown to someone inside the cinema. Without an internet connection the old film keeps running.
import * as THREE from 'three';
import { CSS3DRenderer, CSS3DObject } from 'three/examples/jsm/renderers/CSS3DRenderer.js';
import { SCREEN, spot, inCinema } from './palace.js';

const PLAYLIST = 'PLbtUQWldWkKhvLPr3lPWcIi7tNWYqJzv5'; // "Bluey Full Episode Collection", by Bluey - Official Channel
const YOUTUBE = 'https://www.youtube-nocookie.com';
const PX_W = 1350, PX_H = 720;     // the player's size in pixels, in the screen's shape
const LOAD = 45, UNLOAD = 90;      // blocks from the screen: the player is loaded on the way there, and dropped far away
const MAX_ERRORS = 5;              // this many videos in a row that won't play: give up

export class Cinema {
  constructor(container) {
    this.container = container;
    this.css = new CSS3DRenderer();
    this.css.domElement.className = 'cinema';
    this.css.domElement.style.display = 'none';
    container.appendChild(this.css.domElement);
    this.scene = new THREE.Scene();
    const s = spot(SCREEN.v, SCREEN.j);
    this.at = new THREE.Vector3(s.x, SCREEN.y, s.z);
    this.frame = null;             // YouTube's player
    this.object = null;
    this.reset();
    this.onMessage = (e) => this.hear(e);
    window.addEventListener('message', this.onMessage);
    this.resize();
  }

  reset() {
    this.ready = false;            // the player answers
    this.playing = false;          // what it was last told
    this.volume = -1;
    this.errors = 0;
  }

  resize() { this.css.setSize(window.innerWidth, window.innerHeight); }

  load() {
    const f = document.createElement('iframe');
    f.width = PX_W; f.height = PX_H;
    f.title = 'Bluey';
    f.allow = 'autoplay; encrypted-media';
    f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation'); // it can't leave its frame or open windows
    f.referrerPolicy = 'strict-origin-when-cross-origin'; // YouTube wants to know which site it is on
    const q = new URLSearchParams({
      list: PLAYLIST, enablejsapi: 1, origin: window.location.origin, controls: 0, disablekb: 1, fs: 0, playsinline: 1, rel: 0, loop: 1, iv_load_policy: 3,
    });
    f.src = `${YOUTUBE}/embed/videoseries?${q}`;
    f.onload = () => this.post({ event: 'listening', id: 1 });
    this.frame = f;
    this.object = new CSS3DObject(f);
    f.style.pointerEvents = 'none'; // the mouse belongs to the game
    this.object.position.copy(this.at);
    this.object.rotation.y = Math.PI / 2;
    this.object.scale.set(SCREEN.w / PX_W, SCREEN.h / PX_H, 1);
    this.scene.add(this.object);
  }

  unload() {
    if (!this.frame) return;
    this.scene.remove(this.object);
    this.frame.remove();
    this.frame = this.object = null;
    this.css.domElement.style.display = 'none';
    this.reset();
  }

  post(message) { this.frame?.contentWindow?.postMessage(JSON.stringify(message), YOUTUBE); }
  tell(func, ...args) { this.post({ event: 'command', func, args }); }

  /** messages from the player */
  hear(e) {
    if (!this.frame || e.origin !== YOUTUBE || e.source !== this.frame.contentWindow) return;
    let m;
    try { m = JSON.parse(e.data); } catch { return; }
    if (m?.event === 'onReady' || m?.event === 'initialDelivery') this.ready = true;
    if (m?.event === 'onError' && ++this.errors <= MAX_ERRORS) this.tell('nextVideo'); // not available here: on to the next one
    if (m?.info?.playerState === 1) this.errors = 0;
  }

  /** is there something to see on the screen? */
  get showing() { return this.ready && this.errors <= MAX_ERRORS; }

  /** every frame; running = the game isn't paused, volume = 0..1 */
  update(pos, camera, running, volume) {
    const far = Math.hypot(pos.x - this.at.x, pos.y - this.at.y, pos.z - this.at.z);
    if (!this.frame && far < LOAD && navigator.onLine) this.load();
    else if (this.frame && far > UNLOAD) this.unload();
    if (!this.frame) return;
    const visible = this.showing && inCinema(pos);
    this.css.domElement.style.display = '';
    this.css.domElement.style.visibility = visible ? 'visible' : 'hidden'; // hidden, it can still load
    if (visible || !this.frame.isConnected) this.css.render(this.scene, camera);
    if (!this.ready) return;
    const play = visible && running;
    if (play !== this.playing) { this.playing = play; this.tell(play ? 'playVideo' : 'pauseVideo'); }
    if (volume !== this.volume) { this.volume = volume; this.tell('setVolume', Math.round(volume * 100)); }
  }

  /** is the player in the cinema, looking at the screen? */
  watching(pos, eye, dir) {
    if (!this.showing || !inCinema(pos) || dir.x >= -0.01) return false;
    const t = (this.at.x - eye.x) / dir.x;
    return Math.abs(eye.y + dir.y * t - this.at.y) < SCREEN.h / 2 && Math.abs(eye.z + dir.z * t - this.at.z) < SCREEN.w / 2;
  }

  next() { this.tell('nextVideo'); }

  dispose() {
    window.removeEventListener('message', this.onMessage);
    this.unload();
    this.css.domElement.remove();
  }
}
