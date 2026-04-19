// ─── Game Engine ──────────────────────────────────────────────────────────────
// Main game class: ties together rendering, input, world graph, and section transitions.

import {
  TILE_SIZE, Direction, Player, Section, SectionType, DebugSettings,
  oppositeDirection, directionDelta,
} from './types';
import { getTileDef } from './tiles';
import { WorldGraph } from './worldGraph';
import { generateOverworldSection, generateInteriorSection } from './sectionGenerator';
import {
  isTileBlocking, getDoorDirection, findBuildingAtDoor,
  moveWithCollision, PLAYER_HITBOX_OX, PLAYER_HITBOX_OY, PLAYER_HITBOX_W, PLAYER_HITBOX_H,
} from './collision';
import {
  drawTileGround, drawTileFootprint, drawTileUpper, drawPlayer,
  drawCollisionOverlay, drawExitOverlay, drawBuildingRoof,
} from './renderer';
import { saveToLocalStorage, loadFromLocalStorage } from './persistence';

const PLAYER_SPEED = 80; // pixels per second

export class Game {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private debugPanel: HTMLDivElement;

  private worldGraph: WorldGraph;
  private masterSeed: number;
  private currentSection!: Section;
  private player: Player;
  private debug: DebugSettings;

  // Input state
  private keysDown = new Set<string>();

  // Interaction cooldown
  private interactCooldown = 0;

  constructor(canvas: HTMLCanvasElement, debugPanel: HTMLDivElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.debugPanel = debugPanel;

    this.masterSeed = Date.now();
    this.worldGraph = new WorldGraph();

    this.player = {
      tileX: 15,
      tileY: 15,
      pixelX: 15 * TILE_SIZE,
      pixelY: 15 * TILE_SIZE,
      facing: Direction.South,
    };

    this.debug = {
      showCollision: false,
      showExits: true,
      showSectionCoords: true,
      showBuildingIds: false,
      showFrontier: false,
      enabled: true,
    };

    this.setupCanvas();
    this.setupInput();
  }

  // ─── Initialization ──────────────────────────────────────────────────────

  private setupCanvas(): void {
    this.canvas.width = 32 * TILE_SIZE;
    this.canvas.height = 32 * TILE_SIZE;
    this.ctx.imageSmoothingEnabled = false;
  }

  private setupInput(): void {
    window.addEventListener('keydown', (e) => {
      this.keysDown.add(e.key);

      if (e.key === 'F1') { e.preventDefault(); this.debug.enabled = !this.debug.enabled; }
      if (e.key === 'F2') { e.preventDefault(); this.debug.showCollision = !this.debug.showCollision; }
      if (e.key === 'F3') { e.preventDefault(); this.debug.showBuildingIds = !this.debug.showBuildingIds; }
      if (e.key === 'F4') { e.preventDefault(); this.debug.showFrontier = !this.debug.showFrontier; }
      if (e.key === 'F5') { e.preventDefault(); this.save(); }
      if (e.key === 'F9') { e.preventDefault(); this.load(); }
    });

    window.addEventListener('keyup', (e) => {
      this.keysDown.delete(e.key);
    });
  }

  // ─── Game Start ──────────────────────────────────────────────────────────

  start(): void {
    this.currentSection = generateOverworldSection(this.masterSeed, 0, 0, this.worldGraph);
    this.findWalkableSpawnPoint();

    let lastTime = 0;
    const loop = (time: number) => {
      const dt = lastTime === 0 ? 16 : time - lastTime;
      lastTime = time;
      this.update(dt);
      this.render();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  private findWalkableSpawnPoint(): void {
    const cx = Math.floor(this.currentSection.width / 2);
    const cy = Math.floor(this.currentSection.height / 2);

    for (let r = 0; r < Math.max(this.currentSection.width, this.currentSection.height); r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
          const tx = cx + dx;
          const ty = cy + dy;
          if (tx >= 0 && tx < this.currentSection.width &&
            ty >= 0 && ty < this.currentSection.height &&
            !isTileBlocking(this.currentSection, tx, ty)) {
            this.setPlayerPosition(tx, ty);
            return;
          }
        }
      }
    }
  }

