// ─── Section Generator ────────────────────────────────────────────────────────
// Procedural generation of overworld sections with exits, buildings, trees, paths.

import {
  Section, SectionType, TileInstance, ExitDef, BuildingDef, Direction,
  DEFAULT_SECTION_WIDTH, DEFAULT_SECTION_HEIGHT,
  sectionId, interiorSectionId, oppositeDirection,
} from './types';
import { SeededRNG, sectionSeed } from './rng';
import { WorldGraph } from './worldGraph';
import { hasWalkablePath, carvePath } from './pathfinding';
import { getTileDef } from './tiles';

const ALL_DIRS: Direction[] = [Direction.North, Direction.South, Direction.East, Direction.West];

// ─── Overworld Section Generation ─────────────────────────────────────────────

export function generateOverworldSection(
  masterSeed: number,
  wx: number,
  wy: number,
  worldGraph: WorldGraph,
): Section {
  const seed = sectionSeed(masterSeed, wx, wy);
  const rng = new SeededRNG(seed);
  const w = DEFAULT_SECTION_WIDTH;
  const h = DEFAULT_SECTION_HEIGHT;
  const id = sectionId(wx, wy);

  // 1. Determine exits
  const requiredExits = worldGraph.getRequiredExits(wx, wy);
  const forbiddenExits = worldGraph.getForbiddenExits(wx, wy);
  const exits = determineExits(rng, requiredExits, forbiddenExits);

  // 2. Initialize tiles to grass
  const tiles: TileInstance[][] = [];
  const upperTiles: (TileInstance | null)[][] = [];
  for (let y = 0; y < h; y++) {
    tiles[y] = [];
    upperTiles[y] = [];
    for (let x = 0; x < w; x++) {
      tiles[y][x] = { defId: 'grass', x, y };
      upperTiles[y][x] = null;
    }
  }

  // 3. Place exit tiles on edges
  const exitDefs: ExitDef[] = [];
  for (const dir of exits) {
    const positions = placeExitTiles(tiles, w, h, dir, rng);
    exitDefs.push({ direction: dir, tilePositions: positions });
  }

  // 4. Connect all exits with walkable paths
  connectExitsWithPaths(tiles, w, h, exitDefs, rng);

  // 5. Place buildings (avoiding exits and paths)
  const buildings = placeBuildings(tiles, upperTiles, w, h, exitDefs, rng, id);

  // 6. Place trees in open grass areas
  placeTrees(tiles, upperTiles, w, h, rng);

  // 7. Verify all exits are reachable from each other
  verifyExitConnectivity(tiles, w, h, exitDefs, rng);

  const section: Section = {
    id,
    type: SectionType.Overworld,
    coord: { wx, wy },
    width: w,
    height: h,
    tiles,
    upperTiles,
    exits: exitDefs,
    buildings,
    seed,
  };

  // 8. Store in world graph
  worldGraph.setSection(section);

  // 9. Check infinite expansion invariant and fix if needed
  const forcedExits = worldGraph.ensureExpansionInvariant(section);
  for (const dir of forcedExits) {
    const positions = placeExitTiles(tiles, w, h, dir, rng);
    section.exits.push({ direction: dir, tilePositions: positions });
    // Connect new exit to existing path network
    const exitCenter = getExitCenter(dir, positions, w, h);
    const anyExitCenter = getExitCenter(exitDefs[0].direction, exitDefs[0].tilePositions, w, h);
    carvePath(tiles, w, h, exitCenter, anyExitCenter, 'path');
  }

  return section;
}

// ─── Exit Determination ──────────────────────────────────────────────────────

function determineExits(rng: SeededRNG, required: Direction[], forbidden: Direction[]): Direction[] {
  const exits = new Set<Direction>(required);

  // Always have at least 2 exits
  const available = ALL_DIRS.filter(d => !forbidden.includes(d) && !exits.has(d));
  rng.shuffle(available);

  while (exits.size < 2 && available.length > 0) {
    exits.add(available.pop()!);
  }

  // Chance of additional exits
  for (const dir of available) {
    if (rng.chance(0.35)) {
      exits.add(dir);
    }
  }

  return Array.from(exits);
}

// ─── Exit Tile Placement ─────────────────────────────────────────────────────

