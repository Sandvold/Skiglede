"""Smøreguider for søkemotorer (/smoring/<slug>/). Tekstene bygger på Skigledes regelmotor og Swix-tabellene (scripts/swix_tabell.json,
dumpet fra src/engine/tabeller.ts av scripts/dump_swix.ts). Ingen sider her er avhengige av dagens vær, så lastmod er GUIDE_DATO.
Endrer du teksten: oppdater GUIDE_DATO."""
import html

GUIDE_PUBLISERT = '2026-12-10'
GUIDE_DATO = '2026-12-10'


def e(s):
    return html.escape(str(s))


def tall(x):
    return str(int(x)).replace('-', '−') if float(x).is_integer() else str(x).replace('-', '−').replace('.', ',')


def omr(p):
    a, b = p['omr']
    return f'{tall(a)} til {tall(b)} °C'


def chip(p):
    return f'<span class="chip" style="background:{e(p["hex"])}"></span>'


def tabell(rader, med_merknad=False):
    h = '<table><thead><tr><th>Produkt</th><th>Farge</th><th>Snøtemperatur</th>' + ('<th>Merknad</th>' if med_merknad else '') + '</tr></thead><tbody>'
    for p in rader:
        h += f'<tr><td><strong>{e(p["navn"])}</strong></td><td>{chip(p)}{e(p["farge"])}</td><td>{e(omr(p))}</td>' + (f'<td>{e(p.get("merknad") or "")}</td>' if med_merknad else '') + '</tr>'
    return h + '</tbody></table>'


def per_navn(swix, *navn):
    alle = swix['hardvoks'] + swix['v'] + swix['binder'] + swix['klister'] + swix['glider'] + [swix['baseklister']]
    m = {p['navn']: p for p in alle}
    return [m[n] for n in navn if n in m]


KILDE = ('<p style="font-size:14px">Temperaturområdene er hentet fra Swix sine produktsider (swixsport.com, kontrollert 3. november 2026) og er snøtemperatur, ikke lufttemperatur. '
         'Fargene er tilnærminger. Sjekk alltid etiketten på boksen. Skiglede er en uavhengig tjeneste og ikke tilknyttet Swix.</p>')


