import { TileDef, TileCategory, BuildingSubtype, RenderLayer, Direction } from './types';

// ─── Tile Registry ───────────────────────────────────────────────────────────
// Central registry of all tile definitions keyed by string id.

const registry = new Map<string, TileDef>();

function reg(id: string, def: TileDef): void {
  registry.set(id, def);
}

// ─── Ground tiles ────────────────────────────────────────────────────────────

reg('grass', {
  category: TileCategory.Ground,
  subtype: 'grass',
  walkable: true,
  blocksMovement: false,
  blocksSight: false,
  passBehindVisual: false,
  renderLayer: RenderLayer.Ground,
  hasUpperVisual: false,
  isExit: false,
  isDoor: false,
});

reg('path', {
  category: TileCategory.Path,
  subtype: 'path',
  walkable: true,
  blocksMovement: false,
  blocksSight: false,
  passBehindVisual: false,
  renderLayer: RenderLayer.Ground,
  hasUpperVisual: false,
  isExit: false,
  isDoor: false,
});

reg('water', {
  category: TileCategory.Water,
  subtype: 'water',
  walkable: false,
  blocksMovement: true,
  blocksSight: false,
  passBehindVisual: false,
  renderLayer: RenderLayer.Ground,
  hasUpperVisual: false,
  isExit: false,
  isDoor: false,
});

// ─── Tree tiles ──────────────────────────────────────────────────────────────

reg('tree_trunk', {
  category: TileCategory.Tree,
  subtype: 'trunk',
  walkable: false,
  blocksMovement: true,
  blocksSight: false,
  passBehindVisual: true,  // player can walk behind the canopy above
  renderLayer: RenderLayer.Footprint,
  hasUpperVisual: true,
  isExit: false,
  isDoor: false,
});

// ─── Building tiles ──────────────────────────────────────────────────────────

function buildingWall(subtype: BuildingSubtype): TileDef {
  return {
    category: TileCategory.Building,
    subtype,
    walkable: false,
    blocksMovement: true,
    blocksSight: true,
    passBehindVisual: false,
    renderLayer: RenderLayer.Footprint,
    hasUpperVisual: false,
    isExit: false,
    isDoor: false,
  };
}

reg('building_nw_corner', buildingWall(BuildingSubtype.NWCorner));
reg('building_ne_corner', buildingWall(BuildingSubtype.NECorner));
reg('building_sw_corner', buildingWall(BuildingSubtype.SWCorner));
reg('building_se_corner', buildingWall(BuildingSubtype.SECorner));
reg('building_north_wall', buildingWall(BuildingSubtype.NorthWall));
reg('building_south_wall', buildingWall(BuildingSubtype.SouthWall));
reg('building_east_wall', buildingWall(BuildingSubtype.EastWall));
reg('building_west_wall', buildingWall(BuildingSubtype.WestWall));

// ─── Door tiles ──────────────────────────────────────────────────────────────

function doorTile(dir: Direction): TileDef {
  return {
    category: TileCategory.Door,
    subtype: `door_${dir}`,
    walkable: true,
    blocksMovement: false,
    blocksSight: false,
    passBehindVisual: false,
    renderLayer: RenderLayer.Footprint,
    hasUpperVisual: false,
    isExit: false,
    isDoor: true,
    doorDirection: dir,
  };
}

reg('door_north', doorTile(Direction.North));
reg('door_south', doorTile(Direction.South));
reg('door_east', doorTile(Direction.East));
reg('door_west', doorTile(Direction.West));

// ─── Floor tile (interior) ───────────────────────────────────────────────────

reg('floor', {
  category: TileCategory.Floor,
  subtype: 'floor',
  walkable: true,
  blocksMovement: false,
  blocksSight: false,
  passBehindVisual: false,
  renderLayer: RenderLayer.Ground,
  hasUpperVisual: false,
  isExit: false,
  isDoor: false,
});

// ─── Exit tile ───────────────────────────────────────────────────────────────

function exitTile(dir: Direction): TileDef {
  return {
    category: TileCategory.Exit,
    subtype: `exit_${dir}`,
    walkable: true,
    blocksMovement: false,
    blocksSight: false,
    passBehindVisual: false,
    renderLayer: RenderLayer.Ground,
    hasUpperVisual: false,
    isExit: true,
    exitDirection: dir,
    isDoor: false,
  };
}

reg('exit_north', exitTile(Direction.North));
reg('exit_south', exitTile(Direction.South));
reg('exit_east', exitTile(Direction.East));
reg('exit_west', exitTile(Direction.West));

// ─── Furniture placeholder ───────────────────────────────────────────────────

function furnitureTile(subtype: string): TileDef {
  return {
    category: TileCategory.Furniture,
    subtype,
    walkable: false,
    blocksMovement: true,
    blocksSight: false,
    passBehindVisual: false,
    renderLayer: RenderLayer.Footprint,
    hasUpperVisual: false,
    isExit: false,
    isDoor: false,
  };
}

reg('furniture_table', furnitureTile('table'));
reg('furniture_crate', furnitureTile('crate'));
reg('furniture_barrel', furnitureTile('barrel'));
reg('furniture_shelf', furnitureTile('shelf'));
reg('furniture_chair', furnitureTile('chair'));
reg('furniture_bed', furnitureTile('bed'));
reg('furniture_rug', {
  category: TileCategory.Furniture,
  subtype: 'rug',
  walkable: true,         // rugs are walkable
  blocksMovement: false,
  blocksSight: false,
  passBehindVisual: false,
  renderLayer: RenderLayer.Ground, // drawn on ground layer
  hasUpperVisual: false,
  isExit: false,
  isDoor: false,
});

// ─── Public API ──────────────────────────────────────────────────────────────

export function getTileDef(id: string): TileDef {
  const def = registry.get(id);
  if (!def) {
    throw new Error(`Unknown tile def: ${id}`);
  }
  return def;
}

export function getAllTileIds(): string[] {
  return Array.from(registry.keys());
}

export { registry as tileRegistry };
