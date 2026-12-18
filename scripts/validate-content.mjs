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

  // 1. Verify common key parity FR <-> AR
  const checkKeyParity = (objA, objB, prefix = '') => {
    for (const key of Object.keys(objA)) {
      const p = prefix ? `${prefix}.${key}` : key;
      if (!(key in objB)) {
        error(`Missing key in AR bundle: ${p}`);
      } else if (typeof objA[key] === 'object' && objA[key] !== null) {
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

  // 2. Verify structure translations & levels
  const structures = Object.keys(frAnatomy.structures || {});
  for (const sid of structures) {
    const frS = frAnatomy.structures[sid];
    const arS = arAnatomy.structures[sid];
    for (const lvl of ['beginner', 'intermediate', 'advanced']) {
      if (!frS?.levels?.[lvl]) error(`Missing FR level "${lvl}" on structure ${sid}`);
      if (!arS?.levels?.[lvl]) error(`Missing AR level "${lvl}" on structure ${sid}`);
    }
  }

  // 3. Verify structure IDs in registry exist in translations
  const structuresTs = fs.readFileSync(path.join(root, 'src/anatomy/structures.ts'), 'utf8');
  const idMatches = [...structuresTs.matchAll(/id:\s*'([^']+)'/g)].map((m) => m[1]);
  const seenIds = new Set();
  for (const id of idMatches) {
    if (seenIds.has(id)) error(`Duplicate structure ID in registry: ${id}`);
    seenIds.add(id);
    if (!frAnatomy.structures[id]) error(`Structure "${id}" missing from FR anatomy.json`);
    if (!arAnatomy.structures[id]) error(`Structure "${id}" missing from AR anatomy.json`);
  }

  // 4. Verify referenced GLB files in registry/manifest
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
