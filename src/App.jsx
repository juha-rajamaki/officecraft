import { useEffect, useRef } from 'react';
import { Game } from './game/Game.js';
import { useStore, store } from './store.js';
import { StartScreen } from './ui/StartScreen.jsx';
import { LoadingScreen } from './ui/LoadingScreen.jsx';
import { Hud } from './ui/Hud.jsx';

export default function App() {
  const mount = useRef(null);
  const game = useRef(null);
  const screen = useStore((s) => s.screen);

  useEffect(() => {
    const g = new Game(mount.current);
    game.current = g;
    if (import.meta.env.DEV) window.__game = g; // handy for debugging in the console
    // a dev hot reload swaps in a fresh, empty game: go back to the menu instead of playing in a void
    if (store.get().screen !== 'menu') store.set({ screen: 'menu', locked: false, mapOpen: false, inventoryOpen: false, dead: false, arcade: null, sleeping: false });
    return () => g.dispose();
  }, []);

  return (
    <>
      <div ref={mount} className="game-root" />
      {screen === 'menu' && (
        <StartScreen
          onPlay={(seedText, mode, region) => game.current.start({ seedText, mode, region })}
          onContinue={(save, region) => game.current.start({ save, region })}
        />
      )}
      {screen === 'loading' && <LoadingScreen />}
      {screen === 'game' && <Hud game={game} />}
    </>
  );
}
