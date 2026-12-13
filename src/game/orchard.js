// 🍎 The apples on the trees in the palace's garden (the trees themselves are blocks, see palace.js). A picked apple
// grows back after a while; one whose leaves are gone is gone too.
import * as THREE from 'three';
import { AIR } from './blocks.js';
import { EYE } from './player.js';
import { boxes } from './carriage.js';

const REACH = 4.5, SIZE = 0.2;     // how far the player can pick; half the width of the part that can be clicked
const REGROW = 60;                 // seconds
const VISIBLE = 90;
const MOST = 1000;                 // apples at most

export class Orchard {
  constructor(scene, world) {
    this.world = world;
    this.time = 0;
    this.check = 0;
    this.mat = new THREE.MeshBasicMaterial({ vertexColors: true });
    const shape = boxes([[-0.13, 0.13, -0.13, 0.09, -0.13, 0.13, 0xd92b2b], [-0.09, 0.09, -0.17, 0.12, -0.09, 0.09, 0xb81f24], [-0.02, 0.02, 0.12, 0.22, -0.02, 0.02, 0x5a3a1c], [0.02, 0.1, 0.13, 0.17, -0.03, 0.03, 0x4fae3a]]);
    this.apples = [];              // filled in by reset(), when there is a world
    this.mesh = new THREE.InstancedMesh(shape, this.mat, MOST);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.matrix = new THREE.Matrix4();
    this.middle = new THREE.Vector3();
    scene.add(this.mesh);
  }

  show(k, there) {
    const a = this.apples[k];
    a.there = there;
    this.matrix.makeScale(there ? 1 : 0, there ? 1 : 0, there ? 1 : 0).setPosition(a.x, a.y, a.z);
    this.mesh.setMatrixAt(k, this.matrix);
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  update(dt, pos, light) {
    this.time += dt;
    this.mesh.visible = this.middle.distanceTo(pos) < VISIBLE;
    if (!this.mesh.visible) return;
    this.mat.color.setScalar(light);
    this.check -= dt;
    if (this.check > 0) return;
    this.check = 0.25;
    this.apples.forEach((a, k) => {
      const there = this.time >= a.back && this.world.get(Math.floor(a.x), Math.floor(a.y) + 1, Math.floor(a.z)) !== AIR;
      if (there !== a.there) this.show(k, there);
    });
  }

  /** the number of the apple the player looks at, or -1; dir = where they look, limit = how far until a block is in the way */
  at(pos, dir, limit = REACH) {
    if (!this.mesh.visible) return -1;
    let best = -1, near = Math.min(REACH, limit);
    this.apples.forEach((a, k) => {
      if (!a.there) return;
      const x = a.x - pos.x, y = a.y - pos.y - EYE, z = a.z - pos.z, along = x * dir.x + y * dir.y + z * dir.z;
      if (along <= 0 || along >= near) return;
      if (Math.hypot(x - dir.x * along, y - dir.y * along, z - dir.z * along) < SIZE) { near = along; best = k; }
    });
    return best;
  }

  pick(k) { this.apples[k].back = this.time + REGROW; this.show(k, false); }

  /** another world, or a new game: every apple is there */
  reset() {
    this.apples = this.world.apples.slice(0, MOST).map((p) => ({ ...p, back: 0, there: true })); // back = when it has grown again
    this.mesh.count = this.apples.length;
    this.middle.set(0, 0, 0);
    for (const a of this.apples) this.middle.add(a);
    this.middle.divideScalar(this.apples.length || 1);
    this.apples.forEach((a, k) => this.show(k, true));
    this.check = 0;
  }
}