function placeExitTiles(
  tiles: TileInstance[][],
  w: number, h: number,
  dir: Direction,
  rng: SeededRNG,
): number[] {
  const exitWidth = 3; // 3 tiles wide
  const defId = `exit_${dir}`;
  let positions: number[] = [];

  switch (dir) {
    case Direction.North: {
      const start = rng.nextInt(4, w - exitWidth - 4);
      for (let i = 0; i < exitWidth; i++) {
        const x = start + i;
        tiles[0][x] = { defId, x, y: 0 };
        // Also make the tile below walkable path
        tiles[1][x] = { defId: 'path', x, y: 1 };
        positions.push(x);
      }
      break;
    }
    case Direction.South: {
      const start = rng.nextInt(4, w - exitWidth - 4);
      for (let i = 0; i < exitWidth; i++) {
        const x = start + i;
        tiles[h - 1][x] = { defId, x, y: h - 1 };
        tiles[h - 2][x] = { defId: 'path', x, y: h - 2 };
        positions.push(x);
      }
      break;
    }
    case Direction.East: {
      const start = rng.nextInt(4, h - exitWidth - 4);
      for (let i = 0; i < exitWidth; i++) {
        const y = start + i;
        tiles[y][w - 1] = { defId, x: w - 1, y };
        tiles[y][w - 2] = { defId: 'path', x: w - 2, y };
        positions.push(y);
      }
      break;
    }
    case Direction.West: {
      const start = rng.nextInt(4, h - exitWidth - 4);
      for (let i = 0; i < exitWidth; i++) {
        const y = start + i;
        tiles[y][0] = { defId, x: 0, y };
        tiles[y][1] = { defId: 'path', x: 1, y };
        positions.push(y);
      }
      break;
    }
  }

  return positions;
}

function getExitCenter(dir: Direction, positions: number[], w: number, h: number): { x: number; y: number } {
  const mid = positions[Math.floor(positions.length / 2)];
  switch (dir) {
    case Direction.North: return { x: mid, y: 1 };
    case Direction.South: return { x: mid, y: h - 2 };
    case Direction.East: return { x: w - 2, y: mid };
    case Direction.West: return { x: 1, y: mid };
  }
}

// ─── Path Connectivity ───────────────────────────────────────────────────────

function connectExitsWithPaths(
  tiles: TileInstance[][],
  w: number, h: number,
  exitDefs: ExitDef[],
  rng: SeededRNG,
): void {
  if (exitDefs.length <= 1) return;

  // Connect each exit to the next in sequence, forming a connected chain
  for (let i = 1; i < exitDefs.length; i++) {
    const from = getExitCenter(exitDefs[i - 1].direction, exitDefs[i - 1].tilePositions, w, h);
    const to = getExitCenter(exitDefs[i].direction, exitDefs[i].tilePositions, w, h);

    // Route through a mid-point to avoid straight boring paths
    const midX = rng.nextInt(Math.min(from.x, to.x) + 1, Math.max(from.x, to.x));
    const midY = rng.nextInt(Math.min(from.y, to.y) + 1, Math.max(from.y, to.y));
    const mid = { x: Math.max(2, Math.min(w - 3, midX)), y: Math.max(2, Math.min(h - 3, midY)) };

    carvePath(tiles, w, h, from, mid, 'path');
    carvePath(tiles, w, h, mid, to, 'path');
  }
}

// ─── Building Placement ──────────────────────────────────────────────────────

function placeBuildings(
  tiles: TileInstance[][],
  upperTiles: (TileInstance | null)[][],
  w: number, h: number,
  exitDefs: ExitDef[],
  rng: SeededRNG,
  sectionIdStr: string,
): BuildingDef[] {
  const buildings: BuildingDef[] = [];
  const numBuildings = rng.nextInt(0, 2);

  for (let b = 0; b < numBuildings; b++) {
    const bw = rng.nextInt(4, 7);  // building width
    const bh = rng.nextInt(4, 6);  // building height
    const buildingId = `bld_${b}`;

    // Try to find a valid placement (up to 20 attempts)
    let placed = false;
    for (let attempt = 0; attempt < 20; attempt++) {
      const bx = rng.nextInt(3, w - bw - 3);
      const by = rng.nextInt(3, h - bh - 3);

      // Check if area is clear (all grass)
      if (!isAreaClear(tiles, bx - 1, by - 1, bw + 2, bh + 2)) continue;

      // Check building doesn't block exits
      if (blocksExitPaths(bx, by, bw, bh, exitDefs, w, h)) continue;

      // Place building tiles
      const building = placeBuilding(tiles, bx, by, bw, bh, rng, buildingId, sectionIdStr);
      if (building) {
        buildings.push(building);
        placed = true;
        break;
      }
    }
  }

  return buildings;
}

