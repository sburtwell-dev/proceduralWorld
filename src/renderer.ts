import { TILE_SIZE, TileCategory, BuildingSubtype, Direction, RenderLayer } from './types';
import { getTileDef } from './tiles';

// ─── Placeholder Tile Renderer ───────────────────────────────────────────────
// Draws simple colored shapes for each tile type. No sprite assets needed.

const S = TILE_SIZE;

export function drawTileGround(ctx: CanvasRenderingContext2D, defId: string, px: number, py: number): void {
  const def = getTileDef(defId);

  switch (def.category) {
    case TileCategory.Ground:
      drawGrass(ctx, px, py);
      break;
    case TileCategory.Path:
      drawPath(ctx, px, py);
      break;
    case TileCategory.Water:
      drawWater(ctx, px, py);
      break;
    case TileCategory.Floor:
      drawFloor(ctx, px, py);
      break;
    case TileCategory.Exit:
      drawExit(ctx, px, py, def.exitDirection!);
      break;
    case TileCategory.Tree:
      // Ground under tree is grass
      drawGrass(ctx, px, py);
      break;
    case TileCategory.Building:
    case TileCategory.Door:
      // Ground under buildings is grass outside, handled by section
      drawGrass(ctx, px, py);
      break;
    case TileCategory.Furniture:
      drawFloor(ctx, px, py);
      // If it's a ground-layer furniture piece (like a rug), draw it here too
      if (def.renderLayer === RenderLayer.Ground) {
        drawFurniture(ctx, px, py, def.subtype);
      }
      break;
  }
}

export function drawTileFootprint(ctx: CanvasRenderingContext2D, defId: string, px: number, py: number): void {
  const def = getTileDef(defId);

  switch (def.category) {
    case TileCategory.Tree:
      drawTreeTrunk(ctx, px, py);
      break;
    case TileCategory.Building:
      drawBuildingTile(ctx, px, py, def.subtype as BuildingSubtype);
      break;
    case TileCategory.Door:
      drawDoor(ctx, px, py, def.doorDirection!);
      break;
    case TileCategory.Furniture:
      drawFurniture(ctx, px, py, def.subtype);
      break;
  }
}

export function drawTileUpper(ctx: CanvasRenderingContext2D, defId: string, px: number, py: number): void {
  const def = getTileDef(defId);
  if (def.category === TileCategory.Tree && def.hasUpperVisual) {
    drawTreeCanopy(ctx, px, py);
  }
}

// ─── Individual draw functions ───────────────────────────────────────────────

function drawGrass(ctx: CanvasRenderingContext2D, px: number, py: number): void {
  ctx.fillStyle = '#4a7c2e';
  ctx.fillRect(px, py, S, S);
  // Subtle variation lines
  ctx.fillStyle = '#3d6b25';
  ctx.fillRect(px + 3, py + 5, 2, 1);
  ctx.fillRect(px + 9, py + 11, 2, 1);
  ctx.fillRect(px + 6, py + 2, 1, 2);
}

function drawPath(ctx: CanvasRenderingContext2D, px: number, py: number): void {
  ctx.fillStyle = '#8b7355';
  ctx.fillRect(px, py, S, S);
  ctx.fillStyle = '#7a6548';
  ctx.fillRect(px + 2, py + 3, 3, 2);
  ctx.fillRect(px + 10, py + 9, 2, 2);
}

function drawWater(ctx: CanvasRenderingContext2D, px: number, py: number): void {
  ctx.fillStyle = '#2a5c8f';
  ctx.fillRect(px, py, S, S);
  ctx.fillStyle = '#3a6c9f';
  ctx.fillRect(px + 2, py + 4, 6, 1);
  ctx.fillRect(px + 8, py + 10, 5, 1);
}

function drawFloor(ctx: CanvasRenderingContext2D, px: number, py: number): void {
  ctx.fillStyle = '#6b5e50';
  ctx.fillRect(px, py, S, S);
  // Wood plank lines
  ctx.strokeStyle = '#5c5045';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(px, py + 5.5);
  ctx.lineTo(px + S, py + 5.5);
  ctx.moveTo(px, py + 10.5);
  ctx.lineTo(px + S, py + 10.5);
  ctx.stroke();
}

