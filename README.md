# OfficeCraft

A block-building survival game in the browser: dig, build and survive the night.

**Play:** https://juha-rajamaki.github.io/officecraft/

## Features

- Four connected maps: Green Hills, Flatlands, Archipelago and Desert, joined by bridges across the sea
- Choose which of the four maps to start on, and travel between them from the pause menu
- Press **M** for a map of all four, showing where you are and your respawn point
- A big mountain on the east side of the Flatlands
- A metro around the edges of the Flatlands, through a tunnel in the mountain. Two orange trains run clockwise and stop at all four stations. The black express is twice as fast, runs the other way, and stops inside the mountain and at Frankie's Palace. You can walk about on board while they move, and displays on the platforms show when the next trains come
- Frankie's Palace, floating in the sky above the Flatlands: a cinema with a film, three playrooms (ball pit and trampolines, arcade, maze), a pool with palm trees and terraces with a view over the whole world. The chests at the buffet, the cinema and the juice bar are full of food. The black train is the only way in
- Caves, ores, villages and ruined towers
- Day/night cycle, Mosslings by day and the Gloom at night
- Sound effects and ambience, all synthesised in the browser
- Block hardness: dirt is quick, stone and ore take longer
- Tools: pickaxe for stone and ore, axe for wood, shovel for dirt and sand, in stone, iron and diamond tiers
- Ores: coal, iron, and deep underground gold and diamond (these need an iron pickaxe)
- Crafting: torches, lamps, chests, doors, ladders, beds, tools, armor and golden apples
- Hunger: eat apples (they drop from leaves) to keep healing; an empty stomach starts to hurt
- Beds set your respawn point and let you sleep through the night; armor blocks part of the damage
- Saving: the world autosaves in your browser (IndexedDB); continue it or start a new one from the menu

## Credits

Built by **Leevi**, improved by **borre**.

## Development

```sh
npm install
npm run dev     # local dev server on http://localhost:5180
npm run build   # builds into docs/ (served by GitHub Pages)
```