  /** Snap player to the center of a tile */
  private setPlayerPosition(tx: number, ty: number): void {
    this.player.tileX = tx;
    this.player.tileY = ty;
    this.player.pixelX = tx * TILE_SIZE;
    this.player.pixelY = ty * TILE_SIZE;
  }

  // ─── Update Loop ─────────────────────────────────────────────────────────

  private update(dt: number): void {
    const dtSec = Math.min(dt, 50) / 1000; // cap delta to avoid tunneling
    if (this.interactCooldown > 0) this.interactCooldown -= dt;

    // Determine movement direction from input
    let dx = 0;
    let dy = 0;
    if (this.keysDown.has('ArrowUp') || this.keysDown.has('w') || this.keysDown.has('W')) dy -= 1;
    if (this.keysDown.has('ArrowDown') || this.keysDown.has('s') || this.keysDown.has('S')) dy += 1;
    if (this.keysDown.has('ArrowLeft') || this.keysDown.has('a') || this.keysDown.has('A')) dx -= 1;
    if (this.keysDown.has('ArrowRight') || this.keysDown.has('d') || this.keysDown.has('D')) dx += 1;

    // Normalize diagonal movement
    if (dx !== 0 && dy !== 0) {
      const inv = 1 / Math.SQRT2;
      dx *= inv;
      dy *= inv;
    }

    if (dx !== 0 || dy !== 0) {
      // Set facing direction (prefer last-pressed axis feel via priority)
      if (Math.abs(dy) >= Math.abs(dx)) {
        this.player.facing = dy < 0 ? Direction.North : Direction.South;
      } else {
        this.player.facing = dx < 0 ? Direction.West : Direction.East;
      }

      const movePx = PLAYER_SPEED * dtSec;
      const result = moveWithCollision(
        this.currentSection,
        this.player.pixelX, this.player.pixelY,
        dx * movePx, dy * movePx,
      );

      this.player.pixelX = result.px;
      this.player.pixelY = result.py;

      // Update tile coords from center of hitbox
      const hitCenterX = this.player.pixelX + PLAYER_HITBOX_OX + PLAYER_HITBOX_W / 2;
      const hitCenterY = this.player.pixelY + PLAYER_HITBOX_OY + PLAYER_HITBOX_H / 2;
      this.player.tileX = Math.floor(hitCenterX / TILE_SIZE);
      this.player.tileY = Math.floor(hitCenterY / TILE_SIZE);
    }

    // Check for section exit
    this.checkSectionExit();

    // Check for automatic door entry/exit
    this.checkDoorTransition();
  }

  // ─── Section Exit Detection ──────────────────────────────────────────────

  private checkSectionExit(): void {
    if (this.currentSection.type !== SectionType.Overworld) return;

    const hitLeft = this.player.pixelX + PLAYER_HITBOX_OX;
    const hitTop = this.player.pixelY + PLAYER_HITBOX_OY;
    const hitRight = hitLeft + PLAYER_HITBOX_W;
    const hitBottom = hitTop + PLAYER_HITBOX_H;

    const sectionPixelW = this.currentSection.width * TILE_SIZE;
    const sectionPixelH = this.currentSection.height * TILE_SIZE;

    let exitDir: Direction | null = null;

    if (hitTop < 0) exitDir = Direction.North;
    else if (hitBottom > sectionPixelH) exitDir = Direction.South;
    else if (hitRight > sectionPixelW) exitDir = Direction.East;
    else if (hitLeft < 0) exitDir = Direction.West;

    if (!exitDir) return;

    // Verify there's an exit in this direction
    const exitDef = this.currentSection.exits.find(e => e.direction === exitDir);
    if (!exitDef) {
      // Push player back inside
      this.clampPlayerToSection();
      return;
    }

    // Verify player is aligned with exit tiles
    if (!this.isPlayerNearExit(exitDir, exitDef.tilePositions)) {
      this.clampPlayerToSection();
      return;
    }

    // Transition to next section
    const delta = directionDelta(exitDir);
    const newWX = this.currentSection.coord.wx + delta.dx;
    const newWY = this.currentSection.coord.wy + delta.dy;

    let nextSection = this.worldGraph.getSectionAt(newWX, newWY);
    if (!nextSection) {
      nextSection = generateOverworldSection(this.masterSeed, newWX, newWY, this.worldGraph);
    }

    const entryPos = this.calculateEntryPosition(exitDir, nextSection);
    this.currentSection = nextSection;
    this.setPlayerPosition(entryPos.x, entryPos.y);
  }

