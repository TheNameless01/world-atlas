import * as THREE from 'three';
import type { AnatomicalSystemId, QualityLevel } from '../types/anatomy';
import type { TissueKind, TissueMaterialCache, TissueSurfaceVariant } from './materials';

// Morphometric profile from threejs-procedural-animals (trout/salmonid standard)
// Columns: [u (0=snout..1=peduncle), dorsalHalfH/SL, ventralHalfH/SL, halfWidth/SL]
const SALMONID_PROFILE: [number, number, number, number][] = [
  [0.012, 0.016, 0.012, 0.012],
  [0.03, 0.028, 0.022, 0.022],
  [0.06, 0.0497, 0.0432, 0.034],
  [0.1, 0.0691, 0.0648, 0.045],
  [0.16, 0.0886, 0.0842, 0.055],
  [0.23, 0.1048, 0.1004, 0.062],
  [0.32, 0.1188, 0.1145, 0.066],
  [0.42, 0.1264, 0.1188, 0.066],
  [0.52, 0.121, 0.1112, 0.061],
  [0.62, 0.1058, 0.095, 0.053],
  [0.72, 0.0864, 0.0756, 0.042],
  [0.82, 0.068, 0.0594, 0.031],
  [0.9, 0.0572, 0.0508, 0.023],
  [0.96, 0.054, 0.0497, 0.018],
  [1.0, 0.0562, 0.054, 0.015],
];

const SL = 1.65;
const X_SNOUT = -0.92;
const Y_AXIS = 0.54;
const OP_U = 0.235;
const EYE_U = 0.072;
const EYE_Y = Y_AXIS + 0.03 * SL;
const EYE_R = 0.022 * SL;
const MOUTH_Y = Y_AXIS - 0.012 * SL;

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  const v =
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  const lo = Math.min(p1, p2);
  const hi = Math.max(p1, p2);
  const pad = (hi - lo) * 0.22;
  return Math.max(lo - pad, Math.min(hi + pad, v));
}

function sampleProfileCol(u: number, col: 1 | 2 | 3): number {
  const rows = SALMONID_PROFILE;
  const n = rows.length;
  if (u <= rows[0][0]) {
    return rows[0][col] * Math.sqrt(Math.max(0, u) / rows[0][0]);
  }
  if (u >= rows[n - 1][0]) {
    return rows[n - 1][col];
  }
  let i = 0;
  while (i < n - 2 && u > rows[i + 1][0]) i++;
  const t = (u - rows[i][0]) / (rows[i + 1][0] - rows[i][0]);
  const get = (idx: number) => rows[Math.max(0, Math.min(n - 1, idx))][col];
  return catmullRom(get(i - 1), get(i), get(i + 1), get(i + 2), t);
}

function xAt(u: number): number {
  return X_SNOUT + u * SL;
}

function topAt(u: number): number {
  return sampleProfileCol(u, 1) * SL;
}

function botAt(u: number): number {
  return sampleProfileCol(u, 2) * SL;
}

function hwAt(u: number): number {
  return sampleProfileCol(u, 3) * SL;
}

function ycAt(u: number): number {
  return Y_AXIS + (topAt(u) - botAt(u)) * 0.5;
}

function hdAt(u: number): number {
  return (topAt(u) + botAt(u)) * 0.5;
}

