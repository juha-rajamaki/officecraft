// Pixel-art monster for the start menu: the Gloom (or a dinosaur in the Duplo world),
// crossed out when monsters are off.
const GLOOM = {
  colors: { b: '#1a1426', l: '#0f0b18', e: '#c77dff', w: '#f0dcff', p: '#14001f' },
  rows: [
    '................',
    '....bbbbbbbb....',
    '...bbbbbbbbbb...',
    '...bbeeeeeebb...',
    '...beewppeeeb...',
    '...beeppppeeb...',
    '...beeppppeeb...',
    '...bbeeeeeebb...',
    '...bbbbbbbbbb...',
    '.lllbbbbbbbblll.',
    '.ll.bbbbbbbb.ll.',
    '.ll.bbbbbbbb.ll.',
    '.ll.bbbbbbbb.ll.',
    '....lll..lll....',
    '....lll..lll....',
    '................',
  ],
};
const DINO = {
  colors: { g: '#5f9a3c', s: '#2c4a1c', y: '#a9c271', e: '#ffd23a', p: '#111111', t: '#f4f1e4' },
  rows: [
    '................',
    '.......sggsggs..',
    '.......ggggggggg',
    '.......ggepggggg',
    '.......ggggggggg',
    '.......gggtttttt',
    '.......ggg......',
    's.....sgggyyyy..',
    'g....sgggg......',
    'gg..sggggggg....',
    'ggggggggyy.g....',
    '.gggggggyy......',
    '..ggggggyy......',
    '....ggg.gg......',
    '....gg..gg......',
    '....sss.sss.....',
  ],
};

export function MonsterIcon({ dino, off }) {
  const { colors, rows } = dino ? DINO : GLOOM;
  return (
    <svg className="monster-icon" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
      <g opacity={off ? 0.55 : 1}>
        {rows.flatMap((row, y) => [...row].map((c, x) => (
          colors[c] && <rect key={`${x},${y}`} x={x} y={y} width="1" height="1" fill={colors[c]} />
        )))}
      </g>
      {off && Array.from({ length: 14 }, (_, i) => (
        <g key={i} fill="#ff3344">
          <rect x={i + 0.5} y={i + 1} width="2" height="1" />
          <rect x={13.5 - i} y={i + 1} width="2" height="1" />
        </g>
      ))}
    </svg>
  );
}
