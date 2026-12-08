#!/usr/bin/env python3
"""Lager statiske søkemotorsider: /omrade/<id>/ (en per område) + /omrade/ (oversikt) + sitemap-filer.
Leser offentlige data fra Neon Data API (anonym token). Bruk: python3 scripts/bygg_seo_sider.py <utmappe>
Utmappen er roten på nettstedet (skiglede.sandvold.as). Appen røres ikke."""
import html, json, os, re, subprocess, sys, urllib.request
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
    return (f'Typiske vintertemperaturer i området ligger mellom {vmin:.0f} og {vmax:.0f} °C. Kald og tørr snø krever hardvoks, rundt null grader og i omdannet eller fuktig snø passer klister, '
            'og glideren velges etter snøtemperaturen. Smøretipset i Skiglede regnes ut fra faktisk vær og snø på turen din.')

HEAD = '''<!doctype html><html lang="nb"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{t}</title><meta name="description" content="{d}"><meta name="robots" content="index, follow, max-image-preview:large"><link rel="canonical" href="{u}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Skiglede"><meta property="og:locale" content="nb_NO"><meta property="og:title" content="{t}"><meta property="og:description" content="{d}"><meta property="og:url" content="{u}">
<meta name="apple-itunes-app" content="app-id=6837495352">{ld}
<style>body{{font-family:system-ui,sans-serif;background:#eaf2fb;color:#12335f;margin:0;padding:32px 20px;line-height:1.55}}main{{max-width:680px;margin:0 auto}}h1{{font-size:30px;margin:0 0 12px}}a{{color:#1f63b0}}a.k{{display:inline-block;margin:6px 8px 6px 0;background:#2f80d6;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:700}}a.s{{background:#12335f}}ul{{padding-left:20px}}nav{{font-size:14px;margin-bottom:16px}}</style>
<script async src="https://www.googletagmanager.com/gtag/js?id={ga}"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){{dataLayer.push(arguments)}}gtag('consent','default',{{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'}});try{{if(localStorage.getItem('skiglede.samtykke')==='ja')gtag('consent','update',{{analytics_storage:'granted'}})}}catch(e){{}};gtag('js',new Date());gtag('config','{ga}',{{anonymize_ip:true}});</script>
<script src="/besok.js"></script>
</head><body><main>'''
CTA = '<p><a class="k" href="/app/">Åpne Skiglede (nett)</a><a class="k s" href="/go/ios/" onclick="window.gtag&&gtag(\'event\',\'last_ned_ios\')">App Store</a><a class="k s" href="/go/android/" onclick="window.gtag&&gtag(\'event\',\'last_ned_android\')">Google Play</a></p>'

def side(t, d, u, body, ld=''):
    return HEAD.format(t=html.escape(t), d=html.escape(d), u=u, ld=ld, ga=GA) + body + '</main></body></html>'

def les_tips():
    p = os.environ.get('TIPS')
    if p and os.path.exists(p):
        try: return json.load(open(p, encoding='utf-8'))
        except Exception: return None
    return None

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
         + '<p style="font-size:14px">Generelt tips for området, regnet ut av Skiglede fra værdata fra Meteorologisk institutt. Åpne appen for din egen løype, dag og stil.</p>')
    return h, kort

