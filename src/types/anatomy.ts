export type LanguageCode = 'fr' | 'ar';

export type LearningLevel = 'beginner' | 'intermediate' | 'advanced';

export type AnatomicalSystemId = 'skeleton' | 'muscles' | 'organs' | 'skin';

export type ExplorationMode = 'guided' | 'layers' | 'dissection';

export type QualityLevel = 'low' | 'medium' | 'high';

export type CameraPreset = 'iso' | 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom';

export type AnimalCategory =
  | 'mammals'
  | 'fish'
  | 'birds'
  | 'reptiles'
  | 'amphibians'
  | 'humans';

export type AnatomicalAccuracyStatus =
  | 'ct-reconstructed'
  | 'veterinary-verified'
  | 'educational-schematic'
  | 'unverified'
  | 'missing';

export interface AssetManifestEntry {
  assetId: string;
  species: string;
  system: AnatomicalSystemId | 'all';
  format: 'glb' | 'gltf' | 'procedural-ts' | 'missing';
  source: string;
  author: string;
  license: string;
  licenseUrl: string;
  attribution: string;
  commercialUse: 'yes' | 'no' | 'conditional' | 'unknown';
  modificationAllowed: 'yes' | 'no' | 'conditional' | 'unknown';
  redistributionAllowed: 'yes' | 'no' | 'conditional' | 'unknown';
  anatomicalAccuracy: AnatomicalAccuracyStatus;
  optimizationStatus: 'optimized' | 'procedural-lod' | 'pending' | 'missing';
  localPath?: string;
  notes?: string;
}

export interface SourceReference {
  id: string;
  title: string;
  institution: string;
  url: string;
  license: string;
}

export type AnatomicalRegionId =
  | 'head-neck'
  | 'trunk-axial'
  | 'forelimb'
  | 'hindlimb'
  | 'tail-pelvic'
  | 'cardiorespiratory'
  | 'digestive'
  | 'urogenital'
  | 'nervous-sensory'
  | 'integument'
  | 'fins-propulsion';

export interface AnatomicalStructureMeta {
  id: string;
  speciesId: string;
  scientificName: string;
  parentId?: string;
  system: AnatomicalSystemId;
  region: AnatomicalRegionId;
  /** Levels in which this structure is exposed as an individually selectable node. */
  visibleInLevels: LearningLevel[];
  /** Minimum level required for this structure's 3D meshes to appear (hidden below this level). */
  minMeshLevel?: LearningLevel;
  /** Simplified color applied when acting as a Beginner grouped anatomical unit. */
  beginnerGroupColor?: string;
  meshIdentifiers: string[];
  relatedIds: string[];
  sourceRefIds: string[];
  accuracyStatus: AnatomicalAccuracyStatus;
  explodeVector: [number, number, number];
  cameraFocusOffset: [number, number, number];
}

export interface ProjectedAnnotation {
  structureId: string;
  x: number;
  y: number;
  isSelected: boolean;
  isRelated: boolean;
}

export type TissueKind = 'bone' | 'muscle' | 'organ' | 'skin';

export interface CreatureMetadata {
  id: string;
  scientificName: string;
  category: AnimalCategory;
  availability: 'available' | 'awaiting-assets';
  plateImage?: string;
  availableSystems: AnatomicalSystemId[];
  supportedLevels: LearningLevel[];
  assetIds: string[];
  glbUrl?: string;
  systemGlbUrls?: Partial<Record<AnatomicalSystemId, string>>;
  facing?: '-z' | '-x';
  defaultCameraTarget: [number, number, number];
  defaultCameraDistance: number;
  missingAssetsNoteKey?: string;
}

export type LayerVisibilityMode = 'visible' | 'ghost' | 'hidden';

export interface LayerState {
  skeleton: LayerVisibilityMode;
  muscles: LayerVisibilityMode;
  organs: LayerVisibilityMode;
  skin: LayerVisibilityMode;
}

export interface GuidedTourStep {
  structureId: string;
  system: AnatomicalSystemId;
  preset?: CameraPreset;
  durationMs: number;
}

export interface QuizQuestion {
  id: string;
  speciesId: string;
  level: LearningLevel;
  targetStructureId: string;
  type: 'identify-3d' | 'multiple-choice';
  options?: string[]; // structureIds or option keys
}

export interface LessonModule {
  id: string;
  speciesId: string;
  system: AnatomicalSystemId;
  level: LearningLevel;
  focusStructureIds: string[];
  estimatedMinutes: number;
}

export interface AchievementDef {
  id: string;
  conditionType: 'structures_explored' | 'stages_completed' | 'quizzes_passed' | 'species_explored';
  threshold: number;
}

export interface UserProgress {
  exploredStructures: Record<string, string[]>; // speciesId -> structureId[]
  completedGuidedStages: Record<string, number[]>; // speciesId -> stage numbers (1..4)
  quizScores: Record<string, { score: number; total: number; completedAt: string }>;
  completedLessons: string[];
  unlockedAchievements: string[];
}

export interface ValidationIssue {
  severity: 'error' | 'warning' | 'info';
  code: string;
  message: string;
  targetId?: string;
}

export interface ValidationReport {
  passed: boolean;
  checkedAt: string;
  summary: {
    creatures: number;
    structures: number;
    assets: number;
    errors: number;
    warnings: number;
  };
  issues: ValidationIssue[];
}
