import { useEffect, useState } from 'react';
import { Controls } from './Controls.jsx';
import { MonsterIcon } from './MonsterIcon.jsx';
import { useStore, setMonsters } from '../store.js';
import { REGIONS } from '../game/world.js';
import { readSave } from '../game/save.js';

function savedWhen(t) {
  if (!t) return '';
  try { return ` · saved ${new Date(t).toLocaleString()}`; } catch { return ''; }
}

export function StartScreen({ onPlay, onContinue }) {
  const monsters = useStore((s) => s.monsters);
  const [seed, setSeed] = useState('');
  const [mode, setMode] = useState('original'); // the original game is the default
  const [region, setRegion] = useState(REGIONS[0].kind); // the map a new game starts on
  const [save, setSave] = useState(null);

  useEffect(() => {
    let alive = true;
    setSave(null);
    readSave(mode).then((s) => { if (alive) setSave(s); });
    return () => { alive = false; };
  }, [mode]);
  const play = () => onPlay(seed.trim(), mode, region);

  return (
    <div className="screen start">
      <div className="start-hills" aria-hidden />
      <div className="panel start-panel">
        <h1 className="logo">OFFICECRAFT</h1>
        <p className="tagline">{mode === 'duplo' ? 'click · stack · outrun the dinosaurs' : 'dig · build · survive the night'}</p>
        <div className="mode-pick" role="radiogroup" aria-label="Monsters">
          {[[true, 'With monsters'], [false, 'Without monsters']].map(([on, label]) => (
            <button
              key={label}
              role="radio"
              aria-checked={monsters === on}
              aria-label={label}
              title={label}
              className={`btn small${monsters === on ? '' : ' secondary'}`}
              onClick={() => setMonsters(on)}
            >
              <MonsterIcon dino={mode === 'duplo'} off={!on} />
            </button>
          ))}
        </div>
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
        {save && (
          <>
            <button className="btn" onClick={() => onContinue(save)} autoFocus>
              Continue
            </button>
            <p className="continue-seed">
              {save.edits.length} block changes{savedWhen(save.savedAt)}
            </p>
          </>
        )}
        <div className="seed">
          <span>{save ? 'New world starts in' : 'Start in'}</span>
          <div className="mode-pick map-pick" role="radiogroup" aria-label="Start in">
            {REGIONS.map((r) => (
              <button
                key={r.kind}
                role="radio"
                aria-checked={region === r.kind}
                className={`btn small${region === r.kind ? '' : ' secondary'}`}
                onClick={() => setRegion(r.kind)}
              >
                {r.name}
              </button>
            ))}
          </div>
        </div>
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
