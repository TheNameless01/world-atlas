import * as THREE from 'three';
import type { QualityLevel } from '../types/anatomy';
import type { TissueMaterialCache } from './materials';
import {
  addSalmonMesh,
  addSalmonSegment,
  buildMyomereFillet,
  makeSalmonTube,
  salmonHdAt,
  salmonHwAt,
  salmonXAt,
  salmonYcAt,
} from './salmonBuilder';

/**
 * Lazy-loaded Advanced LOD anatomical detail module for Atlantic Salmon (Salmo salar).
 * Only imported and attached when LearningLevel === 'advanced' to reduce initial parse & draw-call weight.
 */
export function attachSalmonAdvancedDetails(
  root: THREE.Group,
  cache: TissueMaterialCache,
  quality: QualityLevel,
): THREE.Mesh[] {
  const added: THREE.Mesh[] = [];
  const rad = quality === 'high' ? 14 : quality === 'medium' ? 10 : 7;

  const getLayer = (name: string): THREE.Group => {
    const found = root.getObjectByName(name);
    if (found instanceof THREE.Group) return found;
    const g = new THREE.Group();
    g.name = name;
    root.add(g);
    return g;
  };

  const skelGroup = getLayer('layer-skeleton');
  const muscGroup = getLayer('layer-muscles');
  const orgGroup = getLayer('layer-organs');
  const skinGroup = getLayer('layer-skin');

  const markLazy = (mesh: THREE.Mesh): THREE.Mesh => {
    mesh.userData.isAdvancedLazy = true;
    added.push(mesh);
    return mesh;
  };

  // 1. Branchiostegal Rays (fish-skel-branchiostegal) — ventral gill cover fan rays
  for (const side of [-1, 1]) {
    for (let b = 0; b < 6; b++) {
      const f = b / 5;
      const u0 = THREE.MathUtils.lerp(0.115, 0.175, f);
      const u1 = u0 + 0.048;
      markLazy(
        addSalmonSegment(
          skelGroup,
          [salmonXAt(u0), salmonYcAt(u0) - salmonHdAt(u0) * 0.72, side * salmonHwAt(u0) * 0.42],
          [salmonXAt(u1), salmonYcAt(u1) - salmonHdAt(u1) * 0.84, side * salmonHwAt(u1) * 0.56],
          0.0028,
          0.0014,
          5,
          cache,
          'bone',
          '#EAE0CE',
          'fish-skel-branchiostegal',
          'skeleton',
        ),
      );
    }
  }

  // 2. Intermuscular Pinbones (fish-skel-intermuscular) — fine epimuscular bones along septum
  for (let i = 0; i < 12; i++) {
    const u = THREE.MathUtils.lerp(0.28, 0.74, i / 11);
    const yBase = salmonYcAt(u) + salmonHdAt(u) * 0.14;
    for (const side of [-1, 1]) {
      markLazy(
        addSalmonSegment(
          skelGroup,
          [salmonXAt(u), yBase, side * 0.015],
          [salmonXAt(u + 0.025), yBase + salmonHdAt(u) * 0.24, side * salmonHwAt(u) * 0.58],
          0.0018,
          0.0009,
          4,
          cache,
          'bone',
          '#EFE6D5',
          'fish-skel-intermuscular',
          'skeleton',
        ),
      );
    }
  }

  // 3. Slow-Twitch Aerobic Red Lateral Muscle (fish-musc-red-lateral)
  for (const side of [-1, 1] as const) {
    markLazy(
      addSalmonMesh(
        muscGroup,
        buildMyomereFillet(0.24, 0.94, -0.11, 0.11, side, 34, 6, 0.945, 0.78, false, true),
        cache,
        'muscle',
        '#ffffff',
        true,
        true,
        'default',
        'fish-musc-red-lateral',
        'muscles',
      ),
    );
  }

  // 4. Dorsal Spinal Cord inside Neural Arch Canal (fish-org-spinal-cord)
  const cordPts: [number, number, number][] = [
    [salmonXAt(0.16), salmonYcAt(0.16) + 0.032, 0],
    [salmonXAt(0.38), salmonYcAt(0.38) + salmonHdAt(0.38) * 0.34, 0],
    [salmonXAt(0.65), salmonYcAt(0.65) + salmonHdAt(0.65) * 0.32, 0],
    [salmonXAt(0.95), salmonYcAt(0.95) + salmonHdAt(0.95) * 0.26, 0],
  ];
  markLazy(
    addSalmonMesh(
      orgGroup,
      makeSalmonTube(cordPts, 0.0055, 22, 8),
      cache,
      'organ',
      '#F2D6DA',
      false,
      false,
      'default',
      'fish-org-spinal-cord',
      'organs',
    ),
  );

  // 5. Paired Sagittal Otoliths (fish-org-otoliths) — calcium carbonate ear stones
  for (const side of [-1, 1]) {
    markLazy(
      addSalmonMesh(
        orgGroup,
        new THREE.SphereGeometry(0.011, rad, rad),
        cache,
        'bone',
        '#F7F4EA',
        false,
        false,
        'fish-eye',
        'fish-org-otoliths',
        'organs',
        [salmonXAt(0.145), salmonYcAt(0.145) + 0.016, side * 0.02],
        [0, side * 0.2, 0],
        [1.45, 0.85, 0.55],
      ),
    );
  }

  // 6. Physostomous Pneumatic Duct (fish-org-pneumatic-duct)
  const ductPts: [number, number, number][] = [
    [salmonXAt(0.28), salmonYcAt(0.28) - 0.02, 0],
    [salmonXAt(0.31), salmonYcAt(0.31) - 0.01, 0.006],
    [salmonXAt(0.34), salmonYcAt(0.34) - salmonHdAt(0.34) * 0.04, 0],
  ];
  markLazy(
    addSalmonMesh(
      orgGroup,
      makeSalmonTube(ductPts, 0.0055, 10, 6),
      cache,
      'organ',
      '#CBDCE6',
      false,
      false,
      'default',
      'fish-org-pneumatic-duct',
      'organs',
    ),
  );

  // 7. Emerald Gallbladder (fish-org-gallbladder) nestled under liver
  markLazy(
    addSalmonMesh(
      orgGroup,
      new THREE.SphereGeometry(0.016, rad, rad),
      cache,
      'organ',
      '#2E6F4E',
      false,
      false,
      'default',
      'fish-org-gallbladder',
      'organs',
      [salmonXAt(0.33), salmonYcAt(0.33) - salmonHdAt(0.33) * 0.42, 0.024],
      [0, 0, -0.3],
      [1.3, 0.85, 0.85],
    ),
  );

  // 8. Paired Gonads (fish-org-gonads) beneath swim bladder
  for (const side of [-1, 1]) {
    const gonadPts: [number, number, number][] = [
      [salmonXAt(0.36), salmonYcAt(0.36) - salmonHdAt(0.36) * 0.18, side * 0.018],
      [salmonXAt(0.49), salmonYcAt(0.49) - salmonHdAt(0.49) * 0.19, side * 0.022],
      [salmonXAt(0.61), salmonYcAt(0.61) - salmonHdAt(0.61) * 0.22, side * 0.014],
    ];
    markLazy(
      addSalmonMesh(
        orgGroup,
        makeSalmonTube(gonadPts, 0.011, 14, 8),
        cache,
        'organ',
        '#E9A389',
        false,
        false,
        'default',
        'fish-org-gonads',
        'organs',
      ),
    );
    markLazy(
      addSalmonMesh(
        orgGroup,
        new THREE.SphereGeometry(0.011, 8, 8),
        cache,
        'organ',
        '#E9A389',
        false,
        false,
        'default',
        'fish-org-gonads',
        'organs',
        gonadPts[0],
      ),
    );
    markLazy(
      addSalmonMesh(
        orgGroup,
        new THREE.SphereGeometry(0.01, 8, 8),
        cache,
        'organ',
        '#E9A389',
        false,
        false,
        'default',
        'fish-org-gonads',
        'organs',
        gonadPts[gonadPts.length - 1],
      ),
    );
  }

  // 9. Lateral Line Sensory Canal (fish-skin-lateral-line) along flanks
  for (const side of [-1, 1]) {
    const latPts: [number, number, number][] = [];
    for (let i = 0; i <= 14; i++) {
      const u = THREE.MathUtils.lerp(0.22, 0.985, i / 14);
      latPts.push([salmonXAt(u), salmonYcAt(u) + 0.002, side * (salmonHwAt(u) * 1.006)]);
    }
    markLazy(
      addSalmonMesh(
        skinGroup,
        makeSalmonTube(latPts, 0.004, 24, 6),
        cache,
        'skin',
        '#DCEAF2',
        false,
        false,
        'fish-eye',
        'fish-skin-lateral-line',
        'skin',
      ),
    );
  }

  return added;
}
