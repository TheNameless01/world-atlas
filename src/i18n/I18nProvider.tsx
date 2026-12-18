import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { LanguageCode, LearningLevel } from '../types/anatomy';

import frCommon from './locales/fr/common.json';
import arCommon from './locales/ar/common.json';
import frAnatomy from './locales/fr/anatomy.json';
import arAnatomy from './locales/ar/anatomy.json';
import frEducation from './locales/fr/education.json';
import arEducation from './locales/ar/education.json';

export const LOCALE_BUNDLES = {
  fr: {
    common: frCommon,
    anatomy: frAnatomy,
    education: frEducation,
  },
  ar: {
    common: arCommon,
    anatomy: arAnatomy,
    education: arEducation,
  },
} as const;

export function normalizeSearchText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // French accents
    .replace(/[\u064B-\u065F\u0670]/g, '') // Arabic tashkeel
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .trim();
}

function resolvePath(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc && typeof acc === 'object' && key in (acc as Record<string, unknown>)) {
      return (acc as Record<string, unknown>)[key];
    }
    return undefined;
  }, obj);
}

export interface StructureTranslation {
  name: string;
  location: string;
  function: string;
  importance: string;
  origin?: string;
  insertion?: string;
  innervation?: string;
  clinicalNote?: string;
  levels: Record<LearningLevel, string>;
}

export interface CreatureTranslation {
  name: string;
  description: string;
  missingNote?: string;
}

interface I18nContextValue {
  language: LanguageCode;
  dir: 'ltr' | 'rtl';
  setLanguage: (lang: LanguageCode) => void;
  t: (key: string) => string;
  getCreatureText: (speciesId: string) => CreatureTranslation;
  getStructureText: (structureId: string) => StructureTranslation | null;
  getGuidedStageText: (
    speciesId: string,
    stage: number,
  ) => { title: string; summary: string; hint: string } | null;
  getLessonText: (lessonId: string) => {
    title: string;
    summary: string;
    content: Record<LearningLevel, string>;
  } | null;
  getQuizPrompt: (quizId: string) => string;
  getAchievementText: (achievementId: string) => { title: string; description: string };
}

const I18nContext = createContext<I18nContextValue | null>(null);

const LANG_STORAGE_KEY = 'anatomia_language';

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<LanguageCode>(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'ar' || saved === 'fr') return saved;
    } catch {
      // ignore storage errors
    }
    return 'fr';
  });

  const dir: 'ltr' | 'rtl' = language === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = dir;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, language);
    } catch {
      // ignore
    }
  }, [language, dir]);

  const setLanguage = useCallback((lang: LanguageCode) => {
    setLanguageState(lang);
  }, []);

  const bundle = LOCALE_BUNDLES[language];

  const t = useCallback(
    (key: string): string => {
      const value = resolvePath(bundle.common, key);
      if (typeof value === 'string') return value;
      const fallback = resolvePath(LOCALE_BUNDLES.fr.common, key);
      return typeof fallback === 'string' ? fallback : key;
    },
    [bundle],
  );

  const getCreatureText = useCallback(
    (speciesId: string): CreatureTranslation => {
      const creatures = bundle.anatomy.creatures as Record<string, CreatureTranslation>;
      return (
        creatures[speciesId] ||
        (LOCALE_BUNDLES.fr.anatomy.creatures as Record<string, CreatureTranslation>)[speciesId] || {
          name: speciesId,
          description: '',
        }
      );
    },
    [bundle],
  );

  const getStructureText = useCallback(
    (structureId: string): StructureTranslation | null => {
      const structures = bundle.anatomy.structures as Record<string, StructureTranslation>;
      return (
        structures[structureId] ||
        (LOCALE_BUNDLES.fr.anatomy.structures as Record<string, StructureTranslation>)[
          structureId
        ] ||
        null
      );
    },
    [bundle],
  );

  const getGuidedStageText = useCallback(
    (speciesId: string, stage: number) => {
      const guided = bundle.education.guided as Record<
        string,
        Record<string, { title: string; summary: string; hint: string }>
      >;
      return guided[speciesId]?.[String(stage)] ?? null;
    },
    [bundle],
  );

  const getLessonText = useCallback(
    (lessonId: string) => {
      const lessons = bundle.education.lessons as Record<
        string,
        { title: string; summary: string; content: Record<LearningLevel, string> }
      >;
      return lessons[lessonId] ?? null;
    },
    [bundle],
  );

  const getQuizPrompt = useCallback(
    (quizId: string) => {
      const quizzes = bundle.education.quizzes as Record<string, { prompt: string }>;
      return quizzes[quizId]?.prompt ?? quizId;
    },
    [bundle],
  );

  const getAchievementText = useCallback(
    (achievementId: string) => {
      const achievements = bundle.education.achievements as Record<
        string,
        { title: string; description: string }
      >;
      return achievements[achievementId] ?? { title: achievementId, description: '' };
    },
    [bundle],
  );

  return (
    <I18nContext.Provider
      value={{
        language,
        dir,
        setLanguage,
        t,
        getCreatureText,
        getStructureText,
        getGuidedStageText,
        getLessonText,
        getQuizPrompt,
        getAchievementText,
      }}
    >
      {children}
    </I18nContext.Provider>
  );
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
