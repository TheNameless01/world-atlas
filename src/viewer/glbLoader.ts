import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { AnatomicalSystemId, TissueKind } from '../types/anatomy';
import { TissueMaterialCache } from './materials';

export interface ResolvedMeshMeta {
  structureId: string;
  system: AnatomicalSystemId;
  tissueKind?: TissueKind;
  colorHex?: string;
}

export type MeshMetaResolver = (
  meshName: string,
  defaultSystem: AnatomicalSystemId,
  mesh: THREE.Mesh,
) => ResolvedMeshMeta;

function configureGLTFLoader(): { loader: GLTFLoader; dracoLoader: DRACOLoader } {
  const loader = new GLTFLoader();
  const dracoLoader = new DRACOLoader();
  // Local offline-capable Draco decoder bundled under public/draco/
  dracoLoader.setDecoderPath('/draco/');
  loader.setDRACOLoader(dracoLoader);
  loader.setMeshoptDecoder(MeshoptDecoder);
  return { loader, dracoLoader };
}

function appendLoadedSceneMeshes(
  gltfScene: THREE.Group,
  targetRoot: THREE.Group,
  defaultSystem: AnatomicalSystemId,
  materialCache: TissueMaterialCache,
  pooledGlbMaterials: Map<string, THREE.Material>,
  resolver?: MeshMetaResolver,
) {
  const collectedMeshes: { mesh: THREE.Mesh; worldMatrix: THREE.Matrix4 }[] = [];
  gltfScene.updateMatrixWorld(true);

  gltfScene.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;

    const rawName = (child.userData?.za_name as string | undefined) || child.name || '';
    if (rawName.endsWith('.j') || rawName.endsWith('.g')) {
      return;
    }

    const posAttr = child.geometry?.getAttribute('position');
    if (posAttr && posAttr.count <= 3) {
      return;
    }

    collectedMeshes.push({ mesh: child, worldMatrix: child.matrixWorld.clone() });
  });

  for (const { mesh, worldMatrix } of collectedMeshes) {
    const rawName =
      (mesh.userData?.structureId as string | undefined) ||
      (mesh.userData?.za_name as string | undefined) ||
      mesh.name ||
      'unknown';

    const resolved = resolver
      ? resolver(rawName, defaultSystem, mesh)
      : { structureId: rawName, system: defaultSystem };

    const hasVertexColor = Boolean(mesh.geometry?.hasAttribute('color'));
    const hasFibre = Boolean(mesh.geometry?.hasAttribute('_fibre'));

    if (resolved.tissueKind && resolved.colorHex) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose());
      } else if (mesh.material) {
        mesh.material.dispose();
      }

      mesh.material = materialCache.get(
        resolved.tissueKind,
        resolved.colorHex,
        hasVertexColor,
        hasFibre,
      );
    } else if (!Array.isArray(mesh.material) && mesh.material) {
      const matKey = mesh.material.name || mesh.material.uuid;
      if (pooledGlbMaterials.has(matKey)) {
        mesh.material.dispose();
        mesh.material = pooledGlbMaterials.get(matKey)!;
      } else {
        pooledGlbMaterials.set(matKey, mesh.material);
      }
    }

    // Flatten hierarchy while preserving world position/rotation/scale cleanly
    // so custom vertex attributes like `_fibre` remain in local space and
    // `mat3(modelMatrix)` transforms them accurately in the shader.
    mesh.removeFromParent();
    worldMatrix.decompose(mesh.position, mesh.quaternion, mesh.scale);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.layers.enable(1); // Raycastable layer
    mesh.userData.meshName = rawName;
    mesh.userData.structureId = resolved.structureId;
    mesh.userData.system = resolved.system;
    mesh.userData.tissueKind = resolved.tissueKind;
    mesh.userData.baseColorHex = resolved.colorHex;
    mesh.userData.hasVertexColor = hasVertexColor;
    mesh.userData.hasFibre = hasFibre;
    mesh.userData.surfaceVariant = 'default';
    mesh.userData.baseMaterial = mesh.material;
    targetRoot.add(mesh);
  }
}

/**
 * Load a single GLB file (backward compatible).
 */
export async function loadAnatomicalGLB(
  url: string,
  defaultSystem: AnatomicalSystemId = 'skeleton',
  materialCache: TissueMaterialCache = new TissueMaterialCache(),
  resolver?: MeshMetaResolver,
): Promise<THREE.Group> {
  const { loader, dracoLoader } = configureGLTFLoader();
  try {
    const gltf = await loader.loadAsync(url);
    const root = new THREE.Group();
    root.name = 'glb-flattened-root';
    const pooledGlbMaterials = new Map<string, THREE.Material>();
    appendLoadedSceneMeshes(
      gltf.scene,
      root,
      defaultSystem,
      materialCache,
      pooledGlbMaterials,
      resolver,
    );
    return root;
  } finally {
    dracoLoader.dispose();
  }
}

/**
 * Load a single anatomical system GLB for lazy per-system streaming.
 */
export async function loadSystemLayerGLB(
  system: AnatomicalSystemId,
  url: string,
  materialCache: TissueMaterialCache,
  resolver?: MeshMetaResolver,
): Promise<THREE.Group> {
  const { loader, dracoLoader } = configureGLTFLoader();
  const pooledGlbMaterials = new Map<string, THREE.Material>();
  try {
    const gltf = await loader.loadAsync(url);
    const sysGroup = new THREE.Group();
    sysGroup.name = `layer-${system}`;
    appendLoadedSceneMeshes(
      gltf.scene,
      sysGroup,
      system,
      materialCache,
      pooledGlbMaterials,
      resolver,
    );
    return sysGroup;
  } finally {
    dracoLoader.dispose();
  }
}

/**
 * Load multiple per-system GLB files concurrently into one aligned specimen root.
 */
export async function loadMultiSystemGLBs(
  systemUrls: Partial<Record<AnatomicalSystemId, string>>,
  materialCache: TissueMaterialCache,
  resolver?: MeshMetaResolver,
): Promise<THREE.Group> {
  const { loader, dracoLoader } = configureGLTFLoader();
  const root = new THREE.Group();
  root.name = 'multi-glb-specimen';
  const pooledGlbMaterials = new Map<string, THREE.Material>();

  const entries = Object.entries(systemUrls) as [AnatomicalSystemId, string][];

  try {
    const loaded = await Promise.all(
      entries.map(async ([system, url]) => {
        const gltf = await loader.loadAsync(url);
        return { system, scene: gltf.scene };
      }),
    );

    for (const { system, scene } of loaded) {
      const sysGroup = new THREE.Group();
      sysGroup.name = `layer-${system}`;
      appendLoadedSceneMeshes(
        scene,
        sysGroup,
        system,
        materialCache,
        pooledGlbMaterials,
        resolver,
      );
      root.add(sysGroup);
    }

    return root;
  } finally {
    dracoLoader.dispose();
  }
}
