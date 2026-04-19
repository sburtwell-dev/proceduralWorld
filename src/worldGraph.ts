// ─── World Graph ──────────────────────────────────────────────────────────────
// Manages section connectivity, frontier tracking, and infinite expansion guarantee.

import {
  Section, WorldCoord, Direction, SectionType,
  sectionId, oppositeDirection, directionDelta, ExitDef,
} from './types';

export class WorldGraph {
  sections: Map<string, Section> = new Map();

  /** Get a section by id, or undefined */
  getSection(id: string): Section | undefined {
    return this.sections.get(id);
  }

  /** Store a section */
  setSection(section: Section): void {
    this.sections.set(section.id, section);
  }

  /** Get section at overworld coord, or undefined */
  getSectionAt(wx: number, wy: number): Section | undefined {
    return this.sections.get(sectionId(wx, wy));
  }

  /** Check if an overworld coord has been generated */
  hasSection(wx: number, wy: number): boolean {
    return this.sections.has(sectionId(wx, wy));
  }

  /**
   * Get all required exits for a section about to be generated at (wx, wy).
   * These are exits that MUST exist because a neighbor already has an exit
   * pointing into this coordinate.
   */
  getRequiredExits(wx: number, wy: number): Direction[] {
    const required: Direction[] = [];
    const neighbors: [Direction, number, number][] = [
      [Direction.North, wx, wy - 1],
      [Direction.South, wx, wy + 1],
      [Direction.East, wx + 1, wy],
      [Direction.West, wx - 1, wy],
    ];

    for (const [dir, nx, ny] of neighbors) {
      const neighbor = this.getSectionAt(nx, ny);
      if (neighbor) {
        const opposite = oppositeDirection(dir);
        // Check if neighbor has an exit pointing toward (wx, wy)
        if (neighbor.exits.some(e => e.direction === opposite)) {
          required.push(dir);
        }
      }
    }
    return required;
  }

  /**
   * Get directions that MUST NOT have exits because a neighbor exists
   * and does NOT have a matching exit back.
   */
  getForbiddenExits(wx: number, wy: number): Direction[] {
    const forbidden: Direction[] = [];
    const neighbors: [Direction, number, number][] = [
      [Direction.North, wx, wy - 1],
      [Direction.South, wx, wy + 1],
      [Direction.East, wx + 1, wy],
      [Direction.West, wx - 1, wy],
    ];

    for (const [dir, nx, ny] of neighbors) {
      const neighbor = this.getSectionAt(nx, ny);
      if (neighbor) {
        const opposite = oppositeDirection(dir);
        // If neighbor exists but does NOT have an exit pointing here, we can't have one pointing there
        if (!neighbor.exits.some(e => e.direction === opposite)) {
          forbidden.push(dir);
        }
      }
    }
    return forbidden;
  }

  /**
   * Count the number of frontier exits in the connected overworld region
   * that includes the section at (wx, wy).
   * A frontier exit = an exit pointing to coordinates with no generated section.
   */
  countFrontierExits(wx: number, wy: number): number {
    const visited = new Set<string>();
    const stack = [sectionId(wx, wy)];
    let frontierCount = 0;

    while (stack.length > 0) {
      const id = stack.pop()!;
      if (visited.has(id)) continue;
      visited.add(id);

      const section = this.sections.get(id);
      if (!section || section.type !== SectionType.Overworld) continue;

      for (const exit of section.exits) {
        const delta = directionDelta(exit.direction);
        const nx = section.coord.wx + delta.dx;
        const ny = section.coord.wy + delta.dy;
        const nId = sectionId(nx, ny);

        if (!this.sections.has(nId)) {
          frontierCount++;
        } else if (!visited.has(nId)) {
          stack.push(nId);
        }
      }
    }

    return frontierCount;
  }

  /**
   * Get all frontier exits in the connected region (for debug display).
   */
  getFrontierExits(wx: number, wy: number): Array<{ wx: number; wy: number; dir: Direction }> {
    const visited = new Set<string>();
    const stack = [sectionId(wx, wy)];
    const frontiers: Array<{ wx: number; wy: number; dir: Direction }> = [];

    while (stack.length > 0) {
      const id = stack.pop()!;
      if (visited.has(id)) continue;
      visited.add(id);

      const section = this.sections.get(id);
      if (!section || section.type !== SectionType.Overworld) continue;

      for (const exit of section.exits) {
        const delta = directionDelta(exit.direction);
        const nx = section.coord.wx + delta.dx;
        const ny = section.coord.wy + delta.dy;
        const nId = sectionId(nx, ny);

        if (!this.sections.has(nId)) {
          frontiers.push({ wx: section.coord.wx, wy: section.coord.wy, dir: exit.direction });
        } else if (!visited.has(nId)) {
          stack.push(nId);
        }
      }
    }

    return frontiers;
  }

  /**
   * After generating a new section, verify the infinite expansion invariant.
   * If the connected region has zero frontier exits, we must add one.
   * Returns the direction(s) that were force-added, or empty if no fix needed.
   */
  ensureExpansionInvariant(section: Section): Direction[] {
    if (section.type !== SectionType.Overworld) return [];

    const frontierCount = this.countFrontierExits(section.coord.wx, section.coord.wy);
    if (frontierCount > 0) return [];

    // Need to add at least one frontier exit to this section
    const forbidden = this.getForbiddenExits(section.coord.wx, section.coord.wy);
    const currentDirs = new Set(section.exits.map(e => e.direction));
    const allDirs: Direction[] = [Direction.North, Direction.South, Direction.East, Direction.West];

    const candidates = allDirs.filter(d => !currentDirs.has(d) && !forbidden.includes(d));

    if (candidates.length > 0) {
      // Add the first valid candidate as a new exit
      const added = candidates[0];
      return [added];
    }

    // Extremely unlikely: all 4 directions either already have exits or are forbidden
    // This means all neighbors exist and have matching exits - but then we'd have frontiers
    // through those neighbors. This should not happen, but as a fallback, return empty.
    return [];
  }
}