function drawExit(ctx: CanvasRenderingContext2D, px: number, py: number, dir: Direction): void {
  // Draw path base
  drawPath(ctx, px, py);
  // Yellow exit highlight on the edge
  ctx.fillStyle = '#cccc44';
  switch (dir) {
    case Direction.North:
      ctx.fillRect(px + 2, py, S - 4, 3);
      break;
    case Direction.South:
      ctx.fillRect(px + 2, py + S - 3, S - 4, 3);
      break;
    case Direction.East:
      ctx.fillRect(px + S - 3, py + 2, 3, S - 4);
      break;
    case Direction.West:
      ctx.fillRect(px, py + 2, 3, S - 4);
      break;
  }
}

function drawTreeTrunk(ctx: CanvasRenderingContext2D, px: number, py: number): void {
  // Brown trunk base centered
  ctx.fillStyle = '#5c3a1e';
  const tw = 6;
  const th = 8;
  ctx.fillRect(px + (S - tw) / 2, py + (S - th) / 2 + 2, tw, th);
  // Darker outline
  ctx.strokeStyle = '#3d2510';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + (S - tw) / 2 + 0.5, py + (S - th) / 2 + 2.5, tw - 1, th - 1);
}

function drawTreeCanopy(ctx: CanvasRenderingContext2D, px: number, py: number): void {
  // Green circular canopy extending above and around
  const cx = px + S / 2;
  const cy = py + S / 2 - 2;
  const r = S * 0.55;

  ctx.fillStyle = 'rgba(34, 120, 30, 0.85)';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Lighter highlight
  ctx.fillStyle = 'rgba(60, 150, 40, 0.5)';
  ctx.beginPath();
  ctx.arc(cx - 1, cy - 2, r * 0.5, 0, Math.PI * 2);
  ctx.fill();

  // Outline
  ctx.strokeStyle = 'rgba(20, 80, 15, 0.7)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
}

function drawBuildingTile(ctx: CanvasRenderingContext2D, px: number, py: number, subtype: BuildingSubtype): void {
  // Base grey wall fill
  ctx.fillStyle = '#777';
  ctx.fillRect(px, py, S, S);

  // Border lines to indicate edges
  ctx.strokeStyle = '#444';
  ctx.lineWidth = 2;

  switch (subtype) {
    case BuildingSubtype.NWCorner:
      drawEdge(ctx, px, py, true, false, true, false); // north + west
      break;
    case BuildingSubtype.NECorner:
      drawEdge(ctx, px, py, true, false, false, true); // north + east
      break;
    case BuildingSubtype.SWCorner:
      drawEdge(ctx, px, py, false, true, true, false); // south + west
      break;
    case BuildingSubtype.SECorner:
      drawEdge(ctx, px, py, false, true, false, true); // south + east
      break;
    case BuildingSubtype.NorthWall:
      drawEdge(ctx, px, py, true, false, false, false);
      break;
    case BuildingSubtype.SouthWall:
      drawEdge(ctx, px, py, false, true, false, false);
      break;
    case BuildingSubtype.EastWall:
      drawEdge(ctx, px, py, false, false, false, true);
      break;
    case BuildingSubtype.WestWall:
      drawEdge(ctx, px, py, false, false, true, false);
      break;
    case BuildingSubtype.Interior:
      ctx.fillStyle = '#6b5e50';
      ctx.fillRect(px, py, S, S);
      break;
  }
}

function drawEdge(ctx: CanvasRenderingContext2D, px: number, py: number,
  north: boolean, south: boolean, west: boolean, east: boolean): void {
  ctx.beginPath();
  if (north) {
    ctx.moveTo(px, py + 1);
    ctx.lineTo(px + S, py + 1);
  }
  if (south) {
    ctx.moveTo(px, py + S - 1);
    ctx.lineTo(px + S, py + S - 1);
  }
  if (west) {
    ctx.moveTo(px + 1, py);
    ctx.lineTo(px + 1, py + S);
  }
  if (east) {
    ctx.moveTo(px + S - 1, py);
    ctx.lineTo(px + S - 1, py + S);
  }
  ctx.stroke();
}

