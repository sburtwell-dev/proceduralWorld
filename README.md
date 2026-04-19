# Procedural Exploration Game – Proof of Concept

A 2D grid-based faux-isometric exploration game with procedural map generation, building entry, and infinite world expansion.

## Quick Start

```bash
npm install
npm run dev
```

Opens at http://localhost:8080

## Controls

| Key | Action |
|-----|--------|
| Arrow Keys / WASD | Move player |
| E | Enter/exit buildings (stand near door) |
| F1 | Toggle debug overlay |
| F2 | Toggle collision overlay |
| F3 | Toggle building ID labels |
| F4 | Toggle frontier exit count |
| F5 | Save game (localStorage) |
| F9 | Load game (localStorage) |

## Architecture

```
src/
├── main.ts              # Entry point
├── game.ts              # Game loop, input, rendering orchestration
├── types.ts             # All type definitions, enums, constants
├── tiles.ts             # Tile registry (semantic tile definitions)
├── renderer.ts          # Placeholder tile drawing (Canvas 2D)
├── rng.ts               # Seeded PRNG (mulberry32)
├── sectionGenerator.ts  # Overworld + interior procedural generation
├── worldGraph.ts        # World connectivity, frontier tracking
├── pathfinding.ts       # BFS walkability checks, path carving
├── collision.ts         # Tile collision queries
├── persistence.ts       # Save/load to localStorage / JSON
└── index.html           # HTML shell
```

## Key Systems

### Tile Semantics
Every tile has rich metadata: `walkable`, `blocksMovement`, `blocksSight`, `passBehindVisual`, `renderLayer`, `isExit`, `isDoor`, etc. The engine reasons from tile data, not pixel art.

### Procedural Generation
- Sections are 32×32 tile grids at world coordinates
- Generation is deterministic from a master seed
- Exits, paths, buildings, and trees are placed with structural rules
- All exits within a section are guaranteed path-connected

### Infinite Expansion
The world graph enforces that every connected explored region retains at least one unresolved frontier exit. Loop closures are detected and additional exits are injected if needed.

### Building Interiors
Buildings have doors that transition to generated interior sections with walls, floor, optional furniture, and a matching exit door back to the overworld.

### 2.5D Layering
- Ground layer → footprint/object layer → actor layer → upper/canopy layer
- Trees have trunk collision but canopy is drawn above the player (pass-behind)
- Buildings are fully solid with no pass-behind
- Y-sorted draw ordering for player occlusion

### Persistence
World state serializes to JSON (localStorage). Revisiting sections returns exact same layout.

## Build Commands

```bash
npm run dev     # Dev server with hot reload
npm run build   # Production build to dist/
npm start       # Alias for dev server
```
