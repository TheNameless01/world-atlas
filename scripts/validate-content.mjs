import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

function readJson(relPath) {
  const full = path.join(root, relPath);
  if (!fs.existsSync(full)) {
    throw new Error(`Missing required file: ${relPath}`);
  }
  return JSON.parse(fs.readFileSync(full, 'utf8'));
}

let errors = 0;
let warnings = 0;

function error(msg) {
  errors++;
  console.error(`[ERROR] ${msg}`);
}

function warn(msg) {
  warnings++;
  console.warn(`[WARN]  ${msg}`);
}

try {
  const frCommon = readJson('src/i18n/locales/fr/common.json');
  const arCommon = readJson('src/i18n/locales/ar/common.json');
  const frAnatomy = readJson('src/i18n/locales/fr/anatomy.json');
  const arAnatomy = readJson('src/i18n/locales/ar/anatomy.json');
  const frEducation = readJson('src/i18n/locales/fr/education.json');
  const arEducation = readJson('src/i18n/locales/ar/education.json');

  // 1. Verify key parity FR <-> AR across all locale files
  const checkKeyParity = (objA, objB, prefix = '') => {
    for (const key of Object.keys(objA)) {
      const p = prefix ? `${prefix}.${key}` : key;
      if (!(key in objB)) {
        error(`Missing key in AR bundle: ${p}`);
      } else if (typeof objA[key] === 'object' && objA[key] !== null && !Array.isArray(objA[key])) {
        checkKeyParity(objA[key], objB[key], p);
      }
    }
    for (const key of Object.keys(objB)) {
      const p = prefix ? `${prefix}.${key}` : key;
      if (!(key in objA)) {
        error(`Extra/unmatched key in AR bundle: ${p}`);
      }
    }
  };

  checkKeyParity(frCommon, arCommon, 'common');
  checkKeyParity(frAnatomy, arAnatomy, 'anatomy');
  checkKeyParity(frEducation, arEducation, 'education');

  // 2. Verify structure translations & levels in anatomy.json
  const structures = Object.keys(frAnatomy.structures || {});
  for (const sid of structures) {
    const frS = frAnatomy.structures[sid];
    const arS = arAnatomy.structures[sid];
    for (const reqField of ['name', 'location', 'function', 'importance']) {
      if (!frS?.[reqField]) error(`Missing FR field "${reqField}" on structure ${sid}`);
      if (!arS?.[reqField]) error(`Missing AR field "${reqField}" on structure ${sid}`);
    }
    for (const lvl of ['beginner', 'intermediate', 'advanced']) {
      if (!frS?.levels?.[lvl]) error(`Missing FR level "${lvl}" on structure ${sid}`);
      if (!arS?.levels?.[lvl]) error(`Missing AR level "${lvl}" on structure ${sid}`);
    }
  }

  // 3. Parse structures from dogHierarchy.ts & salmonHierarchy.ts
  const hierarchyFiles = [
    'src/anatomy/dogHierarchy.ts',
    'src/anatomy/salmonHierarchy.ts',
  ];
  const seenIds = new Set();
  const structureMap = new Map();

  for (const rel of hierarchyFiles) {
    const content = fs.readFileSync(path.join(root, rel), 'utf8');
    // Match each structure object header (`id: '...'`) and extract parentId / visibleInLevels / relatedIds nearby
    const blocks = content.split(/\n\s*\{\s*\n/).slice(1);
    for (const block of blocks) {
      const idMatch = block.match(/^\s*id:\s*'([^']+)'/);
      if (!idMatch) continue;
      const id = idMatch[1];
      if (seenIds.has(id)) error(`Duplicate structure ID in hierarchy: ${id}`);
      seenIds.add(id);

      const parentMatch = block.match(/parentId:\s*'([^']+)'/);
      const visibleMatch = block.match(/visibleInLevels:\s*\[([^\]]+)\]/);
      const visibleInLevels = visibleMatch
        ? [...visibleMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1])
        : [];

      structureMap.set(id, {
        id,
        parentId: parentMatch ? parentMatch[1] : undefined,
        visibleInLevels,
      });

      if (!frAnatomy.structures[id]) error(`Structure "${id}" missing from FR anatomy.json`);
      if (!arAnatomy.structures[id]) error(`Structure "${id}" missing from AR anatomy.json`);
    }
  }

  // Verify parentId integrity
  for (const [id, info] of structureMap.entries()) {
    if (info.parentId && !structureMap.has(info.parentId)) {
      error(`Structure "${id}" references unknown parentId "${info.parentId}"`);
    }
    if (info.visibleInLevels.length === 0) {
      error(`Structure "${id}" has empty visibleInLevels`);
    }
  }

  // 4. Verify LESSONS and QUIZZES in curriculum.ts against education.json & structureMap
  const curriculumTs = fs.readFileSync(path.join(root, 'src/education/curriculum.ts'), 'utf8');
  const lessonIds = [...curriculumTs.matchAll(/id:\s*'(dog-[a-z-]+|salmon-[a-z-]+)',\s*\n\s*speciesId:/g)].map(
    (m) => m[1],
  );
  for (const lid of lessonIds) {
    if (!frEducation.lessons?.[lid]) error(`Lesson "${lid}" missing from FR education.json`);
    if (!arEducation.lessons?.[lid]) error(`Lesson "${lid}" missing from AR education.json`);
  }

  const quizBlocks = curriculumTs.split(/id:\s*'((?:dog|salmon)-[bia]-q\d+)'/).slice(1);
  for (let i = 0; i < quizBlocks.length; i += 2) {
    const qid = quizBlocks[i];
    const body = quizBlocks[i + 1] ?? '';
    if (!frEducation.quizzes?.[qid]) error(`Quiz "${qid}" missing from FR education.json`);
    if (!arEducation.quizzes?.[qid]) error(`Quiz "${qid}" missing from AR education.json`);
    const lvlMatch = body.match(/level:\s*'([^']+)'/);
    const targetMatch = body.match(/targetStructureId:\s*'([^']+)'/);
    if (lvlMatch && targetMatch) {
      const targetInfo = structureMap.get(targetMatch[1]);
      if (!targetInfo) {
        error(`Quiz "${qid}" targets unknown structure "${targetMatch[1]}"`);
      } else if (!targetInfo.visibleInLevels.includes(lvlMatch[1])) {
        error(`Quiz "${qid}" target "${targetMatch[1]}" is not visible at level "${lvlMatch[1]}"`);
      }
    }
  }

  // 5. Verify referenced GLB files in registry/manifest
  const manifestTs = fs.readFileSync(path.join(root, 'src/anatomy/manifest.ts'), 'utf8');
  const localPaths = [...manifestTs.matchAll(/localPath:\s*'([^']+)'/g)].map((m) => m[1]);
  for (const lp of localPaths) {
    const diskPath = path.join(root, 'public', lp);
    if (!fs.existsSync(diskPath)) {
      warn(`Manifest declares localPath "${lp}" which is not yet bundled at public${lp}`);
    }
  }

  console.log(
    `\nValidation finished: ${seenIds.size} structures checked | ${errors} errors | ${warnings} warnings.`,
  );
  if (errors > 0) process.exit(1);
} catch (err) {
  console.error(err);
  process.exit(1);
}
