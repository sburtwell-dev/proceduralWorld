// ─── Pathfinding utility ──────────────────────────────────────────────────────
// Simple BFS on tile grid for path connectivity checks.

import { TileInstance } from './types';
import { getTileDef } from './tiles';

interface Point {
  x: number;
  y: number;
}

/**
 * BFS from start to goal on the tile grid. Returns true if a walkable path exists.
 * Uses tile walkability from the tile registry.
 */
export function hasWalkablePath(
  tiles: TileInstance[][],
  width: number,
  height: number,
  start: Point,
  goal: Point,
): boolean {
  if (start.x === goal.x && start.y === goal.y) return true;

  const key = (x: number, y: number) => y * width + x;
  const visited = new Set<number>();
  const queue: Point[] = [start];
  visited.add(key(start.x, start.y));

  const dirs = [
    { dx: 0, dy: -1 },
    { dx: 0, dy: 1 },
    { dx: -1, dy: 0 },
    { dx: 1, dy: 0 },
  ];

  while (queue.length > 0) {
    const current = queue.shift()!;

    for (const d of dirs) {
      const nx = current.x + d.dx;
      const ny = current.y + d.dy;

      if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;

      const k = key(nx, ny);
      if (visited.has(k)) continue;
      visited.add(k);

      const tile = tiles[ny][nx];
      const def = getTileDef(tile.defId);
      if (!def.walkable) continue;

      if (nx === goal.x && ny === goal.y) return true;
      queue.push({ x: nx, y: ny });
    }
  }

  return false;
}

/**
 * Find all reachable walkable tiles from a start point.
 */
export function floodFillWalkable(
  tiles: TileInstance[][],
  width: number,
  height: number,
  start: Point,
): Set<number> {
  const key = (x: number, y: number) => y * width + x;
  const visited = new Set<number>();
  const queue: Point[] = [start];
  visited.add(key(start.x, start.y));

  const dirs = [
    { dx: 0, dy: -1 },
    { dx: 0, dy: 1 },
    { dx: -1, dy: 0 },
    { dx: 1, dy: 0 },
  ];

  while (queue.length > 0) {
    const current = queue.shift()!;

    for (const d of dirs) {
      const nx = current.x + d.dx;
      const ny = current.y + d.dy;

      if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;

      const k = key(nx, ny);
      if (visited.has(k)) continue;

      const tile = tiles[ny][nx];
      const def = getTileDef(tile.defId);
      if (!def.walkable) continue;

      visited.add(k);
      queue.push({ x: nx, y: ny });
    }
  }

  return visited;
}

/**
 * Carve a walkable path between two points using simple L-shaped routing.
 * Sets tiles along the path to the given defId.
 * Returns the path points.
 */
export function carvePath(
  tiles: TileInstance[][],
  width: number,
  height: number,
  start: Point,
  goal: Point,
  pathDefId: string,
): Point[] {
  const path: Point[] = [];
  let cx = start.x;
  let cy = start.y;

  // Move horizontally first, then vertically
  while (cx !== goal.x) {
    if (cx >= 0 && cx < width && cy >= 0 && cy < height) {
      path.push({ x: cx, y: cy });
      const def = getTileDef(tiles[cy][cx].defId);
      if (def.category !== 'building' as any && def.category !== 'door' as any) {
        tiles[cy][cx] = { defId: pathDefId, x: cx, y: cy };
      }
    }
    cx += cx < goal.x ? 1 : -1;
  }

  while (cy !== goal.y) {
    if (cx >= 0 && cx < width && cy >= 0 && cy < height) {
      path.push({ x: cx, y: cy });
      const def = getTileDef(tiles[cy][cx].defId);
      if (def.category !== 'building' as any && def.category !== 'door' as any) {
        tiles[cy][cx] = { defId: pathDefId, x: cx, y: cy };
      }
    }
    cy += cy < goal.y ? 1 : -1;
  }

  // Final point
  if (cx >= 0 && cx < width && cy >= 0 && cy < height) {
    path.push({ x: cx, y: cy });
    const def = getTileDef(tiles[cy][cx].defId);
    if (def.category !== 'building' as any && def.category !== 'door' as any) {
      tiles[cy][cx] = { defId: pathDefId, x: cx, y: cy };
    }
  }

  return path;
}
