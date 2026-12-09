import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { Language } from '../i18n';
import { ts } from '../i18n';
import { useAuth } from './AuthContext';

interface LangContextValue {
  lang: Language;
  setLang: (l: Language) => void;
  t: (key: Parameters<typeof ts>[1]) => string;
}

const LangContext = createContext<LangContextValue | null>(null);

export function LangProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [manualLang, setManualLang] = useState<Language | null>(null);

  const userLang: Language | null =
    user?.preferredLanguage === 'te' || user?.preferredLanguage === 'en'
      ? (user.preferredLanguage as Language)
      : null;

  const lang: Language = manualLang ?? userLang ?? 'en';

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Language) => {
    setManualLang(l);
  }, []);

  const t = useCallback((key: Parameters<typeof ts>[1]) => ts(lang, key), [lang]);

  return <LangContext.Provider value={{ lang, setLang, t }}>{children}</LangContext.Provider>;
}

// oxlint-disable-next-line react/only-export-components
export function useLang() {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error('useLang must be used within LangProvider');
  return ctx;
}
