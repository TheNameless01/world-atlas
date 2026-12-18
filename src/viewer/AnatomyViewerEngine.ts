import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { resolveDogMeshInfo } from '../anatomy/dogAssetMapping';
import {
  getBeginnerGroupColor,
  getStructureById,
  getStructuresBySpecies,
  isLevelAtLeast,
  resolveStructureForLevel,
} from '../anatomy/structures';
import { getCreatureById } from '../creatures/registry';
import type {
  AnatomicalStructureMeta,
  AnatomicalSystemId,
  CameraPreset,
  LayerState,
  LearningLevel,
  ProjectedAnnotation,
  QualityLevel,
} from '../types/anatomy';
import {
  loadAnatomicalGLB,
  loadMultiSystemGLBs,
  loadSystemLayerGLB,
  type MeshMetaResolver,
} from './glbLoader';
import {
  SharedAnatomyMaterialPool,
  TissueMaterialCache,
  cloneTissueMaterial,
  setTissueOpacity,
  setTissueSelected,
  type TissueKind,
  type TissueSurfaceVariant,
} from './materials';
import { buildProceduralDog, buildProceduralSalmon } from './proceduralCreatures';

// Reusable math temporaries (zero per-frame GC allocation)
const _tmpVec = new THREE.Vector3();
const _tmpTarget = new THREE.Vector3();
const _tmpBox = new THREE.Box3();
const _projVec = new THREE.Vector3();
const HOVER_MARK = new THREE.Color('#C8902E');

interface EngineCallbacks {
  onSelectStructure?: (structureId: string | null) => void;
  onHoverStructure?: (structureId: string | null) => void;
  onUserInteraction?: () => void;
  onLoadingChange?: (loading: boolean) => void;
  onError?: (errorMessage: string | null) => void;
  onAnnotationsChange?: (annotations: ProjectedAnnotation[]) => void;
}