  private clampPlayerToSection(): void {
    const maxPx = (this.currentSection.width - 1) * TILE_SIZE;
    const maxPy = (this.currentSection.height - 1) * TILE_SIZE;
    this.player.pixelX = Math.max(0, Math.min(maxPx, this.player.pixelX));
    this.player.pixelY = Math.max(0, Math.min(maxPy, this.player.pixelY));
  }

  private isPlayerNearExit(dir: Direction, positions: number[]): boolean {
    // Check if the player's hitbox center aligns with any exit tile
    const hitCX = this.player.pixelX + PLAYER_HITBOX_OX + PLAYER_HITBOX_W / 2;
    const hitCY = this.player.pixelY + PLAYER_HITBOX_OY + PLAYER_HITBOX_H / 2;

    switch (dir) {
      case Direction.North:
      case Direction.South: {
        const tileX = Math.floor(hitCX / TILE_SIZE);
        return positions.includes(tileX);
      }
      case Direction.East:
      case Direction.West: {
        const tileY = Math.floor(hitCY / TILE_SIZE);
        return positions.includes(tileY);
      }
    }
  }

  private calculateEntryPosition(exitDir: Direction, targetSection: Section): { x: number; y: number } {
    const opposite = oppositeDirection(exitDir);
    const targetExit = targetSection.exits.find(e => e.direction === opposite);

    if (!targetExit) {
      return { x: Math.floor(targetSection.width / 2), y: Math.floor(targetSection.height / 2) };
    }

    const mid = targetExit.tilePositions[Math.floor(targetExit.tilePositions.length / 2)];

    switch (opposite) {
      case Direction.North: return { x: mid, y: 1 };
      case Direction.South: return { x: mid, y: targetSection.height - 2 };
      case Direction.East: return { x: targetSection.width - 2, y: mid };
      case Direction.West: return { x: 1, y: mid };
    }
  }

  // ─── Automatic door transitions ──────────────────────────────────────────

  private checkDoorTransition(): void {
    if (this.interactCooldown > 0) return;

    const tx = this.player.tileX;
    const ty = this.player.tileY;
    const doorDir = getDoorDirection(this.currentSection, tx, ty);
    if (!doorDir) return;

    this.interactCooldown = 300;

    if (this.currentSection.type === SectionType.Overworld) {
      this.enterBuilding(tx, ty);
    } else {
      this.exitBuilding();
    }
  }

  private enterBuilding(doorX: number, doorY: number): void {
    const buildingId = findBuildingAtDoor(this.currentSection, doorX, doorY);
    if (!buildingId) return;

    const building = this.currentSection.buildings.find(b => b.id === buildingId);
    if (!building) return;

    const intId = building.interiorSectionId!;
    let interior = this.worldGraph.getSection(intId);
    if (!interior) {
      interior = generateInteriorSection(building, this.currentSection.id, this.masterSeed);
      this.worldGraph.setSection(interior);
    }

    const entryPos = this.findInteriorSpawnPoint(interior);
    this.currentSection = interior;
    this.setPlayerPosition(entryPos.x, entryPos.y);
  }

