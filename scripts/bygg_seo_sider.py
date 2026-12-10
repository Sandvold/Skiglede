#!/usr/bin/env python3
"""Lager statiske søkemotorsider: /omrade/<id>/ (en per område) + /omrade/ (oversikt) + sitemap-filer.
Leser offentlige data fra Neon Data API (anonym token). Bruk: python3 scripts/bygg_seo_sider.py <utmappe>
Utmappen er roten på nettstedet (skiglede.sandvold.as). Appen røres ikke."""
import datetime, html, json, math, os, re, shutil, subprocess, sys, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
BASE = 'https://ep-wandering-breeze-b90blxb5.c-7.eu-central-1.aws.neon.tech/neondb'
AUTH = BASE.replace('ep-wandering-breeze-b90blxb5.', 'ep-wandering-breeze-b90blxb5.neonauth.') + '/auth/token/anonymous'
API = BASE.replace('ep-wandering-breeze-b90blxb5.', 'ep-wandering-breeze-b90blxb5.apirest.') + '/rest/v1'
SITE = 'https://skiglede.sandvold.as'
GA = 'G-0CRMVVLLVF'

def hent(url, token=None):
    h = {'Accept': 'application/json', 'Origin': 'https://sandvold.github.io'}
    if token: h['Authorization'] = 'Bearer ' + token
    return json.load(urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=60))

def slug(s):
    s = s.lower().replace('æ', 'ae').replace('ø', 'o').replace('å', 'a')
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')

def tips(vmin, vmax):
    if vmin is None or vmax is None:
        return 'Valg av smøring avhenger av snøtemperaturen: kaldt og tørt føre krever hardvoks, rundt null grader og i omdannet snø passer klister.'
    return (f'Typiske vintertemperaturer i området ligger mellom {f'{vmin:.0f}'.replace('-', '−')} og {f'{vmax:.0f}'.replace('-', '−')} °C. Kald og tørr snø krever hardvoks, rundt null grader og i omdannet eller fuktig snø passer klister, '
            'og glideren velges etter snøtemperaturen. Smøretipset i Skiglede regnes ut fra faktisk vær og snø på turen din.')

HEAD = '''<!doctype html><html lang="nb"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{t}</title><meta name="description" content="{d}"><meta name="robots" content="index, follow, max-image-preview:large"><link rel="canonical" href="{u}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Skiglede"><meta property="og:locale" content="nb_NO"><meta property="og:title" content="{t}"><meta property="og:description" content="{d}"><meta property="og:url" content="{u}"><meta property="og:image" content="https://skiglede.sandvold.as/og-image.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="https://skiglede.sandvold.as/og-image.png">
<meta name="apple-itunes-app" content="app-id=6837495352">{ld}
<style>body{{font-family:system-ui,sans-serif;background:#eaf2fb;color:#12335f;margin:0;padding:32px 20px;line-height:1.55}}main{{max-width:680px;margin:0 auto}}h1{{font-size:30px;margin:0 0 12px}}a{{color:#1f63b0}}a.k{{display:inline-block;margin:6px 8px 6px 0;background:#2f80d6;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:700}}a.s{{background:#12335f}}ul{{padding-left:20px}}nav{{font-size:14px;margin-bottom:16px}}table{{border-collapse:collapse;width:100%;font-size:15px;margin:12px 0}}th,td{{border-bottom:1px solid #c5d6ea;padding:6px 8px;text-align:left;vertical-align:top}}.chip{{display:inline-block;width:14px;height:14px;border-radius:3px;margin-right:6px;vertical-align:-2px;border:1px solid #0003}}footer{{margin-top:32px;font-size:14px;border-top:1px solid #c5d6ea;padding-top:12px}}h2{{margin-top:28px}}h3{{margin:18px 0 4px;font-size:17px}}.rel li{{margin:4px 0}}</style>
<script async src="https://www.googletagmanager.com/gtag/js?id={ga}"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){{dataLayer.push(arguments)}}gtag('consent','default',{{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'}});try{{if(localStorage.getItem('skiglede.samtykke')==='ja')gtag('consent','update',{{analytics_storage:'granted'}})}}catch(e){{}};gtag('js',new Date());gtag('config','{ga}',{{anonymize_ip:true}});</script>
<script src="/besok.js"></script>
</head><body><main>'''
CTA = '<p><a class="k" href="/app/">Åpne Skiglede (nett)</a><a class="k s" href="/go/ios/" onclick="window.gtag&&gtag(\'event\',\'last_ned_ios\')">App Store</a><a class="k s" href="/go/android/" onclick="window.gtag&&gtag(\'event\',\'last_ned_android\')">Google Play</a></p>'