function isAreaClear(tiles: TileInstance[][], x: number, y: number, w: number, h: number): boolean {
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      const tx = x + dx;
      const ty = y + dy;
      if (ty < 0 || ty >= tiles.length || tx < 0 || tx >= tiles[0].length) return false;
      if (tiles[ty][tx].defId !== 'grass') return false;
    }
  }
  return true;
}

function blocksExitPaths(
  bx: number, by: number, bw: number, bh: number,
  exitDefs: ExitDef[],
  mapW: number, mapH: number,
): boolean {
  // Simple check: building footprint shouldn't be within 2 tiles of exit edge tiles
  for (const exit of exitDefs) {
    for (const pos of exit.tilePositions) {
      let ex: number, ey: number;
      switch (exit.direction) {
        case Direction.North: ex = pos; ey = 0; break;
        case Direction.South: ex = pos; ey = mapH - 1; break;
        case Direction.East: ex = mapW - 1; ey = pos; break;
        case Direction.West: ex = 0; ey = pos; break;
      }
      // Check if exit tile is near building
      if (ex! >= bx - 2 && ex! < bx + bw + 2 && ey! >= by - 2 && ey! < by + bh + 2) {
        return true;
      }
    }
  }
  return false;
}

function placeBuilding(
  tiles: TileInstance[][],
  bx: number, by: number, bw: number, bh: number,
  rng: SeededRNG,
  buildingId: string,
  sectionIdStr: string,
): BuildingDef | null {
  // Place walls and corners
  for (let dy = 0; dy < bh; dy++) {
    for (let dx = 0; dx < bw; dx++) {
      const tx = bx + dx;
      const ty = by + dy;
      let defId: string;

      if (dy === 0 && dx === 0) defId = 'building_nw_corner';
      else if (dy === 0 && dx === bw - 1) defId = 'building_ne_corner';
      else if (dy === bh - 1 && dx === 0) defId = 'building_sw_corner';
      else if (dy === bh - 1 && dx === bw - 1) defId = 'building_se_corner';
      else if (dy === 0) defId = 'building_north_wall';
      else if (dy === bh - 1) defId = 'building_south_wall';
      else if (dx === 0) defId = 'building_west_wall';
      else if (dx === bw - 1) defId = 'building_east_wall';
      else defId = 'floor';  // interior

      tiles[ty][tx] = { defId, x: tx, y: ty };
    }
  }

  // Always place door on south wall for 2.5D readability
  const doorDir = Direction.South;
  const doorX = bx + Math.floor(bw / 2);
  const doorY = by + bh - 1;
  const doorDefId = 'door_south';

  tiles[doorY][doorX] = { defId: doorDefId, x: doorX, y: doorY };

  // Ensure path from door to nearest walkable path
  // Place a path tile outside the door
  const outsideDoor = getDoorOutsidePos(doorX, doorY, doorDir);
  if (outsideDoor.x >= 0 && outsideDoor.x < tiles[0].length &&
    outsideDoor.y >= 0 && outsideDoor.y < tiles.length) {
    if (tiles[outsideDoor.y][outsideDoor.x].defId === 'grass') {
      tiles[outsideDoor.y][outsideDoor.x] = { defId: 'path', x: outsideDoor.x, y: outsideDoor.y };
    }
  }

  const intSecId = interiorSectionId(sectionIdStr, buildingId);

  return {
    id: buildingId,
    footprintX: bx,
    footprintY: by,
    width: bw,
    height: bh,
    doorDirection: doorDir,
    doorLocalX: doorX,
    doorLocalY: doorY,
    interiorSectionId: intSecId,
  };
}

function getDoorOutsidePos(doorX: number, doorY: number, dir: Direction): { x: number; y: number } {
  switch (dir) {
    case Direction.South: return { x: doorX, y: doorY + 1 };
    case Direction.North: return { x: doorX, y: doorY - 1 };
    case Direction.East: return { x: doorX + 1, y: doorY };
    case Direction.West: return { x: doorX - 1, y: doorY };
  }
}

