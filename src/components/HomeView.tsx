import React from 'react';
import { Layers, Compass, ArrowRight, ArrowLeft } from 'lucide-react';
import { CREATURES } from '../creatures/registry';
import { getStructuresBySpecies } from '../anatomy/structures';
import { useI18n } from '../i18n/I18nProvider';
import type { LearningLevel } from '../types/anatomy';
import type { AppSection } from './TopBar';

interface HomeViewProps {
  learningLevel: LearningLevel;
  onChangeLevel: (level: LearningLevel) => void;
  onOpenExplorer: (speciesId: string, mode?: 'guided' | 'layers' | 'dissection') => void;
  onNavigate: (section: AppSection) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  learningLevel,
  onChangeLevel,
  onOpenExplorer,
  onNavigate,
}) => {
  const { t, dir, getCreatureText } = useI18n();
  const readyCreatures = CREATURES.filter((c) => c.availability === 'available');
  const ArrowIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;

  const stages = [
    { num: '01', title: t('home.stage1Title'), desc: t('home.stage1Desc') },
    { num: '02', title: t('home.stage2Title'), desc: t('home.stage2Desc') },
    { num: '03', title: t('home.stage3Title'), desc: t('home.stage3Desc') },
    { num: '04', title: t('home.stage4Title'), desc: t('home.stage4Desc') },
  ];

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 space-y-14">
      {/* Hero Split */}
      <section className="grid lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between bg-white border border-slate-200 rounded-2xl p-8">
          <div className="space-y-4">
            <p className="text-xs font-semibold text-teal-700 tracking-wide">
              {t('home.kicker')}
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 leading-tight [text-wrap:balance]">
              {t('home.title')}
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl">
              {t('home.description')}
            </p>
          </div>

          <div className="mt-8 space-y-5">
            <div>
              <p className="text-xs font-medium text-slate-500 mb-2">{t('levels.label')}</p>
              <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(['beginner', 'intermediate', 'advanced'] as LearningLevel[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => onChangeLevel(lvl)}
                    className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      learningLevel === lvl
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t(`levels.${lvl}`)}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-slate-500">{t(`levels.${learningLevel}Desc`)}</p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onOpenExplorer('dog', 'guided')}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Compass className="w-4 h-4" />
                <span>{t('actions.explore3d')}</span>
                <ArrowIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('library')}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Layers className="w-4 h-4" />
                <span>{t('nav.library')}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Hero Plate Card */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
          <div className="relative flex-1 min-h-[240px] bg-slate-50">
            <img
              src="/src/assets/images/dog_anatomy_plate_1797608773605.jpg"
              alt={getCreatureText('dog').name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-5 border-t border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {getCreatureText('dog').name}
              </h2>
              <p className="text-xs text-slate-500 italic">Canis lupus familiaris</p>
            </div>
            <button
              type="button"
              onClick={() => onOpenExplorer('dog', 'guided')}
              className="px-3.5 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-50 border border-teal-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t('modes.guided')}
            </button>
          </div>
        </div>
      </section>

      {/* 4 Progressive Stages */}
      <section className="space-y-5">
        <h2 className="text-xl font-semibold text-slate-900">{t('home.stagesTitle')}</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {stages.map((st) => (
            <div
              key={st.num}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <span className="font-mono-tabular text-xs font-semibold text-teal-700">
                  {st.num}
                </span>
                <h3 className="text-base font-semibold text-slate-900">{st.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{st.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Ready Creatures */}
      <section className="space-y-5">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-xl font-semibold text-slate-900">{t('home.featuredTitle')}</h2>
          <button
            type="button"
            onClick={() => onNavigate('library')}
            className="text-sm font-medium text-teal-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t('nav.library')}
          </button>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {readyCreatures.map((creature) => {
            const text = getCreatureText(creature.id);
            const structCount = getStructuresForLevel(creature.id, learningLevel).length;
            return (
              <article
                key={creature.id}
                className="bg-white border border-slate-200 rounded-2xl overflow-hidden grid sm:grid-cols-5 items-stretch"
              >
                <div className="sm:col-span-2 bg-slate-50 min-h-[180px]">
                  {creature.plateImage ? (
                    <img
                      src={creature.plateImage}
                      alt={text.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs p-4">
                      {text.name}
                    </div>
                  )}
                </div>
                <div className="sm:col-span-3 p-6 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="text-xs text-slate-500 flex items-center gap-2">
                      <span>{t(`categories.${creature.category}`)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {structCount} {t('explorer.structureCount')}
                      </span>
                    </div>
                    <h3 className="text-lg font-semibold text-slate-900">{text.name}</h3>
                    <p className="text-xs italic text-slate-500">{creature.scientificName}</p>
                    <p className="text-sm text-slate-600 line-clamp-3">{text.description}</p>
                  </div>
                  <div className="flex items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => onOpenExplorer(creature.id, 'guided')}
                      className="px-4 py-2 text-xs font-semibold bg-teal-700 hover:bg-teal-800 text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {t('actions.explore3d')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenExplorer(creature.id, 'dissection')}
                      className="px-3.5 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {t('modes.dissection')}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};
