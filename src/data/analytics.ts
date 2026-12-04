// Google Analytics 4, bare på web. Sett GA_ID (G-XXXXXXXXXX) for å slå på. Uten ID skjer ingenting.
// Samtykkemodus: analytics_storage er avslått som standard (ingen cookies), så GA får bare anonyme pinger uten brukeridentifikasjon.
// Godtar brukeren i samtykkebanneret (nøkkel skiglede.samtykke = 'ja'), slås bare analytics_storage på. Annonse-lagring og personalisering er alltid avslått.
export const GA_ID = 'G-0CRMVVLLVF';
export const SAMTYKKE_NOKKEL = 'skiglede.samtykke';

export function lesSamtykke(): 'ja' | 'nei' | null {
  try {
    const v = globalThis.localStorage?.getItem(SAMTYKKE_NOKKEL);
    return v === 'ja' || v === 'nei' ? v : null;
  } catch {
    return null;
  }
}

/** Lagrer valget og gir GA beskjed med en gang. */
export function settSamtykke(v: 'ja' | 'nei') {
  try {
    globalThis.localStorage?.setItem(SAMTYKKE_NOKKEL, v);
  } catch {
    // lagring blokkert: valget gjelder bare til siden lukkes
  }
  const w = globalThis as unknown as Vindu;
  w.gtag?.('consent', 'update', { analytics_storage: v === 'ja' ? 'granted' : 'denied' });
}

type Vindu = { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void; document?: Document };

export function startAnalytics() {
  const w = globalThis as unknown as Vindu;
  if (!GA_ID || !w.document || w.gtag) return;
  w.dataLayer = w.dataLayer || [];
  w.gtag = function () { // eslint-disable-next-line prefer-rest-params
    (w.dataLayer as unknown[]).push(arguments);
  };
  w.gtag('consent', 'default', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
  if (lesSamtykke() === 'ja') w.gtag('consent', 'update', { analytics_storage: 'granted' });
  w.gtag('js', new Date());
  w.gtag('config', GA_ID, { anonymize_ip: true });
  const sc = w.document.createElement('script');
  sc.async = true;
  sc.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  w.document.head.appendChild(sc);
}
