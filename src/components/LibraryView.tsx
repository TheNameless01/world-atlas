import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { CREATURES } from '../creatures/registry';
import { getStructuresForLevel } from '../anatomy/structures';
import { normalizeSearchText, useI18n } from '../i18n/I18nProvider';
import type { AnimalCategory } from '../types/anatomy';

interface LibraryViewProps {
  onSelectDetail: (speciesId: string) => void;
  onOpenExplorer: (speciesId: string) => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  onSelectDetail,
  onOpenExplorer,
}) => {
  const { t, getCreatureText } = useI18n();
  const [category, setCategory] = useState<'all' | AnimalCategory>('all');
  const [query, setQuery] = useState('');

  const categories: ('all' | AnimalCategory)[] = [
    'all',
    'mammals',
    'fish',
    'humans',
    'amphibians',
  ];

  const normalizedQuery = normalizeSearchText(query);

  const filtered = CREATURES.filter((c) => {
    if (category !== 'all' && c.category !== category) return false;
    if (!normalizedQuery) return true;
    const text = getCreatureText(c.id);
    const haystack = normalizeSearchText(`${text.name} ${c.scientificName} ${c.category}`);
    return haystack.includes(normalizedQuery);
  });

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t('library.title')}</h1>
        <p className="text-sm text-slate-600 max-w-2xl">{t('library.subtitle')}</p>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t(`categories.${cat}`)}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('library.searchPlaceholder')}
            className="w-full ps-9 pe-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          {t('library.empty')}
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-2 gap-6">
          {filtered.map((creature) => {
            const text = getCreatureText(creature.id);
            const isAvailable = creature.availability === 'available';
            const structCount = getStructuresForLevel(creature.id, 'advanced').length;

            return (
              <article
                key={creature.id}
                className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between"
              >
                <div className="grid sm:grid-cols-5 items-stretch flex-1">
                  <div className="sm:col-span-2 bg-slate-50 min-h-[160px] flex items-center justify-center">
                    {creature.plateImage ? (
                      <img
                        src={creature.plateImage}
                        alt={text.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="p-6 text-center space-y-1">
                        <p className="text-sm font-semibold text-slate-700">{text.name}</p>
                        <p className="text-xs italic text-slate-500">{creature.scientificName}</p>
                      </div>
                    )}
                  </div>

                  <div className="sm:col-span-3 p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                        <span>{t(`categories.${creature.category}`)}</span>
                        <span aria-hidden="true">·</span>
                        <span className={isAvailable ? 'text-teal-700 font-medium' : 'text-amber-700 font-medium'}>
                          {t(`availability.${creature.availability}`)}
                        </span>
                      </div>

                      <h2 className="text-lg font-semibold text-slate-900">{text.name}</h2>
                      <p className="text-xs italic text-slate-500">{creature.scientificName}</p>
                      <p className="text-sm text-slate-600">{text.description}</p>

                      {!isAvailable && text.missingNote && (
                        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                          {text.missingNote}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                      <span className="text-xs text-slate-500 tabular-nums">
                        {isAvailable
                          ? `${creature.availableSystems.length} ${t('library.systemsCount')} · ${structCount} ${t('explorer.structureCount')}`
                          : t('availability.awaiting-assets')}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectDetail(creature.id)}
                          className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {t('actions.viewDetails')}
                        </button>
                        {isAvailable && (
                          <button
                            type="button"
                            onClick={() => onOpenExplorer(creature.id)}
                            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {t('actions.explore3d')}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
