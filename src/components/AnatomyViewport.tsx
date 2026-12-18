import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { getStructureById } from '../anatomy/structures';
import { useI18n } from '../i18n/I18nProvider';
import type {
  CameraPreset,
  LayerState,
  LearningLevel,
  ProjectedAnnotation,
  QualityLevel,
} from '../types/anatomy';
import { AnatomyViewerEngine } from '../viewer/AnatomyViewerEngine';

export interface AnatomyViewportHandle {
  setCameraPreset: (preset: CameraPreset) => void;
  focusStructure: (structureId: string) => void;
}

interface AnatomyViewportProps {
  speciesId: string;
  layerState: LayerState;
  selectedStructureId: string | null;
  isolatedStructureId: string | null;
  hiddenStructureIds: string[];
  ghostedStructureIds: string[];
  relatedHighlightIds?: string[];
  labelTargetIds?: string[];
  explodeFactor: number;
  quality: QualityLevel;
  learningLevel: LearningLevel;
  onSelectStructure: (structureId: string | null) => void;
  onHoverStructure?: (structureId: string | null) => void;
  onUserInteraction?: () => void;
}

export const AnatomyViewport = React.forwardRef<AnatomyViewportHandle, AnatomyViewportProps>(
  (
    {
      speciesId,
      layerState,
      selectedStructureId,
      isolatedStructureId,
      hiddenStructureIds,
      ghostedStructureIds,
      relatedHighlightIds = [],
      labelTargetIds = [],
      explodeFactor,
      quality,
      learningLevel,
      onSelectStructure,
      onHoverStructure,
      onUserInteraction,
    },
    ref,
  ) => {
    const { t, dir, getStructureText } = useI18n();
    const mountRef = useRef<HTMLDivElement | null>(null);
    const engineRef = useRef<AnatomyViewerEngine | null>(null);
    const [loading, setLoading] = useState(true);
    const [errorCode, setErrorCode] = useState<string | null>(null);
    const [annotations, setAnnotations] = useState<ProjectedAnnotation[]>([]);

    const callbacksRef = useRef({
      onSelectStructure,
      onHoverStructure,
      onUserInteraction,
    });
    callbacksRef.current = { onSelectStructure, onHoverStructure, onUserInteraction };

    useImperativeHandle(ref, () => ({
      setCameraPreset(preset: CameraPreset) {
        engineRef.current?.setCameraPreset(preset);
      },
      focusStructure(structureId: string) {
        void engineRef.current?.focusStructure(structureId);
      },
    }));

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const engine = new AnatomyViewerEngine(container, quality, learningLevel, {
        onSelectStructure: (id) => callbacksRef.current.onSelectStructure(id),
        onHoverStructure: (id) => callbacksRef.current.onHoverStructure?.(id),
        onUserInteraction: () => callbacksRef.current.onUserInteraction?.(),
        onLoadingChange: (isLoading) => setLoading(isLoading),
        onError: (err) => setErrorCode(err),
        onAnnotationsChange: (pins) => setAnnotations(pins),
      });

      engineRef.current = engine;

      return () => {
        engine.dispose();
        engineRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
      engineRef.current?.loadCreature(speciesId);
    }, [speciesId]);

    useEffect(() => {
      engineRef.current?.setLayerState(layerState);
    }, [layerState]);

    useEffect(() => {
      engineRef.current?.setSelectedStructure(selectedStructureId);
    }, [selectedStructureId]);

    useEffect(() => {
      engineRef.current?.setIsolatedStructure(isolatedStructureId);
    }, [isolatedStructureId]);

    useEffect(() => {
      engineRef.current?.setHiddenStructures(hiddenStructureIds);
    }, [hiddenStructureIds]);

    useEffect(() => {
      engineRef.current?.setGhostedStructures(ghostedStructureIds);
    }, [ghostedStructureIds]);

    useEffect(() => {
      engineRef.current?.setRelatedHighlightIds(relatedHighlightIds);
    }, [relatedHighlightIds]);

    useEffect(() => {
      engineRef.current?.setLabelTargetIds(labelTargetIds);
    }, [labelTargetIds]);

    useEffect(() => {
      engineRef.current?.setExplodeFactor(explodeFactor);
    }, [explodeFactor]);

    useEffect(() => {
      engineRef.current?.setQuality(quality);
    }, [quality]);

    useEffect(() => {
      engineRef.current?.setLearningLevel(learningLevel);
    }, [learningLevel]);

    return (
      <div className="relative w-full h-full bg-[#F1F5F9] overflow-hidden">
        <div ref={mountRef} className="anatomia-viewport-ltr w-full h-full" />

        {/* 3D Projected Anatomical Leader Pins (zero backdrop-filter over WebGL) */}
        {!loading && !errorCode && annotations.length > 0 && (
          <div className="absolute inset-0 pointer-events-none z-[5] overflow-hidden">
            {annotations.map((pin) => {
              const text = getStructureText(pin.structureId);
              const meta = getStructureById(pin.structureId);
              if (!text || !meta) return null;

              const stemColor = pin.isSelected
                ? 'bg-teal-700'
                : pin.isRelated
                  ? 'bg-amber-600'
                  : 'bg-slate-600';

              const cardStyle = pin.isSelected
                ? 'bg-teal-700 text-white border-teal-800 shadow-sm'
                : pin.isRelated
                  ? 'bg-amber-50/95 text-amber-950 border-amber-400 shadow-sm'
                  : 'bg-white/95 text-slate-800 border-slate-300 shadow-sm';

              return (
                <div
                  key={pin.structureId}
                  style={{ left: `${pin.x}px`, top: `${pin.y}px` }}
                  className="absolute -translate-x-1/2 -translate-y-full flex flex-col items-center pointer-events-none"
                >
                  <button
                    type="button"
                    dir={dir}
                    onClick={() => onSelectStructure(pin.structureId)}
                    className={`pointer-events-auto px-2 py-0.5 text-[11px] font-medium rounded border max-w-[170px] truncate transition-colors cursor-pointer ${cardStyle}`}
                  >
                    {text.name}
                  </button>
                  <div className={`w-px h-3 ${stemColor}`} />
                  <div className={`w-1.5 h-1.5 rounded-full ${stemColor}`} />
                </div>
              );
            })}
          </div>
        )}

        {loading && !errorCode && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-100/90 z-10 pointer-events-none">
            <div className="px-5 py-3 rounded-xl bg-white border border-slate-200 text-sm font-medium text-slate-700 shadow-sm">
              {t('explorer.loading')}
            </div>
          </div>
        )}

        {errorCode && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-100 z-20 p-6">
            <div className="max-w-md p-6 rounded-xl bg-white border border-slate-200 text-center">
              <p className="text-sm font-medium text-slate-800">{t('explorer.webglError')}</p>
            </div>
          </div>
        )}
      </div>
    );
  },
);