FOOT = '<footer><a href="/">Skiglede</a> · <a href="/omrade/">Skiområder</a> · <a href="/smoring/">Smøreguider</a> · <a href="/app/">Åpne appen</a></footer>'

def side(t, d, u, body, ld=''):
    return HEAD.format(t=html.escape(t), d=html.escape(d), u=u, ld=ld, ga=GA) + body + FOOT + '</main></body></html>'

def les_tips():
    p = os.environ.get('TIPS')
    if p and os.path.exists(p):
        try: return json.load(open(p, encoding='utf-8'))
        except Exception: return None
    return None

def hvorfor_html(t):
    hv = (t or {}).get('hvorfor') or []
    return ('<h3>Hvorfor?</h3><ul>' + ''.join(f'<li>{html.escape(x)}</li>' for x in hv) + '</ul>') if hv else ''

def tips_html(t, t_laget):
    if not t: return '', ''
    nm = {'hardvoks': 'hardvoks', 'klister': 'klister', 'glider': 'glider', 'felle': 'felleski', 'rubb': 'rubbski'}.get(t['type'], t['type'])
    snø = 'nysnø' if t['snø'] == 'ny' else 'omdannet snø'
    prod = f' ({t["produkt"]}' + (f', {t["antall"]}' if t.get('antall') else '') + ')' if t.get('produkt') else ''
    temp = f'{t["tMin"]:.0f} til {t["tMaks"]:.0f} °C'.replace('.', ',')
    d = t['dato'].split('-')
    dato = f'{int(d[2])}.{int(d[1])}.{d[0]}'
    adv = ''.join(f'<li>{html.escape(a)}</li>' for a in t.get('advarsler', []))
    if t['tMin'] > 1:
        kort = f'Smøring i dag ({dato}): mildvær over null'
        return (f'<h2>Smøring i dag ({dato})</h2><p><strong>Mildvær:</strong> temperaturen på turen ligger rundt {temp}. Snøen er trolig våt, tung eller delvis borte, så sjekk føret før du drar. '
                'Ligger det snø, passer klister best for festet. Åpne Skiglede for din løype, dag og stil.</p>'), kort
    kort = f'Smøring i dag ({dato}): {nm}{prod}'
    h = (f'<h2>Smøring i dag ({dato})</h2><p><strong>{html.escape(nm.capitalize())}{html.escape(prod)}</strong> for klassisk, tur kl. 10 på {html.escape(t.get("loype", "områdets lengste løype"))}. '
         f'Snøen regnes som {snø}, og temperaturen på turen ligger rundt {temp}.</p>'
         + (f'<ul>{adv}</ul>' if adv else '')
         + hvorfor_html(t)
         + '<p style="font-size:14px">Generelt tips for området, regnet ut av Skiglede fra værdata fra Meteorologisk institutt. Åpne appen for din egen løype, dag og stil.</p>')
    return h, kort

def n1(x, d=1):
    return f'{x:.{d}f}'.replace('.', ',')

def km(m):
    return n1(m / 1000) + ' km'

def avstand(a, b):
    r = 6371
    p1, p2 = math.radians(a['lat']), math.radians(b['lat'])
    dl = math.radians(b['lon'] - a['lon']); dp = p2 - p1
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(h))

def tipsnavn(t):
    if not t: return None
    if t['tMin'] > 1: return 'mildvær'
    nm = {'hardvoks': 'hardvoks', 'klister': 'klister', 'glider': 'glider', 'felle': 'felleski', 'rubb': 'rubbski'}.get(t['type'], t['type'])
    return nm + (f' ({t["produkt"]})' if t.get('produkt') else '')

def bc(liste):
    return {'@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': i + 1, 'name': n, 'item': u} for i, (n, u) in enumerate(liste)]}

