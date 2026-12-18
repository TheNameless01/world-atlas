import { ASSET_MANIFEST, SOURCE_REFERENCES } from '../anatomy/manifest';
import { ANATOMICAL_STRUCTURES } from '../anatomy/structures';
import { CREATURES } from '../creatures/registry';
import { LESSONS, QUIZZES } from '../education/curriculum';
import { LOCALE_BUNDLES } from '../i18n/I18nProvider';
import type { ValidationIssue, ValidationReport } from '../types/anatomy';

export function validateAnatomyContent(): ValidationReport {
  const issues: ValidationIssue[] = [];

  // 1. Check duplicate Creature IDs & missing asset manifest links
  const creatureIds = new Set<string>();
  const assetIds = new Set(ASSET_MANIFEST.map((a) => a.assetId));
  const refIds = new Set(SOURCE_REFERENCES.map((r) => r.id));

  for (const creature of CREATURES) {
    if (creatureIds.has(creature.id)) {
      issues.push({
        severity: 'error',
        code: 'DUPLICATE_CREATURE_ID',
        message: `Duplicate creature ID: ${creature.id}`,
        targetId: creature.id,
      });
    }
    creatureIds.add(creature.id);

    for (const assetId of creature.assetIds) {
      if (!assetIds.has(assetId)) {
        issues.push({
          severity: 'error',
          code: 'MISSING_ASSET_MANIFEST',
          message: `Creature "${creature.id}" references missing asset "${assetId}".`,
          targetId: creature.id,
        });
      }
    }

    if (creature.availability === 'awaiting-assets') {
      issues.push({
        severity: 'info',
        code: 'SPECIES_AWAITING_ASSETS',
        message: `Species "${creature.id}" (${creature.scientificName}) is registered as awaiting verified local GLB assets.`,
        targetId: creature.id,
      });
    }

    // Check FR & AR translations for creature
    for (const lang of ['fr', 'ar'] as const) {
      const cTrans = (
        LOCALE_BUNDLES[lang].anatomy.creatures as Record<string, { name?: string }>
      )[creature.id];
      if (!cTrans || !cTrans.name) {
        issues.push({
          severity: 'error',
          code: 'MISSING_CREATURE_TRANSLATION',
          message: `Missing ${lang.toUpperCase()} translation for creature "${creature.id}".`,
          targetId: creature.id,
        });
      }
    }
  }

  // 2. Check duplicate Structure IDs, meshIdentifiers, translations, and sourceRefs
  const structureIds = new Set<string>();
  for (const s of ANATOMICAL_STRUCTURES) {
    if (structureIds.has(s.id)) {
      issues.push({
        severity: 'error',
        code: 'DUPLICATE_STRUCTURE_ID',
        message: `Duplicate structure ID: ${s.id}`,
        targetId: s.id,
      });
    }
    structureIds.add(s.id);

    if (!creatureIds.has(s.speciesId)) {
      issues.push({
        severity: 'error',
        code: 'ORPHAN_STRUCTURE',
        message: `Structure "${s.id}" references unknown species "${s.speciesId}".`,
        targetId: s.id,
      });
    }

    if (s.meshIdentifiers.length === 0) {
      issues.push({
        severity: 'error',
        code: 'MISSING_MESH_IDENTIFIER',
        message: `Structure "${s.id}" has no mapped meshIdentifier.`,
        targetId: s.id,
      });
    }

    for (const refId of s.sourceRefIds) {
      if (!refIds.has(refId)) {
        issues.push({
          severity: 'warning',
          code: 'UNKNOWN_SOURCE_REF',
          message: `Structure "${s.id}" references unknown source "${refId}".`,
          targetId: s.id,
        });
      }
    }

    for (const lang of ['fr', 'ar'] as const) {
      const sTrans = (
        LOCALE_BUNDLES[lang].anatomy.structures as Record<
          string,
          { name?: string; levels?: Record<string, string> }
        >
      )[s.id];
      if (!sTrans || !sTrans.name || !sTrans.levels?.beginner || !sTrans.levels?.intermediate || !sTrans.levels?.advanced) {
        issues.push({
          severity: 'error',
          code: 'MISSING_STRUCTURE_TRANSLATION',
          message: `Incomplete ${lang.toUpperCase()} translation or learning levels for "${s.id}".`,
          targetId: s.id,
        });
      }
    }
  }

  // 3. Check relatedIds & parentId integrity
  for (const s of ANATOMICAL_STRUCTURES) {
    if (s.parentId && !structureIds.has(s.parentId)) {
      issues.push({
        severity: 'error',
        code: 'BROKEN_PARENT_ID',
        message: `Structure "${s.id}" references unknown parentId "${s.parentId}".`,
        targetId: s.id,
      });
    }
    if (s.visibleInLevels.length === 0) {
      issues.push({
        severity: 'error',
        code: 'EMPTY_VISIBLE_LEVELS',
        message: `Structure "${s.id}" has empty visibleInLevels.`,
        targetId: s.id,
      });
    }
    for (const rel of s.relatedIds) {
      if (!structureIds.has(rel)) {
        issues.push({
          severity: 'warning',
          code: 'BROKEN_RELATED_ID',
          message: `Structure "${s.id}" links to unknown related structure "${rel}".`,
          targetId: s.id,
        });
      }
    }
  }

  // 4. Check Asset Manifest completeness & missing models
  for (const asset of ASSET_MANIFEST) {
    if (asset.format === 'missing' || asset.optimizationStatus === 'missing') {
      issues.push({
        severity: 'warning',
        code: 'ASSET_FILE_NOT_BUNDLED',
        message: `Asset "${asset.assetId}" (${asset.species}) is documented at ${asset.localPath ?? 'N/A'} but not yet bundled.`,
        targetId: asset.assetId,
      });
    }
    if (!asset.license || asset.license === 'unknown') {
      issues.push({
        severity: 'warning',
        code: 'UNKNOWN_ASSET_LICENSE',
        message: `Asset "${asset.assetId}" has an unverified license.`,
        targetId: asset.assetId,
      });
    }
  }

  // 5. Check Quizzes & Lessons reference valid structures at matching learning level
  const structureById = new Map(ANATOMICAL_STRUCTURES.map((s) => [s.id, s]));
  for (const q of QUIZZES) {
    const target = structureById.get(q.targetStructureId);
    if (!target) {
      issues.push({
        severity: 'error',
        code: 'INVALID_QUIZ_TARGET',
        message: `Quiz "${q.id}" targets unknown structure "${q.targetStructureId}".`,
        targetId: q.id,
      });
    } else if (!target.visibleInLevels.includes(q.level)) {
      issues.push({
        severity: 'error',
        code: 'QUIZ_LEVEL_MISMATCH',
        message: `Quiz "${q.id}" target "${q.targetStructureId}" is not exposed at level "${q.level}".`,
        targetId: q.id,
      });
    }
  }

  for (const l of LESSONS) {
    for (const sid of l.focusStructureIds) {
      if (!structureIds.has(sid)) {
        issues.push({
          severity: 'error',
          code: 'INVALID_LESSON_STRUCTURE',
          message: `Lesson "${l.id}" references unknown structure "${sid}".`,
          targetId: l.id,
        });
      }
    }
  }

  const errors = issues.filter((i) => i.severity === 'error').length;
  const warnings = issues.filter((i) => i.severity === 'warning').length;

  return {
    passed: errors === 0,
    checkedAt: new Date().toISOString(),
    summary: {
      creatures: CREATURES.length,
      structures: ANATOMICAL_STRUCTURES.length,
      assets: ASSET_MANIFEST.length,
      errors,
      warnings,
    },
    issues,
  };
}