function drawDoor(ctx: CanvasRenderingContext2D, px: number, py: number, dir: Direction): void {
  // Wall base
  ctx.fillStyle = '#777';
  ctx.fillRect(px, py, S, S);
  // Door opening - contrasting brown/orange
  ctx.fillStyle = '#b5651d';
  const inset = 3;
  switch (dir) {
    case Direction.North:
    case Direction.South:
      ctx.fillRect(px + inset, py + 1, S - inset * 2, S - 2);
      break;
    case Direction.East:
    case Direction.West:
      ctx.fillRect(px + 1, py + inset, S - 2, S - inset * 2);
      break;
  }
  // Door frame
  ctx.strokeStyle = '#8b4513';
  ctx.lineWidth = 1;
  switch (dir) {
    case Direction.North:
    case Direction.South:
      ctx.strokeRect(px + inset + 0.5, py + 1.5, S - inset * 2 - 1, S - 3);
      break;
    case Direction.East:
    case Direction.West:
      ctx.strokeRect(px + 1.5, py + inset + 0.5, S - 3, S - inset * 2 - 1);
      break;
  }
}

function drawFurniture(ctx: CanvasRenderingContext2D, px: number, py: number, subtype: string): void {
  switch (subtype) {
    case 'table':
      ctx.fillStyle = '#8b6914';
      ctx.fillRect(px + 2, py + 2, S - 4, S - 4);
      ctx.strokeStyle = '#5c4a0e';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 2.5, py + 2.5, S - 5, S - 5);
      break;
    case 'crate':
      ctx.fillStyle = '#9e7c4a';
      ctx.fillRect(px + 1, py + 1, S - 2, S - 2);
      ctx.strokeStyle = '#6b5230';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 1.5, py + 1.5, S - 3, S - 3);
      // Cross bracing
      ctx.beginPath();
      ctx.moveTo(px + 2, py + 2);
      ctx.lineTo(px + S - 2, py + S - 2);
      ctx.moveTo(px + S - 2, py + 2);
      ctx.lineTo(px + 2, py + S - 2);
      ctx.stroke();
      break;
    case 'barrel':
      ctx.fillStyle = '#7a5c3a';
      ctx.beginPath();
      ctx.ellipse(px + S / 2, py + S / 2, S / 2 - 2, S / 2 - 1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#4a3520';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(px + S / 2, py + S / 2, S / 2 - 2, S / 2 - 1, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Metal bands
      ctx.strokeStyle = '#888';
      ctx.beginPath();
      ctx.moveTo(px + 3, py + S / 2 - 2);
      ctx.lineTo(px + S - 3, py + S / 2 - 2);
      ctx.moveTo(px + 3, py + S / 2 + 2);
      ctx.lineTo(px + S - 3, py + S / 2 + 2);
      ctx.stroke();
      break;
    case 'shelf':
      ctx.fillStyle = '#6b5030';
      ctx.fillRect(px + 1, py + 2, S - 2, S - 4);
      ctx.strokeStyle = '#4a3520';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 1.5, py + 2.5, S - 3, S - 5);
      // Shelf lines
      ctx.beginPath();
      ctx.moveTo(px + 2, py + 5);
      ctx.lineTo(px + S - 2, py + 5);
      ctx.moveTo(px + 2, py + 9);
      ctx.lineTo(px + S - 2, py + 9);
      ctx.stroke();
      // Items on shelves (small colored squares)
      ctx.fillStyle = '#aa4444';
      ctx.fillRect(px + 3, py + 3, 3, 2);
      ctx.fillStyle = '#4488aa';
      ctx.fillRect(px + 9, py + 6, 3, 3);
      break;
    case 'chair':
      ctx.fillStyle = '#7a5c3a';
      ctx.fillRect(px + 3, py + 4, S - 6, S - 5);
      // Back
      ctx.fillStyle = '#6b4e30';
      ctx.fillRect(px + 3, py + 1, S - 6, 3);
      break;
    case 'bed':
      // Frame
      ctx.fillStyle = '#6b5030';
      ctx.fillRect(px + 1, py + 1, S - 2, S - 2);
      // Mattress
      ctx.fillStyle = '#c8b89a';
      ctx.fillRect(px + 2, py + 2, S - 4, S - 5);
      // Pillow
      ctx.fillStyle = '#ddd';
      ctx.fillRect(px + 3, py + 2, S - 6, 3);
      break;
    case 'rug':
      ctx.fillStyle = '#8b3a3a';
      ctx.fillRect(px + 1, py + 1, S - 2, S - 2);
      ctx.strokeStyle = '#6b2a2a';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 1.5, py + 1.5, S - 3, S - 3);
      // Pattern
      ctx.fillStyle = '#aa5544';
      ctx.fillRect(px + 4, py + 4, S - 8, S - 8);
      break;
    default:
      ctx.fillStyle = '#666';
      ctx.fillRect(px + 3, py + 3, S - 6, S - 6);
      break;
  }
}

