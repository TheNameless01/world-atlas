import React from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { ASSET_MANIFEST } from '../anatomy/manifest';
import { getStructuresForLevel } from '../anatomy/structures';
import { getCreatureById } from '../creatures/registry';
import { useI18n } from '../i18n/I18nProvider';
import type { ExplorationMode } from '../types/anatomy';

interface CreatureDetailViewProps {
  speciesId: string;
  onBack: () => void;
  onOpenExplorer: (speciesId: string, mode: ExplorationMode) => void;
}

export const CreatureDetailView: React.FC<CreatureDetailViewProps> = ({
  speciesId,
  onBack,
  onOpenExplorer,
}) => {
  const { t, dir, getCreatureText } = useI18n();
  const creature = getCreatureById(speciesId);
  const BackArrow = dir === 'rtl' ? ArrowRight : ArrowLeft;

  if (!creature) {
    return (
      <div className="max-w-[1000px] mx-auto px-4 py-10">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-teal-700 hover:underline cursor-pointer"
        >
          <BackArrow className="w-4 h-4" />
          <span>{t('actions.backToLibrary')}</span>
        </button>
      </div>
    );
  }

  const text = getCreatureText(creature.id);
  const beginnerCount = getStructuresForLevel(creature.id, 'beginner').length;
  const intermediateCount = getStructuresForLevel(creature.id, 'intermediate').length;
  const advancedCount = getStructuresForLevel(creature.id, 'advanced').length;
  const assets = ASSET_MANIFEST.filter((a) => creature.assetIds.includes(a.assetId));
  const isAvailable = creature.availability === 'available';

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
      >
        <BackArrow className="w-4 h-4" />
        <span>{t('actions.backToLibrary')}</span>
      </button>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden grid md:grid-cols-12 items-stretch">
        <div className="md:col-span-5 bg-slate-50 min-h-[240px] flex items-center justify-center">
          {creature.plateImage ? (
            <img
              src={creature.plateImage}
              alt={text.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="p-8 text-center">
              <p className="text-lg font-semibold text-slate-700">{text.name}</p>
              <p className="text-sm italic text-slate-500">{creature.scientificName}</p>
            </div>
          )}
        </div>

        <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
              <span>{t(`categories.${creature.category}`)}</span>
              <span aria-hidden="true">·</span>
              <span className={isAvailable ? 'text-teal-700 font-medium' : 'text-amber-700 font-medium'}>
                {t(`availability.${creature.availability}`)}
              </span>
            </div>

            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{text.name}</h1>
              <p className="text-sm italic text-slate-500 mt-1" dir="ltr">
                {creature.scientificName}
              </p>
            </div>

            <p className="text-sm text-slate-700 leading-relaxed">{text.description}</p>

            {!isAvailable && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
                <p className="font-semibold">{t('detail.missingNotice')}</p>
                {text.missingNote && <p>{text.missingNote}</p>}
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 text-xs">
              <div>
                <p className="font-medium text-slate-500 mb-1">{t('detail.availableSystems')}</p>
                {creature.availableSystems.length > 0 ? (
                  <p className="text-slate-800">
                    {creature.availableSystems.map((s) => t(`systems.${s}`)).join(' · ')}
                  </p>
                ) : (
                  <p className="text-slate-500">—</p>
                )}
              </div>
              <div>
                <p className="font-medium text-slate-500 mb-1">{t('detail.supportedLevels')}</p>
                <p className="text-slate-800 tabular-nums">
                  {t('levels.beginner')} ({beginnerCount}) · {t('levels.intermediate')} ({intermediateCount}) · {t('levels.advanced')} ({advancedCount})
                </p>
              </div>
            </div>
          </div>

          {isAvailable && (
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onOpenExplorer(creature.id, 'guided')}
                className="px-4 py-2 text-xs font-semibold bg-teal-700 hover:bg-teal-800 text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t('modes.guided')}
              </button>
              <button
                type="button"
                onClick={() => onOpenExplorer(creature.id, 'layers')}
                className="px-4 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t('modes.layers')}
              </button>
              <button
                type="button"
                onClick={() => onOpenExplorer(creature.id, 'dissection')}
                className="px-4 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t('modes.dissection')}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Provenance & License Table */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-lg font-semibold text-slate-900">{t('detail.provenanceTitle')}</h2>
          <span className="text-xs text-slate-500 tabular-nums">
            {advancedCount} {t('explorer.structureCount')}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2.5 pe-4 text-start font-medium">{t('settings.colAssetId')}</th>
                <th className="py-2.5 pe-4 text-start font-medium">{t('settings.colFormat')}</th>
                <th className="py-2.5 pe-4 text-start font-medium">{t('settings.colLicense')}</th>
                <th className="py-2.5 pe-4 text-start font-medium">{t('settings.colAccuracy')}</th>
                <th className="py-2.5 text-start font-medium">{t('settings.colStatus')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {assets.map((asset) => (
                <tr key={asset.assetId} className="text-slate-700">
                  <td className="py-3 pe-4 font-mono-tabular font-medium">{asset.assetId}</td>
                  <td className="py-3 pe-4 font-mono-tabular">{asset.format}</td>
                  <td className="py-3 pe-4">{asset.license}</td>
                  <td className="py-3 pe-4">{t(`accuracy.${asset.anatomicalAccuracy}`)}</td>
                  <td className="py-3">{asset.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
