import * as THREE from 'three';
import type { AnatomicalSystemId, QualityLevel } from '../types/anatomy';
import type { SemanticMaterialKey, SharedAnatomyMaterialPool, TissueMaterialCache } from './materials';
import { buildSculptedSalmon } from './salmonBuilder';

function getSegments(quality: QualityLevel): { radial: number; tubular: number; curve: number } {
  switch (quality) {
    case 'low':
      return { radial: 8, tubular: 12, curve: 14 };
    case 'medium':
      return { radial: 14, tubular: 20, curve: 22 };
    case 'high':
      return { radial: 22, tubular: 30, curve: 32 };
  }
}

function addPartMesh(
  parent: THREE.Group,
  geometry: THREE.BufferGeometry,
  materialPool: SharedAnatomyMaterialPool,
  matKey: SemanticMaterialKey,
  structureId: string,
  system: AnatomicalSystemId,
  pos: [number, number, number] = [0, 0, 0],
  rot: [number, number, number] = [0, 0, 0],
  scale: [number, number, number] = [1, 1, 1],
): THREE.Mesh {
  const mat = materialPool.get(matKey);
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.rotation.set(rot[0], rot[1], rot[2]);
  mesh.scale.set(scale[0], scale[1], scale[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.structureId = structureId;
  mesh.userData.system = system;
  mesh.userData.baseMaterial = mat;
  mesh.layers.enable(1); // Raycastable layer
  parent.add(mesh);
  return mesh;
}

function makeTube(
  points: [number, number, number][],
  radius: number,
  tubularSegments: number,
  radialSegments: number,
  closed = false,
): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
    closed,
  );
  return new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, closed);
}

function makeLimbSegment(
  a: [number, number, number],
  b: [number, number, number],
  rTop: number,
  rBottom: number,
  radialSegments: number,
): { geometry: THREE.BufferGeometry; center: [number, number, number]; quat: THREE.Quaternion } {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const dir = new THREE.Vector3().subVectors(vb, va);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(rTop, rBottom, len, radialSegments);
  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.clone().normalize(),
  );
  const center = va.clone().add(vb).multiplyScalar(0.5);
  return { geometry: geo, center: [center.x, center.y, center.z], quat };
}

function addOrientedLimb(
  parent: THREE.Group,
  a: [number, number, number],
  b: [number, number, number],
  rTop: number,
  rBottom: number,
  radial: number,
  pool: SharedAnatomyMaterialPool,
  matKey: SemanticMaterialKey,
  structureId: string,
  system: AnatomicalSystemId,
) {
  const { geometry, center, quat } = makeLimbSegment(a, b, rTop, rBottom, radial);
  const mesh = addPartMesh(parent, geometry, pool, matKey, structureId, system, center);
  mesh.quaternion.copy(quat);
  return mesh;
}

