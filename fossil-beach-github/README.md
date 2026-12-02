# Fossil Beach

A Three.js / WebGL fossil-collecting game with a hand-painted coastal landscape.

## Run locally

Requires Node.js. No package installation is needed; Three.js and all game assets are included.

```sh
npm start
```

Open the local URL printed in the terminal. On macOS, double-click `Start.command` to start the game and open the browser. Keep the terminal running while playing.

## Controls

- Drag to orbit, scroll to zoom, WASD to move.
- Activate the shovel and click a fossil to excavate.
- Excavated specimens are revealed and then added to the collection.
- Click a collection item to inspect it; double-click for its deletion option.

## Features

Curved cliffs, two upward-facing fossil pits, tidal shoreline, day/night cycle, ivory burial pebbles and procedurally generated fossils. Each eligible tidal spawn has a **0.5%** chance of being an ichthyosaur. Its excavation takes **9 seconds**. Spawn caps and placement checks still apply. Collection progress is not saved between sessions.

## Project files

- `main.js`: world, controls, tides and UI.
- `fossils.js`: fossil geometry, generation and excavation.
- `assets/fossil-bay.glb`: runtime landscape.
- `Fossil Bay - Painted.blend`: editable painted landscape.
- `vendor/`: bundled Three.js and its license.

## Rights

The game source is prepared for public sharing. A project-wide open-source license has not yet been selected. The original paintings and artistic assets remain the creator's work; publishing this repository alone does not grant unrestricted reuse. Third-party Three.js files retain their license in `vendor/LICENSE.txt`.
