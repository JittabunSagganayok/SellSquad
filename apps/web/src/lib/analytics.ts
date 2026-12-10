/**
 * Lightweight marketing analytics helpers (GA4 + Meta Pixel + UTM attribution).
 * All functions are safe no-ops when IDs are not configured or on the server.
 */

export const GA4_ID = process.env.NEXT_PUBLIC_GA4_ID ?? "";
export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID ?? "";
export const UTM_COOKIE_NAME = "sellscout_utm";

const UTM_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "fbclid",
  "gclid",
  "ttclid",
] as const;

type Gtag = (...args: unknown[]) => void;
type Fbq = (...args: unknown[]) => void;

declare global {
  interface Window {
    gtag?: Gtag;
    fbq?: Fbq;
    dataLayer?: unknown[];
  }
}

/** Map our funnel events to Meta standard events. */
const META_EVENT_MAP: Record<string, string> = {
  sign_up: "CompleteRegistration",
  trial_scan: "Search",
  begin_checkout: "InitiateCheckout",
  purchase: "Purchase",
};

export type FunnelEvent =
  | "sign_up_start"
  | "sign_up"
  | "trial_scan"
  | "trial_quota_exhausted"
  | "begin_checkout"
  | "purchase";

export function trackEvent(
  name: FunnelEvent,
  params: Record<string, string | number | boolean | undefined> = {},
) {
  if (typeof window === "undefined") return;
  const utm = getStoredUtm();
  const payload = { ...params, ...prefixUtm(utm) };

  try {
    window.gtag?.("event", name, payload);
  } catch {
    /* ignore */
  }

  try {
    const metaName = META_EVENT_MAP[name];
    if (metaName) {
      window.fbq?.("track", metaName, params);
    } else {
      window.fbq?.("trackCustom", name, params);
    }
  } catch {
    /* ignore */
  }
}

function prefixUtm(utm: Record<string, string>) {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(utm)) out[`first_${k}`] = v;
  return out;
}

/** First-touch attribution: store UTM/click IDs for 90 days if present in URL. */
export function captureUtmFromUrl() {
  if (typeof window === "undefined") return;
  const params = new URLSearchParams(window.location.search);
  const found: Record<string, string> = {};
  for (const key of UTM_KEYS) {
    const v = params.get(key);
    if (v) found[key] = v.slice(0, 120);
  }
  if (Object.keys(found).length === 0) return;
  if (Object.keys(getStoredUtm()).length > 0) return; // keep first touch

  found.landing_path = window.location.pathname;
  found.captured_at = new Date().toISOString();
  const value = encodeURIComponent(JSON.stringify(found));
  document.cookie = `${UTM_COOKIE_NAME}=${value}; path=/; max-age=${60 * 60 * 24 * 90}; samesite=lax`;
}

export function getStoredUtm(): Record<string, string> {
  if (typeof document === "undefined") return {};
  const match = document.cookie
    .split("; ")
    .find((c) => c.startsWith(`${UTM_COOKIE_NAME}=`));
  if (!match) return {};
  try {
    return JSON.parse(decodeURIComponent(match.split("=").slice(1).join("=")));
  } catch {
    return {};
  }
}
