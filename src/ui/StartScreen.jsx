import { useEffect, useState } from 'react';
import { Controls } from './Controls.jsx';
import { MonsterPick } from './MonsterPick.jsx';
import { REGIONS } from '../game/world.js';
import { readSave } from '../game/save.js';

function savedWhen(t) {
  if (!t) return '';
  try { return ` · saved ${new Date(t).toLocaleString()}`; } catch { return ''; }
}

export function StartScreen({ onPlay, onContinue }) {
  const [seed, setSeed] = useState('');
  const [mode, setMode] = useState('original'); // the original game is the default
  const [region, setRegion] = useState(null); // the map picked to start on; null = where the save left off
  const [save, setSave] = useState(null);

  useEffect(() => {
    let alive = true;
    setSave(null);
    readSave(mode).then((s) => { if (alive) setSave(s); });
    return () => { alive = false; };
  }, [mode]);
  const play = () => onPlay(seed.trim(), mode, picked ?? undefined);

  // without a save there is nowhere to go back to: the first map is the default
  const picked = region ?? (save ? null : REGIONS[0].kind);
  const pickedName = REGIONS.find((r) => r.kind === picked)?.name;

  return (
    <div className="screen start">
      <div className="start-hills" aria-hidden />
      <div className="panel start-panel">
        <h1 className="logo">OFFICECRAFT</h1>
        <p className="tagline">{mode === 'duplo' ? 'click · stack · outrun the dinosaurs' : 'dig · build · survive the night'}</p>
        <MonsterPick dino={mode === 'duplo'} />
        <div className="mode-pick" role="radiogroup" aria-label="World">
          {[['original', 'Original game'], ['duplo', 'Duplo world']].map(([m, label]) => (
            <button
              key={m}
              role="radio"
              aria-checked={mode === m}
              className={`btn small${mode === m ? '' : ' secondary'}`}
              onClick={() => setMode(m)}
            >
              {label}
            </button>
          ))}
        </div>
        {mode === 'duplo' && <p className="continue-seed">Everything you build with is a Duplo brick. Dinosaurs roam between two Duplo towers.</p>}
        <div className="seed">
          <span>Start in</span>
          <div className="mode-pick map-pick" role="radiogroup" aria-label="Start in">
            {save && (
              <button
                role="radio"
                aria-checked={picked === null}
                className={`btn small map-resume${picked === null ? '' : ' secondary'}`}
                onClick={() => setRegion(null)}
              >
                Where I left off
              </button>
            )}
            {REGIONS.map((r) => (
              <button
                key={r.kind}
                role="radio"
                aria-checked={picked === r.kind}
                className={`btn small${picked === r.kind ? '' : ' secondary'}`}
                onClick={() => setRegion(r.kind)}
              >
                {r.name}
              </button>
            ))}
          </div>
        </div>
        {save && (
          <>
            <button className="btn" onClick={() => onContinue(save, picked)} autoFocus>
              {pickedName ? `Continue in ${pickedName}` : 'Continue'}
            </button>
            <p className="continue-seed">
              {save.edits.length} block changes{savedWhen(save.savedAt)}
            </p>
          </>
        )}
        <label className="seed">
          <span>World seed (optional)</span>
          <input
            value={seed}
            onChange={(e) => setSeed(e.target.value)}
            placeholder="random"
            onKeyDown={(e) => e.key === 'Enter' && play()}
          />
        </label>
        <button className={`btn${save ? ' secondary' : ''}`} onClick={play} autoFocus={!save}>
          {save ? 'New world (replaces your save)' : 'Play'}
        </button>
        <Controls />
        <p className="credits">Built by Leevi · improved by borre</p>
      </div>
    </div>
  );
}
