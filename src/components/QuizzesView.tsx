import React, { useMemo, useState } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import { getStructureById } from '../anatomy/structures';
import { CREATURES } from '../creatures/registry';
import { QUIZZES } from '../education/curriculum';
import { useI18n } from '../i18n/I18nProvider';
import type { LayerState, LearningLevel, QualityLevel } from '../types/anatomy';
import { AnatomyViewport } from './AnatomyViewport';

interface QuizzesViewProps {
  learningLevel: LearningLevel;
  quality: QualityLevel;
  onChangeLevel: (level: LearningLevel) => void;
  onRecordScore: (speciesId: string, score: number, total: number) => void;
}

export const QuizzesView: React.FC<QuizzesViewProps> = ({
  learningLevel,
  quality,
  onChangeLevel,
  onRecordScore,
}) => {
  const { t, getCreatureText, getQuizPrompt, getStructureText } = useI18n();
  const readySpecies = useMemo(
    () => CREATURES.filter((c) => c.availability === 'available'),
    [],
  );

  const [speciesId, setSpeciesId] = useState<string>('dog');
  const [questionIdx, setQuestionIdx] = useState(0);
  const [selectedAnswerId, setSelectedAnswerId] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const speciesQuizzes = useMemo(
    () => QUIZZES.filter((q) => q.speciesId === speciesId && q.level === learningLevel),
    [speciesId, learningLevel],
  );

  const activeQuestion = speciesQuizzes[questionIdx];
  const targetMeta = activeQuestion ? getStructureById(activeQuestion.targetStructureId) : null;

  // Automatically configure layer visibility so the target structure is clickable in 3D
  const quizLayers: LayerState = useMemo(() => {
    if (!targetMeta) {
      return { skeleton: 'visible', muscles: 'ghost', organs: 'visible', skin: 'hidden' };
    }
    return {
      skeleton: targetMeta.system === 'skeleton' ? 'visible' : 'ghost',
      muscles: targetMeta.system === 'muscles' ? 'visible' : 'hidden',
      organs: targetMeta.system === 'organs' ? 'visible' : 'hidden',
      skin: targetMeta.system === 'skin' ? 'visible' : 'hidden',
    };
  }, [targetMeta]);

  const handleAnswer = (chosenStructureId: string) => {
    if (selectedAnswerId || !activeQuestion) return;
    setSelectedAnswerId(chosenStructureId);
    if (chosenStructureId === activeQuestion.targetStructureId) {
      setScore((s) => s + 1);
    }
  };

  const handleNext = () => {
    if (questionIdx + 1 >= speciesQuizzes.length) {
      setFinished(true);
      onRecordScore(speciesId, score, speciesQuizzes.length);
    } else {
      setQuestionIdx((i) => i + 1);
      setSelectedAnswerId(null);
    }
  };

  const restartQuiz = (newSpeciesId?: string, newLevel?: LearningLevel) => {
    if (newSpeciesId) setSpeciesId(newSpeciesId);
    if (newLevel) onChangeLevel(newLevel);
    setQuestionIdx(0);
    setSelectedAnswerId(null);
    setScore(0);
    setFinished(false);
  };

  const isCorrect =
    selectedAnswerId !== null &&
    activeQuestion &&
    selectedAnswerId === activeQuestion.targetStructureId;

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t('quizzes.title')}</h1>
          <p className="text-sm text-slate-600">{t('quizzes.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 self-start">
          {/* Level Selector */}
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['beginner', 'intermediate', 'advanced'] as LearningLevel[]).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => restartQuiz(undefined, lvl)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  learningLevel === lvl
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t(`levels.${lvl}`)}
              </button>
            ))}
          </div>

          {/* Species Selector */}
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {readySpecies.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => restartQuiz(c.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  speciesId === c.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {getCreatureText(c.id).name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {finished ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
          <h2 className="text-xl font-bold text-slate-900">{t('quizzes.finishedTitle')}</h2>
          <p className="text-3xl font-bold text-teal-700 font-mono-tabular">
            {score} / {speciesQuizzes.length}
          </p>
          <button
            type="button"
            onClick={() => restartQuiz()}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{t('actions.retry')}</span>
          </button>
        </div>
      ) : activeQuestion ? (
        <div className="grid lg:grid-cols-12 gap-6 items-stretch">
          {/* Interactive 3D Quiz Viewport */}
          <div className="lg:col-span-7 bg-[#F1F5F9] border border-slate-200 rounded-2xl overflow-hidden min-h-[380px] h-[420px]">
            <AnatomyViewport
              speciesId={speciesId}
              layerState={quizLayers}
              selectedStructureId={selectedAnswerId}
              isolatedStructureId={null}
              hiddenStructureIds={[]}
              ghostedStructureIds={[]}
              labelTargetIds={selectedAnswerId ? [activeQuestion.targetStructureId] : []}
              explodeFactor={0}
              quality={quality}
              learningLevel={learningLevel}
              onSelectStructure={(id) => {
                if (id) handleAnswer(id);
              }}
            />
          </div>

          {/* Question & Multiple Choice Panel */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="tabular-nums font-medium">
                  {t('quizzes.questionProgress')} {questionIdx + 1} / {speciesQuizzes.length} ·{' '}
                  {t(`levels.${learningLevel}`)}
                </span>
                <span className="font-mono-tabular font-semibold text-teal-700">
                  {t('quizzes.score')}: {score}
                </span>
              </div>

              <h2 className="text-lg font-semibold text-slate-900 leading-snug">
                {getQuizPrompt(activeQuestion.id)}
              </h2>
              <p className="text-xs text-slate-500">{t('quizzes.clickTargetPrompt')}</p>

              <div className="space-y-2">
                {(activeQuestion.options ?? []).map((optId) => {
                  const stText = getStructureText(optId);
                  const isTarget = optId === activeQuestion.targetStructureId;
                  const isChosen = optId === selectedAnswerId;
                  let btnStyle =
                    'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100';
                  if (selectedAnswerId) {
                    if (isTarget) {
                      btnStyle = 'bg-emerald-50 border-emerald-500 text-emerald-900';
                    } else if (isChosen) {
                      btnStyle = 'bg-rose-50 border-rose-400 text-rose-900';
                    } else {
                      btnStyle = 'bg-slate-50 border-slate-200 text-slate-400';
                    }
                  }

                  return (
                    <button
                      key={optId}
                      type="button"
                      disabled={selectedAnswerId !== null}
                      onClick={() => handleAnswer(optId)}
                      className={`w-full px-4 py-2.5 text-sm font-medium text-start border rounded-xl transition-colors flex items-center justify-between gap-2 cursor-pointer ${btnStyle}`}
                    >
                      <span>{stText?.name ?? optId}</span>
                      {selectedAnswerId && isTarget && (
                        <Check className="w-4 h-4 text-emerald-700 shrink-0" />
                      )}
                      {selectedAnswerId && isChosen && !isTarget && (
                        <X className="w-4 h-4 text-rose-700 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {selectedAnswerId && (
                <div
                  className={`p-3 rounded-xl text-xs font-medium border ${
                    isCorrect
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-rose-50 border-rose-200 text-rose-900'
                  }`}
                >
                  {isCorrect ? t('quizzes.correct') : t('quizzes.incorrect')} (
                  {getStructureText(activeQuestion.targetStructureId)?.name})
                </div>
              )}
            </div>

            {selectedAnswerId && (
              <button
                type="button"
                onClick={handleNext}
                className="w-full py-2.5 bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
              >
                {questionIdx + 1 >= speciesQuizzes.length
                  ? t('actions.finish')
                  : t('actions.next')}
              </button>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
};
