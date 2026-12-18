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

// Leaf/canonical tour targets resolved dynamically by active learningLevel in ExplorerView
export const GUIDED_TOURS: Record<string, GuidedTourStep[]> = {
  dog: [
    { structureId: 'dog-skel-cranium', system: 'skeleton', preset: 'left', durationMs: 3200 },
    { structureId: 'dog-skel-ribs', system: 'skeleton', preset: 'iso', durationMs: 3200 },
    { structureId: 'dog-musc-quadriceps-femoris', system: 'muscles', preset: 'right', durationMs: 3200 },
    { structureId: 'dog-org-heart', system: 'organs', preset: 'left', durationMs: 3200 },
    { structureId: 'dog-org-liver', system: 'organs', preset: 'iso', durationMs: 3200 },
    { structureId: 'dog-skin-torso', system: 'skin', preset: 'iso', durationMs: 3200 },
  ],
  salmon: [
    { structureId: 'fish-skel-neurocranium', system: 'skeleton', preset: 'left', durationMs: 3200 },
    { structureId: 'fish-skel-spine-trunk', system: 'skeleton', preset: 'iso', durationMs: 3200 },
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
    focusStructureIds: ['dog-skel-spine', 'dog-skel-pelvis', 'dog-musc-hindlimb', 'dog-skel-limbs'],
    estimatedMinutes: 5,
  },
  {
    id: 'dog-cardiorespiratory',
    speciesId: 'dog',
    system: 'organs',
    level: 'intermediate',
    focusStructureIds: ['dog-skel-ribs', 'dog-org-heart', 'dog-org-great-vessels', 'dog-org-lungs', 'dog-org-trachea'],
    estimatedMinutes: 6,
  },
  {
    id: 'dog-neuro-biomechanics',
    speciesId: 'dog',
    system: 'organs',
    level: 'advanced',
    focusStructureIds: ['dog-org-brain-cerebrum', 'dog-org-brain-cerebellum', 'dog-skel-atlas', 'dog-musc-diaphragm', 'dog-musc-triceps-brachii'],
    estimatedMinutes: 8,
  },
  {
    id: 'salmon-buoyancy',
    speciesId: 'salmon',
    system: 'organs',
    level: 'beginner',
    focusStructureIds: ['fish-org-gills', 'fish-org-heart', 'fish-org-swim-bladder', 'fish-org-digestive'],
    estimatedMinutes: 5,
  },
  {
    id: 'salmon-swimming-muscles',
    speciesId: 'salmon',
    system: 'muscles',
    level: 'intermediate',
    focusStructureIds: ['fish-skel-spine-group', 'fish-musc-epaxial', 'fish-musc-hypaxial', 'fish-musc-caudal'],
    estimatedMinutes: 6,
  },
  {
    id: 'salmon-sensory-advanced',
    speciesId: 'salmon',
    system: 'skin',
    level: 'advanced',
    focusStructureIds: ['fish-skin-lateral-line', 'fish-org-otoliths', 'fish-org-spinal-cord', 'fish-musc-red-lateral', 'fish-org-gonads'],
    estimatedMinutes: 8,
  },
];

