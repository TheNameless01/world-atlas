import React, { useState, useCallback } from 'react';
import { CreatureDetailView } from './components/CreatureDetailView';
import { ExplorerView } from './components/ExplorerView';
import { HomeView } from './components/HomeView';
import { LearningCenterView } from './components/LearningCenterView';
import { LibraryView } from './components/LibraryView';
import { ProgressView } from './components/ProgressView';
import { QuizzesView } from './components/QuizzesView';
import { SettingsView } from './components/SettingsView';
import { TopBar, type AppSection } from './components/TopBar';
import { I18nProvider } from './i18n/I18nProvider';
import {
  loadProgress,
  recordGuidedStage,
  recordQuizScore,
  recordStructureExplored,
  resetAllProgress,
  toggleLessonCompleted,
} from './services/progressService';
import type { ExplorationMode, LearningLevel, QualityLevel, UserProgress } from './types/anatomy';

function AppShell() {
  const [section, setSection] = useState<AppSection>('home');
  const [activeSpeciesId, setActiveSpeciesId] = useState<string>('dog');
  const [explorerMode, setExplorerMode] = useState<ExplorationMode>('guided');
  const [learningLevel, setLearningLevel] = useState<LearningLevel>('beginner');
  const [quality, setQuality] = useState<QualityLevel>('medium');
  const [jumpStructureId, setJumpStructureId] = useState<string | null>(null);
  const [progress, setProgress] = useState<UserProgress>(() => loadProgress());

  const handleOpenExplorer = useCallback(
    (
      speciesId: string,
      mode: ExplorationMode = 'guided',
      structureId: string | null = null,
      targetLevel?: LearningLevel,
    ) => {
      if (targetLevel) setLearningLevel(targetLevel);
      setActiveSpeciesId(speciesId);
      setExplorerMode(mode);
      setJumpStructureId(structureId);
      setSection('explorer');
    },
    [],
  );

  const handleSelectDetail = useCallback((speciesId: string) => {
    setActiveSpeciesId(speciesId);
    setSection('detail');
  }, []);

  const handleExploreStructure = useCallback((speciesId: string, structureId: string) => {
    setProgress((prev) => recordStructureExplored(prev, speciesId, structureId));
  }, []);

  const handleCompleteGuidedStage = useCallback((speciesId: string, stage: number) => {
    setProgress((prev) => recordGuidedStage(prev, speciesId, stage));
  }, []);

  const handleRecordQuizScore = useCallback((speciesId: string, score: number, total: number) => {
    setProgress((prev) => recordQuizScore(prev, speciesId, score, total));
  }, []);

  const handleToggleLesson = useCallback((lessonId: string) => {
    setProgress((prev) => toggleLessonCompleted(prev, lessonId));
  }, []);

  const handleResetProgress = useCallback(() => {
    setProgress(resetAllProgress());
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] text-slate-900">
      <TopBar activeSection={section} onNavigate={setSection} />

      <main className="flex-1">
        {section === 'home' && (
          <HomeView
            learningLevel={learningLevel}
            onChangeLevel={setLearningLevel}
            onOpenExplorer={(sid, mode) => handleOpenExplorer(sid, mode ?? 'guided', null)}
            onNavigate={setSection}
          />
        )}

        {section === 'library' && (
          <LibraryView
            onSelectDetail={handleSelectDetail}
            onOpenExplorer={(sid) => handleOpenExplorer(sid, 'guided', null)}
          />
        )}

        {section === 'detail' && (
          <CreatureDetailView
            speciesId={activeSpeciesId}
            onBack={() => setSection('library')}
            onOpenExplorer={(sid, mode) => handleOpenExplorer(sid, mode, null)}
          />
        )}

        {section === 'explorer' && (
          <ExplorerView
            speciesId={activeSpeciesId}
            mode={explorerMode}
            learningLevel={learningLevel}
            quality={quality}
            initialStructureId={jumpStructureId}
            onChangeSpecies={(sid) => {
              setJumpStructureId(null);
              setActiveSpeciesId(sid);
            }}
            onChangeMode={setExplorerMode}
            onChangeLevel={setLearningLevel}
            onChangeQuality={setQuality}
            onExploreStructure={handleExploreStructure}
            onCompleteGuidedStage={handleCompleteGuidedStage}
          />
        )}

        {section === 'learn' && (
          <LearningCenterView
            learningLevel={learningLevel}
            completedLessons={progress.completedLessons}
            onChangeLevel={setLearningLevel}
            onToggleLesson={handleToggleLesson}
            onViewStructureIn3D={(sid, stId, lessonLvl) =>
              handleOpenExplorer(sid, 'dissection', stId, lessonLvl)
            }
          />
        )}

        {section === 'quizzes' && (
          <QuizzesView
            learningLevel={learningLevel}
            quality={quality}
            onChangeLevel={setLearningLevel}
            onRecordScore={handleRecordQuizScore}
          />
        )}

        {section === 'progress' && (
          <ProgressView progress={progress} onResetProgress={handleResetProgress} />
        )}

        {section === 'settings' && (
          <SettingsView
            learningLevel={learningLevel}
            quality={quality}
            onChangeLevel={setLearningLevel}
            onChangeQuality={setQuality}
          />
        )}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <AppShell />
    </I18nProvider>
  );
}