// ─── Building roof rendering (overworld) ─────────────────────────────────────

export function drawBuildingRoof(
  ctx: CanvasRenderingContext2D,
  footprintX: number, footprintY: number,
  bw: number, bh: number,
  doorLocalX?: number, doorLocalY?: number,
): void {
  const px = footprintX * S;
  const py = footprintY * S;
  const w = bw * S;
  const h = bh * S;

  // Clip all roof drawing to the building footprint
  ctx.save();
  ctx.beginPath();
  ctx.rect(px, py, w, h);
  ctx.clip();

  // Main roof fill
  ctx.fillStyle = '#6b3a2a';
  ctx.fillRect(px, py, w, h);

  // Horizontal ridge line
  ctx.strokeStyle = '#8b4a3a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px + 2, py + h / 2);
  ctx.lineTo(px + w - 2, py + h / 2);
  ctx.stroke();

  // Horizontal plank lines for a simple shingle look
  ctx.strokeStyle = '#5a2e1e';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let row = S; row < h; row += S) {
    ctx.moveTo(px + 1, py + row + 0.5);
    ctx.lineTo(px + w - 1, py + row + 0.5);
  }
  ctx.stroke();

  ctx.restore(); // remove clip

  // Outline
  ctx.strokeStyle = '#3d1a10';
  ctx.lineWidth = 2;
  ctx.strokeRect(px + 0.5, py + 0.5, w - 1, h - 1);

  // Subtle shadow on south edge
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(px, py + h - 3, w, 3);

  // Draw visible door marker below the roof on south wall
  if (doorLocalX !== undefined && doorLocalY !== undefined) {
    const dx = doorLocalX * S;
    const dy = doorLocalY * S;
    // Door opening visible at bottom of building
    ctx.fillStyle = '#b5651d';
    ctx.fillRect(dx + 3, dy + S - 5, S - 6, 5);
    ctx.strokeStyle = '#8b4513';
    ctx.lineWidth = 1;
    ctx.strokeRect(dx + 3.5, dy + S - 4.5, S - 7, 4);
  }
}

// ─── Player rendering ────────────────────────────────────────────────────────

export function drawPlayer(ctx: CanvasRenderingContext2D, px: number, py: number): void {
  // Simple character placeholder: colored circle with direction indicator
  const cx = px + S / 2;
  const cy = py + S / 2;

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 3, 5, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body
  ctx.fillStyle = '#e63946';
  ctx.beginPath();
  ctx.arc(cx, cy - 1, 5, 0, Math.PI * 2);
  ctx.fill();

  // Outline
  ctx.strokeStyle = '#9d1c25';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy - 1, 5, 0, Math.PI * 2);
  ctx.stroke();

  // Head dot
  ctx.fillStyle = '#f4d3a0';
  ctx.beginPath();
  ctx.arc(cx, cy - 3, 2.5, 0, Math.PI * 2);
  ctx.fill();
}

// ─── Debug overlays ──────────────────────────────────────────────────────────

export function drawCollisionOverlay(ctx: CanvasRenderingContext2D, px: number, py: number, blocks: boolean): void {
  if (blocks) {
    ctx.fillStyle = 'rgba(255, 0, 0, 0.3)';
    ctx.fillRect(px, py, S, S);
    // X mark
    ctx.strokeStyle = 'rgba(255, 0, 0, 0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + 2, py + 2);
    ctx.lineTo(px + S - 2, py + S - 2);
    ctx.moveTo(px + S - 2, py + 2);
    ctx.lineTo(px + 2, py + S - 2);
    ctx.stroke();
  }
}

export function drawExitOverlay(ctx: CanvasRenderingContext2D, px: number, py: number, dir: Direction): void {
  ctx.fillStyle = 'rgba(255, 255, 0, 0.4)';
  ctx.fillRect(px, py, S, S);
  // Arrow indicating direction
  ctx.fillStyle = '#ff0';
  ctx.font = '10px monospace';
  const arrows: Record<Direction, string> = {
    [Direction.North]: '↑',
    [Direction.South]: '↓',
    [Direction.East]: '→',
    [Direction.West]: '←',
  };
  ctx.fillText(arrows[dir], px + 3, py + 11);
}
