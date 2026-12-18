import React from 'react';
import { useI18n } from '../i18n/I18nProvider';

export type AppSection =
  | 'home'
  | 'library'
  | 'detail'
  | 'explorer'
  | 'learn'
  | 'quizzes'
  | 'progress'
  | 'settings';

interface TopBarProps {
  activeSection: AppSection;
  onNavigate: (section: AppSection) => void;
}

export const TopBar: React.FC<TopBarProps> = ({ activeSection, onNavigate }) => {
  const { t, language, setLanguage } = useI18n();

  const navItems: { id: AppSection; label: string }[] = [
    { id: 'home', label: t('nav.home') },
    { id: 'library', label: t('nav.library') },
    { id: 'learn', label: t('nav.learn') },
    { id: 'quizzes', label: t('nav.quizzes') },
    { id: 'progress', label: t('nav.progress') },
    { id: 'settings', label: t('nav.settings') },
  ];

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand wordmark (single text element) */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 hover:text-teal-700 transition-colors cursor-pointer"
        >
          {t('app.brand')}
        </button>

        {/* Zone 2: Concise single-line nav links */}
        <nav
          aria-label="Primary"
          className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600"
        >
          {navItems.map((item) => {
            const isActive =
              activeSection === item.id ||
              (item.id === 'library' && activeSection === 'detail');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-teal-700 border-teal-700'
                    : 'border-transparent hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Primary action + compact language toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setLanguage(language === 'fr' ? 'ar' : 'fr')}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title={t('languages.label')}
          >
            {language === 'fr' ? 'العربية' : 'Français'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('explorer')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeSection === 'explorer'
                ? 'bg-teal-800 text-white'
                : 'bg-teal-700 text-white hover:bg-teal-800'
            }`}
          >
            {t('actions.openExplorer')}
          </button>
        </div>
      </div>

      {/* Mobile secondary nav row */}
      <nav
        aria-label="Mobile"
        className="lg:hidden flex items-center gap-4 px-4 py-2 border-t border-slate-100 overflow-x-auto text-xs font-medium text-slate-600"
      >
        {navItems.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`py-1 whitespace-nowrap shrink-0 ${
                isActive ? 'text-teal-700 font-semibold' : 'hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