// ─── Tree Placement ──────────────────────────────────────────────────────────

function placeTrees(
  tiles: TileInstance[][],
  upperTiles: (TileInstance | null)[][],
  w: number, h: number,
  rng: SeededRNG,
): void {
  const treeDensity = rng.next() * 0.08 + 0.04; // 4-12% of grass tiles

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (tiles[y][x].defId !== 'grass') continue;

      // Don't place trees adjacent to exits or paths (leave buffer)
      if (hasAdjacentNonGrass(tiles, x, y, w, h)) continue;

      if (rng.chance(treeDensity)) {
        tiles[y][x] = { defId: 'tree_trunk', x, y };
        upperTiles[y][x] = { defId: 'tree_trunk', x, y }; // upper canopy
      }
    }
  }
}

function hasAdjacentNonGrass(tiles: TileInstance[][], x: number, y: number, w: number, h: number): boolean {
  const dirs = [
    { dx: -1, dy: 0 }, { dx: 1, dy: 0 },
    { dx: 0, dy: -1 }, { dx: 0, dy: 1 },
  ];
  for (const d of dirs) {
    const nx = x + d.dx;
    const ny = y + d.dy;
    if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
      const id = tiles[ny][nx].defId;
      if (id !== 'grass' && id !== 'tree_trunk') return true;
    }
  }
  return false;
}

// ─── Connectivity Verification ───────────────────────────────────────────────

function verifyExitConnectivity(
  tiles: TileInstance[][],
  w: number, h: number,
  exitDefs: ExitDef[],
  rng: SeededRNG,
): void {
  if (exitDefs.length <= 1) return;

  // Check that all exits can reach each other
  for (let i = 1; i < exitDefs.length; i++) {
    const from = getExitCenter(exitDefs[0].direction, exitDefs[0].tilePositions, w, h);
    const to = getExitCenter(exitDefs[i].direction, exitDefs[i].tilePositions, w, h);

    if (!hasWalkablePath(tiles, w, h, from, to)) {
      // Emergency: carve direct path
      carvePath(tiles, w, h, from, to, 'path');
    }
  }
}

// ─── Interior Section Generation ─────────────────────────────────────────────

const INTERIOR_SCALE = 3; // interior is 3x the building footprint