interface MeshEntry {
  mesh: THREE.Mesh;
  leafStructureId: string;
  structureId: string;
  system: AnatomicalSystemId;
  minMeshLevel?: LearningLevel;
  basePosition: THREE.Vector3;
  worldCenter: THREE.Vector3;
  explodeVector: THREE.Vector3;
  detailedMaterial: THREE.Material;
  beginnerMaterial: THREE.Material | null;
  overrideMaterial: THREE.Material | null;
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.28)');
  grad.addColorStop(0.52, 'rgba(15, 23, 42, 0.10)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class AnatomyViewerEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private controls!: OrbitControls;
  private materialPool!: SharedAnatomyMaterialPool;
  private tissueCache = new TissueMaterialCache();
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private groundShadowMesh: THREE.Mesh | null = null;
  private groundShadowTex: THREE.CanvasTexture | null = null;
  private gridHelper: THREE.GridHelper | null = null;

  private activeSpeciesGroup: THREE.Group | null = null;
  private activeSpeciesId: string | null = null;
  private quality: QualityLevel = 'medium';
  private learningLevel: LearningLevel = 'beginner';

  private loadedSystems = new Set<AnatomicalSystemId>();
  private loadingSystems = new Set<AnatomicalSystemId>();
  private salmonAdvancedLoaded = false;
  private salmonAdvancedLoading = false;

  private meshEntries: MeshEntry[] = [];
  private structureMetaMap = new Map<string, AnatomicalStructureMeta>();
  private specimenCenter = new THREE.Vector3(0, 0.4, 0);
  private specimenDiagonal = 1.2;

  private layerState: LayerState = {
    skeleton: 'visible',
    muscles: 'visible',
    organs: 'visible',
    skin: 'visible',
  };
  private selectedStructureId: string | null = null;
  private hoveredStructureId: string | null = null;
  private isolatedStructureId: string | null = null;
  private hiddenStructureIds = new Set<string>();
  private ghostedStructureIds = new Set<string>();
  private relatedHighlightIds = new Set<string>();
  private labelTargetIds: string[] = [];
  private lastProjectedKey = '';

  private targetExplode = 0;
  private currentExplode = 0;

  private cameraTransition: {
    active: boolean;
    targetPos: THREE.Vector3;
    targetLook: THREE.Vector3;
  } = {
    active: false,
    targetPos: new THREE.Vector3(),
    targetLook: new THREE.Vector3(),
  };

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = new THREE.Vector2();
  private lastHoverTime = 0;

  private frameId = 0;
  private renderBusy = false;
  private renderDirty = false;
  private lastFrameTime = performance.now();
  private disposed = false;
  private resizeObserver: ResizeObserver | null = null;
  private loadSequence = 0;

  constructor(
    container: HTMLElement,
    initialQuality: QualityLevel,
    initialLevel: LearningLevel,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.quality = initialQuality;
    this.learningLevel = initialLevel;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.initScene();
    this.bindEvents();
    this.requestRender();
  }

  private initScene() {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      this.callbacks.onError?.('webgl-unavailable');
      return;
    }

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xf1f5f9);
    this.scene.fog = new THREE.FogExp2(0xf1f5f9, 0.035);

    this.camera = new THREE.PerspectiveCamera(36, width / height, 0.02, 35);
    this.camera.position.set(-1.05, 0.62, -0.95);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.075;
    this.controls.minDistance = 0.18;
    this.controls.maxDistance = 6.0;
    this.controls.maxPolarAngle = Math.PI * 0.92;
    this.controls.target.set(0, 0.35, -0.02);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    this.scene.environmentIntensity = 0.58;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xfbf7f0, 0x7b746b, 0.65);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfffaf0, 1.18);
    keyLight.position.set(-1.6, 3.4, 1.8);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.2;
    keyLight.shadow.camera.far = 10;
    keyLight.shadow.camera.left = -1.6;
    keyLight.shadow.camera.right = 1.6;
    keyLight.shadow.camera.top = 1.6;
    keyLight.shadow.camera.bottom = -1.6;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.015;
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe0ecff, 0.55);
    fillLight.position.set(2.2, 1.8, -2.0);
    this.scene.add(fillLight);

    this.groundShadowTex = createContactShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(1, 1);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.groundShadowTex,
      transparent: true,
      depthWrite: false,
    });
    this.groundShadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    this.groundShadowMesh.rotation.x = -Math.PI / 2;
    this.groundShadowMesh.position.y = 0.001;
    this.scene.add(this.groundShadowMesh);

    this.gridHelper = new THREE.GridHelper(3.0, 20, 0xcbd5e1, 0xe2e8f0);
    this.gridHelper.position.y = 0;
    const gridMat = this.gridHelper.material as THREE.Material;
    gridMat.transparent = true;
    gridMat.opacity = 0.5;
    this.scene.add(this.gridHelper);

    this.raycaster.layers.set(1);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.materialPool = new SharedAnatomyMaterialPool(maxAniso, this.learningLevel);
  }

  private bindEvents() {
    if (!this.renderer) return;
    const dom = this.renderer.domElement;

    this.controls.addEventListener('change', () => {
      this.requestRender();
    });

    this.controls.addEventListener('start', () => {
      this.cameraTransition.active = false;
      this.callbacks.onUserInteraction?.();
    });

    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('webglcontextlost', this.handleContextLost);
    dom.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onError?.('webgl-context-lost');
  };

  private handleContextRestored = () => {
    this.callbacks.onError?.(null);
    this.requestRender();
  };

  private handleResize() {
    if (this.disposed || !this.renderer) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.requestRender();
  }

  private updatePointer(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private pickStructureAtPointer(): string | null {
    if (!this.activeSpeciesGroup) return null;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const visibleMeshes = this.meshEntries
      .filter((entry) => entry.mesh.visible)
      .map((entry) => entry.mesh);
    const hits = this.raycaster.intersectObjects(visibleMeshes, false);
    if (hits.length === 0) return null;

    // Prefer opaque hits over ghosted/see-through context layers
    let fallbackGhostId: string | null = null;
    for (const hit of hits) {
      const mesh = hit.object as THREE.Mesh;
      const leafId = (mesh.userData?.leafStructureId as string | undefined) || (mesh.userData?.structureId as string | undefined);
      if (!leafId) continue;
      const activeId = resolveStructureForLevel(leafId, this.learningLevel);
      const mat = mesh.material as THREE.Material & { transparent?: boolean; opacity?: number };
      const isSeeThrough = Boolean(mat.transparent) && (mat.opacity ?? 1) < 0.5;
      if (!isSeeThrough) {
        return activeId;
      }
      if (!fallbackGhostId) {
        fallbackGhostId = activeId;
      }
    }
    return fallbackGhostId;
  }

  private handlePointerDown = (e: PointerEvent) => {
    this.pointerDownPos.set(e.clientX, e.clientY);
  };

  private handlePointerUp = (e: PointerEvent) => {
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 6) return;

    this.updatePointer(e);
    const hitId = this.pickStructureAtPointer();
    if (hitId) {
      this.callbacks.onSelectStructure?.(hitId);
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    const now = performance.now();
    if (now - this.lastHoverTime < 45) return;
    this.lastHoverTime = now;

    this.updatePointer(e);
    const hitId = this.pickStructureAtPointer();
    if (hitId !== this.hoveredStructureId) {
      this.hoveredStructureId = hitId;
      this.renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
      this.applyVisualStates();
      this.callbacks.onHoverStructure?.(hitId);
      this.requestRender();
    }
  };

  private computeBeginnerMaterial(mesh: THREE.Mesh, resolvedId: string): THREE.Material | null {
    const kind = mesh.userData.tissueKind as TissueKind | undefined;
    if (!kind) return null;
    const groupColor = getBeginnerGroupColor(resolvedId);
    if (!groupColor) return null;

    const hasVertexColor = Boolean(mesh.userData.hasVertexColor);
    const hasFibre = Boolean(mesh.userData.hasFibre);
    const surfaceVariant = (mesh.userData.surfaceVariant as TissueSurfaceVariant | undefined) ?? 'default';

    // Preserve natural vertex-colored muscle/skin details without darkening them
    if (hasVertexColor && (kind === 'skin' || kind === 'muscle')) {
      return null;
    }

    return this.tissueCache.get(kind, groupColor, hasVertexColor, hasFibre, surfaceVariant);
  }

  private indexSubtreeMeshes(subtree: THREE.Object3D) {
    subtree.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const leafStructureId = (obj.userData.structureId as string) || 'unknown';
      obj.userData.leafStructureId = leafStructureId;
      const system = (obj.userData.system as AnatomicalSystemId) || 'skeleton';
      const meta = this.structureMetaMap.get(leafStructureId);
      const activeStructureId = resolveStructureForLevel(leafStructureId, this.learningLevel);

      _tmpBox.setFromObject(obj);
      const worldCenter = _tmpBox.getCenter(new THREE.Vector3());
      const radialDir = worldCenter.clone().sub(this.specimenCenter);
      const fallbackExplode = meta ? new THREE.Vector3(...meta.explodeVector) : new THREE.Vector3();
      const explodeVec = radialDir.multiplyScalar(0.85).addScaledVector(fallbackExplode, 0.35);

      const detailedMaterial = (obj.userData.baseMaterial as THREE.Material) || obj.material;
      const entry: MeshEntry = {
        mesh: obj,
        leafStructureId,
        structureId: activeStructureId,
        system,
        minMeshLevel: meta?.minMeshLevel,
        basePosition: obj.position.clone(),
        worldCenter,
        explodeVector: explodeVec,
        detailedMaterial,
        beginnerMaterial: null,
        overrideMaterial: null,
      };

      if (this.currentExplode > 0.001) {
        _tmpVec.copy(entry.explodeVector).multiplyScalar(this.currentExplode);
        obj.position.copy(entry.basePosition).add(_tmpVec);
      }

      this.meshEntries.push(entry);
    });
  }

  private async ensureDogSystemsLoaded(systems: AnatomicalSystemId[]) {
    if (this.disposed || this.activeSpeciesId !== 'dog' || !this.activeSpeciesGroup) return;
    const creature = getCreatureById('dog');
    if (!creature?.systemGlbUrls) return;

    const toFetch = systems.filter(
      (sys) =>
        creature.systemGlbUrls?.[sys] &&
        !this.loadedSystems.has(sys) &&
        !this.loadingSystems.has(sys),
    );
    if (toFetch.length === 0) return;

    const seq = this.loadSequence;
    const dogResolver: MeshMetaResolver = (meshName) => resolveDogMeshInfo(meshName);
    toFetch.forEach((s) => this.loadingSystems.add(s));

    try {
      const results = await Promise.all(
        toFetch.map(async (sys) => {
          const url = creature.systemGlbUrls![sys]!;
          const sysGroup = await loadSystemLayerGLB(sys, url, this.tissueCache, dogResolver);
          return { sys, sysGroup };
        }),
      );

      if (this.disposed || seq !== this.loadSequence || !this.activeSpeciesGroup) {
        results.forEach(({ sysGroup }) => this.disposeGroupGeometries(sysGroup));
        return;
      }

      for (const { sys, sysGroup } of results) {
        this.loadedSystems.add(sys);
        this.activeSpeciesGroup.add(sysGroup);
        sysGroup.updateMatrixWorld(true);
        this.indexSubtreeMeshes(sysGroup);
      }

      if (!this.isSoftwareGl) {
        this.renderer.compile(this.scene, this.camera);
      }
      this.applyVisualStates();
      this.requestRender();
    } catch (err) {
      console.warn('Lazy dog system GLB load failed:', err);
    } finally {
      toFetch.forEach((s) => this.loadingSystems.delete(s));
    }
  }

  private async ensureSalmonAdvancedDetailsLoaded() {
    if (
      this.disposed ||
      this.activeSpeciesId !== 'salmon' ||
      !this.activeSpeciesGroup ||
      this.salmonAdvancedLoaded ||
      this.salmonAdvancedLoading
    ) {
      return;
    }

    const seq = this.loadSequence;
    this.salmonAdvancedLoading = true;
    try {
      const { attachSalmonAdvancedDetails } = await import('./salmonAdvancedBuilder');
      if (this.disposed || seq !== this.loadSequence || !this.activeSpeciesGroup) {
        return;
      }
      const addedMeshes = attachSalmonAdvancedDetails(
        this.activeSpeciesGroup,
        this.tissueCache,
        this.quality,
      );
      this.activeSpeciesGroup.updateMatrixWorld(true);
      for (const mesh of addedMeshes) {
        this.indexSubtreeMeshes(mesh);
      }
      this.salmonAdvancedLoaded = true;
      if (!this.isSoftwareGl) {
        this.renderer.compile(this.scene, this.camera);
      }
      this.applyVisualStates();
      this.requestRender();
    } catch (err) {
      console.warn('Lazy salmon advanced LOD import failed:', err);
    } finally {
      this.salmonAdvancedLoading = false;
    }
  }

  public async loadCreature(speciesId: string, forceRebuild = false) {
    if (this.disposed || !this.renderer) return;
    if (this.activeSpeciesId === speciesId && !forceRebuild) return;

    const seq = ++this.loadSequence;
    this.callbacks.onLoadingChange?.(true);
    this.callbacks.onError?.(null);

    const creature = getCreatureById(speciesId);
    if (!creature || creature.availability !== 'available') {
      this.clearActiveSpecies();
      this.callbacks.onLoadingChange?.(false);
      return;
    }

    this.clearActiveSpecies();
    this.activeSpeciesId = speciesId;

    this.structureMetaMap.clear();
    for (const meta of getStructuresBySpecies(speciesId)) {
      this.structureMetaMap.set(meta.id, meta);
    }

    let group: THREE.Group;
    const dogResolver: MeshMetaResolver = (meshName) => resolveDogMeshInfo(meshName);

    if (creature.systemGlbUrls) {
      // Lazy per-system GLB loading: fetch only currently needed systems (always at least skeleton)
      const neededSystems = (Object.keys(creature.systemGlbUrls) as AnatomicalSystemId[]).filter(
        (sys) => sys === 'skeleton' || this.layerState[sys] !== 'hidden',
      );
      const initialUrls: Partial<Record<AnatomicalSystemId, string>> = {};
      for (const sys of neededSystems) {
        initialUrls[sys] = creature.systemGlbUrls[sys];
      }

      try {
        group = await loadMultiSystemGLBs(
          initialUrls,
          this.tissueCache,
          speciesId === 'dog' ? dogResolver : undefined,
        );
        neededSystems.forEach((sys) => this.loadedSystems.add(sys));
      } catch (err) {
        console.warn('Multi-GLB load failed, falling back to procedural geometry:', err);
        group = this.buildProceduralFallback(speciesId);
      }
    } else if (creature.glbUrl) {
      try {
        group = await loadAnatomicalGLB(creature.glbUrl, 'skeleton', this.tissueCache);
      } catch {
        group = this.buildProceduralFallback(speciesId);
      }
    } else {
      group = this.buildProceduralFallback(speciesId);
    }

    if (this.disposed || seq !== this.loadSequence) {
      this.disposeGroupGeometries(group);
      return;
    }

    this.activeSpeciesGroup = group;
    this.scene.add(group);
    group.updateMatrixWorld(true);

    // Measure specimen bounds before indexing
    const specimenBox = new THREE.Box3().setFromObject(group);
    specimenBox.getCenter(this.specimenCenter);
    const sizeVec = specimenBox.getSize(new THREE.Vector3());
    this.specimenDiagonal = Math.max(0.4, sizeVec.length());

    this.camera.near = Math.max(0.01, this.specimenDiagonal * 0.012);
    this.camera.far = Math.max(25, this.specimenDiagonal * 18);
    this.camera.updateProjectionMatrix();
    this.controls.minDistance = Math.max(0.14, this.specimenDiagonal * 0.16);
    this.controls.maxDistance = Math.max(3.5, this.specimenDiagonal * 4.5);

    if (this.groundShadowMesh) {
      const footprintX = Math.max(0.6, sizeVec.x * 1.45);
      const footprintZ = Math.max(0.6, sizeVec.z * 1.45);
      this.groundShadowMesh.scale.set(footprintX, footprintZ, 1);
      this.groundShadowMesh.position.set(
        this.specimenCenter.x,
        specimenBox.min.y + 0.001,
        this.specimenCenter.z,
      );
    }
    if (this.gridHelper) {
      const gridScale = Math.max(0.55, this.specimenDiagonal / 1.8);
      this.gridHelper.scale.set(gridScale, 1, gridScale);
      this.gridHelper.position.y = specimenBox.min.y;
    }

    this.meshEntries = [];
    this.indexSubtreeMeshes(group);

    if (speciesId === 'salmon' && this.learningLevel === 'advanced') {
      await this.ensureSalmonAdvancedDetailsLoaded();
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.applyVisualStates();
    this.setCameraPreset('iso', true);
    this.renderer.render(this.scene, this.camera);
    this.emitProjectedAnnotations();
    this.callbacks.onLoadingChange?.(false);
    this.requestRender();
  }

  private buildProceduralFallback(speciesId: string): THREE.Group {
    if (speciesId === 'salmon') {
      return buildProceduralSalmon(this.tissueCache, this.quality);
    }
    return buildProceduralDog(this.materialPool, this.quality);
  }

  private disposeGroupGeometries(group: THREE.Group) {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.geometry) {
        obj.geometry.dispose();
      }
    });
  }

  private clearActiveSpecies() {
    for (const entry of this.meshEntries) {
      if (entry.overrideMaterial) {
        entry.overrideMaterial.dispose();
        entry.overrideMaterial = null;
      }
    }
    this.meshEntries = [];
    this.loadedSystems.clear();
    this.loadingSystems.clear();
    this.salmonAdvancedLoaded = false;
    this.salmonAdvancedLoading = false;
    if (this.activeSpeciesGroup) {
      this.scene.remove(this.activeSpeciesGroup);
      this.disposeGroupGeometries(this.activeSpeciesGroup);
      this.activeSpeciesGroup = null;
    }
    this.activeSpeciesId = null;
    this.hoveredStructureId = null;
    this.lastProjectedKey = '';
    this.callbacks.onAnnotationsChange?.([]);
  }

  public setLayerState(next: LayerState) {
    this.layerState = { ...next };

    // Trigger lazy loading of any Dog GLB system that just became visible/ghost
    if (this.activeSpeciesId === 'dog') {
      const needed = (Object.keys(next) as AnatomicalSystemId[]).filter(
        (sys) => next[sys] !== 'hidden' && !this.loadedSystems.has(sys),
      );
      if (needed.length > 0) {
        void this.ensureDogSystemsLoaded(needed);
      }
    }

    this.applyVisualStates();
    this.requestRender();
  }

  public setSelectedStructure(structureId: string | null) {
    this.selectedStructureId = structureId;
    this.applyVisualStates();
    this.requestRender();
  }

  public setIsolatedStructure(structureId: string | null) {
    this.isolatedStructureId = structureId;
    this.applyVisualStates();
    this.requestRender();
  }

  public setHiddenStructures(ids: string[]) {
    this.hiddenStructureIds = new Set(ids);
    this.applyVisualStates();
    this.requestRender();
  }

  public setGhostedStructures(ids: string[]) {
    this.ghostedStructureIds = new Set(ids);
    this.applyVisualStates();
    this.requestRender();
  }

  public setRelatedHighlightIds(ids: string[]) {
    this.relatedHighlightIds = new Set(ids);
    this.applyVisualStates();
    this.requestRender();
  }

  public setLabelTargetIds(ids: string[]) {
    this.labelTargetIds = ids;
    this.emitProjectedAnnotations();
  }

  public setExplodeFactor(factor: number) {
    this.targetExplode = THREE.MathUtils.clamp(factor, 0, 1);
    this.requestRender();
  }

  public setQuality(quality: QualityLevel) {
    if (this.quality === quality) return;
    this.quality = quality;
    if (this.activeSpeciesId) {
      void this.loadCreature(this.activeSpeciesId, true);
    }
  }

  public setLearningLevel(level: LearningLevel) {
    if (this.learningLevel === level) return;
    this.learningLevel = level;
    this.materialPool.updateForLevel(level);

    // Re-roll every mesh's active structureId for the new level
    for (const entry of this.meshEntries) {
      entry.structureId = resolveStructureForLevel(entry.leafStructureId, level);
      entry.beginnerMaterial = null;
    }

    if (this.activeSpeciesId === 'salmon' && level === 'advanced' && !this.salmonAdvancedLoaded) {
      void this.ensureSalmonAdvancedDetailsLoaded();
    }

    this.applyVisualStates();
    this.requestRender();
  }

  public setCameraPreset(preset: CameraPreset, immediate = false) {
    const creature = this.activeSpeciesId ? getCreatureById(this.activeSpeciesId) : null;
    const look = this.activeSpeciesGroup
      ? this.specimenCenter.clone()
      : creature
        ? new THREE.Vector3(...creature.defaultCameraTarget)
        : new THREE.Vector3(0, 0.4, 0);
    if (this.activeSpeciesGroup && preset !== 'top' && preset !== 'bottom') {
      look.y -= Math.max(0.03, this.specimenDiagonal * 0.03);
    }
    const baseDist = creature
      ? creature.defaultCameraDistance
      : Math.max(1.2, this.specimenDiagonal * 1.25);
    const lateralBoost =
      preset === 'left' || preset === 'right'
        ? Math.max(1.18, 1.08 / Math.max(0.65, this.camera.aspect))
        : 1;
    const dist = baseDist * lateralBoost;
    const facingZ = creature?.facing === '-z';

    let offset: THREE.Vector3;
    if (facingZ) {
      switch (preset) {
        case 'front':
          offset = new THREE.Vector3(0, dist * 0.1, -dist);
          break;
        case 'back':
          offset = new THREE.Vector3(0, dist * 0.14, dist);
          break;
        case 'left':
          offset = new THREE.Vector3(-dist, dist * 0.08, 0);
          break;
        case 'right':
          offset = new THREE.Vector3(dist, dist * 0.08, 0);
          break;
        case 'top':
          offset = new THREE.Vector3(0.01, dist, -0.01);
          break;
        case 'bottom':
          offset = new THREE.Vector3(0.01, -dist * 0.9, -0.01);
          break;
        case 'iso':
        default:
          offset = new THREE.Vector3(-dist * 0.72, dist * 0.24, -dist * 0.65);
          break;
      }
    } else {
      switch (preset) {
        case 'front':
          offset = new THREE.Vector3(-dist, dist * 0.08, 0);
          break;
        case 'back':
          offset = new THREE.Vector3(dist, dist * 0.08, 0);
          break;
        case 'left':
          offset = new THREE.Vector3(0, dist * 0.06, dist);
          break;
        case 'right':
          offset = new THREE.Vector3(0, dist * 0.06, -dist);
          break;
        case 'top':
          offset = new THREE.Vector3(0.01, dist, 0.01);
          break;
        case 'bottom':
          offset = new THREE.Vector3(0.01, -dist * 0.9, 0.01);
          break;
        case 'iso':
        default:
          offset = new THREE.Vector3(-dist * 0.62, dist * 0.26, dist * 0.78);
          break;
      }
    }

    const desiredPos = look.clone().add(offset);
    if (immediate || this.isSoftwareGl) {
      this.cameraTransition.active = false;
      this.camera.position.copy(desiredPos);
      this.controls.target.copy(look);
      this.controls.update();
      this.requestRender();
    } else {
      this.cameraTransition.targetPos.copy(desiredPos);
      this.cameraTransition.targetLook.copy(look);
      this.cameraTransition.active = true;
      this.requestRender();
    }
  }

  public async focusStructure(structureId: string) {
    const meta = this.structureMetaMap.get(structureId) ?? getStructureById(structureId);
    if (!meta) return;

    if (this.activeSpeciesId === 'dog' && !this.loadedSystems.has(meta.system)) {
      await this.ensureDogSystemsLoaded([meta.system]);
    }
    if (this.activeSpeciesId === 'salmon' && this.learningLevel === 'advanced' && !this.salmonAdvancedLoaded) {
      await this.ensureSalmonAdvancedDetailsLoaded();
    }

    const activeTargetId = resolveStructureForLevel(structureId, this.learningLevel);
    const box = new THREE.Box3();
    let found = false;
    for (const entry of this.meshEntries) {
      if (entry.structureId === activeTargetId || entry.leafStructureId === structureId) {
        if (!isLevelAtLeast(this.learningLevel, entry.minMeshLevel)) continue;
        box.expandByObject(entry.mesh);
        found = true;
      }
    }
    if (!found) return;

    const center = box.getCenter(new THREE.Vector3());
    const partSize = box.getSize(new THREE.Vector3()).length();
    const targetDist = Math.max(0.36, Math.min(this.specimenDiagonal * 1.35, partSize * 2.5));
    const offsetDir = new THREE.Vector3(...meta.cameraFocusOffset);
    if (offsetDir.lengthSq() < 0.0001) {
      offsetDir.set(-1, 0.3, -0.7);
    }
    offsetDir.normalize().multiplyScalar(targetDist);
    const desiredPos = center.clone().add(offsetDir);

    if (this.isSoftwareGl) {
      this.cameraTransition.active = false;
      this.camera.position.copy(desiredPos);
      this.controls.target.copy(center);
      this.controls.update();
      this.requestRender();
    } else {
      this.cameraTransition.targetPos.copy(desiredPos);
      this.cameraTransition.targetLook.copy(center);
      this.cameraTransition.active = true;
      this.requestRender();
    }
  }

  private applyVisualStates() {
    const isBeginner = this.learningLevel === 'beginner';

    for (const entry of this.meshEntries) {
      const { mesh, structureId, system, minMeshLevel, detailedMaterial } = entry;

      let isVisible = isLevelAtLeast(this.learningLevel, minMeshLevel);
      if (isVisible) {
        if (this.isolatedStructureId) {
          isVisible =
            structureId === this.isolatedStructureId ||
            this.relatedHighlightIds.has(structureId);
        } else {
          if (this.hiddenStructureIds.has(structureId)) {
            isVisible = false;
          } else if (this.layerState[system] === 'hidden') {
            isVisible = false;
          }
        }
      }

      mesh.visible = isVisible;
      if (!isVisible) continue;

      let activeBaseMat = detailedMaterial;
      if (isBeginner) {
        if (!entry.beginnerMaterial) {
          entry.beginnerMaterial = this.computeBeginnerMaterial(mesh, structureId);
        }
        if (entry.beginnerMaterial) {
          activeBaseMat = entry.beginnerMaterial;
        }
      }

      const isSelected = structureId === this.selectedStructureId;
      const isRelated = !isSelected && this.relatedHighlightIds.has(structureId);
      const isHovered = structureId === this.hoveredStructureId;
      const isGhost =
        !isSelected &&
        !isRelated &&
        !this.isolatedStructureId &&
        (this.layerState[system] === 'ghost' || this.ghostedStructureIds.has(structureId));

      if (!isSelected && !isRelated && !isHovered && !isGhost) {
        if (mesh.material !== activeBaseMat) {
          mesh.material = activeBaseMat;
        }
        if (entry.overrideMaterial) {
          entry.overrideMaterial.dispose();
          entry.overrideMaterial = null;
        }
        mesh.castShadow = !this.isSoftwareGl;
        mesh.renderOrder = 0;
        continue;
      }

      // If switching between beginner and non-beginner base materials while highlighted, rebuild override cleanly
      if (entry.overrideMaterial) {
        const srcHex = (activeBaseMat.userData?.tissueMeta?.baseHex as string | undefined) ?? '';
        const ovHex = (entry.overrideMaterial.userData?.tissueMeta?.baseHex as string | undefined) ?? '';
        if (srcHex !== ovHex) {
          entry.overrideMaterial.dispose();
          entry.overrideMaterial = null;
        }
      }

      if (!entry.overrideMaterial) {
        entry.overrideMaterial =
          activeBaseMat instanceof THREE.MeshPhysicalMaterial &&
          activeBaseMat.userData?.tissueMeta
            ? cloneTissueMaterial(activeBaseMat)
            : (activeBaseMat as THREE.MeshStandardMaterial).clone();
      }
      const mat = entry.overrideMaterial as THREE.MeshStandardMaterial;
      const src = activeBaseMat as THREE.MeshStandardMaterial;
      mat.color.copy(src.color);

      const hasTissueShader = Boolean(mat.userData?.tissueMeta);

      if (isSelected) {
        if (hasTissueShader) {
          setTissueSelected(mat, true);
          setTissueOpacity(mat, 1);
          mat.emissive.setHex(0x0d9488);
          mat.emissiveIntensity = 0.14;
        } else {
          mat.emissive.setHex(0x0d9488);
          mat.emissiveIntensity = 0.5;
          mat.transparent = false;
          mat.opacity = 1;
          mat.depthWrite = true;
        }
        mesh.castShadow = !this.isSoftwareGl;
        mesh.renderOrder = 2;
      } else if (isRelated) {
        if (hasTissueShader) {
          setTissueSelected(mat, false);
          setTissueOpacity(mat, 1);
          mat.emissive.setHex(0xd97706);
          mat.emissiveIntensity = 0.22;
        } else {
          mat.emissive.setHex(0xd97706);
          mat.emissiveIntensity = 0.35;
          mat.transparent = false;
          mat.opacity = 1;
          mat.depthWrite = true;
        }
        mesh.castShadow = !this.isSoftwareGl;
        mesh.renderOrder = 2;
      } else if (isHovered) {
        if (hasTissueShader) {
          setTissueSelected(mat, false);
          mat.color.lerp(HOVER_MARK, 0.22);
          setTissueOpacity(mat, isGhost ? (system === 'skin' ? 0.42 : 0.32) : 1);
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        } else {
          mat.emissive.setHex(0x0f766e);
          mat.emissiveIntensity = 0.26;
          mat.transparent = isGhost;
          mat.opacity = isGhost ? 0.35 : 1;
          mat.depthWrite = !isGhost;
        }
        mesh.castShadow = !isGhost && !this.isSoftwareGl;
        mesh.renderOrder = isGhost ? 6 : 1;
      } else if (isGhost) {
        if (hasTissueShader) {
          setTissueSelected(mat, false);
          setTissueOpacity(mat, system === 'skin' ? 0.38 : 0.25);
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        } else {
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
          mat.transparent = true;
          mat.opacity = system === 'skin' ? 0.22 : 0.26;
          mat.depthWrite = false;
        }
        mesh.castShadow = false;
        mesh.renderOrder = system === 'skin' ? 8 : 4;
      }

      mat.needsUpdate = true;
      mesh.material = mat;
    }

    this.emitProjectedAnnotations();
  }

  private emitProjectedAnnotations() {
    if (!this.callbacks.onAnnotationsChange || !this.renderer) return;
    if (this.labelTargetIds.length === 0 || this.meshEntries.length === 0) {
      if (this.lastProjectedKey !== '') {
        this.lastProjectedKey = '';
        this.callbacks.onAnnotationsChange([]);
      }
      return;
    }

    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (width < 40 || height < 40) return;

    this.camera.updateMatrixWorld();

    const rawAnnotations: ProjectedAnnotation[] = [];
    for (const targetId of this.labelTargetIds) {
      _tmpBox.makeEmpty();
      let found = false;
      for (const entry of this.meshEntries) {
        if (entry.mesh.visible && entry.structureId === targetId) {
          _tmpBox.expandByObject(entry.mesh);
          found = true;
        }
      }
      if (!found) continue;

      _tmpBox.getCenter(_projVec);
      // Anchor slightly above upper-center of structure for clean leader line
      _projVec.y = THREE.MathUtils.lerp(_projVec.y, _tmpBox.max.y, 0.55);
      _projVec.project(this.camera);

      if (_projVec.z < -1 || _projVec.z > 1) continue;
      const sx = ((_projVec.x + 1) * 0.5) * width;
      const sy = ((1 - _projVec.y) * 0.5) * height;
      if (sx < 28 || sx > width - 28 || sy < 24 || sy > height - 30) continue;

      const isSelected = targetId === this.selectedStructureId;
      const isRelated = !isSelected && this.relatedHighlightIds.has(targetId);
      rawAnnotations.push({
        structureId: targetId,
        x: Math.round(sx),
        y: Math.round(sy),
        isSelected,
        isRelated,
      });
    }

    // Simple vertical collision avoidance so pins remain legible
    const placed: ProjectedAnnotation[] = [];
    for (const pin of rawAnnotations) {
      let py = pin.y;
      for (const prev of placed) {
        if (Math.abs(pin.x - prev.x) < 110 && Math.abs(py - prev.y) < 28) {
          py = prev.y + (py >= prev.y ? 28 : -28);
        }
      }
      if (py >= 24 && py <= height - 36) {
        placed.push({ ...pin, y: py });
      }
    }

    const key = placed
      .map((a) => `${a.structureId}:${Math.round(a.x / 2)}:${Math.round(a.y / 2)}:${a.isSelected ? 1 : 0}`)
      .join('|');

    if (key !== this.lastProjectedKey) {
      this.lastProjectedKey = key;
      this.callbacks.onAnnotationsChange(placed);
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const started = performance.now();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED && performance.now() - started < 450) {
        this.frameId = window.setTimeout(poll, 16);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 50);
      }
    };
    this.frameId = window.setTimeout(poll, 16);
  }

  public requestRender = () => {
    if (this.disposed || !this.renderer) return;
    if (this.renderBusy) {
      this.renderDirty = true;
      return;
    }
    this.renderBusy = true;
    this.frameId = requestAnimationFrame(() => {
      if (this.disposed) return;
      this.renderDirty = false;
      const now = performance.now();
      const delta = Math.min((now - this.lastFrameTime) / 1000, 0.05);
      this.lastFrameTime = now;

      let needsFollowUp = false;

      if (Math.abs(this.currentExplode - this.targetExplode) > 0.001) {
        this.currentExplode = this.isSoftwareGl
          ? this.targetExplode
          : THREE.MathUtils.damp(this.currentExplode, this.targetExplode, 9, delta);
        for (const entry of this.meshEntries) {
          _tmpVec.copy(entry.explodeVector).multiplyScalar(this.currentExplode);
          entry.mesh.position.copy(entry.basePosition).add(_tmpVec);
        }
        if (Math.abs(this.currentExplode - this.targetExplode) > 0.001) {
          needsFollowUp = true;
        }
      }

      if (this.cameraTransition.active) {
        const lambda = 7.5;
        this.camera.position.x = THREE.MathUtils.damp(
          this.camera.position.x,
          this.cameraTransition.targetPos.x,
          lambda,
          delta,
        );
        this.camera.position.y = THREE.MathUtils.damp(
          this.camera.position.y,
          this.cameraTransition.targetPos.y,
          lambda,
          delta,
        );
        this.camera.position.z = THREE.MathUtils.damp(
          this.camera.position.z,
          this.cameraTransition.targetPos.z,
          lambda,
          delta,
        );

        _tmpTarget.copy(this.cameraTransition.targetLook);
        this.controls.target.x = THREE.MathUtils.damp(
          this.controls.target.x,
          _tmpTarget.x,
          lambda,
          delta,
        );
        this.controls.target.y = THREE.MathUtils.damp(
          this.controls.target.y,
          _tmpTarget.y,
          lambda,
          delta,
        );
        this.controls.target.z = THREE.MathUtils.damp(
          this.controls.target.z,
          _tmpTarget.z,
          lambda,
          delta,
        );

        const posDist = this.camera.position.distanceTo(this.cameraTransition.targetPos);
        const lookDist = this.controls.target.distanceTo(_tmpTarget);
        if (posDist < 0.008 && lookDist < 0.008) {
          this.camera.position.copy(this.cameraTransition.targetPos);
          this.controls.target.copy(_tmpTarget);
          this.cameraTransition.active = false;
        } else {
          needsFollowUp = true;
        }
      }

      const controlsChanged = this.controls.update();
      if (controlsChanged && this.controls.enableDamping) {
        needsFollowUp = true;
      }

      this.renderer.render(this.scene, this.camera);
      this.emitProjectedAnnotations();

      const done = () => {
        this.renderBusy = false;
        if (this.renderDirty || needsFollowUp) {
          this.requestRender();
        }
      };

      if (this.isSoftwareGl) {
        this.afterDraw(done);
      } else {
        done();
      }
    });
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    this.resizeObserver?.disconnect();
    this.resizeObserver = null;

    if (this.renderer) {
      const dom = this.renderer.domElement;
      dom.removeEventListener('pointerdown', this.handlePointerDown);
      dom.removeEventListener('pointerup', this.handlePointerUp);
      dom.removeEventListener('pointermove', this.handlePointerMove);
      dom.removeEventListener('webglcontextlost', this.handleContextLost);
      dom.removeEventListener('webglcontextrestored', this.handleContextRestored);
    }

    this.clearActiveSpecies();
    this.materialPool?.dispose();
    this.tissueCache.dispose();
    this.envRenderTarget?.dispose();
    if (this.groundShadowMesh) {
      this.groundShadowMesh.geometry.dispose();
      (this.groundShadowMesh.material as THREE.Material).dispose();
    }
    this.groundShadowTex?.dispose();
    if (this.gridHelper) {
      this.gridHelper.geometry.dispose();
      (this.gridHelper.material as THREE.Material).dispose();
    }
    this.controls?.dispose();
    this.renderer?.dispose();
    if (this.renderer?.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