export const QUIZZES: QuizQuestion[] = [
  // Dog — Beginner
  {
    id: 'dog-b-q1',
    speciesId: 'dog',
    level: 'beginner',
    targetStructureId: 'dog-skel-ribcage',
    type: 'identify-3d',
    options: ['dog-skel-ribcage', 'dog-skel-pelvis', 'dog-skel-skull', 'dog-skel-limbs'],
  },
  {
    id: 'dog-b-q2',
    speciesId: 'dog',
    level: 'beginner',
    targetStructureId: 'dog-musc-hindlimb',
    type: 'identify-3d',
    options: ['dog-musc-hindlimb', 'dog-musc-forelimb', 'dog-musc-trunk-group', 'dog-skel-limbs'],
  },
  {
    id: 'dog-b-q3',
    speciesId: 'dog',
    level: 'beginner',
    targetStructureId: 'dog-org-heart',
    type: 'identify-3d',
    options: ['dog-org-heart', 'dog-org-lungs', 'dog-org-liver', 'dog-org-stomach'],
  },

  // Dog — Intermediate
  {
    id: 'dog-i-q1',
    speciesId: 'dog',
    level: 'intermediate',
    targetStructureId: 'dog-org-liver',
    type: 'identify-3d',
    options: ['dog-org-liver', 'dog-org-stomach', 'dog-org-pancreas', 'dog-org-spleen'],
  },
  {
    id: 'dog-i-q2',
    speciesId: 'dog',
    level: 'intermediate',
    targetStructureId: 'dog-skel-scapula',
    type: 'identify-3d',
    options: ['dog-skel-scapula', 'dog-skel-pelvis', 'dog-skel-cervical', 'dog-skel-forelimb'],
  },
  {
    id: 'dog-i-q3',
    speciesId: 'dog',
    level: 'intermediate',
    targetStructureId: 'dog-musc-quadriceps-group',
    type: 'identify-3d',
    options: ['dog-musc-quadriceps-group', 'dog-musc-hamstrings', 'dog-musc-gluteal', 'dog-musc-crus'],
  },

  // Dog — Advanced
  {
    id: 'dog-a-q1',
    speciesId: 'dog',
    level: 'advanced',
    targetStructureId: 'dog-skel-atlas',
    type: 'identify-3d',
    options: ['dog-skel-atlas', 'dog-skel-axis', 'dog-skel-hyoid', 'dog-skel-vertebra-c7'],
  },
  {
    id: 'dog-a-q2',
    speciesId: 'dog',
    level: 'advanced',
    targetStructureId: 'dog-musc-diaphragm',
    type: 'identify-3d',
    options: ['dog-musc-diaphragm', 'dog-musc-latissimus-dorsi', 'dog-musc-rectus-abdominis', 'dog-musc-serratus-ventralis'],
  },
  {
    id: 'dog-a-q3',
    speciesId: 'dog',
    level: 'advanced',
    targetStructureId: 'dog-org-brain-cerebellum',
    type: 'identify-3d',
    options: ['dog-org-brain-cerebellum', 'dog-org-brain-cerebrum', 'dog-org-brain-brainstem', 'dog-org-thyroid'],
  },

  // Salmon — Beginner
  {
    id: 'salmon-b-q1',
    speciesId: 'salmon',
    level: 'beginner',
    targetStructureId: 'fish-org-swim-bladder',
    type: 'identify-3d',
    options: ['fish-org-swim-bladder', 'fish-org-gills', 'fish-org-heart', 'fish-org-digestive'],
  },
  {
    id: 'salmon-b-q2',
    speciesId: 'salmon',
    level: 'beginner',
    targetStructureId: 'fish-musc-body',
    type: 'identify-3d',
    options: ['fish-musc-body', 'fish-skel-spine', 'fish-skin-body', 'fish-skel-fins'],
  },
  {
    id: 'salmon-b-q3',
    speciesId: 'salmon',
    level: 'beginner',
    targetStructureId: 'fish-org-gills',
    type: 'identify-3d',
    options: ['fish-org-gills', 'fish-org-brain', 'fish-org-heart', 'fish-skel-cranium'],
  },

  // Salmon — Intermediate
  {
    id: 'salmon-i-q1',
    speciesId: 'salmon',
    level: 'intermediate',
    targetStructureId: 'fish-skel-gill-arch',
    type: 'identify-3d',
    options: ['fish-skel-gill-arch', 'fish-skel-neurocranium', 'fish-skel-jaws', 'fish-skel-pectoral'],
  },
  {
    id: 'salmon-i-q2',
    speciesId: 'salmon',
    level: 'intermediate',
    targetStructureId: 'fish-musc-epaxial',
    type: 'identify-3d',
    options: ['fish-musc-epaxial', 'fish-musc-hypaxial', 'fish-musc-caudal', 'fish-musc-head'],
  },
  {
    id: 'salmon-i-q3',
    speciesId: 'salmon',
    level: 'intermediate',
    targetStructureId: 'fish-org-kidney',
    type: 'identify-3d',
    options: ['fish-org-kidney', 'fish-org-liver', 'fish-org-stomach', 'fish-org-swim-bladder'],
  },

  // Salmon — Advanced
  {
    id: 'salmon-a-q1',
    speciesId: 'salmon',
    level: 'advanced',
    targetStructureId: 'fish-org-otoliths',
    type: 'identify-3d',
    options: ['fish-org-otoliths', 'fish-org-brain', 'fish-org-spinal-cord', 'fish-skin-eyes'],
  },
  {
    id: 'salmon-a-q2',
    speciesId: 'salmon',
    level: 'advanced',
    targetStructureId: 'fish-musc-red-lateral',
    type: 'identify-3d',
    options: ['fish-musc-red-lateral', 'fish-musc-epaxial', 'fish-musc-hypaxial', 'fish-skin-lateral-line'],
  },
  {
    id: 'salmon-a-q3',
    speciesId: 'salmon',
    level: 'advanced',
    targetStructureId: 'fish-skel-pterygiophores',
    type: 'identify-3d',
    options: ['fish-skel-pterygiophores', 'fish-skel-fins', 'fish-skel-pelvic', 'fish-skel-ribs'],
  },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first-discovery', conditionType: 'structures_explored', threshold: 5 },
  { id: 'anatomist-15', conditionType: 'structures_explored', threshold: 15 },
  { id: 'master-builder', conditionType: 'stages_completed', threshold: 4 },
  { id: 'quiz-champion', conditionType: 'quizzes_passed', threshold: 1 },
  { id: 'comparative-explorer', conditionType: 'species_explored', threshold: 2 },
];