export function generateInteriorSection(
  building: BuildingDef,
  overworldSectionId: string,
  masterSeed: number,
): Section {
  const intId = building.interiorSectionId || interiorSectionId(overworldSectionId, building.id);
  const rng = new SeededRNG(masterSeed ^ hashString(intId));

  // Scale up the building footprint
  const w = building.width * INTERIOR_SCALE;
  const h = building.height * INTERIOR_SCALE;

  const tiles: TileInstance[][] = [];
  const upperTiles: (TileInstance | null)[][] = [];

  // Fill with walls on perimeter, floor inside
  for (let y = 0; y < h; y++) {
    tiles[y] = [];
    upperTiles[y] = [];
    for (let x = 0; x < w; x++) {
      let defId: string;

      if (y === 0 && x === 0) defId = 'building_nw_corner';
      else if (y === 0 && x === w - 1) defId = 'building_ne_corner';
      else if (y === h - 1 && x === 0) defId = 'building_sw_corner';
      else if (y === h - 1 && x === w - 1) defId = 'building_se_corner';
      else if (y === 0) defId = 'building_north_wall';
      else if (y === h - 1) defId = 'building_south_wall';
      else if (x === 0) defId = 'building_west_wall';
      else if (x === w - 1) defId = 'building_east_wall';
      else defId = 'floor';

      tiles[y][x] = { defId, x, y };
      upperTiles[y][x] = null;
    }
  }

  // Place exit door matching building door direction (on opposite interior wall)
  const exitDir = oppositeDirection(building.doorDirection);
  let doorX: number, doorY: number;
  let doorDefId: string;

  switch (exitDir) {
    case Direction.North:
      doorX = Math.floor(w / 2);
      doorY = 0;
      doorDefId = 'door_north';
      break;
    case Direction.South:
      doorX = Math.floor(w / 2);
      doorY = h - 1;
      doorDefId = 'door_south';
      break;
    case Direction.East:
      doorX = w - 1;
      doorY = Math.floor(h / 2);
      doorDefId = 'door_east';
      break;
    case Direction.West:
      doorX = 0;
      doorY = Math.floor(h / 2);
      doorDefId = 'door_west';
      break;
  }

  tiles[doorY!][doorX!] = { defId: doorDefId!, x: doorX!, y: doorY! };

  // ─── Interior decoration ─────────────────────────────────────────────────
  // Place furniture with semantic groupings to make the space feel lived-in

  const floorMinX = 2;
  const floorMaxX = w - 3;
  const floorMinY = 2;
  const floorMaxY = h - 3;

  const isFloor = (x: number, y: number) =>
    x >= 1 && x < w - 1 && y >= 1 && y < h - 1 && tiles[y][x].defId === 'floor';

  const setFurniture = (x: number, y: number, defId: string) => {
    if (isFloor(x, y)) {
      tiles[y][x] = { defId, x, y };
    }
  };

  // Place a rug near center
  const rugCX = Math.floor(w / 2);
  const rugCY = Math.floor(h / 2);
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (isFloor(rugCX + dx, rugCY + dy)) {
        tiles[rugCY + dy][rugCX + dx] = { defId: 'furniture_rug', x: rugCX + dx, y: rugCY + dy };
      }
    }
  }

  // Table + chairs near center (offset from rug)
  const tableX = rugCX + rng.nextInt(-1, 1);
  const tableY = rugCY + rng.nextInt(-1, 1);
  setFurniture(tableX, tableY, 'furniture_table');
  // Chairs around table
  if (rng.chance(0.7)) setFurniture(tableX - 1, tableY, 'furniture_chair');
  if (rng.chance(0.7)) setFurniture(tableX + 1, tableY, 'furniture_chair');

  // Bed in a corner
  const bedCorner = rng.nextInt(0, 3);
  const bedPositions = [
    { x: floorMinX, y: floorMinY },         // NW
    { x: floorMaxX - 1, y: floorMinY },     // NE
    { x: floorMinX, y: floorMaxY - 1 },     // SW
    { x: floorMaxX - 1, y: floorMaxY - 1 }, // SE
  ];
  const bedPos = bedPositions[bedCorner];
  setFurniture(bedPos.x, bedPos.y, 'furniture_bed');
  setFurniture(bedPos.x + 1, bedPos.y, 'furniture_bed');

  // Shelves along walls (not on door wall)
  const shelfWalls: Array<{ x: number; y: number }[]> = [];
  // North wall interior
  if (exitDir !== Direction.North) {
    const shelf: { x: number; y: number }[] = [];
    for (let x = floorMinX; x <= floorMaxX; x++) {
      shelf.push({ x, y: 1 });
    }
    shelfWalls.push(shelf);
  }
  // South wall interior
  if (exitDir !== Direction.South) {
    const shelf: { x: number; y: number }[] = [];
    for (let x = floorMinX; x <= floorMaxX; x++) {
      shelf.push({ x, y: h - 2 });
    }
    shelfWalls.push(shelf);
  }

  // Place shelves on 1-2 walls
  for (const wall of shelfWalls) {
    if (rng.chance(0.6)) {
      const count = rng.nextInt(1, Math.min(3, wall.length));
      rng.shuffle(wall);
      for (let i = 0; i < count; i++) {
        setFurniture(wall[i].x, wall[i].y, 'furniture_shelf');
      }
    }
  }

  // Scatter crates and barrels
  const numCrates = rng.nextInt(1, 4);
  for (let i = 0; i < numCrates; i++) {
    const fx = rng.nextInt(floorMinX, floorMaxX);
    const fy = rng.nextInt(floorMinY, floorMaxY);
    if (isFloor(fx, fy)) {
      setFurniture(fx, fy, rng.chance(0.5) ? 'furniture_crate' : 'furniture_barrel');
    }
  }

  return {
    id: intId,
    type: SectionType.Interior,
    coord: { wx: 0, wy: 0 },
    width: w,
    height: h,
    tiles,
    upperTiles,
    exits: [],
    buildings: [],
    linkedOverworldId: overworldSectionId,
    linkedBuildingId: building.id,
    linkedDoorDirection: exitDir,
    seed: masterSeed ^ hashString(intId),
  };
}

// Simple string hash for deterministic interior seeds
function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const chr = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + chr;
    hash |= 0;
  }
  return hash >>> 0;
}