function opEdgeU(e: number): number {
  const ec = THREE.MathUtils.clamp(e, -1.1, 1.1);
  return OP_U - 0.03 * ec * ec;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function hash2(a: number, b: number): number {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

/** Evaluates realistic outer salmonid skin surface point at longitudinal u (0..1) and angle theta (0..2PI). */
function evalSkinSurface(u: number, theta: number): { pos: THREE.Vector3; e: number; sideSign: number } {
  const e = Math.cos(theta); // +1 dorsal, -1 ventral
  const sinT = Math.sin(theta); // +1 left (+Z), -1 right (-Z)
  const yc = ycAt(u);
  const hd = hdAt(u);
  const hw = hwAt(u);

  // Hydrodynamic teardrop cross-section: sharper dorsal keel, fuller mid-flank
  const keelTaper = 1.0 - 0.14 * e - 0.08 * e * e;
  let y = yc + e * hd;
  let z = sinT * hw * Math.max(0.35, keelTaper);
  let x = xAt(u);

  // Gentle caudal peduncle lateral compression near tail
  const peduncleCompress = smoothstep(0.74, 0.98, u);
  z *= 1 - 0.14 * peduncleCompress * (1 - e * e * 0.4);

  // Subtle operculum (gill cover) overlapping ridge on flanks
  const opE = opEdgeU(e);
  const flankMask = smoothstep(0.28, 0.65, Math.abs(sinT)) * (1 - smoothstep(0.72, 0.96, Math.abs(e)));
  if (u > 0.12 && u < opE + 0.025) {
    const opArch = smoothstep(0.12, 0.19, u) * (1 - smoothstep(opE - 0.004, opE + 0.008, u));
    z += Math.sign(sinT) * opArch * flankMask * 0.008 * SL;
  }

  // Slight socket recess around the orbital eye
  const dxEye = x - xAt(EYE_U);
  const dyEye = y - EYE_Y;
  const distEye = Math.hypot(dxEye, dyEye);
  if (distEye < EYE_R * 1.45 && Math.abs(sinT) > 0.35) {
    const socketDepth = (1 - smoothstep(EYE_R * 0.55, EYE_R * 1.45, distEye)) * 0.009 * SL;
    z -= Math.sign(sinT) * socketDepth;
  }

  // Subtle mouth line groove along jaw cleft
  if (u > 0.006 && u < 0.105) {
    const dyMouth = Math.abs(y - MOUTH_Y);
    const lipMask = (1 - smoothstep(0.001, 0.008 * SL, dyMouth)) * smoothstep(0.006, 0.025, u) * (1 - smoothstep(0.08, 0.105, u));
    z *= 1 - lipMask * 0.14;
    if (u < 0.024 && y < MOUTH_Y) {
      // Subtle Atlantic salmon lower jaw kype tip
      x -= (1 - u / 0.024) * 0.006 * SL;
    }
  }

  return { pos: new THREE.Vector3(x, y, z), e, sideSign: sinT };
}

function addSalmonMesh(
  parent: THREE.Group,
  geometry: THREE.BufferGeometry,
  cache: TissueMaterialCache,
  kind: TissueKind,
  hexColor: string,
  hasVertexColor: boolean,
  hasFibre: boolean,
  surfaceVariant: TissueSurfaceVariant,
  structureId: string,
  system: AnatomicalSystemId,
  pos: [number, number, number] = [0, 0, 0],
  rot: [number, number, number] = [0, 0, 0],
  scale: [number, number, number] = [1, 1, 1],
): THREE.Mesh {
  const mat = cache.get(kind, hexColor, hasVertexColor, hasFibre, surfaceVariant);
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.rotation.set(rot[0], rot[1], rot[2]);
  mesh.scale.set(scale[0], scale[1], scale[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.structureId = structureId;
  mesh.userData.system = system;
  mesh.userData.baseMaterial = mat;
  mesh.layers.enable(1);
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

function addSegment(
  parent: THREE.Group,
  a: [number, number, number],
  b: [number, number, number],
  rTop: number,
  rBottom: number,
  radial: number,
  cache: TissueMaterialCache,
  kind: TissueKind,
  hexColor: string,
  structureId: string,
  system: AnatomicalSystemId,
): THREE.Mesh {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const dir = new THREE.Vector3().subVectors(vb, va);
  const len = Math.max(1e-4, dir.length());
  const geo = new THREE.CylinderGeometry(rTop, rBottom, len, radial);
  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.normalize(),
  );
  const center = va.add(vb).multiplyScalar(0.5);
  const mesh = addSalmonMesh(
    parent,
    geo,
    cache,
    kind,
    hexColor,
    false,
    false,
    'default',
    structureId,
    system,
    [center.x, center.y, center.z],
  );
  mesh.quaternion.copy(quat);
  return mesh;
}

/** Builds a high-resolution vertex-colored lofted body or head hull over u range. */
function buildSalmonHullSegment(
  uStart: number,
  uEnd: number,
  uSteps: number,
  thetaSteps: number,
  isHead: boolean,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const colBack = new THREE.Color(0x2d4354);
  const colUpper = new THREE.Color(0x5f7b8e);
  const colMid = new THREE.Color(0xb8c6cf);
  const colBelly = new THREE.Color(0xf0f4f6);
  const colCheek = new THREE.Color(0xc5959b);
  const colLatLine = new THREE.Color(0xe6eff4);
  const colSpot = new THREE.Color(0x1b2128);
  const colLip = new THREE.Color(0x4c5860);
  const tmp = new THREE.Color();

  // Pre-seed deterministic salmonid spots on upper flank & operculum
  const spots: { u: number; e: number; r: number }[] = [];
  for (let s = 0; s < 72; s++) {
    const su = 0.16 + hash2(s, 1.3) * 0.76;
    const se = 0.08 + hash2(s, 5.7) * 0.74;
    const sr = 0.0055 + hash2(s, 9.1) * 0.0055;
    spots.push({ u: su, e: se, r: sr });
  }

  for (let iu = 0; iu <= uSteps; iu++) {
    const fu = iu / uSteps;
    const uRaw = THREE.MathUtils.lerp(uStart, uEnd, fu);
    for (let it = 0; it <= thetaSteps; it++) {
      const theta = (it / thetaSteps) * Math.PI * 2;
      const e = Math.cos(theta);
      const opU = opEdgeU(e);
      const u = isHead
        ? THREE.MathUtils.lerp(0.003, opU + 0.004, fu)
        : THREE.MathUtils.lerp(opU - 0.004, 1.0, fu);

      const { pos, sideSign } = evalSkinSurface(u, theta);
      positions.push(pos.x, pos.y, pos.z);

      // Countershading color gradient
      if (e >= 0.45) {
        tmp.copy(colUpper).lerp(colBack, smoothstep(0.45, 0.95, e));
      } else if (e >= -0.05) {
        tmp.copy(colMid).lerp(colUpper, smoothstep(-0.05, 0.45, e));
      } else if (e >= -0.58) {
        tmp.copy(colBelly).lerp(colMid, smoothstep(-0.58, -0.05, e));
      } else {
        tmp.copy(colBelly);
      }

      if (isHead) {
        // Cheek rosy-silver blush + operculum rear dark crease + jaw lip line
        const cheek = (1 - smoothstep(0.15, 0.55, Math.abs(e + 0.08))) * smoothstep(0.11, 0.19, u) * (1 - smoothstep(0.21, opU, u));
        tmp.lerp(colCheek, cheek * 0.34 * Math.abs(sideSign));
        const du = opU - u;
        if (du < 0.012 && Math.abs(sideSign) > 0.3) {
          tmp.multiplyScalar(0.84 + 0.16 * (du / 0.012));
        }
        const lipZone = (1 - smoothstep(0.002, 0.01 * SL, Math.abs(pos.y - MOUTH_Y))) * (1 - smoothstep(0.075, 0.108, u));
        tmp.lerp(colLip, lipZone * 0.55);
      } else {
        // Overlapping body scales pattern (diamond lattice)
        const scalePhaseU = u * 86;
        const scalePhaseE = e * 24 + (Math.floor(scalePhaseU) % 2) * 0.5;
        const su = scalePhaseU - Math.floor(scalePhaseU) - 0.5;
        const se = scalePhaseE - Math.floor(scalePhaseE) - 0.5;
        const rimDist = Math.hypot(su, se);
        const scaleEdge = smoothstep(0.32, 0.55, rimDist);
        tmp.multiplyScalar(1.03 - scaleEdge * 0.09);

        // Pale iridescent lateral line canal
        const latMask = (1 - smoothstep(0.015, 0.052, Math.abs(e))) * Math.abs(sideSign);
        tmp.lerp(colLatLine, latMask * 0.45);
      }

      // Melanophore spots above lateral line (especially Atlantic salmon dorsal flank)
      if (e > 0.04 && Math.abs(sideSign) > 0.25) {
        const sideSeed = sideSign >= 0 ? 0 : 17;
        for (let s = 0; s < spots.length; s++) {
          const sp = spots[(s + sideSeed) % spots.length];
          const du = u - sp.u;
          const de = (e - sp.e) * 0.32;
          const d = Math.hypot(du, de);
          if (d < sp.r) {
            const spotStrength = (1 - smoothstep(sp.r * 0.45, sp.r, d)) * 0.72;
            tmp.lerp(colSpot, spotStrength);
          }
        }
      }

      colors.push(tmp.r, tmp.g, tmp.b);
      void uRaw;
    }
  }

  const rowLen = thetaSteps + 1;
  for (let iu = 0; iu < uSteps; iu++) {
    for (let it = 0; it < thetaSteps; it++) {
      const a = iu * rowLen + it;
      const b = a + 1;
      const c = (iu + 1) * rowLen + it;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  // Cap snout tip smoothly on head mesh, or peduncle base cleanly on body mesh
  if (isHead) {
    const snoutCenterIdx = positions.length / 3;
    positions.push(xAt(0), MOUTH_Y + 0.004 * SL, 0);
    colors.push(colUpper.r, colUpper.g, colUpper.b);
    for (let it = 0; it < thetaSteps; it++) {
      indices.push(snoutCenterIdx, it + 1, it);
    }
  } else {
    const tailCenterIdx = positions.length / 3;
    positions.push(xAt(1.004), ycAt(1.0), 0);
    colors.push(colMid.r, colMid.g, colMid.b);
    const lastRingStart = uSteps * rowLen;
    for (let it = 0; it < thetaSteps; it++) {
      indices.push(tailCenterIdx, lastRingStart + it, lastRingStart + it + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Builds a sculpted 3D double-sided fin membrane with ray ridges & tapered thickness. */
function buildRayedFinGeometry(
  rays: { base: THREE.Vector3; tip: THREE.Vector3; lateralCurve?: number }[],
  alongSteps: number,
  thickness: number,
  baseHex: number,
  tipHex: number,
  spotted = false,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const cBase = new THREE.Color(baseHex);
  const cTip = new THREE.Color(tipHex);
  const cSpot = new THREE.Color(0x1f262e);
  const tmp = new THREE.Color();

  const numRays = rays.length;
  // Build front (+side) and back (-side) surfaces around ray skeleton so normals & thickness read cleanly
  const buildSide = (normalSign: number) => {
    const baseVertex = positions.length / 3;
    for (let ir = 0; ir < numRays; ir++) {
      const ray = rays[ir];
      const fRay = ir / Math.max(1, numRays - 1);
      const dir = new THREE.Vector3().subVectors(ray.tip, ray.base);
      // Approximate normal out of fin plane
      const approxUp = Math.abs(dir.z) < 0.7 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
      const outN = approxUp.clone().multiplyScalar(normalSign);

      for (let ia = 0; ia <= alongSteps; ia++) {
        const fa = ia / alongSteps;
        const p = ray.base.clone().lerp(ray.tip, fa);
        if (ray.lateralCurve) {
          p.z += Math.sin(fa * Math.PI * 0.7) * ray.lateralCurve;
        }
        // Subtle ray ridge bulge
        const taper = (1 - fa * 0.85) * (0.65 + 0.35 * Math.sin(fRay * Math.PI));
        p.addScaledVector(outN, thickness * 0.5 * taper);
        positions.push(p.x, p.y, p.z);

        tmp.copy(cBase).lerp(cTip, smoothstep(0.15, 0.95, fa));
        // Subtle alternating ray lines
        const rayStripe = 0.92 + 0.08 * Math.sin(fRay * numRays * Math.PI * 2);
        tmp.multiplyScalar(rayStripe);
        if (spotted && fa > 0.2 && fa < 0.82 && hash2(ir * 3.1, ia * 7.4) > 0.76) {
          tmp.lerp(cSpot, 0.65);
        }
        colors.push(tmp.r, tmp.g, tmp.b);
      }
    }
    const stride = alongSteps + 1;
    for (let ir = 0; ir < numRays - 1; ir++) {
      for (let ia = 0; ia < alongSteps; ia++) {
        const a = baseVertex + ir * stride + ia;
        const b = a + 1;
        const c = baseVertex + (ir + 1) * stride + ia;
        const d = c + 1;
        if (normalSign > 0) {
          indices.push(a, b, c, b, d, c);
        } else {
          indices.push(a, c, b, b, c, d);
        }
      }
    }
  };

  buildSide(1);
  buildSide(-1);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Builds lateral W-shaped myomere muscle fillet strictly inside skin hull & outside ribs. */
function buildMyomereFillet(
  uStart: number,
  uEnd: number,
  eMin: number,
  eMax: number,
  sideSign: 1 | -1,
  uSteps: number,
  eSteps: number,
  outerScale: number,
  innerScale: number,
  darkLateralRedBand: boolean,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const fibres: number[] = [];
  const indices: number[] = [];

  const colPink = new THREE.Color(0xda7268);
  const colDeepPink = new THREE.Color(0xc1524b);
  const colSeptum = new THREE.Color(0xf0d2c8);
  const colRedMuscle = new THREE.Color(0x8e2e32);
  const tmp = new THREE.Color();

  const pushSide = (scaleSurf: number, reverseWind: boolean) => {
    const startIdx = positions.length / 3;
    for (let iu = 0; iu <= uSteps; iu++) {
      const u = THREE.MathUtils.lerp(uStart, uEnd, iu / uSteps);
      const yc = ycAt(u);
      const hd = hdAt(u);
      const hw = hwAt(u);

      for (let ie = 0; ie <= eSteps; ie++) {
        const e = THREE.MathUtils.lerp(eMin, eMax, ie / eSteps);
        const y = yc + e * hd * scaleSurf;
        const ellipse = Math.sqrt(Math.max(0.06, 1 - e * e * 0.94));
        const keelTaper = 1.0 - 0.14 * e - 0.08 * e * e;
        const z = sideSign * hw * ellipse * Math.max(0.35, keelTaper) * scaleSurf;
        const x = xAt(u);
        positions.push(x, y, z);

        // Smooth W-shaped myomere chevron pattern along u & e
        const wOffset = Math.abs(e) * 0.045 - Math.pow(Math.abs(e) - 0.45, 2) * 0.032;
        const angle = (u - wOffset) * 18 * Math.PI * 2;
        const septumBand = Math.pow(0.5 + 0.5 * Math.cos(angle), 8);
        tmp.copy(colPink).lerp(colDeepPink, 0.5 + 0.5 * Math.sin(u * 26));
        tmp.lerp(colSeptum, septumBand * 0.65);
        if (darkLateralRedBand) {
          const latBand = 1 - smoothstep(0.04, 0.22, Math.abs(e));
          tmp.lerp(colRedMuscle, latBand * 0.78);
        }
        colors.push(tmp.r, tmp.g, tmp.b);

        // Fibre vector aligned along body axis with gentle chevron tilt
        const tiltY = e >= 0 ? -0.18 : 0.18;
        fibres.push(1.0, tiltY, 0, septumBand * 0.12);
      }
    }

    const row = eSteps + 1;
    for (let iu = 0; iu < uSteps; iu++) {
      for (let ie = 0; ie < eSteps; ie++) {
        const a = startIdx + iu * row + ie;
        const b = a + 1;
        const c = startIdx + (iu + 1) * row + ie;
        const d = c + 1;
        if (reverseWind) {
          indices.push(a, c, b, b, c, d);
        } else {
          indices.push(a, b, c, b, d, c);
        }
      }
    }
    return startIdx;
  };

  const outerIdx = pushSide(outerScale, sideSign < 0);
  const innerIdx = pushSide(innerScale, sideSign > 0);

  // Stitch perimeter walls so fillet reads as a solid sculpted anatomical layer
  const row = eSteps + 1;
  for (let iu = 0; iu < uSteps; iu++) {
    // Top edge (ie = eSteps) & bottom edge (ie = 0)
    const ot1 = outerIdx + iu * row + eSteps;
    const ot2 = outerIdx + (iu + 1) * row + eSteps;
    const it1 = innerIdx + iu * row + eSteps;
    const it2 = innerIdx + (iu + 1) * row + eSteps;
    if (sideSign > 0) {
      indices.push(ot1, ot2, it1, ot2, it2, it1);
    } else {
      indices.push(ot1, it1, ot2, ot2, it1, it2);
    }

    const ob1 = outerIdx + iu * row;
    const ob2 = outerIdx + (iu + 1) * row;
    const ib1 = innerIdx + iu * row;
    const ib2 = innerIdx + (iu + 1) * row;
    if (sideSign > 0) {
      indices.push(ob1, ib1, ob2, ob2, ib1, ib2);
    } else {
      indices.push(ob1, ob2, ib1, ob2, ib2, ib1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('_fibre', new THREE.Float32BufferAttribute(fibres, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildSculptedSalmon(
  cache: TissueMaterialCache,
  quality: QualityLevel,
): THREE.Group {
  const root = new THREE.Group();
  root.name = 'creature-salmon';

  const seg =
    quality === 'high'
      ? { uHead: 32, uBody: 64, theta: 44, finAlong: 8, rad: 16 }
      : quality === 'medium'
        ? { uHead: 24, uBody: 46, theta: 32, finAlong: 6, rad: 12 }
        : { uHead: 16, uBody: 32, theta: 22, finAlong: 4, rad: 8 };

  // ===================================================================
  // 1. SKELETON (6 structures, strictly fitted inside <= 0.78 hull)
  // ===================================================================
  const skelGroup = new THREE.Group();
  skelGroup.name = 'layer-skeleton';
  root.add(skelGroup);

  // 1a. Cranium & Jaws (fish-skel-cranium)
  const skullPts: [number, number, number][] = [
    [xAt(0.025), ycAt(0.04) + 0.012, 0],
    [xAt(0.09), ycAt(0.09) + 0.03, 0],
    [xAt(0.18), ycAt(0.18) + 0.036, 0],
  ];
  addSalmonMesh(skelGroup, makeTube(skullPts, 0.042, 12, seg.rad), cache, 'bone', '#EAE0CE', false, false, 'default', 'fish-skel-cranium', 'skeleton');
  // Premaxilla / Maxilla upper jaw + toothed Dentary lower jaw
  addSegment(skelGroup, [xAt(0.015), MOUTH_Y + 0.008, 0], [xAt(0.125), MOUTH_Y + 0.012, 0.025], 0.011, 0.015, 8, cache, 'bone', '#EFE6D6', 'fish-skel-cranium', 'skeleton');
  addSegment(skelGroup, [xAt(0.015), MOUTH_Y + 0.008, 0], [xAt(0.125), MOUTH_Y + 0.012, -0.025], 0.011, 0.015, 8, cache, 'bone', '#EFE6D6', 'fish-skel-cranium', 'skeleton');
  addSegment(skelGroup, [xAt(0.022), MOUTH_Y - 0.003, 0], [xAt(0.122), MOUTH_Y - 0.02, 0.022], 0.008, 0.012, 8, cache, 'bone', '#EFE6D6', 'fish-skel-cranium', 'skeleton');
  addSegment(skelGroup, [xAt(0.022), MOUTH_Y - 0.003, 0], [xAt(0.122), MOUTH_Y - 0.02, -0.022], 0.008, 0.012, 8, cache, 'bone', '#EFE6D6', 'fish-skel-cranium', 'skeleton');
  for (const side of [-1, 1]) {
    addSalmonMesh(skelGroup, new THREE.TorusGeometry(EYE_R * 1.08, 0.007, 8, 16), cache, 'bone', '#EAE0CE', false, false, 'default', 'fish-skel-cranium', 'skeleton', [xAt(EYE_U), EYE_Y, side * hwAt(EYE_U) * 0.56], [0, side * 0.28, 0]);
  }

  // 1b. Operculum & Gill Arches (fish-skel-gill-arch)
  for (const side of [-1, 1]) {
    // Curved opercular plate
    addSalmonMesh(
      skelGroup,
      new THREE.SphereGeometry(0.088, seg.rad, seg.rad, 0, Math.PI * 0.75),
      cache,
      'bone',
      '#E8DEC9',
      false,
      false,
      'default',
      'fish-skel-gill-arch',
      'skeleton',
      [xAt(0.185), ycAt(0.185) - 0.012, side * hwAt(0.19) * 0.74],
      [0, side > 0 ? Math.PI * 0.12 : Math.PI * 0.88, 0],
      [0.95, 1.25, 0.22],
    );
    // 4 curved ceratobranchial arches
    for (let a = 0; a < 4; a++) {
      const au = 0.145 + a * 0.018;
      addSalmonMesh(
        skelGroup,
        new THREE.TorusGeometry(0.056 - a * 0.003, 0.005, 6, 12, Math.PI * 0.88),
        cache,
        'bone',
        '#D9D3C4',
        false,
        false,
        'default',
        'fish-skel-gill-arch',
        'skeleton',
        [xAt(au), ycAt(au) - 0.018, side * hwAt(au) * 0.48],
        [0, Math.PI / 2, -Math.PI * 0.55],
      );
    }
  }

  // 1c. Articulated Vertebral Column + Neural & Haemal Spines (fish-skel-spine)
  const numVerts = 32;
  for (let i = 0; i < numVerts; i++) {
    const t = i / (numVerts - 1);
    const u = THREE.MathUtils.lerp(0.195, 0.99, t);
    const vx = xAt(u);
    const vy = ycAt(u) + hdAt(u) * 0.22;
    const radius = THREE.MathUtils.lerp(0.022, 0.009, t);
    const len = (SL * 0.8) / numVerts;

    // Amphicoelous centrum
    addSalmonMesh(
      skelGroup,
      new THREE.CylinderGeometry(radius, radius * 0.88, len * 0.88, 8),
      cache,
      'bone',
      '#EFE6D5',
      false,
      false,
      'default',
      'fish-skel-spine',
      'skeleton',
      [vx, vy, 0],
      [0, 0, Math.PI / 2],
    );

    // Neural spine
    const nLen = hdAt(u) * 0.62;
    addSegment(
      skelGroup,
      [vx, vy + radius * 0.7, 0],
      [vx + len * 1.15, vy + nLen, 0],
      0.0045,
      0.002,
      6,
      cache,
      'bone',
      '#EAE0CE',
      'fish-skel-spine',
      'skeleton',
    );

    // Haemal arch/spine posteriorly (behind abdominal cavity u > 0.58)
    if (u > 0.58) {
      const hLen = hdAt(u) * 0.58;
      addSegment(
        skelGroup,
        [vx, vy - radius * 0.7, 0],
        [vx + len * 1.15, vy - hLen, 0],
        0.0042,
        0.0018,
        6,
        cache,
        'bone',
        '#EAE0CE',
        'fish-skel-spine',
        'skeleton',
      );
    }
  }
  // Hypural plate at tail base
  addSalmonMesh(
    skelGroup,
    new THREE.BoxGeometry(0.042, hdAt(1.0) * 1.15, 0.012),
    cache,
    'bone',
    '#EAE0CE',
    false,
    false,
    'default',
    'fish-skel-spine',
    'skeleton',
    [xAt(1.0), ycAt(1.0), 0],
  );

  // 1d. Curved Pleural Ribs (fish-skel-ribs)
  const numRibs = 14;
  for (let i = 0; i < numRibs; i++) {
    const t = i / (numRibs - 1);
    const u = THREE.MathUtils.lerp(0.25, 0.57, t);
    const vx = xAt(u);
    const vy = ycAt(u) + hdAt(u) * 0.22;
    const ribW = hwAt(u) * 0.75;
    const ribBottom = ycAt(u) - hdAt(u) * 0.72;
    for (const side of [-1, 1]) {
      addSalmonMesh(
        skelGroup,
        makeTube(
          [
            [vx, vy, side * 0.012],
            [vx + 0.018, ycAt(u) - hdAt(u) * 0.12, side * ribW],
            [vx + 0.036, ribBottom, side * ribW * 0.42],
          ],
          0.0045,
          10,
          6,
        ),
        cache,
        'bone',
        '#EFE6D5',
        false,
        false,
        'default',
        'fish-skel-ribs',
        'skeleton',
      );
    }
  }

  // 1e. Pectoral & Pelvic Girdle (fish-skel-pectoral)
  for (const side of [-1, 1]) {
    addSalmonMesh(
      skelGroup,
      makeTube(
        [
          [xAt(0.23), ycAt(0.23) + hdAt(0.23) * 0.2, side * hwAt(0.23) * 0.6],
          [xAt(0.245), ycAt(0.245) - hdAt(0.245) * 0.35, side * hwAt(0.245) * 0.68],
          [xAt(0.215), ycAt(0.22) - hdAt(0.22) * 0.75, side * 0.015],
        ],
        0.009,
        10,
        7,
      ),
      cache,
      'bone',
      '#EAE0CE',
      false,
      false,
      'default',
      'fish-skel-pectoral',
      'skeleton',
    );
  }

  // 1f. Fin Rays / Lepidotrichia & Pterygiophores (fish-skel-fins)
  // Dorsal fin rays + internal pterygiophores
  const dorsalRays: { base: THREE.Vector3; tip: THREE.Vector3 }[] = [];
  for (let i = 0; i < 12; i++) {
    const f = i / 11;
    const u = THREE.MathUtils.lerp(0.42, 0.565, f);
    const angleDeg = THREE.MathUtils.lerp(118, 150, f);
    const rad = (angleDeg * Math.PI) / 180;
    const len = THREE.MathUtils.lerp(0.135, 0.05, f) * SL * (1 - 0.12 * Math.pow(f, 0.7) * (1 - f) * 2.5);
    const base = new THREE.Vector3(xAt(u), ycAt(u) + hdAt(u) - 0.006 * SL, 0);
    const tip = new THREE.Vector3(base.x - Math.cos(rad) * len, base.y + Math.sin(rad) * len, 0);
    dorsalRays.push({ base, tip });
    addSegment(skelGroup, [base.x, base.y, 0], [tip.x, tip.y, 0], 0.0032, 0.0014, 5, cache, 'bone', '#ECE4D4', 'fish-skel-fins', 'skeleton');
    if (i % 2 === 0) {
      addSegment(skelGroup, [base.x, base.y, 0], [base.x + 0.018, base.y - 0.055, 0], 0.003, 0.0015, 5, cache, 'bone', '#E3DAC7', 'fish-skel-fins', 'skeleton');
    }
  }
  // Anal fin rays
  const analRays: { base: THREE.Vector3; tip: THREE.Vector3 }[] = [];
  for (let i = 0; i < 10; i++) {
    const f = i / 9;
    const u = THREE.MathUtils.lerp(0.675, 0.79, f);
    const angleDeg = THREE.MathUtils.lerp(238, 208, f);
    const rad = (angleDeg * Math.PI) / 180;
    const len = THREE.MathUtils.lerp(0.11, 0.045, f) * SL;
    const base = new THREE.Vector3(xAt(u), ycAt(u) - hdAt(u) + 0.006 * SL, 0);
    const tip = new THREE.Vector3(base.x - Math.cos(rad) * len, base.y + Math.sin(rad) * len, 0);
    analRays.push({ base, tip });
    addSegment(skelGroup, [base.x, base.y, 0], [tip.x, tip.y, 0], 0.003, 0.0013, 5, cache, 'bone', '#ECE4D4', 'fish-skel-fins', 'skeleton');
  }
  // Caudal fin rays (forked salmon tail, tucked seamlessly into peduncle)
  const caudalRays: { base: THREE.Vector3; tip: THREE.Vector3 }[] = [];
  for (let i = 0; i < 19; i++) {
    const f = i / 18;
    const e = 1 - 2 * f;
    const ang = (e * 37 * Math.PI) / 180;
    const mid = 1 - Math.pow(Math.abs(e), 1.3);
    const len = 0.24 * SL * (1 - 0.22 * mid);
    const uBase = THREE.MathUtils.lerp(0.988, 0.972, Math.abs(e));
    const base = new THREE.Vector3(xAt(uBase), ycAt(1.0) + e * hdAt(1.0) * 0.9, 0);
    const tip = new THREE.Vector3(base.x + Math.cos(ang) * len, base.y + Math.sin(ang) * len, 0);
    caudalRays.push({ base, tip });
    addSegment(skelGroup, [base.x, base.y, 0], [tip.x, tip.y, 0], 0.003, 0.0012, 5, cache, 'bone', '#ECE4D4', 'fish-skel-fins', 'skeleton');
  }

  // ===================================================================
  // 2. MUSCULAR SYSTEM (4 structures, W-myomeres + _fibre striations)
  // ===================================================================
  const muscGroup = new THREE.Group();
  muscGroup.name = 'layer-muscles';
  root.add(muscGroup);

  for (const side of [-1, 1] as const) {
    // Epaxial dorsal muscle fillet (fish-musc-epaxial)
    addSalmonMesh(
      muscGroup,
      buildMyomereFillet(0.21, 0.78, 0.03, 0.94, side, 48, 12, 0.91, 0.34, true),
      cache,
      'muscle',
      '#ffffff',
      true,
      true,
      'default',
      'fish-musc-epaxial',
      'muscles',
    );
    // Hypaxial ventral body wall fillet (wraps OUTSIDE pleural ribs & organs!)
    addSalmonMesh(
      muscGroup,
      buildMyomereFillet(0.24, 0.76, -0.92, 0.02, side, 44, 12, 0.91, 0.76, false),
      cache,
      'muscle',
      '#ffffff',
      true,
      true,
      'default',
      'fish-musc-hypaxial',
      'muscles',
    );
    // Caudal peduncle propulsion muscle (fish-musc-caudal)
    addSalmonMesh(
      muscGroup,
      buildMyomereFillet(0.75, 0.985, -0.88, 0.88, side, 28, 16, 0.90, 0.25, true),
      cache,
      'muscle',
      '#ffffff',
      true,
      true,
      'default',
      'fish-musc-caudal',
      'muscles',
    );
    // Head adductor mandibulae & levator operculi cheek fillet (fish-musc-head)
    addSalmonMesh(
      muscGroup,
      buildMyomereFillet(0.095, 0.205, -0.45, 0.32, side, 12, 8, 0.78, 0.42, false),
      cache,
      'muscle',
      '#ffffff',
      true,
      true,
      'default',
      'fish-musc-head',
      'muscles',
    );
  }

  // ===================================================================
  // 3. INTERNAL ORGANS (6 structures, strictly inside ribs & cranium)
  // ===================================================================
  const orgGroup = new THREE.Group();
  orgGroup.name = 'layer-organs';
  root.add(orgGroup);

  // 3a. Multi-lobed Teleost Brain (fish-org-brain)
  addSalmonMesh(orgGroup, new THREE.SphereGeometry(0.022, seg.rad, seg.rad), cache, 'organ', '#E6B3BA', false, false, 'default', 'fish-org-brain', 'organs', [xAt(0.095), ycAt(0.095) + 0.028, 0], [0, 0, 0], [1.4, 0.72, 0.65]);
  for (const side of [-1, 1]) {
    addSalmonMesh(orgGroup, new THREE.SphereGeometry(0.021, seg.rad, seg.rad), cache, 'organ', '#DFA4AE', false, false, 'default', 'fish-org-brain', 'organs', [xAt(0.122), ycAt(0.12) + 0.032, side * 0.016]);
  }
  addSalmonMesh(orgGroup, new THREE.SphereGeometry(0.02, seg.rad, seg.rad), cache, 'organ', '#D498A2', false, false, 'default', 'fish-org-brain', 'organs', [xAt(0.15), ycAt(0.15) + 0.032, 0], [0, 0, 0], [1.25, 0.8, 0.72]);

  // 3b. Crimson Feathery Gill Filaments (fish-org-gills)
  for (const side of [-1, 1]) {
    for (let g = 0; g < 4; g++) {
      const gu = 0.148 + g * 0.017;
      addSalmonMesh(
        orgGroup,
        new THREE.TorusGeometry(0.048 - g * 0.002, 0.0085, 8, 14, Math.PI * 0.82),
        cache,
        'organ',
        '#C42A37',
        false,
        false,
        'default',
        'fish-org-gills',
        'organs',
        [xAt(gu), ycAt(gu) - 0.022, side * hwAt(gu) * 0.48],
        [0, Math.PI / 2, -Math.PI * 0.56],
      );
    }
  }

  // 3c. Heart (Ventricle, Atrium, Bulbus arteriosus & Ventral aorta) (fish-org-heart)
  const heartX = xAt(0.225);
  const heartY = ycAt(0.225) - hdAt(0.225) * 0.52;
  addSalmonMesh(orgGroup, new THREE.SphereGeometry(0.026, seg.rad, seg.rad), cache, 'organ', '#9A212B', false, false, 'default', 'fish-org-heart', 'organs', [heartX + 0.012, heartY, 0], [0, 0, 0], [1.15, 0.92, 0.88]);
  addSalmonMesh(orgGroup, new THREE.SphereGeometry(0.02, seg.rad, seg.rad), cache, 'organ', '#701E2E', false, false, 'default', 'fish-org-heart', 'organs', [heartX + 0.036, heartY + 0.014, 0]);
  addSalmonMesh(orgGroup, new THREE.SphereGeometry(0.018, seg.rad, seg.rad), cache, 'organ', '#E6DDE0', false, false, 'default', 'fish-org-heart', 'organs', [heartX - 0.014, heartY + 0.008, 0], [0, 0, 0], [1.35, 0.82, 0.78]);

  // 3d. Silvery Swim Bladder (dorsally right below kidney, world-accurate!) (fish-org-swim-bladder)
  addSalmonMesh(
    orgGroup,
    new THREE.SphereGeometry(0.042, seg.rad, seg.rad),
    cache,
    'organ',
    '#DCE7EE',
    false,
    false,
    'fish-eye',
    'fish-org-swim-bladder',
    'organs',
    [xAt(0.45), ycAt(0.45) - hdAt(0.45) * 0.04, 0],
    [0, 0, -0.04],
    [7.2, 0.76, 0.66],
  );

  // 3e. Liver, J-Stomach, Pyloric Caeca & Intestines (fish-org-digestive)
  addSalmonMesh(orgGroup, new THREE.SphereGeometry(0.044, seg.rad, seg.rad), cache, 'organ', '#6E2B24', false, false, 'default', 'fish-org-digestive', 'organs', [xAt(0.305), ycAt(0.305) - hdAt(0.305) * 0.45, 0.006], [0, 0, -0.2], [1.35, 0.78, 0.72]);
  const digPts: [number, number, number][] = [
    [xAt(0.27), ycAt(0.27) - 0.03, 0],
    [xAt(0.36), ycAt(0.36) - hdAt(0.36) * 0.38, 0.012],
    [xAt(0.46), ycAt(0.46) - hdAt(0.46) * 0.56, -0.008],
    [xAt(0.56), ycAt(0.56) - hdAt(0.56) * 0.48, 0.01],
    [xAt(0.64), ycAt(0.64) - hdAt(0.64) * 0.62, 0],
  ];
  addSalmonMesh(orgGroup, makeTube(digPts, 0.022, 18, 10), cache, 'organ', '#D48E6E', false, false, 'default', 'fish-org-digestive', 'organs');
  addSalmonMesh(orgGroup, new THREE.SphereGeometry(0.022, 10, 10), cache, 'organ', '#D48E6E', false, false, 'default', 'fish-org-digestive', 'organs', digPts[0]);
  addSalmonMesh(orgGroup, new THREE.SphereGeometry(0.022, 10, 10), cache, 'organ', '#D48E6E', false, false, 'default', 'fish-org-digestive', 'organs', digPts[digPts.length - 1]);
  // Dark spleen
  addSalmonMesh(orgGroup, new THREE.SphereGeometry(0.018, 10, 10), cache, 'organ', '#5E2438', false, false, 'default', 'fish-org-digestive', 'organs', [xAt(0.43), ycAt(0.43) - hdAt(0.43) * 0.42, -0.022], [0, 0, 0], [1.5, 0.7, 0.7]);

  // 3f. Dorsal Retroperitoneal Kidney (capped cleanly) (fish-org-kidney)
  const kidPts: [number, number, number][] = [
    [xAt(0.24), ycAt(0.24) + hdAt(0.24) * 0.14, 0],
    [xAt(0.42), ycAt(0.42) + hdAt(0.42) * 0.16, 0],
    [xAt(0.62), ycAt(0.62) + hdAt(0.62) * 0.12, 0],
  ];
  addSalmonMesh(orgGroup, makeTube(kidPts, 0.014, 14, 8), cache, 'organ', '#7D2F36', false, false, 'default', 'fish-org-kidney', 'organs');
  addSalmonMesh(orgGroup, new THREE.SphereGeometry(0.014, 8, 8), cache, 'organ', '#7D2F36', false, false, 'default', 'fish-org-kidney', 'organs', kidPts[0]);
  addSalmonMesh(orgGroup, new THREE.SphereGeometry(0.014, 8, 8), cache, 'organ', '#7D2F36', false, false, 'default', 'fish-org-kidney', 'organs', kidPts[kidPts.length - 1]);

  // ===================================================================
  // 4. SKIN, SCALES, EYES & RAYED FINS (3 structures)
  // ===================================================================
  const skinGroup = new THREE.Group();
  skinGroup.name = 'layer-skin';
  root.add(skinGroup);

  // 4a. Head Skin & Layered Realistic Eyes (fish-skin-head)
  addSalmonMesh(
    skinGroup,
    buildSalmonHullSegment(0, OP_U, seg.uHead, seg.theta, true),
    cache,
    'skin',
    '#ffffff',
    true,
    false,
    'fish-scales',
    'fish-skin-head',
    'skin',
  );

  for (const side of [-1, 1]) {
    const ex = xAt(EYE_U);
    const ey = EYE_Y;
    const ez = side * (hwAt(EYE_U) * 0.45);
    // Slightly lenticular golden-silver iris embedded flush in orbital socket
    addSalmonMesh(skinGroup, new THREE.SphereGeometry(EYE_R, 14, 14), cache, 'skin', '#CBB97C', false, false, 'fish-eye', 'fish-skin-head', 'skin', [ex, ey, ez], [0, side * 0.2, 0], [1, 1, 0.54]);
    // Dark limbus & jet-black glossy pupil cap flush on cornea
    addSalmonMesh(skinGroup, new THREE.SphereGeometry(EYE_R * 0.54, 12, 12), cache, 'skin', '#11151B', false, false, 'fish-eye', 'fish-skin-head', 'skin', [ex, ey, ez + side * EYE_R * 0.34], [0, side * 0.2, 0], [1, 1, 0.5]);
  }

  // 4b. Sculpted Scaled Body Skin (fish-skin-body)
  addSalmonMesh(
    skinGroup,
    buildSalmonHullSegment(OP_U, 1.0, seg.uBody, seg.theta, false),
    cache,
    'skin',
    '#ffffff',
    true,
    false,
    'fish-scales',
    'fish-skin-body',
    'skin',
  );

  // 4c. 3D Rayed Fin Membranes & Adipose Fin (fish-skin-fins)
  addSalmonMesh(skinGroup, buildRayedFinGeometry(dorsalRays, seg.finAlong, 0.009, 0x4c5f6c, 0x8fa1ad, true), cache, 'skin', '#ffffff', true, false, 'fish-fin', 'fish-skin-fins', 'skin');
  addSalmonMesh(skinGroup, buildRayedFinGeometry(analRays, seg.finAlong, 0.008, 0x73848f, 0xc9d2d8, false), cache, 'skin', '#ffffff', true, false, 'fish-fin', 'fish-skin-fins', 'skin');
  addSalmonMesh(skinGroup, buildRayedFinGeometry(caudalRays, seg.finAlong + 2, 0.01, 0x3f505c, 0x7d8f9c, true), cache, 'skin', '#ffffff', true, false, 'fish-fin', 'fish-skin-fins', 'skin');

  // Adipose fin (signature salmonid fleshy lobe!)
  const adiposeRays: { base: THREE.Vector3; tip: THREE.Vector3 }[] = [];
  for (let i = 0; i < 6; i++) {
    const f = i / 5;
    const u = THREE.MathUtils.lerp(0.79, 0.845, f);
    const len = 0.036 * SL * (0.4 + 0.72 * Math.sin(Math.PI * Math.min(1, f * 0.9 + 0.1)));
    const a = ((105 + 55 * f) * Math.PI) / 180;
    const base = new THREE.Vector3(xAt(u), ycAt(u) + hdAt(u) - 0.005 * SL, 0);
    const tip = new THREE.Vector3(base.x - Math.cos(a) * len, base.y + Math.sin(a) * len, 0);
    adiposeRays.push({ base, tip });
  }
  addSalmonMesh(skinGroup, buildRayedFinGeometry(adiposeRays, 4, 0.014, 0x3f5362, 0x627887, false), cache, 'skin', '#ffffff', true, false, 'fish-fin', 'fish-skin-fins', 'skin');

  // Paired Pectoral & Pelvic Fins (L & R)
  for (const side of [-1, 1]) {
    // Pectoral fins behind operculum
    const pecRays: { base: THREE.Vector3; tip: THREE.Vector3 }[] = [];
    for (let i = 0; i < 12; i++) {
      const f = i / 11;
      const base = new THREE.Vector3(xAt(0.245), ycAt(0.245) - hdAt(0.245) * THREE.MathUtils.lerp(0.32, 0.58, f), side * hwAt(0.245) * 0.86);
      const len = 0.135 * SL * (1.0 - 0.52 * Math.pow(f, 1.2));
      const tip = new THREE.Vector3(
        base.x + len * 0.78,
        base.y - len * THREE.MathUtils.lerp(0.18, 0.45, f),
        base.z + side * len * THREE.MathUtils.lerp(0.45, 0.25, f),
      );
      pecRays.push({ base, tip });
    }
    addSalmonMesh(skinGroup, buildRayedFinGeometry(pecRays, seg.finAlong, 0.007, 0x6a7c87, 0xc3cdd4, false), cache, 'skin', '#ffffff', true, false, 'fish-fin', 'fish-skin-fins', 'skin');

    // Pelvic fins on belly
    const pelRays: { base: THREE.Vector3; tip: THREE.Vector3 }[] = [];
    for (let i = 0; i < 9; i++) {
      const f = i / 8;
      const u = THREE.MathUtils.lerp(0.495, 0.515, f);
      const base = new THREE.Vector3(xAt(u), ycAt(u) - hdAt(u) * 0.86, side * hwAt(u) * 0.42);
      const len = 0.105 * SL * (1.0 - 0.42 * Math.pow(f, 1.1));
      const tip = new THREE.Vector3(
        base.x + len * 0.76,
        base.y - len * 0.45,
        base.z + side * len * THREE.MathUtils.lerp(0.42, 0.22, f),
      );
      pelRays.push({ base, tip });
    }
    addSalmonMesh(skinGroup, buildRayedFinGeometry(pelRays, seg.finAlong, 0.006, 0x8d9ea8, 0xe1e8ed, false), cache, 'skin', '#ffffff', true, false, 'fish-fin', 'fish-skin-fins', 'skin');
  }

  return root;
}
