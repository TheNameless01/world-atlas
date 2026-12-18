import React from 'react';
import { BookOpen, CheckCircle2, Compass } from 'lucide-react';
import { LESSONS } from '../education/curriculum';
import { useI18n } from '../i18n/I18nProvider';
import type { LearningLevel } from '../types/anatomy';

interface LearningCenterViewProps {
  learningLevel: LearningLevel;
  completedLessons: string[];
  onChangeLevel: (level: LearningLevel) => void;
  onToggleLesson: (lessonId: string) => void;
  onViewStructureIn3D: (speciesId: string, structureId: string) => void;
}

export const LearningCenterView: React.FC<LearningCenterViewProps> = ({
  learningLevel,
  completedLessons,
  onChangeLevel,
  onToggleLesson,
  onViewStructureIn3D,
}) => {
  const { t, getCreatureText, getLessonText, getStructureText } = useI18n();

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t('learn.title')}</h1>
          <p className="text-sm text-slate-600 max-w-2xl">{t('learn.subtitle')}</p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          {(['beginner', 'intermediate', 'advanced'] as LearningLevel[]).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => onChangeLevel(lvl)}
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
      </div>

      <div className="space-y-5">
        {LESSONS.map((lesson) => {
          const text = getLessonText(lesson.id);
          const creature = getCreatureText(lesson.speciesId);
          const isCompleted = completedLessons.includes(lesson.id);
          if (!text) return null;

          return (
            <article
              key={lesson.id}
              className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-teal-700">{creature.name}</span>
                    <span aria-hidden="true">·</span>
                    <span>{t(`systems.${lesson.system}`)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {lesson.estimatedMinutes} {t('learn.minutes')}
                    </span>
                  </div>
                  <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-teal-700 shrink-0" />
                    <span>{text.title}</span>
                  </h2>
                  <p className="text-sm text-slate-600">{text.summary}</p>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleLesson(lesson.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isCompleted
                      ? 'bg-teal-700 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{isCompleted ? t('learn.completed') : t('learn.markComplete')}</span>
                </button>
              </div>

              <p className="text-sm text-slate-700 leading-relaxed bg-slate-50 border border-slate-100 rounded-xl p-4">
                {text.content[learningLevel]}
              </p>

              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-500">
                  {t('learn.structuresCovered')}
                </p>
                <div className="flex flex-wrap gap-2">
                  {lesson.focusStructureIds.map((sid) => {
                    const stText = getStructureText(sid);
                    return (
                      <button
                        key={sid}
                        type="button"
                        onClick={() => onViewStructureIn3D(lesson.speciesId, sid)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 hover:border-teal-600 hover:text-teal-800 rounded-lg transition-colors cursor-pointer"
                      >
                        <Compass className="w-3.5 h-3.5 text-teal-700" />
                        <span>{stText?.name ?? sid}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
