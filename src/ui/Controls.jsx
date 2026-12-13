const ROWS = [
  ['WASD', 'Move'],
  ['Mouse', 'Look around'],
  ['Space', 'Jump / swim'],
  ['Shift', 'Sprint'],
  ['Space ×3', 'Start flying (land to stop)'],
  ['Space / Shift', 'Flying: up / down'],
  ['Left click', 'Mine (pickaxe, axe, shovel) / attack (sword)'],
  ['Right click', 'Place block · open chest/door · sleep in bed · eat · wear armor · play arcade games · next video in the cinema'],
  ['W / Space', 'Climb a ladder (Shift: hold on)'],
  ['1–9 / Wheel', 'Select hotbar slot'],
  ['E', 'Inventory'],
  ['M', 'Map of all four maps'],
  ['T (hold)', 'Fast-forward time'],
  ['H', "The black train's horn, in its cab"],
  ['Esc', 'Pause'],
];

export function Controls() {
  return (
    <div className="controls">
      {ROWS.map(([k, v]) => (
        <div key={k} className="ctl">
          <kbd>{k}</kbd>
          <span>{v}</span>
        </div>
      ))}
    </div>
  );
}
