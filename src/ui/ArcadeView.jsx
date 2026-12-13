import { useEffect, useRef, useState } from 'react';

// An arcade machine being played: the real game, in a frame on top of this one (which is paused meanwhile)
export function ArcadeView({ game, play }) {
  const frame = useRef(null);
  const box = useRef(null);
  const [scale, setScale] = useState(1); // a game that needs more room than there is gets it, and is shown smaller
  useEffect(() => { frame.current?.focus(); }, []);
  useEffect(() => {
    if (!play.min) return undefined;
    const fit = new ResizeObserver(([{ contentRect: r }]) => setScale(Math.min(1, r.width / play.min[0], r.height / play.min[1]) || 1));
    fit.observe(box.current);
    return () => fit.disconnect();
  }, [play]);
  return (
    <div className="screen arcade">
      <div className="arcade-cabinet" style={{ '--accent-game': play.accent }}>
        <div className="arcade-marquee">
          <h2>{play.title}</h2>
          <button className="btn small" onClick={() => game.current.closeArcade(true)}>Back to the palace</button>
        </div>
        <div ref={box} className="arcade-screen">
          <iframe
            ref={frame}
            style={{ width: `${100 / scale}%`, height: `${100 / scale}%`, transform: `scale(${scale})` }}
            title={play.title}
            src={play.url}
            sandbox="allow-scripts allow-same-origin allow-pointer-lock"
            allow="autoplay; fullscreen; gamepad"
            referrerPolicy="no-referrer"
            onLoad={() => frame.current?.focus()}
          />
        </div>
      </div>
    </div>
  );
}
