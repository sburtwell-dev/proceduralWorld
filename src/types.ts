// ─── Core Constants ───────────────────────────────────────────────────────────

export const TILE_SIZE = 16;
export const DEFAULT_SECTION_WIDTH = 32;
export const DEFAULT_SECTION_HEIGHT = 32;

// ─── Enums ───────────────────────────────────────────────────────────────────

export enum TileCategory {
  Ground = 'ground',
  Path = 'path',
  Tree = 'tree',
  Building = 'building',
  Door = 'door',
  Floor = 'floor',
  Exit = 'exit',
  Furniture = 'furniture',
  Water = 'water',
}

export enum BuildingSubtype {
  NWCorner = 'nw_corner',
  NECorner = 'ne_corner',
  SWCorner = 'sw_corner',
  SECorner = 'se_corner',
  NorthWall = 'north_wall',
  SouthWall = 'south_wall',
  EastWall = 'east_wall',
  WestWall = 'west_wall',
  Interior = 'interior',
  DoorNorth = 'door_north',
  DoorSouth = 'door_south',
  DoorEast = 'door_east',
  DoorWest = 'door_west',
}

export enum Direction {
  North = 'north',
  South = 'south',
  East = 'east',
  West = 'west',
}

export enum SectionType {
  Overworld = 'overworld',
  Interior = 'interior',
}

export enum RenderLayer {
  Ground = 0,
  Footprint = 1,
  Actor = 2,
  Upper = 3,
}

// ─── Tile Definition ─────────────────────────────────────────────────────────

export interface TileDef {
  category: TileCategory;
  subtype: string;
  walkable: boolean;
  blocksMovement: boolean;
  blocksSight: boolean;
  passBehindVisual: boolean;  // player can walk behind upper visual (e.g. tree canopy)
  renderLayer: RenderLayer;
  hasUpperVisual: boolean;    // has a canopy/top portion drawn on Upper layer
  isExit: boolean;
  exitDirection?: Direction;
  isDoor: boolean;
  doorDirection?: Direction;
}

// ─── Tile Instance (placed in a section) ─────────────────────────────────────

export interface TileInstance {
  defId: string;        // key into tile registry
  x: number;            // tile grid x
  y: number;            // tile grid y
}

// ─── Section ─────────────────────────────────────────────────────────────────

export interface WorldCoord {
  wx: number;
  wy: number;
}

export interface ExitDef {
  direction: Direction;
  tilePositions: number[];  // positions along the exit edge
}

export interface BuildingDef {
  id: string;
  footprintX: number;      // top-left tile x of building footprint
  footprintY: number;      // top-left tile y of building footprint
  width: number;            // footprint width in tiles
  height: number;           // footprint height in tiles
  doorDirection: Direction;
  doorLocalX: number;       // door tile x in section grid
  doorLocalY: number;       // door tile y in section grid
  interiorSectionId?: string;  // linked interior section key
}

export interface Section {
  id: string;
  type: SectionType;
  coord: WorldCoord;
  width: number;
  height: number;
  tiles: TileInstance[][];    // [y][x] grid of tile instances
  upperTiles: (TileInstance | null)[][]; // [y][x] upper visual layer (canopy etc)
  exits: ExitDef[];
  buildings: BuildingDef[];
  linkedOverworldId?: string; // for interiors: which overworld section
  linkedBuildingId?: string;  // for interiors: which building
  linkedDoorDirection?: Direction; // for interiors: door direction back
  seed: number;
}

// ─── World State ─────────────────────────────────────────────────────────────

export interface WorldState {
  masterSeed: number;
  sections: Map<string, Section>;
  currentSectionId: string;
  playerTileX: number;
  playerTileY: number;
}

// ─── Serializable World State (for save/load) ────────────────────────────────

export interface SerializableWorldState {
  masterSeed: number;
  sections: Record<string, Section>;
  currentSectionId: string;
  playerTileX: number;
  playerTileY: number;
}

// ─── Player ──────────────────────────────────────────────────────────────────

export interface Player {
  tileX: number;
  tileY: number;
  // Pixel position for smooth rendering (can equal tile*TILE_SIZE for tile-step)
  pixelX: number;
  pixelY: number;
  facing: Direction;
}

// ─── Debug Settings ──────────────────────────────────────────────────────────

export interface DebugSettings {
  showCollision: boolean;
  showExits: boolean;
  showSectionCoords: boolean;
  showBuildingIds: boolean;
  showFrontier: boolean;
  enabled: boolean;
}

// ─── Helper: Section ID from world coord ─────────────────────────────────────

export function sectionId(wx: number, wy: number): string {
  return `ow_${wx}_${wy}`;
}

export function interiorSectionId(overworldId: string, buildingId: string): string {
  return `int_${overworldId}_${buildingId}`;
}

export function oppositeDirection(dir: Direction): Direction {
  switch (dir) {
    case Direction.North: return Direction.South;
    case Direction.South: return Direction.North;
    case Direction.East: return Direction.West;
    case Direction.West: return Direction.East;
  }
}

export function directionDelta(dir: Direction): { dx: number; dy: number } {
  switch (dir) {
    case Direction.North: return { dx: 0, dy: -1 };
    case Direction.South: return { dx: 0, dy: 1 };
    case Direction.East: return { dx: 1, dy: 0 };
    case Direction.West: return { dx: -1, dy: 0 };
  }
}
