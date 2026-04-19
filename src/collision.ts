// ─── Collision System ─────────────────────────────────────────────────────────

import { Section, TileInstance, TILE_SIZE } from './types';
import { getTileDef } from './tiles';

// Player hitbox: centered within the tile, smaller than a full tile for smooth feel
export const PLAYER_HITBOX_W = 10;  // pixels wide
export const PLAYER_HITBOX_H = 10;  // pixels tall
// Offset from pixelX/pixelY (top-left of tile-sized sprite) to hitbox top-left
export const PLAYER_HITBOX_OX = (TILE_SIZE - PLAYER_HITBOX_W) / 2;
export const PLAYER_HITBOX_OY = TILE_SIZE - PLAYER_HITBOX_H - 1; // feet-aligned

/**
 * Check if a tile at (tx, ty) in the given section blocks movement.
 */
export function isTileBlocking(section: Section, tx: number, ty: number): boolean {
  if (tx < 0 || tx >= section.width || ty < 0 || ty >= section.height) {
    return true; // Out of bounds = blocking
  }
  const tile = section.tiles[ty][tx];
  const def = getTileDef(tile.defId);
  return def.blocksMovement;
}

/**
 * Check if a tile is walkable.
 */
export function isTileWalkable(section: Section, tx: number, ty: number): boolean {
  return !isTileBlocking(section, tx, ty);
}

/**
 * Attempt to move the player by (dx, dy) pixels with AABB tile collision.
 * Resolves each axis independently so the player slides along walls.
 * Returns the resulting pixel position.
 */
export function moveWithCollision(
  section: Section,
  px: number, py: number,
  dx: number, dy: number,
): { px: number; py: number } {
  // Resolve X axis first
  let newPx = px + dx;
  let newPy = py;
  if (dx !== 0 && hitboxOverlapsBlocking(section, newPx, newPy)) {
    // Push out of collision on X axis
    if (dx > 0) {
      // Moving right: snap hitbox right edge to left edge of blocking tile
      const hitRight = newPx + PLAYER_HITBOX_OX + PLAYER_HITBOX_W;
      const tileCol = Math.floor(hitRight / TILE_SIZE);
      newPx = tileCol * TILE_SIZE - PLAYER_HITBOX_OX - PLAYER_HITBOX_W - 0.01;
    } else {
      // Moving left: snap hitbox left edge to right edge of blocking tile
      const hitLeft = newPx + PLAYER_HITBOX_OX;
      const tileCol = Math.floor(hitLeft / TILE_SIZE);
      newPx = (tileCol + 1) * TILE_SIZE - PLAYER_HITBOX_OX + 0.01;
    }
    // If still overlapping (cornerCase), revert
    if (hitboxOverlapsBlocking(section, newPx, newPy)) {
      newPx = px;
    }
  }

  // Resolve Y axis
  newPy = py + dy;
  if (dy !== 0 && hitboxOverlapsBlocking(section, newPx, newPy)) {
    if (dy > 0) {
      const hitBot = newPy + PLAYER_HITBOX_OY + PLAYER_HITBOX_H;
      const tileRow = Math.floor(hitBot / TILE_SIZE);
      newPy = tileRow * TILE_SIZE - PLAYER_HITBOX_OY - PLAYER_HITBOX_H - 0.01;
    } else {
      const hitTop = newPy + PLAYER_HITBOX_OY;
      const tileRow = Math.floor(hitTop / TILE_SIZE);
      newPy = (tileRow + 1) * TILE_SIZE - PLAYER_HITBOX_OY + 0.01;
    }
    if (hitboxOverlapsBlocking(section, newPx, newPy)) {
      newPy = py;
    }
  }

  return { px: newPx, py: newPy };
}

/**
 * Check if the player hitbox at sprite position (px, py) overlaps any blocking tile.
 * Out-of-bounds tiles are NOT treated as blocking here — section exit logic handles boundaries.
 */
function hitboxOverlapsBlocking(section: Section, px: number, py: number): boolean {
  const left = px + PLAYER_HITBOX_OX;
  const top = py + PLAYER_HITBOX_OY;
  const right = left + PLAYER_HITBOX_W;
  const bottom = top + PLAYER_HITBOX_H;

  // Get range of tiles the hitbox touches
  const minTX = Math.floor(left / TILE_SIZE);
  const maxTX = Math.floor((right - 0.01) / TILE_SIZE);
  const minTY = Math.floor(top / TILE_SIZE);
  const maxTY = Math.floor((bottom - 0.01) / TILE_SIZE);

  for (let ty = minTY; ty <= maxTY; ty++) {
    for (let tx = minTX; tx <= maxTX; tx++) {
      // Skip out-of-bounds: let the player walk off the edge for section transitions
      if (tx < 0 || tx >= section.width || ty < 0 || ty >= section.height) continue;
      const tile = section.tiles[ty][tx];
      const def = getTileDef(tile.defId);
      if (def.blocksMovement) return true;
    }
  }
  return false;
}

/**
 * Check if a tile is an exit tile and return its direction, or null.
 */
export function getExitDirection(section: Section, tx: number, ty: number): string | null {
  if (tx < 0 || tx >= section.width || ty < 0 || ty >= section.height) return null;
  const tile = section.tiles[ty][tx];
  const def = getTileDef(tile.defId);
  if (def.isExit && def.exitDirection) {
    return def.exitDirection;
  }
  return null;
}

/**
 * Check if a tile is a door tile and return its direction, or null.
 */
export function getDoorDirection(section: Section, tx: number, ty: number): string | null {
  if (tx < 0 || tx >= section.width || ty < 0 || ty >= section.height) return null;
  const tile = section.tiles[ty][tx];
  const def = getTileDef(tile.defId);
  if (def.isDoor && def.doorDirection) {
    return def.doorDirection;
  }
  return null;
}

/**
 * Find the building that owns a door at the given tile position.
 */
export function findBuildingAtDoor(section: Section, tx: number, ty: number): string | null {
  for (const b of section.buildings) {
    if (b.doorLocalX === tx && b.doorLocalY === ty) {
      return b.id;
    }
  }
  return null;
}
