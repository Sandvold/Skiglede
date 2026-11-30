import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

const URL = 'https://skiglede.sandvold.as/app/';
const TITTEL = 'Skiglede – smøretips for langrenn, ut fra vær og snø';
const BESKRIVELSE = 'Se hva du bør smøre skiene med i dag. Skiglede regner ut snøtemperatur, snøtype og føre fra Meteorologisk institutt og NVE for løypa du skal gå, og gir deg smøretips lag for lag.';

const JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'Skiglede',
  url: URL,
  description: BESKRIVELSE,
  applicationCategory: 'SportsApplication',
  operatingSystem: 'Web, iOS, Android',
  inLanguage: 'nb-NO',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'NOK' },
};

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="nb">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <title>{TITTEL}</title>
        <meta name="description" content={BESKRIVELSE} />
        <meta name="keywords" content="smøring, skismøring, langrenn, smøretips, skismøring i dag, Swix, klister, hardvoks, skiløyper, Nordmarka" />
        <meta name="robots" content="index, follow, max-image-preview:large" />
        <link rel="canonical" href={URL} />
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="Skiglede" />
        <meta property="og:locale" content="nb_NO" />
        <meta property="og:title" content={TITTEL} />
        <meta property="og:description" content={BESKRIVELSE} />
        <meta property="og:url" content={URL} />
        <meta name="twitter:card" content="summary" />
        <meta name="twitter:title" content={TITTEL} />
        <meta name="twitter:description" content={BESKRIVELSE} />
        <meta name="apple-itunes-app" content="app-id=6837495352" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }} />
        <ScrollViewStyleReset />
      </head>
      <body>
        {children}
        <noscript>
          <h1>Skiglede: smøretips for langrenn</h1>
          <p>{BESKRIVELSE}</p>
          <p>Last ned appen i App Store eller Google Play, eller slå på JavaScript for å bruke nettversjonen.</p>
        </noscript>
      </body>
    </html>
  );
}
