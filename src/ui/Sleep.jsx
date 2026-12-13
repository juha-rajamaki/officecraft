import { useStore } from '../store.js';

// A night in bed: the eyes close, the moon crosses the sky, the sun comes up. The times match SLEEP in Game.js
export function Sleep() {
  const asleep = useStore((s) => s.sleeping);
  if (!asleep) return null;
  return (
    <div className="sleep">
      <div className="sleep-sky">
        {Array.from({ length: 40 }, (_, k) => (
          <i key={k} className="sleep-star" style={{ left: `${(k * 61.8) % 100}%`, top: `${(k * 37.7) % 62}%`, animationDelay: `${(k % 7) * -0.3}s` }} />
        ))}
        <div className="sleep-moon" />
        <div className="sleep-sun" />
        <div className="sleep-room">
          {[0, 1, 2].map((k) => <b key={k} className="sleep-z" style={{ animationDelay: `${0.8 + k * 0.6}s`, fontSize: 28 + k * 12 }}>Z</b>)}
          <svg viewBox="0 0 40 20" shapeRendering="crispEdges">
            <rect x="0" y="4" width="2" height="16" fill="#e8b93c" /><rect x="37" y="9" width="2" height="11" fill="#e8b93c" />
            <rect x="2" y="14" width="35" height="4" fill="#8a5a2b" />
            <rect x="3" y="10" width="10" height="4" fill="#ffffff" />
            <rect x="5" y="5" width="7" height="6" fill="#f4c9a0" /><rect x="5" y="4" width="7" height="2" fill="#8a5a2b" /><rect x="4" y="5" width="1" height="4" fill="#8a5a2b" />
            <rect x="6.5" y="8.2" width="1.7" height=".4" fill="#3a2416" /><rect x="9.3" y="8.2" width="1.7" height=".4" fill="#3a2416" /><rect x="8.2" y="9.8" width="1" height=".7" fill="#c0605a" />
            <g className="sleep-blanket"><rect x="12" y="8" width="25" height="6" fill="#2f6fe0" /><rect x="12" y="8" width="3" height="6" fill="#ffffff" /><rect x="19" y="8" width="2" height="6" fill="#ffd23a" /><rect x="27" y="8" width="2" height="6" fill="#ffd23a" /></g>
          </svg>
        </div>
      </div>
      <div className="sleep-lid top" />
      <div className="sleep-lid bottom" />
    </div>
  );
}
