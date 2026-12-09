export type Locale = "th" | "en";

export const LOCALE_COOKIE_NAME = "sellscout_locale";

export function normalizeLocale(raw: string | null | undefined): Locale {
  return raw?.toLowerCase().startsWith("en") ? "en" : "th";
}

export function hasThaiCharacters(text: string): boolean {
  return /[\u0E00-\u0E7F]/.test(text);
}

export function formatIntentTierLabel(
  score: number,
  locale: Locale,
  providedTh?: "สูงมาก" | "สูง" | "กลาง" | "ต่ำ",
): string {
  const th =
    providedTh ?? (score >= 85 ? "สูงมาก" : score >= 70 ? "สูง" : "กลาง");
  if (locale === "th") return th;
  if (th === "สูงมาก") return "Very High";
  if (th === "สูง") return "High";
  if (th === "กลาง") return "Medium";
  return "Low";
}
