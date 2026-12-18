import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  EyeOff,
  Focus,
  Layers,
  Play,
  RotateCcw,
  Search,
  Square,
} from 'lucide-react';
import { SOURCE_REFERENCES } from '../anatomy/manifest';
import { getStructureById, getStructuresBySpecies } from '../anatomy/structures';
import { CREATURES } from '../creatures/registry';
import { GUIDED_STAGES, GUIDED_TOURS } from '../education/curriculum';
import { normalizeSearchText, useI18n } from '../i18n/I18nProvider';
import type {
  AnatomicalSystemId,
  CameraPreset,
  ExplorationMode,
  LayerState,
  LayerVisibilityMode,
  LearningLevel,
  QualityLevel,
} from '../types/anatomy';
import { AnatomyViewport, type AnatomyViewportHandle } from './AnatomyViewport';

interface ExplorerViewProps {
  speciesId: string;
  mode: ExplorationMode;
  learningLevel: LearningLevel;
  quality: QualityLevel;
  initialStructureId?: string | null;
  onChangeSpecies: (speciesId: string) => void;
  onChangeMode: (mode: ExplorationMode) => void;
  onChangeLevel: (level: LearningLevel) => void;
  onChangeQuality: (quality: QualityLevel) => void;
  onExploreStructure: (speciesId: string, structureId: string) => void;
  onCompleteGuidedStage: (speciesId: string, stage: number) => void;
}

const SYSTEMS: AnatomicalSystemId[] = ['skeleton', 'muscles', 'organs', 'skin'];

const DEFAULT_LAYERS: LayerState = {
  skeleton: 'visible',
  muscles: 'visible',
  organs: 'visible',
  skin: 'visible',
};

