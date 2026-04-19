// ─── Save/Load System ─────────────────────────────────────────────────────────

import { WorldState, SerializableWorldState, Section } from './types';
import { WorldGraph } from './worldGraph';

/**
 * Serialize the world state to a JSON string.
 */
export function serializeWorld(
  worldGraph: WorldGraph,
  masterSeed: number,
  currentSectionId: string,
  playerTileX: number,
  playerTileY: number,
): string {
  const sections: Record<string, Section> = {};
  for (const [key, section] of worldGraph.sections) {
    sections[key] = section;
  }

  const state: SerializableWorldState = {
    masterSeed,
    sections,
    currentSectionId,
    playerTileX,
    playerTileY,
  };

  return JSON.stringify(state);
}

/**
 * Deserialize a JSON string back into world state.
 */
export function deserializeWorld(json: string): {
  worldGraph: WorldGraph;
  masterSeed: number;
  currentSectionId: string;
  playerTileX: number;
  playerTileY: number;
} {
  const state: SerializableWorldState = JSON.parse(json);

  const worldGraph = new WorldGraph();
  for (const [key, section] of Object.entries(state.sections)) {
    worldGraph.setSection(section);
  }

  return {
    worldGraph,
    masterSeed: state.masterSeed,
    currentSectionId: state.currentSectionId,
    playerTileX: state.playerTileX,
    playerTileY: state.playerTileY,
  };
}

/**
 * Save world to localStorage.
 */
export function saveToLocalStorage(
  worldGraph: WorldGraph,
  masterSeed: number,
  currentSectionId: string,
  playerTileX: number,
  playerTileY: number,
): void {
  const json = serializeWorld(worldGraph, masterSeed, currentSectionId, playerTileX, playerTileY);
  localStorage.setItem('procedural_game_save', json);
}

/**
 * Load world from localStorage, or null if no save exists.
 */
export function loadFromLocalStorage(): {
  worldGraph: WorldGraph;
  masterSeed: number;
  currentSectionId: string;
  playerTileX: number;
  playerTileY: number;
} | null {
  const json = localStorage.getItem('procedural_game_save');
  if (!json) return null;
  try {
    return deserializeWorld(json);
  } catch {
    return null;
  }
}

/**
 * Export save as downloadable JSON file.
 */
export function exportSaveFile(
  worldGraph: WorldGraph,
  masterSeed: number,
  currentSectionId: string,
  playerTileX: number,
  playerTileY: number,
): void {
  const json = serializeWorld(worldGraph, masterSeed, currentSectionId, playerTileX, playerTileY);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'procedural_game_save.json';
  a.click();
  URL.revokeObjectURL(url);
}
