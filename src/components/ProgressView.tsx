import React from 'react';
import { Award, Download, Trash2 } from 'lucide-react';
import { getStructuresBySpecies } from '../anatomy/structures';
import { CREATURES } from '../creatures/registry';
import { ACHIEVEMENTS } from '../education/curriculum';
import { useI18n } from '../i18n/I18nProvider';
import type { UserProgress } from '../types/anatomy';

interface ProgressViewProps {
  progress: UserProgress;
  onResetProgress: () => void;
}

export const ProgressView: React.FC<ProgressViewProps> = ({ progress, onResetProgress }) => {
  const { t, getCreatureText, getAchievementText } = useI18n();

  const totalExplored = Object.values(progress.exploredStructures).reduce(
    (sum, arr) => sum + arr.length,
    0,
  );
  const totalStages = Object.values(progress.completedGuidedStages).reduce(
    (sum, arr) => sum + arr.length,
    0,
  );
  const quizzesDone = Object.keys(progress.quizScores).length;

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(progress, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'anatomia-progress.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t('progress.title')}</h1>
          <p className="text-sm text-slate-600">{t('progress.subtitle')}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t('actions.exportProgress')}</span>
          </button>
          <button
            type="button"
            onClick={onResetProgress}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-rose-50 hover:bg-rose-100 text-rose-800 rounded-lg transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t('actions.resetProgress')}</span>
          </button>
        </div>
      </div>

      {/* Summary Metrics */}
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">{t('progress.structuresExplored')}</p>
          <p className="text-2xl font-bold text-slate-900 font-mono-tabular mt-1">
            {totalExplored}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">{t('progress.stagesCompleted')}</p>
          <p className="text-2xl font-bold text-slate-900 font-mono-tabular mt-1">
            {totalStages}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">{t('progress.quizzesCompleted')}</p>
          <p className="text-2xl font-bold text-slate-900 font-mono-tabular mt-1">
            {quizzesDone}
          </p>
        </div>
      </div>

      {/* Per-Creature Breakdown */}
      <div className="grid md:grid-cols-2 gap-5">
        {CREATURES.filter((c) => c.availability === 'available').map((creature) => {
          const explored = progress.exploredStructures[creature.id]?.length ?? 0;
          const total = getStructuresBySpecies(creature.id).length;
          const pct = total > 0 ? Math.round((explored / total) * 100) : 0;
          const stages = progress.completedGuidedStages[creature.id] ?? [];
          const quiz = progress.quizScores[creature.id];

          return (
            <div
              key={creature.id}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900">
                  {getCreatureText(creature.id).name}
                </h2>
                <span className="text-xs font-mono-tabular text-teal-700 font-semibold">
                  {explored} / {total} ({pct}%)
                </span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-teal-700 transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="text-xs text-slate-600 flex flex-wrap items-center gap-3">
                <span className="tabular-nums">
                  {t('progress.stagesCompleted')}: {stages.length} / 4
                </span>
                {quiz && (
                  <span className="tabular-nums">
                    · {t('quizzes.score')}: {quiz.score}/{quiz.total}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Achievements */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-900">{t('progress.achievements')}</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {ACHIEVEMENTS.map((ach) => {
            const unlocked = progress.unlockedAchievements.includes(ach.id);
            const text = getAchievementText(ach.id);
            return (
              <div
                key={ach.id}
                className={`border rounded-xl p-4 flex items-start gap-3 ${
                  unlocked
                    ? 'bg-white border-teal-200'
                    : 'bg-slate-50 border-slate-200 opacity-70'
                }`}
              >
                <Award
                  className={`w-5 h-5 shrink-0 mt-0.5 ${
                    unlocked ? 'text-teal-700' : 'text-slate-400'
                  }`}
                />
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    <span className="text-slate-900">{text.title}</span>
                    <span className={unlocked ? 'text-teal-700' : 'text-slate-400'}>
                      · {unlocked ? t('progress.unlocked') : t('progress.locked')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">{text.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
