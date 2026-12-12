import { useStore, setMonsters } from '../store.js';
import { MonsterIcon } from './MonsterIcon.jsx';

/** two picture buttons: play with or without monsters (start menu and pause menu) */
export function MonsterPick({ dino }) {
  const monsters = useStore((s) => s.monsters);
  return (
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
          <MonsterIcon dino={dino} off={!on} />
        </button>
      ))}
    </div>
  );
}
