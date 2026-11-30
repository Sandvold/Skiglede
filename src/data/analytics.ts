// Google Analytics 4, bare på web. Sett GA_ID (G-XXXXXXXXXX) for å slå på. Uten ID skjer ingenting.
// Samtykkemodus: analytics_storage er avslått som standard (ingen cookies), så GA får bare anonyme pinger uten brukeridentifikasjon.
export const GA_ID = 'G-0CRMVVLLVF';

type Vindu = { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void; document?: Document };

export function startAnalytics() {
  const w = globalThis as unknown as Vindu;
  if (!GA_ID || !w.document || w.gtag) return;
  w.dataLayer = w.dataLayer || [];
  w.gtag = function () { // eslint-disable-next-line prefer-rest-params
    (w.dataLayer as unknown[]).push(arguments);
  };
  w.gtag('consent', 'default', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
  w.gtag('js', new Date());
  w.gtag('config', GA_ID, { anonymize_ip: true });
  const sc = w.document.createElement('script');
  sc.async = true;
  sc.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  w.document.head.appendChild(sc);
}