def guider(swix):
    G = []

    # 1. Hardvoks-tabell
    G.append(dict(
        slug='swix-hardvoks-temperatur',
        tittel='Swix hardvoks: temperaturtabell for VP og V-linja',
        h1='Swix hardvoks etter temperatur',
        beskr='Hvilken Swix hardvoks passer til hvilken snøtemperatur? Tabell over VP- og V-linja fra kaldest til varmest, med råd om binder, lag og dekke.',
        kort='Temperaturtabell for Swix hardvoks (VP og V-linja), og hvordan du legger den på.',
        body=(
            '<p>Hardvoks, også kalt festevoks, brukes til klassisk langrenn når snøen er under null og ikke for grov eller våt. Tabellene under viser temperaturområdet Swix oppgir for hver voks, fra kaldest til varmest. '
            'Områdene overlapper, og i overlappen avgjør snøtypen: som tommelregel krever ny snø med skarpe krystaller en hardere (kaldere) voks enn gammel, omdannet snø ved samme temperatur. '
            'Les mer om det i <a href="/smoring/nysno-eller-omdannet-sno/">nysnø eller omdannet snø</a>.</p>'
            '<h2>Swix Pro (VP-linja)</h2>' + tabell(swix['hardvoks']) +
            '<h2>Swix Hardwax (V-linja)</h2>' + tabell(swix['v']) + KILDE +
            '<h2>Slik legger du hardvoks</h2>'
            '<ul><li><strong>Binder først.</strong> Binder (Swix VG35 grønn, eller VG30 blå ved mildere snø) legges under dagens voks når snøen er skarp eller omdannet, og på lange turer, så voksen sitter bedre.</li>'
            '<li><strong>Mange tynne lag.</strong> Legg 4 til 10 tynne lag, og kork mellom hvert lag. Bygg det opp som en pyramide, tykkest under foten. Festesonen går omtrent 65 til 70 cm fra hælen.</li>'
            '<li><strong>Fra kaldt til varmt.</strong> Start med en kaldere voks som base, og avslutt med dagens voks.</li>'
            '<li><strong>Dekke av kaldere voks.</strong> Skal du gå fra kaldt til mildere føre underveis, legger du ett eller to trinn kaldere voks som tynt topplag over dagens voks.</li></ul>'
            '<h2>Hvilken voks skal jeg velge i dag?</h2>'
            '<p>Temperaturen i tabellen er snøtemperaturen, og den varierer langs løypa med høyde, sol og skog. Skiglede regner den ut seksjon for seksjon og bygger hele smørestabelen for løypa du skal gå. '
            'Finn løypa di under <a href="/omrade/">skiområder</a>.</p>'),
        faq=[('Hvilken Swix hardvoks passer ved minus 5 grader?',
              'Ved rundt −5 °C er Swix VP40 (Pro blå, −10 til −4 °C) og VP45 (Pro blå/fiolett, −5 til −1 °C) vanlige valg. Snøtypen avgjør: ny, finkornet snø tilsier den kaldere, gammel og grov snø den varmere.'),
             ('Hvor mange lag hardvoks skal jeg legge på?',
              'Legg 4 til 10 tynne lag, og kork mellom hvert lag. Flere lag gir mer og mer holdbart feste på lange turer, færre lag passer til kortere treningsturer.')],
        relatert=['hardvoks-eller-klister', 'nysno-eller-omdannet-sno', 'skismoring-null-grader']))

    # 2. Hardvoks eller klister
    G.append(dict(
        slug='hardvoks-eller-klister',
        tittel='Hardvoks eller klister? Slik velger du til klassisk',
        h1='Hardvoks eller klister: hva skal jeg bruke?',
        beskr='Når passer hardvoks, og når må du bruke klister? Enkle regler ut fra snøtype og temperatur, og slik velger Skiglede mellom dem.',
        kort='Regler for å velge mellom hardvoks og klister ut fra snøtype og temperatur.',
        body=(
            '<p>Valget mellom hardvoks og klister handler mest om snøens korn, og deretter om temperaturen. Hardvoks fungerer i nysnø og finkornet snø under null. Klister trengs når snøen er omdannet, skarp eller våt, og over null.</p>'
            '<table><thead><tr><th>Føre</th><th>Velg</th></tr></thead><tbody>'
            '<tr><td>Ny eller finkornet snø under null</td><td>Hardvoks</td></tr>'
            '<tr><td>Gammel, grov eller omdannet snø etter tine- og frysperioder (skarp snø)</td><td>Klister</td></tr>'
            '<tr><td>Isete eller hard bane</td><td>Isklister (KX30) som mellomlag, deretter klister</td></tr>'
            '<tr><td>Fuktig snø rundt 0 til +1 °C</td><td>Klister (KX45N, KX40S) eller en myk hardvoks hvis snøen er fersk og tørr</td></tr>'
            '<tr><td>Våt snø og slaps over +2 °C</td><td>Våtsnøklister (KX75)</td></tr>'
            '<tr><td>Skiftende temperatur eller sludd</td><td>Universalklister (K22) eller racingklister (KN33, KN44)</td></tr>'
            '</tbody></table>'
            '<h2>Slik velger Skiglede</h2>'
            '<p>Skiglede bruker klister når snøen er omdannet og skarp, eller når den varmeste delen av turen ligger over omtrent +0,5 °C. Er det kaldere enn omtrent −8 °C, blir det hardvoks. '
            'Skarp snø kommer av tine- og frysperioder: milde dager etterfulgt av kalde netter gir harde, skarpe korn som sliter på voksen. Skiglede regner det ut fra værdata for de siste 14 døgnene. Mer om det i <a href="/smoring/nysno-eller-omdannet-sno/">nysnø eller omdannet snø</a>.</p>'
            '<h2>Forskjellen i bruk</h2>'
            '<ul><li><strong>Hardvoks</strong> legges i flere tynne lag som korkes. Den er rask å legge på og lett å bygge ut og skrape av.</li>'
            '<li><strong>Klister</strong> legges i få lag: et tynt baselag (baseklister KB20C), eventuelt isklister eller mellomlag, og et tykkere toppsjikt. Skiglede foreslår maks tre lag. Klister er mer sølete, men fester på snø der hardvoks glir.</li></ul>'
            '<h2>Hva skal jeg bruke i dag?</h2><p>Velg løype under <a href="/omrade/">skiområder</a> eller åpne appen, så får du anbefalingen for dagen, med lag for lag.</p>'),
        faq=[('Når må jeg bruke klister i stedet for hardvoks?',
              'Bruk klister når snøen er gammel, grov og omdannet, når den er skarp etter tine og frost, eller når den er fuktig til våt rundt og over 0 °C. Under null i ny og finkornet snø passer hardvoks.'),
             ('Kan jeg bruke hardvoks over null grader?',
              'Ja, i fersk og tørr snø helt rundt null går det med myke hardvokser som Swix VP60 til VP70. Er snøen våt, grov eller omdannet, er klister nesten alltid bedre.')],
        relatert=['skismoring-null-grader', 'klister-guide', 'swix-hardvoks-temperatur']))

    # 3. Null grader
    G.append(dict(
        slug='skismoring-null-grader',
        tittel='Skismøring ved 0 grader: hva smører du?',
        h1='Skismøring ved 0 grader',
        beskr='Rundt null er smøring vanskeligst. Se hvilken hardvoks, klister eller rubbski som passer ved 0 til +2 grader, fra tørr nysnø til sludd.',
        kort='Hva du smører med rundt null grader, fra tørr nysnø til sludd.',
        body=(
            '<p>Rundt null grader er smøring vanskeligst. Snøen kan være tørr, fuktig eller våt, og en liten endring i temperatur eller sol gjør forskjellen mellom feste og klabb. Gå derfor først etter snøtypen, og deretter etter graden.</p>'
            '<h2>Ut fra snøen</h2>'
            '<table><thead><tr><th>Føre rundt null</th><th>Smør med</th><th>Område</th></tr></thead><tbody>'
            + ''.join(f'<tr><td>{f}</td><td><strong>{e(p["navn"])}</strong> ({e(p["farge"])})</td><td>{e(omr(p))}</td></tr>'
                       for f, p in zip(['Tørr nysnø rett under null', 'Fersk snø i overgangen under og over null', 'Omdannet eller fuktig snø', 'Mange slags føre, allround', 'Våt snø over +1 °C', 'Våt snø og slaps'],
                                       per_navn(swix, 'VP50', 'VP60', 'KX45N', 'KX40S', 'KX65', 'KX75')))
            + '</tbody></table>' + KILDE +
            '<h2>Ved sludd og skiftende føre</h2>'
            '<p>Ved sludd, nedbør mellom −1 og +3,5 °C, og ved skiftende temperatur på turen passer racingklister som Swix KN33 (−7 til +1 °C) og KN44 (−3 til +5 °C), eller en universalklister som K22. '
            'Rubbski uten festesmøring kan fungere på sluddføre, men bare når det ikke er fare for ordentlig minus: rubb iser i kulde og snøbyger, og Skiglede fraråder den når lufta eller snøen går under omtrent −0,5 °C.</p>'
            '<h2>Slik bygger du klister</h2>'
            '<p>Legg et svært tynt lag baseklister (Swix KB20C), og deretter ett tykt lag av dagens klister. Skiglede foreslår maks tre lag totalt. Mer i <a href="/smoring/klister-guide/">klisterguiden</a>.</p>'
            '<h2>Hva passer i dag der du går?</h2>'
            '<p>Temperaturen varierer med høyde og sol langs løypa. Velg løype under <a href="/omrade/">skiområder</a>, så regner Skiglede ut snøtemperaturen for hele turen.</p>'),
        faq=[('Hva smører jeg skiene med ved 0 grader?',
              'Det avhenger av snøen. Tørr, fersk snø rett under null tar Swix VP50 eller VP55. Omdannet eller fuktig snø tar klister som KX45N eller KX40S. Våt snø over +1 °C tar KX65, og slaps tar KX75.'),
             ('Fungerer rubbski ved null grader?',
              'Rubbski kan fungere i sludd, men ikke hvis det er fare for minus: den iser i kulde. Skiglede fraråder rubbski når lufta eller snøen går under omtrent −0,5 °C.')],
        relatert=['hardvoks-eller-klister', 'klister-guide', 'nysno-eller-omdannet-sno']))

    # 4. Klister
    kl = swix['klister']
    G.append(dict(
        slug='klister-guide',
        tittel='Swix klister: guide til valg og lag',
        h1='Klister: hvilken skal du bruke?',
        beskr='Oversikt over Swix klister fra kaldt til varmt (KX30, KX35N, KX45N, KX40S, KX65, KX75, K22, KN33, KN44), og hvordan du bygger lagene.',
        kort='Swix-klistrene fra kaldt til varmt, og hvordan du bygger lagene.',
        body=(
            '<p>Klister brukes i omdannet, skarp eller våt snø, og over null. Tabellen viser Swix-klistrene med temperaturområdet Swix oppgir.</p>'
            + tabell(kl, True) + KILDE +
            '<h2>Slik bygger du klister</h2>'
            '<ol><li><strong>Baseklister:</strong> ett svært tynt lag Swix KB20C (spray) som binder klisteret til basen.</li>'
            '<li><strong>Isklister (bare ved veldig hard, isete bane):</strong> KX30 som tynt mellomlag.</li>'
            '<li><strong>Mellomlag (ikke ved trening, og ikke når dagens klister er KX35N eller KX45N):</strong> ett mellomlag (KX35N eller KX45N) under dagens klister.</li>'
            '<li><strong>Dagens klister:</strong> ett tykt toppsjikt som er tykkere enn base og mellomlag til sammen.</li></ol>'
            '<p>Skiglede foreslår maks tre lag klister totalt, fordi flere lag gir mer rot enn feste. Valgfritt kan du legge tre eller flere tynne lag hardvoks over klisteret mot ising.</p>'
            '<h2>Hvilken klister passer til forholdene?</h2>'
            '<ul><li><strong>KX-klistrene</strong> (KX35N, KX45N, KX40S, KX65, KX75) når været er stabilt.</li>'
            '<li><strong>Universal (K22, K21S)</strong> er mye brukt og passer når temperaturen skifter mye på turen.</li>'
            '<li><strong>Nero (KN33, KN44)</strong> ved sludd og vekslende føre. KN44 tar mindre skitt og ising enn vanlige klistere.</li></ul>'
            '<p>Se også <a href="/smoring/skismoring-null-grader/">skismøring ved 0 grader</a> og <a href="/smoring/hardvoks-eller-klister/">hardvoks eller klister</a>.</p>'),
        faq=[('Hvor mange lag klister skal jeg legge på?',
              'Maks tre lag: et svært tynt baselag, eventuelt et mellomlag, og et tykt toppsjikt av dagens klister. Mer enn det gir som regel dårligere feste.'),
             ('Hva er forskjellen på universalklister og KN44?',
              'Universalklister (K22) dekker et bredt område fra −3 til +10 °C. KN44 er en racingklister for −3 til +5 °C som tar mindre skitt og ising og passer godt ved skiftende føre.')],
        relatert=['hardvoks-eller-klister', 'skismoring-null-grader', 'nysno-eller-omdannet-sno']))

    # 5. Glider
    G.append(dict(
        slug='swix-glider-temperatur',
        tittel='Swix glidevoks (HS): temperaturtabell',
        h1='Glidevoks etter temperatur',
        beskr='Hvilken Swix HS-glider passer til hvilken snøtemperatur? Tabell fra HS5 til HS10, og råd for klassisk glidesone og skøyting.',
        kort='Swix HS-glidevoks etter temperatur, for klassisk glidesone og skøyting.',
        body=(
            '<p>Glidevoks gjør at skiene glir bra. Til skøyting er glideren hele smøringen, og temperaturen er hovedsaken. Til klassisk går glideren på glidesonene foran og bak festesonen. Tabellen viser Swix HS-serien (hydrokarbon, uten fluor), fra kaldest til varmest.</p>'
            + tabell(swix['glider']) + KILDE +
            '<h2>Når to glidere passer</h2>'
            '<p>Områdene overlapper. Skiglede velger den kaldeste glideren som passer, og regner temperaturen som snittet av snøtemperaturen langs turen.</p>'
            '<h2>Klassisk og skøyting</h2>'
            '<ul><li><strong>Skøyting:</strong> glider på hele sålen. Velg ut fra snittet av snøtemperaturen på turen.</li>'
            '<li><strong>Klassisk:</strong> glider bare på glidesonene. Når du bytter glider, bør skiene renses først.</li></ul>'
            '<p>Se også <a href="/smoring/swix-hardvoks-temperatur/">hardvoks etter temperatur</a>.</p>'),
        faq=[('Hvilken glidevoks passer ved minus 8 grader?',
              'Ved rundt −8 °C passer Swix HS6 (blå, −12 til −6 °C) og HS7 (fiolett, −8 til −2 °C). Skiglede velger den kaldeste som passer.'),
             ('Må jeg ha glidevoks til klassisk?',
              'Ja, glidesonene foran og bak festesonen smøres med glider. Festesonen under foten får hardvoks eller klister.')],
        relatert=['swix-hardvoks-temperatur', 'klister-guide', 'hardvoks-eller-klister']))

    # 6. Snøtype
    G.append(dict(
        slug='nysno-eller-omdannet-sno',
        tittel='Nysnø eller omdannet snø: hva betyr det for smøringen?',
        h1='Nysnø, omdannet og skarp snø',
        beskr='Snøtypen avgjør smøringen like mye som temperaturen. Slik skiller du nysnø fra omdannet og skarp snø, og slik regner Skiglede det ut.',
        kort='Hvorfor snøtypen betyr like mye som temperaturen, og hvordan Skiglede regner den ut.',
        body=(
            '<p>Temperaturen sier bare halve sannheten. Snøens korn, om den er ny, omdannet, skarp eller våt, avgjør hvilken voks som fester. Swix deler snøen i fem typer: nysnø, finkornet, gammel omdannet, våt og frossen eller oppfrosset snø (normalt klister).</p>'
            '<h2>Nysnø</h2><p>Nysnø har skarpe krystaller. Som tommelregel krever den hardere, kaldere voks enn gammel snø ved samme temperatur. Når det kommer nok nysnø oppå (ca. 5 mm nedbør, omtrent 5 cm), nullstilles tilstanden. Skarp snø som er dekket av mer enn omtrent 10 mm nysnø, regnes ikke lenger som skarp.</p>'
            '<h2>Omdannet snø</h2><p>Snøen begynner å omdannes ved omtrent +1 °C, helst med sol, lite vind og uten nytt snøfall. Regn og flere runder med mildvær gir grovere korn.</p>'
            '<h2>Skarp snø</h2><p>Skarp snø sliter mest på voks og klister. Den kommer av tine- og frysperioder: en mild dag etterfulgt av en kald natt. Skiglede teller slike runder de siste 14 døgnene og veier de nyeste tyngst. Er snøen skarp, brukes binder under voksen, og klister når skarpheten er høy.</p>'
            '<h2>Slik regner Skiglede snøtemperaturen</h2>'
            '<ul><li><strong>Høyde:</strong> temperaturen justeres med omtrent 0,6 °C per 100 meter.</li>'
            '<li><strong>Sol og skog:</strong> sol kan varme snøen med opptil omtrent 2 °C, og skog og terrengskygge demper det.</li>'
            '<li><strong>Klare, stille netter:</strong> utstråling kan gjøre snøen 0,7 til 1,5 °C kaldere enn lufta.</li>'
            '<li><strong>Vind:</strong> ved kraftig vind regnes milde dager rundt null ikke som tinedager.</li></ul>'
            '<p>Resultatet er en snøtemperatur per 250 meter av løypa, som velger voks, klister og glider. Se <a href="/omrade/">skiområder</a>.</p>'),
        faq=[('Hva er skarp snø?',
              'Skarp snø er harde, skarpe korn som oppstår når snøen tiner på dagen og fryser på natten. Den sliter mer på voks og klister, og gir ofte behov for binder eller klister.'),
             ('Hvorfor teller nysnø annerledes?',
              'Nysnø har skarpe krystaller og krever hardere voks enn gammel, omdannet snø ved samme temperatur. Nok nysnø oppå nullstiller også tilstanden fra tidligere tine- og frysperioder.')],
        relatert=['hardvoks-eller-klister', 'swix-hardvoks-temperatur', 'skismoring-null-grader']))
    return G