// =====================================================================
// DOMESTIC DOG (Canis lupus familiaris) — 27 Individually Selectable Parts
// =====================================================================
export function buildProceduralDog(
  pool: SharedAnatomyMaterialPool,
  quality: QualityLevel,
): THREE.Group {
  const root = new THREE.Group();
  root.name = 'creature-dog';
  const seg = getSegments(quality);

  // ---------------- 1. SKELETON ----------------
  const skelGroup = new THREE.Group();
  skelGroup.name = 'layer-skeleton';
  root.add(skelGroup);

  // Skull & Mandible (dog-skel-skull)
  addPartMesh(skelGroup, new THREE.SphereGeometry(0.155, seg.radial, seg.radial), pool, 'bone', 'dog-skel-skull', 'skeleton', [-0.82, 1.07, 0], [0, 0, -0.15], [1.22, 0.94, 0.88]);
  addPartMesh(skelGroup, new THREE.CylinderGeometry(0.058, 0.088, 0.25, seg.radial), pool, 'bone', 'dog-skel-skull', 'skeleton', [-1.03, 1.01, 0], [0, 0, Math.PI / 2 - 0.1], [0.85, 1, 0.95]);
  addPartMesh(skelGroup, new THREE.CylinderGeometry(0.036, 0.055, 0.23, seg.radial), pool, 'bone', 'dog-skel-skull', 'skeleton', [-0.99, 0.935, 0], [0, 0, Math.PI / 2 + 0.08], [0.55, 1, 0.8]);
  // Orbit arches
  for (const side of [-1, 1]) {
    addPartMesh(skelGroup, new THREE.TorusGeometry(0.042, 0.011, 8, seg.radial), pool, 'bone', 'dog-skel-skull', 'skeleton', [-0.89, 1.09, side * 0.078], [0, side * 0.4, 0]);
  }

  // Cervical Vertebrae (dog-skel-cervical)
  const cervicalPts: [number, number, number][] = [
    [-0.71, 1.04, 0],
    [-0.63, 0.98, 0],
    [-0.54, 0.90, 0],
    [-0.43, 0.85, 0],
  ];
  addPartMesh(skelGroup, makeTube(cervicalPts, 0.034, seg.tubular, seg.radial), pool, 'bone', 'dog-skel-cervical', 'skeleton');
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const x = THREE.MathUtils.lerp(-0.69, -0.45, t);
    const y = THREE.MathUtils.lerp(1.03, 0.86, t);
    addPartMesh(skelGroup, new THREE.BoxGeometry(0.03, 0.052, 0.068), pool, 'bone', 'dog-skel-cervical', 'skeleton', [x, y + 0.015, 0], [0, 0, 0.45]);
  }

  // Thoracic & Lumbar Spine (dog-skel-spine)
  const spinePts: [number, number, number][] = [
    [-0.43, 0.85, 0],
    [-0.22, 0.87, 0],
    [0.02, 0.855, 0],
    [0.26, 0.86, 0],
    [0.48, 0.84, 0],
    [0.58, 0.82, 0],
  ];
  addPartMesh(skelGroup, makeTube(spinePts, 0.036, seg.tubular, seg.radial), pool, 'bone', 'dog-skel-spine', 'skeleton');
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    const x = THREE.MathUtils.lerp(-0.40, 0.54, t);
    const y = 0.855 + Math.sin(t * Math.PI) * 0.018;
    const h = i < 6 ? 0.075 : 0.052;
    addPartMesh(skelGroup, new THREE.BoxGeometry(0.024, h, 0.022), pool, 'bone', 'dog-skel-spine', 'skeleton', [x, y + h * 0.55, 0], [0, 0, i < 8 ? -0.25 : 0.12]);
  }

  // Ribcage & Sternum (dog-skel-ribcage)
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const x = THREE.MathUtils.lerp(-0.37, 0.10, t);
    const depth = 0.16 + Math.sin(t * Math.PI * 0.85) * 0.07;
    const width = 0.115 + Math.sin(t * Math.PI * 0.85) * 0.055;
    for (const side of [-1, 1]) {
      const ribPts: [number, number, number][] = [
        [x, 0.85, side * 0.02],
        [x + 0.01, 0.77, side * width],
        [x + 0.02, 0.63, side * (width * 0.88)],
        [x + 0.03, 0.85 - depth * 1.48, side * 0.025],
      ];
      addPartMesh(skelGroup, makeTube(ribPts, 0.012, 12, 8), pool, 'bone', 'dog-skel-ribcage', 'skeleton');
    }
  }
  addPartMesh(
    skelGroup,
    makeTube(
      [
        [-0.38, 0.56, 0],
        [-0.16, 0.52, 0],
        [0.09, 0.56, 0],
      ],
      0.018,
      14,
      8,
    ),
    pool,
    'cartilage',
    'dog-skel-ribcage',
    'skeleton',
  );

  // Scapulas (dog-skel-scapula)
  for (const side of [-1, 1]) {
    addPartMesh(
      skelGroup,
      new THREE.BoxGeometry(0.11, 0.25, 0.022),
      pool,
      'bone',
      'dog-skel-scapula',
      'skeleton',
      [-0.36, 0.76, side * 0.175],
      [side * 0.12, 0, -0.35],
    );
  }

  // Forelimbs (dog-skel-forelimb)
  for (const side of [-1, 1]) {
    const z = side * 0.165;
    // Humerus
    addOrientedLimb(skelGroup, [-0.41, 0.65, z], [-0.28, 0.43, z], 0.028, 0.024, seg.radial, pool, 'bone', 'dog-skel-forelimb', 'skeleton');
    // Radius & Ulna
    addOrientedLimb(skelGroup, [-0.28, 0.43, z], [-0.31, 0.12, z], 0.024, 0.02, seg.radial, pool, 'bone', 'dog-skel-forelimb', 'skeleton');
    addPartMesh(skelGroup, new THREE.SphereGeometry(0.032, seg.radial, seg.radial), pool, 'bone', 'dog-skel-forelimb', 'skeleton', [-0.28, 0.43, z]);
  }

  // Pelvis (dog-skel-pelvis)
  addPartMesh(skelGroup, new THREE.BoxGeometry(0.24, 0.11, 0.24), pool, 'bone', 'dog-skel-pelvis', 'skeleton', [0.54, 0.79, 0], [0, 0, -0.32], [1, 0.85, 1]);
  for (const side of [-1, 1]) {
    addPartMesh(skelGroup, new THREE.SphereGeometry(0.042, seg.radial, seg.radial), pool, 'bone', 'dog-skel-pelvis', 'skeleton', [0.55, 0.75, side * 0.13]);
  }

  // Hindlimbs (dog-skel-hindlimb)
  for (const side of [-1, 1]) {
    const z = side * 0.16;
    // Femur
    addOrientedLimb(skelGroup, [0.55, 0.75, z], [0.43, 0.47, z], 0.03, 0.025, seg.radial, pool, 'bone', 'dog-skel-hindlimb', 'skeleton');
    // Tibia & Fibula
    addOrientedLimb(skelGroup, [0.43, 0.47, z], [0.59, 0.24, z], 0.025, 0.02, seg.radial, pool, 'bone', 'dog-skel-hindlimb', 'skeleton');
    // Metatarsals
    addOrientedLimb(skelGroup, [0.59, 0.24, z], [0.55, 0.1, z], 0.019, 0.017, seg.radial, pool, 'bone', 'dog-skel-hindlimb', 'skeleton');
    addPartMesh(skelGroup, new THREE.SphereGeometry(0.033, seg.radial, seg.radial), pool, 'bone', 'dog-skel-hindlimb', 'skeleton', [0.43, 0.47, z]);
  }

  // Tail (dog-skel-tail)
  const tailPts: [number, number, number][] = [
    [0.62, 0.82, 0],
    [0.78, 0.87, 0],
    [0.95, 0.96, 0],
    [1.08, 1.08, 0],
  ];
  addPartMesh(skelGroup, makeTube(tailPts, 0.018, seg.tubular, seg.radial), pool, 'bone', 'dog-skel-tail', 'skeleton');

  // Paws (dog-skel-paws)
  const pawPositions: [number, number, number][] = [
    [-0.33, 0.045, -0.165],
    [-0.33, 0.045, 0.165],
    [0.53, 0.045, -0.16],
    [0.53, 0.045, 0.16],
  ];
  for (const [px, py, pz] of pawPositions) {
    for (let toe = -1; toe <= 1; toe++) {
      addPartMesh(skelGroup, new THREE.SphereGeometry(0.02, 8, 8), pool, 'bone', 'dog-skel-paws', 'skeleton', [px - 0.035, py, pz + toe * 0.024], [0, 0, 0], [1.7, 0.65, 0.7]);
    }
  }

  // ---------------- 2. MUSCLES ----------------
  const muscGroup = new THREE.Group();
  muscGroup.name = 'layer-muscles';
  root.add(muscGroup);

  // Head masticatory muscles (dog-musc-head)
  for (const side of [-1, 1]) {
    addPartMesh(muscGroup, new THREE.SphereGeometry(0.075, seg.radial, seg.radial), pool, 'muscle', 'dog-musc-head', 'muscles', [-0.82, 1.01, side * 0.105], [0, 0, -0.2], [1.25, 0.9, 0.62]);
  }

  // Dorsal trapezius & latissimus (dog-musc-dorsal)
  addPartMesh(muscGroup, new THREE.SphereGeometry(0.22, seg.radial, seg.radial), pool, 'muscle', 'dog-musc-dorsal', 'muscles', [-0.22, 0.85, 0], [0, 0, -0.05], [1.9, 0.58, 0.95]);
  for (const side of [-1, 1]) {
    addPartMesh(muscGroup, new THREE.SphereGeometry(0.11, seg.radial, seg.radial), pool, 'muscle', 'dog-musc-dorsal', 'muscles', [-0.46, 0.91, side * 0.08], [0, 0, 0.5], [1.45, 0.72, 0.72]);
  }

  // Pectorals (dog-musc-pectoral)
  for (const side of [-1, 1]) {
    addPartMesh(muscGroup, new THREE.SphereGeometry(0.095, seg.radial, seg.radial), pool, 'muscle', 'dog-musc-pectoral', 'muscles', [-0.44, 0.64, side * 0.075], [0, 0, 0.25], [1.25, 0.85, 0.78]);
  }

  // Abdominal obliques (dog-musc-abdominal)
  addPartMesh(muscGroup, new THREE.SphereGeometry(0.18, seg.radial, seg.radial), pool, 'muscle', 'dog-musc-abdominal', 'muscles', [0.16, 0.68, 0], [0, 0, 0.06], [1.65, 0.86, 0.96]);

  // Forelimb muscles (dog-musc-forelimb)
  for (const side of [-1, 1]) {
    const z = side * 0.17;
    addOrientedLimb(muscGroup, [-0.41, 0.66, z], [-0.28, 0.43, z], 0.064, 0.048, seg.radial, pool, 'muscle', 'dog-musc-forelimb', 'muscles');
    addOrientedLimb(muscGroup, [-0.28, 0.43, z], [-0.31, 0.14, z], 0.046, 0.028, seg.radial, pool, 'muscle', 'dog-musc-forelimb', 'muscles');
  }

  // Hindlimb gluteus & quadriceps (dog-musc-hindlimb)
  for (const side of [-1, 1]) {
    const z = side * 0.165;
    addPartMesh(muscGroup, new THREE.SphereGeometry(0.115, seg.radial, seg.radial), pool, 'muscle', 'dog-musc-hindlimb', 'muscles', [0.54, 0.72, z * 0.92], [0, 0, -0.35], [1.2, 1.35, 0.78]);
    addOrientedLimb(muscGroup, [0.44, 0.48, z], [0.58, 0.24, z], 0.055, 0.03, seg.radial, pool, 'muscle', 'dog-musc-hindlimb', 'muscles');
  }

  // ---------------- 3. INTERNAL ORGANS ----------------
  const orgGroup = new THREE.Group();
  orgGroup.name = 'layer-organs';
  root.add(orgGroup);

  // Brain (dog-org-brain)
  addPartMesh(orgGroup, new THREE.SphereGeometry(0.088, seg.radial, seg.radial), pool, 'brain', 'dog-org-brain', 'organs', [-0.79, 1.09, 0], [0, 0, -0.1], [1.2, 0.85, 0.85]);

  // Trachea & Lungs (dog-org-lungs)
  addPartMesh(
    orgGroup,
    makeTube(
      [
        [-0.68, 0.92, 0],
        [-0.45, 0.76, 0],
        [-0.28, 0.72, 0],
      ],
      0.022,
      14,
      8,
    ),
    pool,
    'cartilage',
    'dog-org-lungs',
    'organs',
  );
  for (const side of [-1, 1]) {
    addPartMesh(orgGroup, new THREE.SphereGeometry(0.105, seg.radial, seg.radial), pool, 'lungs', 'dog-org-lungs', 'organs', [-0.21, 0.72, side * 0.068], [0, 0, 0.12], [1.55, 0.95, 0.65]);
  }

  // Heart (dog-org-heart)
  addPartMesh(orgGroup, new THREE.SphereGeometry(0.068, seg.radial, seg.radial), pool, 'heart', 'dog-org-heart', 'organs', [-0.27, 0.64, 0.02], [0, 0, 0.35], [0.95, 1.2, 0.88]);

  // Liver (dog-org-liver)
  addPartMesh(orgGroup, new THREE.SphereGeometry(0.095, seg.radial, seg.radial), pool, 'liver', 'dog-org-liver', 'organs', [-0.01, 0.68, 0], [0, 0, -0.15], [0.78, 1.05, 1.25]);

  // Stomach (dog-org-stomach)
  addPartMesh(orgGroup, new THREE.SphereGeometry(0.082, seg.radial, seg.radial), pool, 'stomach', 'dog-org-stomach', 'organs', [0.11, 0.67, 0.045], [0.2, 0, 0.25], [1.2, 0.88, 0.85]);

  // Intestines (dog-org-intestines)
  const intPts: [number, number, number][] = [
    [0.14, 0.62, 0.05],
    [0.24, 0.59, -0.05],
    [0.32, 0.65, 0.04],
    [0.24, 0.68, -0.04],
    [0.36, 0.61, 0.02],
    [0.45, 0.68, 0],
  ];
  addPartMesh(orgGroup, makeTube(intPts, 0.032, seg.tubular + 6, seg.radial), pool, 'intestines', 'dog-org-intestines', 'organs');

  // Kidneys (dog-org-kidneys)
  addPartMesh(orgGroup, new THREE.SphereGeometry(0.044, seg.radial, seg.radial), pool, 'kidneys', 'dog-org-kidneys', 'organs', [0.23, 0.77, -0.065], [0, 0, 0], [1.35, 0.82, 0.75]);
  addPartMesh(orgGroup, new THREE.SphereGeometry(0.044, seg.radial, seg.radial), pool, 'kidneys', 'dog-org-kidneys', 'organs', [0.28, 0.76, 0.065], [0, 0, 0], [1.35, 0.82, 0.75]);

  // ---------------- 4. SKIN & INTEGUMENT ----------------
  const skinGroup = new THREE.Group();
  skinGroup.name = 'layer-skin';
  root.add(skinGroup);

  // Head skin, ears, eyes, nose (dog-skin-head)
  addPartMesh(skinGroup, new THREE.SphereGeometry(0.175, seg.radial, seg.radial), pool, 'dogCoat', 'dog-skin-head', 'skin', [-0.81, 1.07, 0], [0, 0, -0.15], [1.22, 0.96, 0.92]);
  addPartMesh(skinGroup, new THREE.CylinderGeometry(0.072, 0.105, 0.25, seg.radial), pool, 'dogCoat', 'dog-skin-head', 'skin', [-1.03, 0.99, 0], [0, 0, Math.PI / 2 - 0.06], [0.85, 1, 0.96]);
  // Wet nose (truffe)
  addPartMesh(skinGroup, new THREE.SphereGeometry(0.038, 12, 12), pool, 'dogNose', 'dog-skin-head', 'skin', [-1.155, 1.01, 0], [0, 0, 0], [0.95, 0.8, 1.1]);
  // Floppy ears & eyes
  for (const side of [-1, 1]) {
    addPartMesh(skinGroup, new THREE.SphereGeometry(0.08, seg.radial, seg.radial), pool, 'dogCoat', 'dog-skin-head', 'skin', [-0.73, 1.02, side * 0.165], [side * 0.2, 0, 0.22], [0.85, 1.55, 0.35]);
    addPartMesh(skinGroup, new THREE.SphereGeometry(0.022, 10, 10), pool, 'dogEye', 'dog-skin-head', 'skin', [-0.94, 1.09, side * 0.095]);
  }

  // Torso & Neck coat (dog-skin-torso)
  addOrientedLimb(skinGroup, [-0.74, 1.02, 0], [-0.42, 0.80, 0], 0.145, 0.21, seg.radial, pool, 'dogCoat', 'dog-skin-torso', 'skin');
  addPartMesh(skinGroup, new THREE.SphereGeometry(0.245, seg.radial, seg.radial), pool, 'dogCoat', 'dog-skin-torso', 'skin', [-0.14, 0.72, 0], [0, 0, 0.04], [1.75, 1.0, 0.92]);
  addPartMesh(skinGroup, new THREE.SphereGeometry(0.225, seg.radial, seg.radial), pool, 'dogCoat', 'dog-skin-torso', 'skin', [0.34, 0.73, 0], [0, 0, -0.04], [1.55, 0.92, 0.88]);

  // Limbs & Paw pads (dog-skin-limbs)
  for (const side of [-1, 1]) {
    const zf = side * 0.17;
    addOrientedLimb(skinGroup, [-0.41, 0.68, zf], [-0.28, 0.43, zf], 0.082, 0.062, seg.radial, pool, 'dogCoat', 'dog-skin-limbs', 'skin');
    addOrientedLimb(skinGroup, [-0.28, 0.43, zf], [-0.31, 0.09, zf], 0.058, 0.042, seg.radial, pool, 'dogCoat', 'dog-skin-limbs', 'skin');
    addPartMesh(skinGroup, new THREE.SphereGeometry(0.055, seg.radial, seg.radial), pool, 'dogPawPad', 'dog-skin-limbs', 'skin', [-0.34, 0.036, zf], [0, 0, 0], [1.3, 0.65, 0.95]);

    const zh = side * 0.165;
    addOrientedLimb(skinGroup, [0.54, 0.75, zh], [0.43, 0.47, zh], 0.096, 0.068, seg.radial, pool, 'dogCoat', 'dog-skin-limbs', 'skin');
    addOrientedLimb(skinGroup, [0.43, 0.47, zh], [0.59, 0.24, zh], 0.066, 0.044, seg.radial, pool, 'dogCoat', 'dog-skin-limbs', 'skin');
    addOrientedLimb(skinGroup, [0.59, 0.24, zh], [0.55, 0.08, zh], 0.044, 0.038, seg.radial, pool, 'dogCoat', 'dog-skin-limbs', 'skin');
    addPartMesh(skinGroup, new THREE.SphereGeometry(0.055, seg.radial, seg.radial), pool, 'dogPawPad', 'dog-skin-limbs', 'skin', [0.52, 0.036, zh], [0, 0, 0], [1.3, 0.65, 0.95]);
  }

  // Tail coat (dog-skin-tail)
  addPartMesh(skinGroup, makeTube(tailPts, 0.044, seg.tubular, seg.radial), pool, 'dogCoat', 'dog-skin-tail', 'skin');

  return root;
}

// =====================================================================
// ATLANTIC SALMON (Salmo salar) — 19 Sculpted Morphometric Parts
// =====================================================================
export function buildProceduralSalmon(
  tissueCache: TissueMaterialCache,
  quality: QualityLevel,
): THREE.Group {
  return buildSculptedSalmon(tissueCache, quality);
}
