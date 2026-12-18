# Anatomia Atlas — Setup, Tauri Packaging & Testing Checklist

## 1. Local Development & Validation

- Install dependencies: `npm install`
- Start dev server (port 3000): `npm run dev`
- Validate content, translations (FR/AR parity), and asset manifest: `npm run validate`
- Type-check & production build: `npm run lint && npm run build`

## 2. Adding a New Species Without Modifying Viewer Code

1. Add species metadata in `src/creatures/registry.ts` (including `glbUrl` if supplying a Draco/GLB file under `public/models/<category>/`).
2. Register asset provenance & license metadata in `src/anatomy/manifest.ts` (never omit or invent `license` or `anatomicalAccuracy`).
3. Add selectable structure entries in `src/anatomy/structures.ts` with stable IDs matching `extras.za_name` / `extras.structureId` in the GLB.
4. Add French and Arabic translations across `beginner`, `intermediate`, and `advanced` levels in `src/i18n/locales/fr/anatomy.json` and `src/i18n/locales/ar/anatomy.json`.
5. Run `npm run validate` to verify zero missing keys, duplicate IDs, or broken references.

## 3. Tauri Windows Desktop Packaging Path

The frontend builds into static files in `dist/` with zero remote API dependencies:

1. Build the verified web bundle: `npm run build`
2. Initialize Tauri inside the project (`npx @tauri-apps/cli init` or `cargo tauri init`):
   - `frontendDist`: `../dist`
   - `devUrl`: `http://localhost:3000`
   - `beforeDevCommand`: `npm run dev`
   - `beforeBuildCommand`: `npm run build`
3. Build standalone Windows installer (`.msi` / `.exe`): `npm run tauri build`
4. All JSON locales, procedural Three.js builders, generated plates, and any local `.glb` files placed in `public/models/` are bundled locally with zero internet dependency.

## 4. Quality Control Checklist

- [x] Navigation across all 8 views (Home, Library, Detail, Explorer, Learning Center, Quizzes, Progress, Settings)
- [x] Guided Construction (4 progressive stages: Skeleton -> Muscles -> Organs -> Skin)
- [x] Free Layer Exploration (Show / Ghost / Hide / Isolate / Reset + Dissection slider)
- [x] Interactive Dissection (Click individual structures in 3D, highlight, Isolate/Hide/Ghost/Restore, related structures)
- [x] Camera Presets (3/4, Front, Back, Left, Right, Top, Bottom, Center) + Exploded View slider
- [x] French (`fr`, LTR) and Arabic (`ar`, full RTL layout without mirroring the 3D specimen)
- [x] Learning Levels (`beginner`, `intermediate`, `advanced`) adapting descriptions & material presentation
- [x] Local progress persistence (`localStorage`), achievements, and JSON export
- [x] Honest Asset Provenance Manifest & Content Integrity Validator (`npm run validate` + UI Diagnostics)
- [ ] External verified GLB bundles for Human (`Z-Anatomy` CC-BY-NC-SA 4.0) and Frog (`public/models/amphibians/`) — slots wired, awaiting external GLB files
- [ ] Native Tauri Windows `.msi` build (requires Rust/MSVC toolchain on Windows target)
