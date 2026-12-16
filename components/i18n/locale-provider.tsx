"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  defaultLocale,
  getMessages,
  isLocale,
  type Locale,
} from "@/lib/i18n/index.ts";
import { createFormatters } from "@/components/tools/format";

const STORAGE_KEY = "locale";

const useLocaleState = () => {
  const [locale, setLocaleState] = useState<Locale>(defaultLocale);

  // the saved choice is only read in the browser, after hydration (the server always renders pt-BR)
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (isLocale(saved)) setLocaleState(saved);
    } catch {}
  }, []);

  useEffect(() => {
    document.documentElement.lang = getMessages(locale).meta.intl;
  }, [locale]);

  const setLocale = (next: Locale) => {
    setLocaleState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {}
  };

  return { locale, setLocale };
};

type I18n = ReturnType<typeof useLocaleState> & {
  t: ReturnType<typeof getMessages>;
  fmt: ReturnType<typeof createFormatters>;
};

const I18nContext = createContext<I18n | null>(null);

export const LocaleProvider = ({ children }: { children: ReactNode }) => {
  const state = useLocaleState();
  const value = useMemo(() => {
    const t = getMessages(state.locale);
    return { ...state, t, fmt: createFormatters(t.meta.intl, t.game.free) };
  }, [state]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

// { locale, setLocale, t (texts), fmt (numbers/currency in the language's format) }
export const useI18n = () => {
  const context = useContext(I18nContext);
  if (!context)
    throw new Error("useI18n precisa estar dentro de <LocaleProvider>");
  return context;
};
