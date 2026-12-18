import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import type {
  CameraPreset,
  LayerState,
  LearningLevel,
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
      explodeFactor,
      quality,
      learningLevel,
      onSelectStructure,
      onHoverStructure,
      onUserInteraction,
    },
    ref,
  ) => {
    const { t } = useI18n();
    const mountRef = useRef<HTMLDivElement | null>(null);
    const engineRef = useRef<AnatomyViewerEngine | null>(null);
    const [loading, setLoading] = useState(true);
    const [errorCode, setErrorCode] = useState<string | null>(null);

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
        engineRef.current?.focusStructure(structureId);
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
