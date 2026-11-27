import { useEffect, useRef, useState } from 'react';
import { regionAt } from '../game/world.js';
import { store } from '../store.js';

const SIZE = 96;        // blocks shown across the minimap
const REPAINT_MS = 1000; // repaint at least this often so placed/broken blocks show up

// Small always-on map in the bottom-left corner, centred on the player
export function Minimap({ game }) {
  const canvas = useRef(null);
  const arrow = useRef(null);
  const [region, setRegion] = useState(null);

  useEffect(() => {
    let raf, last = null, lastTime = 0;
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      const g = game.current;
      if (!g?.player || !canvas.current) return;
      const { pos, yaw } = g.player;
      if (!Number.isFinite(pos.x) || !Number.isFinite(pos.z)) return;
      // nothing changes while paused or in a menu, so don't repaint then (but always paint once)
      if (last && !store.get().locked) return;
      const px = Math.floor(pos.x), pz = Math.floor(pos.z);
      if (!last || last.x !== px || last.z !== pz || now - lastTime > REPAINT_MS) {
        last = g.drawMinimap(canvas.current, SIZE);
        lastTime = now;
        setRegion(regionAt(px, pz)?.name ?? null);
      }
      if (arrow.current) arrow.current.style.transform = `translate(-50%, -50%) rotate(${-yaw}rad)`;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [game]);

  return (
    <div className="minimap">
      <div className="minimap-view">
        <canvas ref={canvas} className="minimap-canvas" />
        <div ref={arrow} className="map-player minimap-player" />
      </div>
      {region && <div className="minimap-label">{region}</div>}
    </div>
  );
}
