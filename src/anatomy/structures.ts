import type {
  AnatomicalStructureMeta,
  AnatomicalSystemId,
  LearningLevel,
} from '../types/anatomy';
import { DOG_STRUCTURES } from './dogHierarchy';
import { SALMON_STRUCTURES } from './salmonHierarchy';

export const ANATOMICAL_STRUCTURES: AnatomicalStructureMeta[] = [
  ...DOG_STRUCTURES,
  ...SALMON_STRUCTURES,
];

export const LEVEL_RANK: Record<LearningLevel, number> = {
  beginner: 1,
  intermediate: 2,
  advanced: 3,
};

const STRUCTURE_MAP = new Map<string, AnatomicalStructureMeta>(
  ANATOMICAL_STRUCTURES.map((s) => [s.id, s]),
);

export function isLevelAtLeast(current: LearningLevel, min?: LearningLevel): boolean {
  if (!min) return true;
  return LEVEL_RANK[current] >= LEVEL_RANK[min];
}

export function getStructuresBySpecies(speciesId: string): AnatomicalStructureMeta[] {
  return ANATOMICAL_STRUCTURES.filter((s) => s.speciesId === speciesId);
}

export function getStructuresForLevel(
  speciesId: string,
  level: LearningLevel,
): AnatomicalStructureMeta[] {
  return ANATOMICAL_STRUCTURES.filter(
    (s) => s.speciesId === speciesId && s.visibleInLevels.includes(level),
  );
}

export function getStructureById(id: string): AnatomicalStructureMeta | undefined {
  return STRUCTURE_MAP.get(id);
}

export function getStructuresBySystem(
  speciesId: string,
  system: AnatomicalSystemId,
  level?: LearningLevel,
): AnatomicalStructureMeta[] {
  return ANATOMICAL_STRUCTURES.filter(
    (s) =>
      s.speciesId === speciesId &&
      s.system === system &&
      (level ? s.visibleInLevels.includes(level) : true),
  );
}

/**
 * Resolves any fine-grained leaf structure ID (or parent node ID) to the
 * corresponding selectable structure at `level`, walking up `parentId` when needed,
 * or descending to its primary representative child if switching to a finer level.
 */
export function resolveStructureForLevel(structureId: string, level: LearningLevel): string {
  const start = STRUCTURE_MAP.get(structureId);
  if (!start) return structureId;
  if (start.visibleInLevels.includes(level)) return start.id;

  // Walk upward toward parent group if switching to a simpler level
  let cur: AnatomicalStructureMeta | undefined = start;
  const visited = new Set<string>();
  while (cur && cur.parentId && !visited.has(cur.id)) {
    visited.add(cur.id);
    const parent = STRUCTURE_MAP.get(cur.parentId);
    if (!parent) break;
    if (parent.visibleInLevels.includes(level)) {
      return parent.id;
    }
    cur = parent;
  }

  // Otherwise descend to the first child visible at the target level (switching finer)
  const queue: string[] = [start.id];
  const seen = new Set<string>(queue);
  while (queue.length > 0) {
    const pid = queue.shift()!;
    for (const candidate of ANATOMICAL_STRUCTURES) {
      if (candidate.parentId === pid && !seen.has(candidate.id)) {
        if (candidate.visibleInLevels.includes(level)) {
          return candidate.id;
        }
        seen.add(candidate.id);
        queue.push(candidate.id);
      }
    }
  }

  return structureId;
}

export function getStructureAncestors(id: string): AnatomicalStructureMeta[] {
  const ancestors: AnatomicalStructureMeta[] = [];
  let cur = STRUCTURE_MAP.get(id);
  const visited = new Set<string>();
  while (cur?.parentId && !visited.has(cur.id)) {
    visited.add(cur.id);
    const parent = STRUCTURE_MAP.get(cur.parentId);
    if (!parent) break;
    ancestors.unshift(parent);
    cur = parent;
  }
  return ancestors;
}

export function getStructureChildren(
  parentId: string,
  level?: LearningLevel,
): AnatomicalStructureMeta[] {
  return ANATOMICAL_STRUCTURES.filter(
    (s) => s.parentId === parentId && (level ? s.visibleInLevels.includes(level) : true),
  );
}

export function getBeginnerGroupColor(structureId: string): string | undefined {
  let cur = STRUCTURE_MAP.get(structureId);
  const visited = new Set<string>();
  while (cur && !visited.has(cur.id)) {
    if (cur.beginnerGroupColor) return cur.beginnerGroupColor;
    visited.add(cur.id);
    cur = cur.parentId ? STRUCTURE_MAP.get(cur.parentId) : undefined;
  }
  return undefined;
}
