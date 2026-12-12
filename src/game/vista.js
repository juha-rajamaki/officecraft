// 🏔️ The view from high up: the whole world as one coarse mesh, beyond the chunks around the player.
// Near the ground the fog hides it; the higher you are, the further you see.
import * as THREE from 'three';
import { W, D, H, WATER_LEVEL } from './world.js';
import { AIR, WATER } from './blocks.js';
import { blockColors } from './textures.js';

const CELL = 4, NX = W / CELL, NZ = D / CELL;
const LOW = 52, HIGH = 70;         // eye heights between which the view opens up
const FAR = 620;

/** 0 = the normal fog, 1 = the full view */
export const viewAt = (y) => { const t = Math.max(0, Math.min(1, (y - LOW) / (HIGH - LOW))); return t * t * (3 - 2 * t); };
export const VIEW_FAR = FAR;

export class Vista {
  constructor(scene, shared, hole) {
    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NX * NZ * 3), 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(NX * NZ * 3), 3));
    const index = new Uint32Array((NX - 1) * (NZ - 1) * 6);
    let n = 0;
    for (let z = 0; z < NZ - 1; z++) for (let x = 0; x < NX - 1; x++) {
      const a = z * NX + x;
      index.set([a, a + NX, a + 1, a + 1, a + NX, a + NX + 1], n);
      n += 6;
    }
    this.geometry.setIndex(new THREE.BufferAttribute(index, 1));
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uCamPos: shared.uCamPos, uFogColor: shared.uFogColor, uFogNear: shared.uFogNear, uFogFar: shared.uFogFar,
        uSunColor: shared.uSunColor, uAmbient: shared.uAmbient, uHole: { value: hole },
      },
      vertexShader: /* glsl */ `
        attribute vec3 color;
        varying vec3 vCol; varying vec3 vWorld;
        void main() { vCol = color; vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uCamPos, uFogColor, uSunColor, uAmbient;
        uniform float uFogNear, uFogFar, uHole;
        varying vec3 vCol; varying vec3 vWorld;
        void main() {
          if (distance(vWorld.xz, uCamPos.xz) < uHole) discard; // real chunks are drawn here
          vec3 col = vCol * (uAmbient + uSunColor * 0.6);
          col = mix(col, uFogColor, smoothstep(uFogNear, uFogFar, distance(vWorld, uCamPos)));
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  /** take the shape and colours of a freshly generated world */
  build(world) {
    const p = this.geometry.attributes.position, c = this.geometry.attributes.color;
    const colours = blockColors(), col = new THREE.Color(), heights = new Float32Array(NX * NZ);
    for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) {
      const i = z * NX + x, wx = x * CELL, wz = z * CELL, at = wz * W + wx;
      let y = world.tops[at];
      if (y > world.heights[at] + 12) y = world.heights[at]; // what floats or towers above the land would become a spike
      let b = world.data[at * H + y];
      while (b === AIR && y > 0) b = world.data[at * H + --y];
      if (y < WATER_LEVEL && b !== WATER) y = WATER_LEVEL;
      heights[i] = y + (b === WATER ? 0.6 : 0.7);
      p.setXYZ(i, wx + 0.5, heights[i], wz + 0.5);
      const [r, g, bl] = colours[b] ?? [128, 128, 128];
      col.setRGB(r / 255, g / 255, bl / 255, THREE.SRGBColorSpace);
      c.setXYZ(i, col.r, col.g, col.b);
    }
    // slopes facing away from the morning sun are darker, so hills show up
    for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) {
      const i = z * NX + x, dx = heights[i] - heights[Math.max(0, x - 1) + z * NX], dz = heights[i] - heights[x + Math.max(0, z - 1) * NX];
      const k = Math.max(0.55, Math.min(1.2, 1 - dx * 0.05 - dz * 0.03));
      c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
    }
    p.needsUpdate = c.needsUpdate = true;
  }
}