def main(ut):
    tipsfil = les_tips(); tipsmap = (tipsfil or {}).get('tips', {})
    tok = hent(AUTH)['token']
    omr = hent(f'{API}/omrade?select=id,navn,lat,lon,vinter_min,vinter_max,ref_hoyde_m&order=navn&limit=2000', tok)
    loy = hent(f'{API}/loype?select=omrade,navn,lengde_m,type,variant_av&variant_av=is.null&order=navn&limit=10000', tok)
    per = {}
    for l in loy: per.setdefault(l['omrade'], []).append(l)
    urls = [SITE + '/']; liste = []
    for o in omr:
        ls = per.get(o['id'], [])
        if not ls: continue
        s = slug(o['id']) or slug(o['navn'])
        u = f'{SITE}/omrade/{s}/'
        urls.append(u); liste.append((o['navn'], s, len(ls)))
        km = sum(l['lengde_m'] or 0 for l in ls) / 1000
        t = f'Skismøring i {o["navn"]} – smøretips for langrenn (Swix) | Skiglede'
        th, tkort = tips_html(tipsmap.get(o['id']), None)
        d = (tkort + '. ' if tkort else '') + f'Skismøring i {o["navn"]}: hva skal du smøre skiene med? Smøretips med Swix hardvoks, klister og glider for {len(ls)} langrennsløyper, ut fra vær og snø.'
        li = ''.join(f'<li>{html.escape(l["navn"])} ({(l["lengde_m"] or 0)/1000:.1f} km)</li>' for l in sorted(ls, key=lambda x: -(x['lengde_m'] or 0))[:40])
        ld = '<script type="application/ld+json">' + json.dumps({'@context': 'https://schema.org', '@type': 'WebPage', 'name': t, 'url': u, 'inLanguage': 'nb-NO',
             'about': {'@type': 'Place', 'name': o['navn'], 'geo': {'@type': 'GeoCoordinates', 'latitude': o['lat'], 'longitude': o['lon']}}}, ensure_ascii=False) + '</script>'
        body = (f'<nav><a href="/">Skiglede</a> › <a href="/omrade/">Områder</a> › {html.escape(o["navn"])}</nav><h1>Skismøring i {html.escape(o["navn"])}</h1>'
                f'<p>Skiglede gir skismøring og smøretips for {len(ls)} langrennsløyper i {html.escape(o["navn"])}. Tipset regnes ut fra været og snøen på turen din, med data fra Meteorologisk institutt og NVE, og bygger på Swix-produkter: hardvoks, klister og glider. Skiglede er uavhengig og ikke tilknyttet Swix.</p>'
                f'<section id="idag" data-id="{html.escape(o["id"], quote=True)}" data-lat="{o["lat"]}" data-lon="{o["lon"]}" data-h="{o["ref_hoyde_m"] or 0}">{th}</section><h2>Hva skal jeg smøre med?</h2><p>{html.escape(tips(o["vinter_min"], o["vinter_max"]))}</p>{CTA}<h2>Langrennsløyper i {html.escape(o["navn"])}</h2><ul>{li}</ul>{CTA}<script defer src="/omrade-live.js"></script>')
        d_ = os.path.join(ut, 'omrade', s); os.makedirs(d_, exist_ok=True)
        open(os.path.join(d_, 'index.html'), 'w', encoding='utf-8').write(side(t, d, u, body, ld))
    liste.sort()
    # Dynamisk «smøring i dag» i nettleseren (samme motor som appen). Feiler bygget ikke: da blir bare det statiske tipset stående.
    rot = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    try:
        subprocess.run(['npx', '--yes', 'esbuild', 'web/omrade-live.ts', '--bundle', '--minify', '--format=iife', '--target=es2019', '--outfile=' + os.path.join(ut, 'omrade-live.js')], cwd=rot, check=True)
    except Exception as e:
        print('ADVARSEL: omrade-live.js ble ikke bygget:', e)
    t = 'Skismøring per område – smøretips og langrennsløyper | Skiglede'
    body = '<nav><a href="/">Skiglede</a> › Områder</nav><h1>Langrennsløyper og skismøring per område</h1><p>Velg område for smøretips med Swix-produkter, ut fra vær og snø.</p>' + CTA + '<ul>' + ''.join(f'<li><a href="/omrade/{s}/">{html.escape(n)}</a> ({k} løyper)</li>' for n, s, k in liste) + '</ul>'
    os.makedirs(os.path.join(ut, 'omrade'), exist_ok=True)
    open(os.path.join(ut, 'omrade', 'index.html'), 'w', encoding='utf-8').write(side(t, 'Oversikt over skiområder og skiløyper med smøretips fra Skiglede.', SITE + '/omrade/', body))
    urls += [SITE + '/omrade/', SITE + '/app/']
    open(os.path.join(ut, 'sitemap.xml'), 'w', encoding='utf-8').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'  <url><loc>{u}</loc></url>\n' for u in urls) + '</urlset>\n')
    print(len(liste), 'områdesider')

main(sys.argv[1])