export const ExplorerView: React.FC<ExplorerViewProps> = ({
  speciesId,
  mode,
  learningLevel,
  quality,
  initialStructureId,
  onChangeSpecies,
  onChangeMode,
  onChangeLevel,
  onChangeQuality,
  onExploreStructure,
  onCompleteGuidedStage,
}) => {
  const { t, dir, getCreatureText, getStructureText, getGuidedStageText } = useI18n();
  const viewportRef = useRef<AnatomyViewportHandle | null>(null);

  const availableCreatures = useMemo(
    () => CREATURES.filter((c) => c.availability === 'available'),
    [],
  );

  const structures = useMemo(() => getStructuresBySpecies(speciesId), [speciesId]);

  const [guidedStage, setGuidedStage] = useState<number>(1);
  const [layerState, setLayerState] = useState<LayerState>({
    skeleton: 'visible',
    muscles: 'hidden',
    organs: 'hidden',
    skin: 'hidden',
  });
  const [dissectionDepth, setDissectionDepth] = useState<number>(100);
  const [explodeFactor, setExplodeFactor] = useState<number>(0);

  const [selectedStructureId, setSelectedStructureId] = useState<string | null>(
    initialStructureId ?? null,
  );
  const [hoveredStructureId, setHoveredStructureId] = useState<string | null>(null);
  const [isolatedStructureId, setIsolatedStructureId] = useState<string | null>(null);
  const [hiddenStructureIds, setHiddenStructureIds] = useState<string[]>([]);
  const [ghostedStructureIds, setGhostedStructureIds] = useState<string[]>([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [dockVisible, setDockVisible] = useState(true);
  const [tourActive, setTourActive] = useState(false);
  const [tourIndex, setTourIndex] = useState(0);

  // Sync guided stage layers when in guided mode
  useEffect(() => {
    if (mode === 'guided') {
      const cfg = GUIDED_STAGES[guidedStage];
      if (cfg) {
        setLayerState({ ...cfg.layers });
        onCompleteGuidedStage(speciesId, guidedStage);
      }
      setIsolatedStructureId(null);
      setHiddenStructureIds([]);
      setGhostedStructureIds([]);
    } else if (mode === 'layers') {
      setLayerState({ ...DEFAULT_LAYERS });
      setDissectionDepth(100);
    } else if (mode === 'dissection') {
      setLayerState({
        skeleton: 'visible',
        muscles: 'visible',
        organs: 'visible',
        skin: 'ghost',
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, guidedStage, speciesId]);

  // Apply initialStructureId jump from Lessons
  useEffect(() => {
    if (initialStructureId) {
      const meta = getStructureById(initialStructureId);
      if (meta && meta.speciesId === speciesId) {
        setSelectedStructureId(initialStructureId);
        setLayerState((prev) => ({
          ...prev,
          [meta.system]: 'visible',
          skin: meta.system === 'skin' ? 'visible' : 'ghost',
        }));
        setTimeout(() => viewportRef.current?.focusStructure(initialStructureId), 150);
      }
    }
  }, [initialStructureId, speciesId]);

  // Reset per-structure overrides on species switch
  useEffect(() => {
    setGuidedStage(1);
    setIsolatedStructureId(null);
    setHiddenStructureIds([]);
    setGhostedStructureIds([]);
    setExplodeFactor(0);
    setTourActive(false);
    if (!initialStructureId) {
      setSelectedStructureId(null);
    }
  }, [speciesId, initialStructureId]);

  // Guided Tour timer (elvarofficial/teardown idle/tour pattern, yields on user interaction)
  useEffect(() => {
    if (!tourActive) return;
    const steps = GUIDED_TOURS[speciesId] ?? [];
    if (steps.length === 0) {
      setTourActive(false);
      return;
    }

    const step = steps[tourIndex % steps.length];
    setSelectedStructureId(step.structureId);
    onExploreStructure(speciesId, step.structureId);
    setLayerState({
      skeleton: step.system === 'skeleton' ? 'visible' : 'ghost',
      muscles: step.system === 'muscles' ? 'visible' : 'hidden',
      organs: step.system === 'organs' ? 'visible' : 'hidden',
      skin: step.system === 'skin' ? 'visible' : 'hidden',
    });
    viewportRef.current?.focusStructure(step.structureId);

    const timer = window.setTimeout(() => {
      setTourIndex((prev) => (prev + 1) % steps.length);
    }, step.durationMs);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tourActive, tourIndex, speciesId]);

  const handleSelectStructure = (id: string | null) => {
    setSelectedStructureId(id);
    if (id) {
      onExploreStructure(speciesId, id);
    }
  };

  const handleDissectionSlider = (val: number) => {
    setDissectionDepth(val);
    if (val >= 75) {
      setLayerState({ skeleton: 'visible', muscles: 'visible', organs: 'visible', skin: 'visible' });
    } else if (val >= 50) {
      setLayerState({ skeleton: 'visible', muscles: 'visible', organs: 'visible', skin: 'ghost' });
    } else if (val >= 25) {
      setLayerState({ skeleton: 'visible', muscles: 'ghost', organs: 'visible', skin: 'hidden' });
    } else {
      setLayerState({ skeleton: 'visible', muscles: 'hidden', organs: 'hidden', skin: 'hidden' });
    }
  };

  const setSystemMode = (sys: AnatomicalSystemId, visibility: LayerVisibilityMode) => {
    setLayerState((prev) => ({ ...prev, [sys]: visibility }));
  };

  const isolateSystem = (sys: AnatomicalSystemId) => {
    setIsolatedStructureId(null);
    setLayerState({
      skeleton: sys === 'skeleton' ? 'visible' : 'hidden',
      muscles: sys === 'muscles' ? 'visible' : 'hidden',
      organs: sys === 'organs' ? 'visible' : 'hidden',
      skin: sys === 'skin' ? 'visible' : 'hidden',
    });
  };

  const restoreAll = () => {
    setIsolatedStructureId(null);
    setHiddenStructureIds([]);
    setGhostedStructureIds([]);
    setExplodeFactor(0);
    setLayerState({ ...DEFAULT_LAYERS });
    setDissectionDepth(100);
    viewportRef.current?.setCameraPreset('iso');
  };

  const filteredStructures = useMemo(() => {
    const q = normalizeSearchText(searchQuery);
    if (!q) return structures;
    return structures.filter((s) => {
      const text = getStructureText(s.id);
      const hay = normalizeSearchText(
        `${text?.name ?? ''} ${s.scientificName} ${t(`systems.${s.system}`)}`,
      );
      return hay.includes(q);
    });
  }, [structures, searchQuery, getStructureText, t]);

  const selectedMeta = selectedStructureId ? getStructureById(selectedStructureId) : null;
  const selectedText = selectedMeta ? getStructureText(selectedMeta.id) : null;
  const hoveredText = hoveredStructureId ? getStructureText(hoveredStructureId) : null;
  const guidedText = getGuidedStageText(speciesId, guidedStage);

  const PrevIcon = dir === 'rtl' ? ChevronRight : ChevronLeft;
  const NextIcon = dir === 'rtl' ? ChevronLeft : ChevronRight;

  const cameraPresets: CameraPreset[] = [
    'iso',
    'front',
    'back',
    'left',
    'right',
    'top',
    'bottom',
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-5 py-4 space-y-3">
      {/* Workspace Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Species Switcher */}
          <select
            value={speciesId}
            onChange={(e) => onChangeSpecies(e.target.value)}
            aria-label={t('quizzes.selectSpecies')}
            className="px-3 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
          >
            {availableCreatures.map((c) => (
              <option key={c.id} value={c.id}>
                {getCreatureText(c.id).name} ({c.scientificName})
              </option>
            ))}
          </select>

          {/* Exploration Mode Switcher */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['guided', 'layers', 'dissection'] as ExplorationMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setTourActive(false);
                  onChangeMode(m);
                }}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === m
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t(`modes.${m}`)}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Guided Auto-Tour Button */}
          <button
            type="button"
            onClick={() => {
              if (tourActive) {
                setTourActive(false);
              } else {
                setTourIndex(0);
                setTourActive(true);
              }
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tourActive
                ? 'bg-amber-600 text-white hover:bg-amber-700'
                : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
            }`}
          >
            {tourActive ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{tourActive ? t('actions.stopTour') : t('actions.startTour')}</span>
          </button>

          {/* Learning Level */}
          <select
            value={learningLevel}
            onChange={(e) => onChangeLevel(e.target.value as LearningLevel)}
            aria-label={t('levels.label')}
            className="px-2.5 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
          >
            <option value="beginner">{t('levels.beginner')}</option>
            <option value="intermediate">{t('levels.intermediate')}</option>
            <option value="advanced">{t('levels.advanced')}</option>
          </select>

          {/* Quality Level */}
          <select
            value={quality}
            onChange={(e) => onChangeQuality(e.target.value as QualityLevel)}
            aria-label={t('quality.label')}
            className="px-2.5 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
          >
            <option value="low">{t('quality.low')}</option>
            <option value="medium">{t('quality.medium')}</option>
            <option value="high">{t('quality.high')}</option>
          </select>
        </div>
      </div>

      {/* Main 3-Zone Explorer Grid */}
      <div className="grid lg:grid-cols-12 gap-3 items-stretch">
        {/* Start Rail: Controls & Structure Index */}
        <aside className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-4 flex flex-col gap-4 lg:max-h-[calc(100vh-11rem)] overflow-y-auto">
          {/* Mode A: Guided Construction */}
          {mode === 'guided' && (
            <div className="space-y-3 pb-4 border-b border-slate-200">
              <div className="flex items-center justify-between text-xs font-semibold text-teal-700">
                <span>{t('modes.guided')}</span>
                <span className="tabular-nums">
                  {t('explorer.guidedStage')} {guidedStage} / 4
                </span>
              </div>

              {/* 4 Stage Stepper */}
              <div className="grid grid-cols-4 gap-1.5">
                {[1, 2, 3, 4].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setGuidedStage(st)}
                    className={`py-1.5 text-xs font-semibold rounded-md transition-colors tabular-nums cursor-pointer ${
                      guidedStage === st
                        ? 'bg-teal-700 text-white'
                        : st < guidedStage
                          ? 'bg-teal-50 text-teal-800 border border-teal-200'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              {guidedText && (
                <div className="space-y-1.5 text-xs">
                  <h2 className="text-sm font-semibold text-slate-900">{guidedText.title}</h2>
                  <p className="text-slate-600 leading-relaxed">{guidedText.summary}</p>
                  <p className="text-teal-800 bg-teal-50 border border-teal-100 rounded-lg p-2.5">
                    {guidedText.hint}
                  </p>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  disabled={guidedStage <= 1}
                  onClick={() => setGuidedStage((s) => Math.max(1, s - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-lg cursor-pointer"
                >
                  <PrevIcon className="w-3.5 h-3.5" />
                  <span>{t('actions.previous')}</span>
                </button>
                <button
                  type="button"
                  disabled={guidedStage >= 4}
                  onClick={() => setGuidedStage((s) => Math.min(4, s + 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-teal-700 hover:bg-teal-800 text-white disabled:opacity-40 rounded-lg cursor-pointer"
                >
                  <span>{t('actions.next')}</span>
                  <NextIcon className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Mode B: Free Layer Exploration */}
          {mode === 'layers' && (
            <div className="space-y-3 pb-4 border-b border-slate-200">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-teal-700" />
                  <span>{t('modes.layers')}</span>
                </h2>
                <button
                  type="button"
                  onClick={restoreAll}
                  className="text-xs text-teal-700 hover:underline cursor-pointer"
                >
                  {t('actions.reset')}
                </button>
              </div>

              {/* Dissection Slider */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>{t('camera.dissectionSlider')}</span>
                  <span className="font-mono-tabular">{dissectionDepth}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={dissectionDepth}
                  onChange={(e) => handleDissectionSlider(Number(e.target.value))}
                  className="w-full accent-teal-700"
                />
              </div>

              <div className="space-y-2">
                {SYSTEMS.map((sys) => (
                  <div
                    key={sys}
                    className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-800">
                        {t(`systems.${sys}`)}
                      </span>
                      <button
                        type="button"
                        onClick={() => isolateSystem(sys)}
                        className="text-[11px] font-medium text-teal-700 hover:underline cursor-pointer"
                      >
                        {t('actions.isolate')}
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {(['visible', 'ghost', 'hidden'] as LayerVisibilityMode[]).map((vis) => (
                        <button
                          key={vis}
                          type="button"
                          onClick={() => setSystemMode(sys, vis)}
                          className={`py-1 text-[11px] font-medium rounded transition-colors cursor-pointer ${
                            layerState[sys] === vis
                              ? 'bg-teal-700 text-white'
                              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {t(`layerStates.${vis}`)}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Mode C Quick Dissection Controls */}
          {mode === 'dissection' && (
            <div className="space-y-2 pb-4 border-b border-slate-200">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5 text-teal-700" />
                  <span>{t('modes.dissection')}</span>
                </h2>
                <button
                  type="button"
                  onClick={restoreAll}
                  className="text-xs text-teal-700 hover:underline cursor-pointer"
                >
                  {t('actions.restoreAll')}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {SYSTEMS.map((sys) => {
                  const isHidden = layerState[sys] === 'hidden';
                  return (
                    <button
                      key={sys}
                      type="button"
                      onClick={() =>
                        setSystemMode(
                          sys,
                          layerState[sys] === 'visible'
                            ? 'ghost'
                            : layerState[sys] === 'ghost'
                              ? 'hidden'
                              : 'visible',
                        )
                      }
                      className={`px-2.5 py-1.5 text-[11px] font-medium rounded-lg border text-start transition-colors cursor-pointer ${
                        isHidden
                          ? 'bg-slate-100 text-slate-400 border-slate-200'
                          : layerState[sys] === 'ghost'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-teal-50 text-teal-800 border-teal-200'
                      }`}
                    >
                      {t(`systems.${sys}`)} · {t(`layerStates.${layerState[sys]}`)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Bilingual Search & Structure Index */}
          <div className="space-y-2 flex-1 min-h-[180px] flex flex-col">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-2.5 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('explorer.searchPlaceholder')}
                className="w-full ps-8 pe-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 pe-1">
              {filteredStructures.map((st) => {
                const text = getStructureText(st.id);
                const isSelected = selectedStructureId === st.id;
                const isHidden =
                  hiddenStructureIds.includes(st.id) || layerState[st.system] === 'hidden';
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      setTourActive(false);
                      if (layerState[st.system] === 'hidden') {
                        setSystemMode(st.system, 'visible');
                      }
                      setHiddenStructureIds((prev) => prev.filter((x) => x !== st.id));
                      handleSelectStructure(st.id);
                      viewportRef.current?.focusStructure(st.id);
                    }}
                    className={`w-full py-2 px-2 text-start rounded-md transition-colors cursor-pointer ${
                      isSelected ? 'bg-teal-50 text-teal-900' : 'hover:bg-slate-50'
                    }`}
                  >
                    <p className="text-xs font-medium truncate">
                      {text?.name ?? st.id}
                    </p>
                    <p className="text-[11px] text-slate-500 flex items-center gap-1.5 truncate">
                      <span>{t(`systems.${st.system}`)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="italic truncate">{st.scientificName}</span>
                      {isHidden && <span className="text-amber-700">({t('layerStates.hidden')})</span>}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Central 3D Viewport */}
        <section className="lg:col-span-6 relative bg-[#F1F5F9] border border-slate-200 rounded-xl overflow-hidden min-h-[460px] lg:h-[calc(100vh-11rem)]">
          <AnatomyViewport
            ref={viewportRef}
            speciesId={speciesId}
            layerState={layerState}
            selectedStructureId={selectedStructureId}
            isolatedStructureId={isolatedStructureId}
            hiddenStructureIds={hiddenStructureIds}
            ghostedStructureIds={ghostedStructureIds}
            explodeFactor={explodeFactor}
            quality={quality}
            learningLevel={learningLevel}
            onSelectStructure={(id) => {
              setTourActive(false);
              handleSelectStructure(id);
            }}
            onHoverStructure={setHoveredStructureId}
            onUserInteraction={() => setTourActive(false)}
          />

          {/* Top-center non-blur hover / tour banner */}
          {(hoveredText || tourActive) && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 pointer-events-none max-w-[90%]">
              <div className="px-3.5 py-1.5 rounded-lg bg-white/95 border border-slate-200 text-xs font-medium text-slate-800 shadow-sm truncate">
                {tourActive ? t('explorer.tourActive') : hoveredText?.name}
              </div>
            </div>
          )}

          {/* Collapsible Bottom Camera & Explode Dock (Zero backdrop-filter over WebGL) */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 w-[94%] max-w-[660px] flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDockVisible((v) => !v)}
              className="px-3 py-1 rounded-md bg-white/95 border border-slate-200 text-[11px] font-medium text-slate-700 hover:text-slate-900 shadow-sm cursor-pointer"
            >
              {dockVisible ? t('actions.hideControls') : t('actions.showControls')}
            </button>

            {dockVisible && (
              <div className="w-full bg-white/95 border border-slate-200 rounded-xl p-2.5 shadow-sm flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1">
                  {cameraPresets.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => viewportRef.current?.setCameraPreset(preset)}
                      className="px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {t(`camera.${preset}`)}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => viewportRef.current?.setCameraPreset('iso')}
                    className="px-2 py-1 text-[11px] font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    title={t('camera.reset')}
                  >
                    {t('camera.reset')}
                  </button>
                </div>

                <div className="flex items-center gap-2 min-w-[165px]">
                  <span className="text-[11px] font-medium text-slate-600 whitespace-nowrap">
                    {t('camera.explode')}
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(explodeFactor * 100)}
                    onChange={(e) => setExplodeFactor(Number(e.target.value) / 100)}
                    className="w-24 accent-teal-700"
                    aria-label={t('camera.explode')}
                  />
                </div>
              </div>
            )}
          </div>
        </section>

        {/* End Rail: Contextual Structure Inspector */}
        <aside className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-4 lg:max-h-[calc(100vh-11rem)] overflow-y-auto">
          {!selectedMeta || !selectedText ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-4 space-y-3">
              <Focus className="w-8 h-8 text-slate-300" />
              <p className="text-sm text-slate-600 leading-relaxed">{t('explorer.noSelection')}</p>
              <p className="text-xs text-slate-400">
                {learningLevel === 'beginner'
                  ? t('explorer.presentationNote')
                  : t('explorer.advancedNote')}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-1 pb-3 border-b border-slate-100">
                <div className="text-xs text-slate-500 flex items-center gap-1.5">
                  <span className="font-semibold text-teal-700">
                    {t(`systems.${selectedMeta.system}`)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{t(`levels.${learningLevel}`)}</span>
                </div>
                <h2 className="text-lg font-bold text-slate-900">{selectedText.name}</h2>
                <p className="text-xs italic text-slate-500">{selectedMeta.scientificName}</p>
              </div>

              {/* Part-level Dissection Actions */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setIsolatedStructureId((prev) =>
                      prev === selectedMeta.id ? null : selectedMeta.id,
                    )
                  }
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                    isolatedStructureId === selectedMeta.id
                      ? 'bg-teal-700 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Focus className="w-3.5 h-3.5" />
                  <span>{t('actions.isolate')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setGhostedStructureIds((prev) =>
                      prev.includes(selectedMeta.id)
                        ? prev.filter((x) => x !== selectedMeta.id)
                        : [...prev, selectedMeta.id],
                    );
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                    ghostedStructureIds.includes(selectedMeta.id)
                      ? 'bg-amber-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{t('actions.ghost')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setHiddenStructureIds((prev) => [...prev, selectedMeta.id]);
                    setSelectedStructureId(null);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  <EyeOff className="w-3.5 h-3.5" />
                  <span>{t('actions.hide')}</span>
                </button>

                <button
                  type="button"
                  onClick={restoreAll}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t('actions.restoreAll')}</span>
                </button>
              </div>

              {/* Educational Details adapted to LearningLevel */}
              <div className="space-y-3 text-xs leading-relaxed">
                <div>
                  <p className="font-semibold text-slate-500 mb-0.5">
                    {t('explorer.descriptionLabel')}
                  </p>
                  <p className="text-slate-800">{selectedText.levels[learningLevel]}</p>
                </div>
                <div>
                  <p className="font-semibold text-slate-500 mb-0.5">
                    {t('explorer.functionLabel')}
                  </p>
                  <p className="text-slate-700">{selectedText.function}</p>
                </div>
                <div>
                  <p className="font-semibold text-slate-500 mb-0.5">
                    {t('explorer.locationLabel')}
                  </p>
                  <p className="text-slate-700">{selectedText.location}</p>
                </div>
                <div>
                  <p className="font-semibold text-slate-500 mb-0.5">
                    {t('explorer.importanceLabel')}
                  </p>
                  <p className="text-slate-700">{selectedText.importance}</p>
                </div>
              </div>

              {/* Related Structures */}
              {selectedMeta.relatedIds.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-slate-100">
                  <p className="text-xs font-semibold text-slate-500">
                    {t('explorer.relatedLabel')}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedMeta.relatedIds.map((relId) => {
                      const relMeta = getStructureById(relId);
                      const relText = getStructureText(relId);
                      if (!relMeta || !relText) return null;
                      return (
                        <button
                          key={relId}
                          type="button"
                          onClick={() => {
                            setIsolatedStructureId(null);
                            if (layerState[relMeta.system] === 'hidden') {
                              setSystemMode(relMeta.system, 'visible');
                            }
                            handleSelectStructure(relId);
                            viewportRef.current?.focusStructure(relId);
                          }}
                          className="px-2.5 py-1 text-xs font-medium bg-slate-100 hover:bg-teal-50 hover:text-teal-800 text-slate-700 rounded-md transition-colors cursor-pointer"
                        >
                          {relText.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Honest Accuracy & Source Attribution */}
              <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500 space-y-1">
                <p>
                  <span className="font-medium">{t('explorer.accuracyLabel')}:</span>{' '}
                  {t(`accuracy.${selectedMeta.accuracyStatus}`)}
                </p>
                <p>
                  {selectedMeta.sourceRefIds
                    .map((rid) => SOURCE_REFERENCES.find((r) => r.id === rid)?.title)
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
            </div>
          )}

          {selectedMeta && (
            <button
              type="button"
              onClick={() => setSelectedStructureId(null)}
              className="w-full py-2 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              {t('actions.deselect')}
            </button>
          )}
        </aside>
      </div>
    </div>
  );
};