  private findInteriorSpawnPoint(interior: Section): { x: number; y: number } {
    for (let y = 0; y < interior.height; y++) {
      for (let x = 0; x < interior.width; x++) {
        const def = getTileDef(interior.tiles[y][x].defId);
        if (def.isDoor) {
          const inward = oppositeDirection(def.doorDirection!);
          const d = directionDelta(inward);
          const spawnX = x + d.dx;
          const spawnY = y + d.dy;
          if (spawnX >= 0 && spawnX < interior.width &&
            spawnY >= 0 && spawnY < interior.height &&
            !isTileBlocking(interior, spawnX, spawnY)) {
            return { x: spawnX, y: spawnY };
          }
          return { x, y };
        }
      }
    }
    return { x: Math.floor(interior.width / 2), y: Math.floor(interior.height / 2) };
  }

  private exitBuilding(): void {
    if (!this.currentSection.linkedOverworldId) return;
    const overworld = this.worldGraph.getSection(this.currentSection.linkedOverworldId);
    if (!overworld) return;

    const buildingId = this.currentSection.linkedBuildingId;
    const building = overworld.buildings.find(b => b.id === buildingId);
    if (!building) return;

    const d = directionDelta(building.doorDirection);
    this.currentSection = overworld;
    this.setPlayerPosition(building.doorLocalX + d.dx, building.doorLocalY + d.dy);
  }

  // ─── Save / Load ────────────────────────────────────────────────────────

  private save(): void {
    saveToLocalStorage(
      this.worldGraph, this.masterSeed,
      this.currentSection.id, this.player.tileX, this.player.tileY
    );
    console.log('Game saved!');
  }

  private load(): void {
    const data = loadFromLocalStorage();
    if (!data) {
      console.log('No save found.');
      return;
    }

    this.worldGraph = data.worldGraph;
    this.masterSeed = data.masterSeed;
    const section = this.worldGraph.getSection(data.currentSectionId);
    if (section) {
      this.currentSection = section;
      this.setPlayerPosition(data.playerTileX, data.playerTileY);
      console.log('Game loaded!');
    }
  }

  // ─── Rendering ───────────────────────────────────────────────────────────

  private render(): void {
    const ctx = this.ctx;
    const section = this.currentSection;

    const canvasW = section.width * TILE_SIZE;
    const canvasH = section.height * TILE_SIZE;
    if (this.canvas.width !== canvasW || this.canvas.height !== canvasH) {
      this.canvas.width = canvasW;
      this.canvas.height = canvasH;
      ctx.imageSmoothingEnabled = false;
    }

    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvasW, canvasH);

    // Layer 0: Ground
    for (let y = 0; y < section.height; y++) {
      for (let x = 0; x < section.width; x++) {
        drawTileGround(ctx, section.tiles[y][x].defId, x * TILE_SIZE, y * TILE_SIZE);
      }
    }

    // Layer 1+2: Footprint objects and player, y-sorted by pixel position
    this.renderFootprintAndActorLayers(ctx, section);

    // Layer 3: Upper visuals (canopies)
    for (let y = 0; y < section.height; y++) {
      for (let x = 0; x < section.width; x++) {
        const upper = section.upperTiles[y][x];
        if (upper) {
          drawTileUpper(ctx, upper.defId, x * TILE_SIZE, y * TILE_SIZE);
        }
      }
    }

    // Layer 4: Building roofs (overworld only - hides interiors from above)
    if (section.type === SectionType.Overworld) {
      for (const b of section.buildings) {
        drawBuildingRoof(ctx, b.footprintX, b.footprintY, b.width, b.height,
          b.doorLocalX, b.doorLocalY);
      }
    }

