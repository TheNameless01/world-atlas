import { ACHIEVEMENTS } from '../education/curriculum';
import type { UserProgress } from '../types/anatomy';

const PROGRESS_STORAGE_KEY = 'anatomia_user_progress_v1';

const DEFAULT_PROGRESS: UserProgress = {
  exploredStructures: {},
  completedGuidedStages: {},
  quizScores: {},
  completedLessons: [],
  unlockedAchievements: [],
};

function evaluateAchievements(progress: UserProgress): string[] {
  const totalStructures = Object.values(progress.exploredStructures).reduce(
    (sum, list) => sum + list.length,
    0,
  );
  const maxStagesInOneSpecies = Math.max(
    0,
    ...Object.values(progress.completedGuidedStages).map((s) => s.length),
  );
  const quizzesPassed = Object.values(progress.quizScores).filter(
    (q) => q.total > 0 && q.score / q.total >= 0.5,
  ).length;
  const speciesExplored = Object.values(progress.exploredStructures).filter(
    (list) => list.length > 0,
  ).length;

  const unlocked: string[] = [];
  for (const ach of ACHIEVEMENTS) {
    if (ach.conditionType === 'structures_explored' && totalStructures >= ach.threshold) {
      unlocked.push(ach.id);
    } else if (ach.conditionType === 'stages_completed' && maxStagesInOneSpecies >= ach.threshold) {
      unlocked.push(ach.id);
    } else if (ach.conditionType === 'quizzes_passed' && quizzesPassed >= ach.threshold) {
      unlocked.push(ach.id);
    } else if (ach.conditionType === 'species_explored' && speciesExplored >= ach.threshold) {
      unlocked.push(ach.id);
    }
  }
  return unlocked;
}

export function loadProgress(): UserProgress {
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<UserProgress>;
    const merged: UserProgress = {
      exploredStructures: parsed.exploredStructures ?? {},
      completedGuidedStages: parsed.completedGuidedStages ?? {},
      quizScores: parsed.quizScores ?? {},
      completedLessons: parsed.completedLessons ?? [],
      unlockedAchievements: parsed.unlockedAchievements ?? [],
    };
    merged.unlockedAchievements = evaluateAchievements(merged);
    return merged;
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function saveProgress(progress: UserProgress): UserProgress {
  const updated: UserProgress = {
    ...progress,
    unlockedAchievements: evaluateAchievements(progress),
  };
  try {
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage quota errors
  }
  return updated;
}

export function recordStructureExplored(
  current: UserProgress,
  speciesId: string,
  structureId: string,
): UserProgress {
  const existing = current.exploredStructures[speciesId] ?? [];
  if (existing.includes(structureId)) return current;
  return saveProgress({
    ...current,
    exploredStructures: {
      ...current.exploredStructures,
      [speciesId]: [...existing, structureId],
    },
  });
}

export function recordGuidedStage(
  current: UserProgress,
  speciesId: string,
  stage: number,
): UserProgress {
  const existing = current.completedGuidedStages[speciesId] ?? [];
  if (existing.includes(stage)) return current;
  return saveProgress({
    ...current,
    completedGuidedStages: {
      ...current.completedGuidedStages,
      [speciesId]: [...existing, stage].sort((a, b) => a - b),
    },
  });
}

export function recordQuizScore(
  current: UserProgress,
  speciesId: string,
  score: number,
  total: number,
): UserProgress {
  return saveProgress({
    ...current,
    quizScores: {
      ...current.quizScores,
      [speciesId]: {
        score,
        total,
        completedAt: new Date().toISOString(),
      },
    },
  });
}

export function toggleLessonCompleted(current: UserProgress, lessonId: string): UserProgress {
  const exists = current.completedLessons.includes(lessonId);
  const completedLessons = exists
    ? current.completedLessons.filter((id) => id !== lessonId)
    : [...current.completedLessons, lessonId];
  return saveProgress({
    ...current,
    completedLessons,
  });
}

export function resetAllProgress(): UserProgress {
  const fresh: UserProgress = {
    exploredStructures: {},
    completedGuidedStages: {},
    quizScores: {},
    completedLessons: [],
    unlockedAchievements: [],
  };
  saveProgress(fresh);
  return fresh;
}
