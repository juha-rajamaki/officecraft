// 🕹️ The arcade in Frankie's Palace: every machine is a real game from naqugames.com, played inside this one.
// (OfficeCraft itself is left out: that is the game you're already in.)
// The machines' screens show each game's own graphics: public/arcade/<slug>.jpg holds FRAMES pictures, one below
// the other.
export const FRAMES = 6;

const HOST = 'https://juha-rajamaki.github.io/';
// v, j = the machine's two blocks in palace coordinates (j and j + 1); side = which way its screen faces;
// min = [width, height] the game needs, if it doesn't adapt to small windows by itself
const LEFT = { v: -13, side: 1 }, RIGHT = { v: 1, side: -1 };
export const GAMES = [
  { slug: 'space-survival-shooter', title: 'Space Survival Shooter', url: `${HOST}SpaceSurvivalShooter/`, accent: '#7c3aed', ...LEFT, j: 14 },
  { slug: 'space-invaders', title: 'Space Invaders', url: `${HOST}spaceinvaders/`, min: [840, 700], accent: '#059669', ...LEFT, j: 19 },
  { slug: 'naqu-fight', title: 'Naqu Fight', url: `${HOST}naqufight/`, accent: '#ea580c', ...LEFT, j: 24 },
  { slug: 'jeep-game', title: "Frankie's Jeep Game", url: `${HOST}jeepgame/`, accent: '#4d7c0f', ...LEFT, j: 29 },
  { slug: 'dino-game', title: 'DinoMemory', url: `${HOST}dino-game/`, accent: '#0f766e', ...RIGHT, j: 16 },
  { slug: 'platform-hopper', title: 'Platform Hopper', url: `${HOST}jumpgame/`, accent: '#0369a1', ...RIGHT, j: 22 },
  { slug: 'superjerry', title: 'SuperJerry', url: `${HOST}superjerry/`, accent: '#b45309', ...RIGHT, j: 28 },
];