def faq_ld(faq):
    return {'@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in faq]}

def ld_tag(*objs, **kw):
    g = {'@context': 'https://schema.org', '@graph': list(objs)}
    return '<script type="application/ld+json">' + json.dumps(g, ensure_ascii=False) + '</script>'

def faq_html(faq):
    return '<h2>Vanlige spørsmål</h2>' + ''.join(f'<h3>{html.escape(q)}</h3><p>{html.escape(a)}</p>' for q, a in faq)

GUIDE_LENKER = '<p class="rel">Les også: <a href="/smoring/hardvoks-eller-klister/">hardvoks eller klister</a> · <a href="/smoring/skismoring-null-grader/">smøring ved 0 grader</a> · <a href="/smoring/swix-hardvoks-temperatur/">Swix hardvoks etter temperatur</a></p>'

def omradetekst(o, f, sted, ls, tips_dag, nabo):
    """Ekte tekst per område, bygget fra løyper, høyder og stedsnavn. Returnerer (html, faq)."""
    navn = o['navn']; n = len(ls)
    kommune = (sted or {}).get('kommune'); fylke = (sted or {}).get('fylke')
    h = o.get('ref_hoyde_m')
    hoh = f', omtrent {round(h)} moh.' if h else '.'
    if kommune and fylke:
        sted_t = f'{navn} ligger i {kommune} kommune i {fylke}{hoh}'
    elif fylke == 'Sverige':
        sted_t = f'{navn} ligger på svensk side av grensen mot Norge{hoh}'
    else:
        sted_t = f'{navn} er et skiområde{hoh}'
    lengste_m = f['lengste_m'] if f else max((l['lengde_m'] or 0) for l in ls)
    lengste_navn = f['lengste_navn'] if f else max(ls, key=lambda l: l['lengde_m'] or 0)['navn']
    totalt = f['km'] if f else sum(l['lengde_m'] or 0 for l in ls) / 1000
    korteste = f['korteste_m'] if f else min((l['lengde_m'] or 0) for l in ls)
    antall_t = 'Skiglede har én langrennsløype her' if n == 1 else f'Skiglede har {n} langrennsløyper her, til sammen {n1(totalt)} km'
    p1 = f'{sted_t} {antall_t}. Den lengste er {lengste_navn}, på {km(lengste_m)}.'
    # løypetyper og lengder
    retur = f['retur'] if f else sum(1 for l in ls if l['type'] == 'retur')
    sloyfe = f['sloyfe'] if f else sum(1 for l in ls if l['type'] == 'sloyfe')
    if retur and sloyfe: typer = f'{retur} er tur-retur-løyper og {sloyfe} er sløyfer (runder).'
    elif retur: typer = 'Alle går tur-retur: ut den ene veien og tilbake til start.' if n > 1 else 'Løypa går tur-retur: ut den ene veien og tilbake til start.'
    else: typer = 'Alle er sløyfer, så du kommer tilbake til start uten å gå samme vei.' if n > 1 else 'Løypa er en sløyfe, så du kommer tilbake til start uten å gå samme vei.'
    lengde_t = ''
    if n > 1:
        lengde_t = f' Lengdene varierer fra {km(korteste)} til {km(lengste_m)}'
        lengde_t += (', så det er både noe å velge for en kort tur og for en lengre treningstur.' if korteste < 8000 and lengste_m >= 15000 else '.')
    p2 = f'{typer}{lengde_t}'
    # terreng
    p3 = ''
    if f and f.get('hmin') is not None and f.get('hmaks') is not None:
        hmin, hmaks = round(f['hmin']), round(f['hmaks'])
        dh = hmaks - hmin
        t = f'Løypene i {navn} ligger mellom {hmin} og {hmaks} moh.'
        if dh >= 60:
            t += f' Høydeforskjellen på {dh} m gir omtrent {n1(dh * 0.6 / 100)} °C forskjell i snøtemperatur mellom laveste og høyeste punkt (ca. 0,6 °C per 100 m), og det tar Skiglede hensyn til når smøringen regnes ut.'
        if f.get('stigning_lengste'):
            t += f' Den lengste løypa har omtrent {f["stigning_lengste"]} m samlet stigning.'
        sk = f.get('skog_pst')
        if sk is not None:
            if sk >= 70: t += f' Omtrent {sk} % av løypepunktene ligger i skog. Skog gir ly for vind og demper sola, så snøen holder seg gjerne kaldere og mer stabil enn i åpent terreng.'
            elif sk <= 30: t += f' Bare omtrent {sk} % av løypepunktene ligger i skog, så mye av turen går i åpent terreng der sol og vind påvirker snøen mer og føret kan skifte.'
            else: t += f' Omtrent {sk} % av løypepunktene ligger i skog, resten i åpnere terreng, så føret kan variere mellom skygge og sol.'
        p3 = t
    # smøring
    p4 = html.escape(tips(o['vinter_min'], o['vinter_max']))
    # nabo
    nb = ''
    if nabo:
        nb = '<h2>Skiområder i nærheten</h2><ul class="rel">' + ''.join(f'<li><a href="/omrade/{s}/">Skismøring – {html.escape(nn)}</a> ({d:.0f} km unna)</li>' for nn, s, d in nabo) + '</ul>'
    body = f'<p>{html.escape(p1)}</p><p>{html.escape(p2)}</p>' + (f'<p>{html.escape(p3)}</p>' if p3 else '')
    # FAQ (alt står også synlig på siden)
    faq = [(f'Hva er dagens smøretips for {navn}?',
            (tips_dag if tips_dag else 'Det avhenger av snøtemperatur og snøtype. Skiglede regner det ut fra været og snøen på turen din.') + ' Åpne appen for din løype, dag og stil.'),
           (f'Hvor mange løyper og hvor lange er de ved {navn}?',
            f'{antall_t}. De varierer fra {km(korteste)} til {km(lengste_m)}.' if n > 1 else f'Skiglede har én løype her, på {km(lengste_m)}.')]
    if f and f.get('hmin') is not None:
        faq.append((f'Hvor høyt ligger løypene ved {navn}?', f'Løypene ligger mellom {round(f["hmin"])} og {round(f["hmaks"])} moh.' + (f' Den lengste løypa har omtrent {f["stigning_lengste"]} m samlet stigning.' if f.get('stigning_lengste') else '')))
    return body, p4, nb, faq

def main(ut):
    idag = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d')
    tipsfil = les_tips(); tipsmap = (tipsfil or {}).get('tips', {})
    tok = hent(AUTH)['token']
    omr = hent(f'{API}/omrade?select=id,navn,lat,lon,vinter_min,vinter_max,ref_hoyde_m&order=navn&limit=2000', tok)
    loy = hent(f'{API}/loype?select=omrade,navn,lengde_m,type,variant_av&variant_av=is.null&order=navn&limit=10000', tok)
    # Fakta fra løypedata (høyde, stigning, skog): funksjonen omrade_fakta() i Neon. Mangler den, brukes bare det som finnes i løypelisten.
    fakta = {}
    try:
        h = {'Accept': 'application/json', 'Origin': 'https://sandvold.github.io', 'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json'}
        r = urllib.request.Request(API + '/rpc/omrade_fakta', data=b'{}', headers=h, method='POST')
        fakta = {x['omrade']: x for x in json.load(urllib.request.urlopen(r, timeout=120))}
    except Exception as e:
        print('ADVARSEL: omrade_fakta feilet:', e)
    # Kommune og fylke fra Kartverket (cache i scripts/omrade_sted.json)
    try:
        import hent_omrade_sted as hs
        steder = hs.fyll(omr)
    except Exception as e:
        print('ADVARSEL: stedsoppslag feilet:', e)
        fp = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'omrade_sted.json')
        steder = json.load(open(fp, encoding='utf-8')) if os.path.exists(fp) else {}
    per = {}
    for l in loy: per.setdefault(l['omrade'], []).append(l)
    med = [o for o in omr if per.get(o['id'])]
    for o in med: o['slug'] = slug(o['id']) or slug(o['navn'])
    # Nabo-områder: de 5 nærmeste innen 60 km
    nabo = {}
    for o in med:
        ds = sorted(((avstand(o, p), p) for p in med if p is not o), key=lambda x: x[0])
        nabo[o['id']] = [(p['navn'], p['slug'], d) for d, p in ds[:5] if d <= 60]
    urls = [(SITE + '/', idag)]
    liste = []
    for o in med:
        ls = per[o['id']]
        s = o['slug']; u = f'{SITE}/omrade/{s}/'
        urls.append((u, idag)); liste.append((o['navn'], s, len(ls)))
        st = steder.get(o['id']) or {}
        t = f'Skismøring {o["navn"]} – dagens smøretips | Skiglede'
        th, tkort = tips_html(tipsmap.get(o['id']), None)
        d = (tkort + '. ' if tkort else '') + f'Smøretips for {len(ls)} langrennsløyper ved {o["navn"]}: hardvoks, klister og glider ut fra vær og snø.'
        tips_dag = None
        if tipsmap.get(o['id']):
            tt = tipsmap[o['id']]
            tips_dag = (f'I dag er det mildvær over null rundt {n1(tt["tMin"], 0)} til {n1(tt["tMaks"], 0)} °C. Sjekk føret, og bruk klister hvis det ligger snø.' if tt['tMin'] > 1
                        else f'Dagens tips for {tt.get("loype", "den lengste løypa")} er {tipsnavn(tt)}, for klassisk tur.' + ' ' + ' '.join(tt.get('hvorfor', [])[:2]))
        body_t, p_smoring, nb, faq = omradetekst(o, fakta.get(o['id']), st, ls, tips_dag, nabo.get(o['id']))
        li = ''.join(f'<li>{html.escape(l["navn"])} ({(l["lengde_m"] or 0)/1000:.1f} km, {"tur-retur" if l["type"] == "retur" else "sløyfe"})</li>' for l in sorted(ls, key=lambda x: -(x['lengde_m'] or 0))[:40])
        fylke = st.get('fylke'); fslug = slug(fylke) if fylke and fylke != 'Sverige' else None
        crumbs = [('Skiglede', SITE + '/'), ('Områder', SITE + '/omrade/')] + ([(fylke, f'{SITE}/fylke/{fslug}/')] if fslug else []) + [(o['navn'], u)]
        ld = ld_tag({'@type': 'WebPage', 'name': t, 'url': u, 'inLanguage': 'nb-NO', 'dateModified': idag,
                     'about': {'@type': 'Place', 'name': o['navn'], 'geo': {'@type': 'GeoCoordinates', 'latitude': o['lat'], 'longitude': o['lon']}}}, bc(crumbs), faq_ld(faq))
        navl = f'<nav><a href="/">Skiglede</a> › <a href="/omrade/">Områder</a> › ' + (f'<a href="/fylke/{fslug}/">{html.escape(fylke)}</a> › ' if fslug else '') + f'{html.escape(o["navn"])}</nav>'
        body = (navl + f'<h1>Skismøring – {html.escape(o["navn"])}</h1>' + body_t
                + f'<section id="idag" data-id="{html.escape(o["id"], quote=True)}" data-lat="{o["lat"]}" data-lon="{o["lon"]}" data-h="{o["ref_hoyde_m"] or 0}">{th}</section>'
                + f'<h2>Hva skal jeg smøre med?</h2><p>{p_smoring}</p><p>Værdata kommer fra Meteorologisk institutt og NVE, og anbefalingene bygger på Swix-produkter: hardvoks, klister og glider. Skiglede er uavhengig og ikke tilknyttet Swix.</p>'
                + GUIDE_LENKER + CTA + f'<h2>Langrennsløyper – {html.escape(o["navn"])}</h2><ul>{li}</ul>' + nb + faq_html(faq) + CTA + '<script defer src="/omrade-live.js"></script>')
        d_ = os.path.join(ut, 'omrade', s); os.makedirs(d_, exist_ok=True)
        open(os.path.join(d_, 'index.html'), 'w', encoding='utf-8').write(side(t, d, u, body, ld))
    liste.sort()
    # Dynamisk «smøring i dag» i nettleseren (samme motor som appen). Feiler bygget ikke: da blir bare det statiske tipset stående.
    rot = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    try:
        subprocess.run(['npx', '--yes', 'esbuild', 'web/omrade-live.ts', '--bundle', '--minify', '--format=iife', '--target=es2019', '--outfile=' + os.path.join(ut, 'omrade-live.js')], cwd=rot, check=True)
    except Exception as e:
        print('ADVARSEL: omrade-live.js ble ikke bygget:', e)

    # Fylkessider og oversikt
    grupper = {}
    for o in med:
        fy = (steder.get(o['id']) or {}).get('fylke') or 'Andre'
        grupper.setdefault(fy, []).append(o)
    def rad(o):
        st = steder.get(o['id']) or {}
        k = fakta.get(o['id'])
        tn = tipsnavn(tipsmap.get(o['id']))
        ekstra = [x for x in [st.get('kommune'), f'{len(per[o["id"]])} løyper' + (f', {n1(k["km"], 0)} km' if k else ''), ('i dag: ' + tn) if tn else None] if x]
        return f'<li><a href="/omrade/{o["slug"]}/">{html.escape(o["navn"])}</a> <span style="font-size:14px">({html.escape(" · ".join(ekstra))})</span></li>'
    for fy, os_ in grupper.items():
        if fy in ('Sverige', 'Andre'): continue
        fs = slug(fy); u = f'{SITE}/fylke/{fs}/'
        urls.append((u, idag))
        ant = sum(len(per[o['id']]) for o in os_)
        kmtot = sum((fakta.get(o['id']) or {}).get('km', 0) for o in os_)
        t = f'Skiløyper og skismøring i {fy} – smøretips per område | Skiglede'
        d = f'Skismøring og langrennsløyper i {fy}: {len(os_)} skiområder med smøretips fra Skiglede, regnet ut fra vær og snø.'
        sm = f' Til sammen er det rundt {n1(kmtot, 0)} km løyper.' if kmtot else ''
        kommuner = sorted({(steder.get(o['id']) or {}).get('kommune') for o in os_} - {None})
        kom_t = f' Områdene ligger i {len(kommuner)} kommuner, blant annet ' + ', '.join(kommuner[:6]) + '.' if kommuner else ''
        body = (f'<nav><a href="/">Skiglede</a> › <a href="/omrade/">Områder</a> › {html.escape(fy)}</nav><h1>Skiløyper og skismøring i {html.escape(fy)}</h1>'
                f'<p>Skiglede dekker {len(os_)} skiområder og {ant} langrennsløyper i {html.escape(fy)}.{html.escape(sm)}{html.escape(kom_t)} Velg område for dagens smøretips, regnet ut fra vær og snø.</p>'
                + GUIDE_LENKER + CTA + '<ul>' + ''.join(rad(o) for o in sorted(os_, key=lambda x: x['navn'])) + '</ul>' + CTA)
        ld = ld_tag({'@type': 'CollectionPage', 'name': t, 'url': u, 'inLanguage': 'nb-NO', 'dateModified': idag}, bc([('Skiglede', SITE + '/'), ('Områder', SITE + '/omrade/'), (fy, u)]))
        d_ = os.path.join(ut, 'fylke', fs); os.makedirs(d_, exist_ok=True)
        open(os.path.join(d_, 'index.html'), 'w', encoding='utf-8').write(side(t, d, u, body, ld))
    t = 'Skismøring per område – smøretips og langrennsløyper | Skiglede'
    body = ('<nav><a href="/">Skiglede</a> › Områder</nav><h1>Langrennsløyper og skismøring per område</h1>'
            f'<p>Skiglede gir smøretips for {len(med)} skiområder og {sum(len(v) for v in per.values())} langrennsløyper over hele Norge, ut fra vær og snø, med Swix-produkter. Velg fylke eller område.</p>' + CTA
            + '<h2>Fylker</h2><ul>' + ''.join(f'<li><a href="/fylke/{slug(fy)}/">{html.escape(fy)}</a> ({len(v)} områder)</li>' for fy, v in sorted(grupper.items()) if fy not in ('Sverige', 'Andre')) + '</ul>' + GUIDE_LENKER)
    for fy, v in sorted(grupper.items()):
        lenke = f'<a href="/fylke/{slug(fy)}/">{html.escape(fy)}</a>' if fy not in ('Sverige', 'Andre') else ('Nær svenskegrensen' if fy == 'Sverige' else 'Andre')
        body += f'<h2>{lenke}</h2><ul>' + ''.join(f'<li><a href="/omrade/{o["slug"]}/">{html.escape(o["navn"])}</a> ({len(per[o["id"]])} løyper)</li>' for o in sorted(v, key=lambda x: x['navn'])) + '</ul>'
    os.makedirs(os.path.join(ut, 'omrade'), exist_ok=True)
    u = SITE + '/omrade/'
    open(os.path.join(ut, 'omrade', 'index.html'), 'w', encoding='utf-8').write(side(t, 'Oversikt over skiområder og skiløyper med smøretips fra Skiglede, sortert etter fylke.', u, body,
         ld_tag({'@type': 'CollectionPage', 'name': t, 'url': u, 'inLanguage': 'nb-NO', 'dateModified': idag}, bc([('Skiglede', SITE + '/'), ('Områder', u)]))))
    urls.append((u, idag))

    # Smøreguider
    import seo_guider as sg
    try:
        r = subprocess.run(['npx', '--yes', 'tsx', 'scripts/dump_swix.ts'], cwd=rot, check=True, capture_output=True, text=True, timeout=300)
        swix = json.loads(r.stdout)
        open(os.path.join(rot, 'scripts', 'swix_tabell.json'), 'w', encoding='utf-8').write(r.stdout)
    except Exception as e:
        print('ADVARSEL: dump_swix feilet, bruker lagret tabell:', e)
        swix = json.load(open(os.path.join(rot, 'scripts', 'swix_tabell.json'), encoding='utf-8'))
    guider = sg.guider(swix); gm = {g['slug']: g for g in guider}
    for g in guider:
        u = f'{SITE}/smoring/{g["slug"]}/'
        t = f'{g["tittel"]} | Skiglede'
        rel = ''.join(f'<li><a href="/smoring/{x}/">{html.escape(gm[x]["h1"])}</a></li>' for x in g['relatert'] if x in gm)
        body = (f'<nav><a href="/">Skiglede</a> › <a href="/smoring/">Smøreguider</a> › {html.escape(g["h1"])}</nav><h1>{html.escape(g["h1"])}</h1>' + g['body']
                + faq_html(g['faq']) + CTA + f'<h2>Flere guider</h2><ul class="rel">{rel}<li><a href="/omrade/">Finn smøretips for ditt skiområde</a></li></ul>')
        ld = ld_tag({'@type': 'Article', 'headline': g['tittel'], 'description': g['beskr'], 'inLanguage': 'nb-NO', 'url': u, 'dateModified': sg.GUIDE_DATO, 'datePublished': sg.GUIDE_PUBLISERT,
                     'author': {'@type': 'Organization', 'name': 'Skiglede', 'url': SITE + '/'}, 'publisher': {'@type': 'Organization', 'name': 'Skiglede', 'url': SITE + '/'}},
                    bc([('Skiglede', SITE + '/'), ('Smøreguider', SITE + '/smoring/'), (g['h1'], u)]), faq_ld(g['faq']))
        d_ = os.path.join(ut, 'smoring', g['slug']); os.makedirs(d_, exist_ok=True)
        open(os.path.join(d_, 'index.html'), 'w', encoding='utf-8').write(side(t, g['beskr'], u, body, ld))
        urls.append((u, sg.GUIDE_DATO))
    u = SITE + '/smoring/'
    t = 'Smøreguider for langrenn: voks, klister og glider | Skiglede'
    body = ('<nav><a href="/">Skiglede</a> › Smøreguider</nav><h1>Smøreguider for langrenn</h1><p>Korte guider om skismøring til klassisk og skøyting: hvilken voks, klister og glider som passer til hvilket føre, og hvordan snøen påvirker valget. Tabellene bygger på Swix og er de samme som Skiglede bruker.</p><ul>'
            + ''.join(f'<li><a href="/smoring/{g["slug"]}/"><strong>{html.escape(g["h1"])}</strong></a>: {html.escape(g["kort"])}</li>' for g in guider) + '</ul>' + CTA + '<p>Vil du ha anbefalingen for dagen? Finn løypa di under <a href="/omrade/">skiområder</a>.</p>')
    open(os.path.join(ut, 'smoring', 'index.html'), 'w', encoding='utf-8').write(side(t, 'Guider om skismøring: hardvoks, klister, glider og snøtyper, med Swix-tabeller. Fra Skiglede.', u, body,
         ld_tag({'@type': 'CollectionPage', 'name': t, 'url': u, 'inLanguage': 'nb-NO', 'dateModified': sg.GUIDE_DATO}, bc([('Skiglede', SITE + '/'), ('Smøreguider', u)]))))
    urls.append((u, sg.GUIDE_DATO))
    urls.append((SITE + '/app/', idag))
    og_src = os.path.join(rot, 'web', 'og-image.png')
    if os.path.exists(og_src):
        shutil.copy2(og_src, os.path.join(ut, 'og-image.png'))
    open(os.path.join(ut, 'sitemap.xml'), 'w', encoding='utf-8').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'  <url><loc>{u}</loc><lastmod>{d}</lastmod></url>\n' for u, d in urls) + '</urlset>\n')
    print(len(liste), 'områdesider,', len(guider), 'guider,', len([g for g in grupper if g not in ('Sverige', 'Andre')]), 'fylkessider')

main(sys.argv[1])