    // Debug overlays
    if (this.debug.enabled) {
      this.renderDebugOverlays(ctx, section);
    }
  }

  private renderFootprintAndActorLayers(ctx: CanvasRenderingContext2D, section: Section): void {
    // The player's sort-row is based on their pixel Y bottom edge (feet)
    const playerSortY = this.player.pixelY + TILE_SIZE; // bottom of sprite
    let playerDrawn = false;

    for (let y = 0; y < section.height; y++) {
      const rowBottomPx = (y + 1) * TILE_SIZE;

      // Draw player if their feet are above this row's bottom edge
      if (!playerDrawn && playerSortY <= rowBottomPx) {
        drawPlayer(ctx, this.player.pixelX, this.player.pixelY);
        playerDrawn = true;
      }

      // Draw footprint tiles at this row
      for (let x = 0; x < section.width; x++) {
        const tile = section.tiles[y][x];
        const def = getTileDef(tile.defId);
        if (def.renderLayer >= 1) {
          drawTileFootprint(ctx, tile.defId, x * TILE_SIZE, y * TILE_SIZE);
        }
      }
    }

    // Draw player if not yet drawn (at the very bottom of the map)
    if (!playerDrawn) {
      drawPlayer(ctx, this.player.pixelX, this.player.pixelY);
    }
  }

  private renderDebugOverlays(ctx: CanvasRenderingContext2D, section: Section): void {
    if (this.debug.showCollision) {
      for (let y = 0; y < section.height; y++) {
        for (let x = 0; x < section.width; x++) {
          const def = getTileDef(section.tiles[y][x].defId);
          drawCollisionOverlay(ctx, x * TILE_SIZE, y * TILE_SIZE, def.blocksMovement);
        }
      }
      // Also draw player hitbox
      ctx.strokeStyle = 'rgba(0, 255, 255, 0.8)';
      ctx.lineWidth = 1;
      ctx.strokeRect(
        this.player.pixelX + PLAYER_HITBOX_OX + 0.5,
        this.player.pixelY + PLAYER_HITBOX_OY + 0.5,
        PLAYER_HITBOX_W - 1,
        PLAYER_HITBOX_H - 1,
      );
    }

    if (this.debug.showExits) {
      for (let y = 0; y < section.height; y++) {
        for (let x = 0; x < section.width; x++) {
          const def = getTileDef(section.tiles[y][x].defId);
          if (def.isExit && def.exitDirection) {
            drawExitOverlay(ctx, x * TILE_SIZE, y * TILE_SIZE, def.exitDirection);
          }
        }
      }
    }

    if (this.debug.showBuildingIds) {
      ctx.font = '9px monospace';
      ctx.fillStyle = '#ff0';
      for (const b of section.buildings) {
        ctx.fillText(b.id, b.footprintX * TILE_SIZE + 2, b.footprintY * TILE_SIZE - 2);
      }
    }

    let info = '';
    if (this.debug.showSectionCoords) {
      info += `Section: ${section.id} (${section.coord.wx}, ${section.coord.wy})\n`;
      info += `Type: ${section.type}\n`;
    }
    info += `Player tile: (${this.player.tileX}, ${this.player.tileY})`;
    info += `  px: (${this.player.pixelX.toFixed(1)}, ${this.player.pixelY.toFixed(1)})\n`;
    info += `Exits: ${section.exits.map(e => e.direction).join(', ')}\n`;
    info += `Buildings: ${section.buildings.length}\n`;

    if (this.debug.showFrontier && section.type === SectionType.Overworld) {
      const frontiers = this.worldGraph.getFrontierExits(section.coord.wx, section.coord.wy);
      info += `Frontier exits: ${frontiers.length}\n`;
    }

    info += `Sections generated: ${this.worldGraph.sections.size}\n`;
    info += `\nF1:Debug F2:Collision F3:Buildings F4:Frontier\nF5:Save F9:Load`;

    this.debugPanel.textContent = this.debug.enabled ? info : '';
  }
}
