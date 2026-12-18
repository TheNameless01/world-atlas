import type {
  AchievementDef,
  GuidedTourStep,
  LayerState,
  LessonModule,
  QuizQuestion,
} from '../types/anatomy';

export const GUIDED_STAGES: Record<number, { layers: LayerState; highlightSystem: 'skeleton' | 'muscles' | 'organs' | 'skin' }> = {
  1: {
    highlightSystem: 'skeleton',
    layers: {
      skeleton: 'visible',
      muscles: 'hidden',
      organs: 'hidden',
      skin: 'hidden',
    },
  },
  2: {
    highlightSystem: 'muscles',
    layers: {
      skeleton: 'ghost',
      muscles: 'visible',
      organs: 'hidden',
      skin: 'hidden',
    },
  },
  3: {
    highlightSystem: 'organs',
    layers: {
      skeleton: 'ghost',
      muscles: 'hidden',
      organs: 'visible',
      skin: 'hidden',
    },
  },
  4: {
    highlightSystem: 'skin',
    layers: {
      skeleton: 'ghost',
      muscles: 'ghost',
      organs: 'ghost',
      skin: 'visible',
    },
  },
};

export const GUIDED_TOURS: Record<string, GuidedTourStep[]> = {
  dog: [
    { structureId: 'dog-skel-skull', system: 'skeleton', preset: 'left', durationMs: 3200 },
    { structureId: 'dog-skel-ribcage', system: 'skeleton', preset: 'iso', durationMs: 3200 },
    { structureId: 'dog-musc-hindlimb', system: 'muscles', preset: 'right', durationMs: 3200 },
    { structureId: 'dog-org-heart', system: 'organs', preset: 'left', durationMs: 3200 },
    { structureId: 'dog-org-liver', system: 'organs', preset: 'iso', durationMs: 3200 },
    { structureId: 'dog-skin-torso', system: 'skin', preset: 'iso', durationMs: 3200 },
  ],
  salmon: [
    { structureId: 'fish-skel-cranium', system: 'skeleton', preset: 'left', durationMs: 3200 },
    { structureId: 'fish-skel-spine', system: 'skeleton', preset: 'iso', durationMs: 3200 },
    { structureId: 'fish-musc-epaxial', system: 'muscles', preset: 'left', durationMs: 3200 },
    { structureId: 'fish-org-gills', system: 'organs', preset: 'left', durationMs: 3200 },
    { structureId: 'fish-org-swim-bladder', system: 'organs', preset: 'iso', durationMs: 3200 },
    { structureId: 'fish-skin-body', system: 'skin', preset: 'iso', durationMs: 3200 },
  ],
};

export const LESSONS: LessonModule[] = [
  {
    id: 'dog-locomotion',
    speciesId: 'dog',
    system: 'muscles',
    level: 'beginner',
    focusStructureIds: ['dog-skel-spine', 'dog-skel-hindlimb', 'dog-musc-hindlimb', 'dog-skel-paws'],
    estimatedMinutes: 5,
  },
  {
    id: 'dog-cardiorespiratory',
    speciesId: 'dog',
    system: 'organs',
    level: 'intermediate',
    focusStructureIds: ['dog-skel-ribcage', 'dog-org-heart', 'dog-org-lungs'],
    estimatedMinutes: 6,
  },
  {
    id: 'salmon-buoyancy',
    speciesId: 'salmon',
    system: 'organs',
    level: 'beginner',
    focusStructureIds: ['fish-org-gills', 'fish-org-heart', 'fish-org-swim-bladder'],
    estimatedMinutes: 5,
  },
];

export const QUIZZES: QuizQuestion[] = [
  {
    id: 'dog-q1',
    speciesId: 'dog',
    level: 'beginner',
    targetStructureId: 'dog-skel-ribcage',
    type: 'identify-3d',
    options: ['dog-skel-ribcage', 'dog-skel-pelvis', 'dog-skel-skull', 'dog-skel-scapula'],
  },
  {
    id: 'dog-q2',
    speciesId: 'dog',
    level: 'intermediate',
    targetStructureId: 'dog-org-liver',
    type: 'identify-3d',
    options: ['dog-org-liver', 'dog-org-heart', 'dog-org-stomach', 'dog-org-kidneys'],
  },
  {
    id: 'dog-q3',
    speciesId: 'dog',
    level: 'beginner',
    targetStructureId: 'dog-musc-hindlimb',
    type: 'identify-3d',
    options: ['dog-musc-hindlimb', 'dog-musc-forelimb', 'dog-musc-pectoral', 'dog-musc-head'],
  },
  {
    id: 'dog-q4',
    speciesId: 'dog',
    level: 'advanced',
    targetStructureId: 'dog-skel-cervical',
    type: 'identify-3d',
    options: ['dog-skel-cervical', 'dog-skel-spine', 'dog-skel-tail', 'dog-skel-skull'],
  },
  {
    id: 'salmon-q1',
    speciesId: 'salmon',
    level: 'beginner',
    targetStructureId: 'fish-org-swim-bladder',
    type: 'identify-3d',
    options: ['fish-org-swim-bladder', 'fish-org-gills', 'fish-org-heart', 'fish-org-kidney'],
  },
  {
    id: 'salmon-q2',
    speciesId: 'salmon',
    level: 'intermediate',
    targetStructureId: 'fish-org-gills',
    type: 'identify-3d',
    options: ['fish-org-gills', 'fish-org-brain', 'fish-org-digestive', 'fish-org-heart'],
  },
  {
    id: 'salmon-q3',
    speciesId: 'salmon',
    level: 'advanced',
    targetStructureId: 'fish-musc-caudal',
    type: 'identify-3d',
    options: ['fish-musc-caudal', 'fish-musc-epaxial', 'fish-musc-hypaxial', 'fish-musc-head'],
  },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first-discovery', conditionType: 'structures_explored', threshold: 5 },
  { id: 'anatomist-15', conditionType: 'structures_explored', threshold: 15 },
  { id: 'master-builder', conditionType: 'stages_completed', threshold: 4 },
  { id: 'quiz-champion', conditionType: 'quizzes_passed', threshold: 1 },
  { id: 'comparative-explorer', conditionType: 'species_explored', threshold: 2 },
];
