// Tiny shared store: the game engine writes, React reads.
import { useSyncExternalStore } from 'react';

function createStore(initial) {
  let state = initial;
  const subs = new Set();
  return {
    get: () => state,
    set(patch) {
      state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
      subs.forEach((f) => f());
    },
    subscribe(f) {
      subs.add(f);
      return () => subs.delete(f);
    },
  };
}

export const store = createStore({
  screen: 'menu',        // 'menu' | 'loading' | 'game'
  mode: 'original',      // 'original' | 'duplo' (Duplo bricks + dinosaurs)
  progress: 0,
  status: '',
  slots: Array(36).fill(null), // 0-8 hotbar, 9-35 backpack
  selected: 0,
  cursor: null,          // stack held by the mouse in the inventory
  inventoryOpen: false,
  mapOpen: false,        // the M map
  locked: false,         // pointer lock active
  toast: null,           // { text, id }
  debug: null,
  underwater: false,
  flying: false,
  metro: null,           // { riding, name, ... } on board or on a platform (see Metro.info), else null
  health: 20,            // half-hearts (20 = 10 hearts)
  hunger: 20,            // half-drumsticks (20 = full)
  armor: null,           // worn armor stack ({ id, count: 1 }) or null
  chest: null,           // the open chest: { key: voxel index, slots: [27] } or null
  sleeping: false,       // a night in bed is being shown
  hint: null,            // what the thing in front of the player does (text), or null
  arcade: null,          // the arcade machine being played (one of GAMES in game/arcade.js) or null
  hurtId: 0,             // increments on every hit (drives the red flash)
  hurtWhy: null,         // { text, id } why the last hearts were lost
  foodWhy: null,         // { text, id } why the last food was used up
  dead: false,
  postfx: loadFlag('officecraft.postfx', true), // bloom + colour grading
  volume: loadVolume(),  // 0 – 1, master sound volume
  monsters: loadFlag('officecraft.monsters', true), // false = peaceful: no Glooms spawn
});

function loadVolume() {
  try {
    const raw = localStorage.getItem('officecraft.volume');
    const v = raw === null ? NaN : parseFloat(raw);
    return v >= 0 && v <= 1 ? v : 0.7;
  } catch {
    return 0.7;
  }
}

export function setVolume(v) {
  v = Math.min(1, Math.max(0, +v || 0));
  store.set({ volume: v });
  try { localStorage.setItem('officecraft.volume', String(v)); } catch { /* ignore */ }
}

function loadFlag(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : v === '1';
  } catch {
    return fallback;
  }
}

export function setPostfx(on) {
  store.set({ postfx: on });
  try { localStorage.setItem('officecraft.postfx', on ? '1' : '0'); } catch { /* ignore */ }
}

export function setMonsters(on) {
  store.set({ monsters: on });
  try { localStorage.setItem('officecraft.monsters', on ? '1' : '0'); } catch { /* ignore */ }
}

export function useStore(selector) {
  return useSyncExternalStore(store.subscribe, () => selector(store.get()));
}

let toastId = 0;
export function toast(text) {
  store.set({ toast: { text, id: ++toastId } });
}
