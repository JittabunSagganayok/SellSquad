"use client";

import {
  LOCALE_COOKIE_NAME,
  type Locale,
  normalizeLocale,
} from "@/lib/i18n";
import { Globe } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

interface LocaleContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: "th",
  setLocale: () => {},
});

export function LocaleProvider({
  initialLocale,
  children,
}: {
  initialLocale: Locale;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  const setLocale = useCallback(
    (next: Locale) => {
      setLocaleState(next);
      document.cookie = `${LOCALE_COOKIE_NAME}=${next}; path=/; max-age=31536000; SameSite=Lax`;
      document.documentElement.lang = next;
      router.refresh();
    },
    [router],
  );

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    // Support ?lang=en or ?lang=th direct links for US/EU campaigns
    const params = new URLSearchParams(window.location.search);
    const paramLang = params.get("lang");
    if (paramLang === "en" || paramLang === "th") {
      const normalized = normalizeLocale(paramLang);
      if (normalized !== locale) {
        setLocale(normalized);
      }
    }
  }, [locale, setLocale]);

  return (
    <LocaleContext.Provider value={{ locale, setLocale }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale(): LocaleContextValue {
  return useContext(LocaleContext);
}

export function LanguageToggle({ compact = false }: { compact?: boolean }) {
  const { locale, setLocale } = useLocale();

  return (
    <div
      className={`inline-flex items-center rounded-xl border border-slate-200/90 bg-slate-50 p-0.5 ${
        compact ? "text-[11px]" : "text-xs"
      }`}
      role="group"
      aria-label="Language switcher"
    >
      <Globe
        className={`ml-1.5 mr-1 shrink-0 text-slate-400 ${
          compact ? "h-3 w-3" : "h-3.5 w-3.5"
        }`}
      />
      <button
        type="button"
        onClick={() => setLocale("th")}
        className={`cursor-pointer rounded-lg px-2 py-1 font-bold transition ${
          locale === "th"
            ? "bg-white text-slate-900 shadow-2xs"
            : "text-slate-500 hover:text-slate-800"
        }`}
      >
        TH
      </button>
      <button
        type="button"
        onClick={() => setLocale("en")}
        className={`cursor-pointer rounded-lg px-2 py-1 font-bold transition ${
          locale === "en"
            ? "bg-white text-slate-900 shadow-2xs"
            : "text-slate-500 hover:text-slate-800"
        }`}
      >
        EN
      </button>
    </div>
  );
}
