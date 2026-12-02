export type Vær = {
  ts: number; // ms siden epoch (UTC)
  temp: number; // °C i 1 km-cellen (referansehøyde)
  nedbor: number; // mm/time
  rh: number; // 0-1
  vind: number; // m/s
  sw: number; // J/m² per time (kortbølget innstråling)
  sky?: number; // skydekke 0–1. Bare Yr-prognosen har det (historikken mangler); brukes til utstråling om natta
};

/** [lon, lat, høyde m, avstand m, skog 0/1, skogtype?]. Skogtype (valgfri, bare der skog = 1): 1 barskog, 2 lauvskog, 3 blandingsskog, 0 eller mangler = ukjent. Eldre klienter ser bare de fem første. */
export type Punkt = [number, number, number, number, number] | [number, number, number, number, number, number];

export type Seksjon = {
  seq: number;
  startM: number;
  endM: number;
  h0: number;
  h1: number;
  hMid: number;
  skog: number; // 0-1
  /** Andel av seksjonen (0-1, delmengder av `skog`) med kjent skogtype: bar-, lauv- og blandingsskog. Mangler når typen er ukjent. */
  skogBar?: number;
  skogLauv?: number;
  skogBland?: number;
  stigning: number; // grader
};

export type SnøType = 'ny' | 'omdannet';

export type DagsRad = { dato: string; maks: number; natt: number | null; syklus: number };

/** Sist kjente snøstatus, lagres av appen så skorpa huskes etter at beviset er eldre enn værvinduet. */
export type SnøStatus = { type: SnøType; skarphet: number; /** tidspunkt (ms) statusen sist ble bekreftet */ ts: number };

export type SnøAnalyse = {
  status: SnøStatus;
  type: SnøType;
  skarphet: number; // 0-100
  sykluser: number; // vektet sum
  snøfall48: number; // mm (nedbør ved <= 0,5 °C)
  nysnøOppå: number; // mm snø (≈ cm) som ligger oppå den nyeste skorpa; 1 mm nedbør ≈ 1 cm nysnø
  regn7: number; // mm (nedbør ved > 0,5 °C)
  snittTemp7: number;
  dager: DagsRad[];
  forklaring: string[];
  advarsler: string[];
};

export type SeksjonVær = {
  seq: number;
  tid: number;
  tLuft: number;
  tEff: number;
  /** Delene av tEff utover lufttemperaturen (°C): soltillegget og utstrålingen (negativ). Lagres i loggen for kalibrering. */
  tSol?: number;
  tUtstr?: number;
  sw: number; // W/m²
  sol: number; // eksponering for sol: 1 = åpent og flatt, lavere med skog/skygge, opptil 2 mot sør
  skygge: boolean; // direkte sol blokkert av terrenget
};

export type Tur = {
  startTs: number;
  sluttTs: number;
  tempoKmt: number;
  seksjoner: SeksjonVær[];
  /** Kaldeste/varmeste snøtemperatur langs løypa: 5./95. persentil etter lengde, så korte partier ikke avgjør. */
  tMin: number;
  tMaks: number;
  /** Absolutt kaldeste/varmeste bit (250 m), kun til visning. */
  tMinRå: number;
  tMaksRå: number;
  /** Andel av løypa (0–1) som ligger i terrengskygge når den gås. */
  skyggeAndel: number;
  /** true når skyggen var under 10 % av løypa og derfor ikke er regnet med i temperaturene. */
  skyggeIgnorert: boolean;
  /** Største temperaturutslag i lufta fra 3 t før til 3 t etter turen (°C). Stort = skiftende vær. */
  variasjon: number;
  /** Laveste lufttemperatur fra 3 t før til 3 t etter turen (°C). */
  luftMin: number;
  /** Endring i lufttemperatur fra start til 3 t etter slutt (°C): positiv = blir varmere under turen. */
  luftTrend: number;
  /** Lufta faller mot minusgrader under turen (det fryser på): kald, våt snø blir til is og klabb. */
  fryserPå: boolean;
  /** Nedbør i grenseland (−1…+3,5 °C) rundt turen: sludd eller bløt snø. */
  sludd: boolean;
};

export type Lag = { rolle: string; produkt: string; antall: string; merknad?: string };

export type Stabel = {
  type: 'hardvoks' | 'klister' | 'glider' | 'felle' | 'rubb';
  lag: Lag[]; // nederst først
  begrunnelse: string[];
  advarsler: string[];
  /** false når skityper ikke passer føret (rubb). Da ligger anbefalt alternativ i `alternativ`. */
  egnet?: boolean;
  alternativ?: Stabel;
  /** Tilsvarende dagens smøring med andre merker du har i lageret, f.eks. «Toko: Toko Rød». */
  alternativer?: string[];
  /** Satt når smøringen du har i lageret ikke passer føret godt (mangler produkt eller er utenfor temperaturområdet). Appen foreslår da felleski/rubbski hvis du har det. */
  lagerPasserIkke?: string;
  /** Vanskelig 0-føre (sludd): NB-varsel og råd om rubb, felleski, klister og hardvoks. Første linje er selve varselet. */
  vanskeligFøre?: string[];
  /** Snøtemperatur (snitt langs turen), brukt til å vurdere om en glider som allerede ligger på kan beholdes. */
  tSnitt?: number;
};

/** Type ski: klassisk (voks/klister), felleski, rubbski (smørefri med oppbørstet festesone) eller skøyting. */
export type Stil = 'klassisk' | 'felle' | 'rubb' | 'skoyting';
