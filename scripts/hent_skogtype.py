#!/usr/bin/env python3
"""Henter treslag (AR5, NIBIO WMS GetFeatureInfo) for løypepunkter og lagrer som valgfritt 6. felt:
0 ukjent/åpent, 1 barskog, 2 lauvskog, 3 blandingsskog. Bruk: hent_skogtype.py trails.json ut.json [--kun id]"""
import json, sys, re, time, urllib.request, urllib.parse
from concurrent.futures import ThreadPoolExecutor
URL = 'https://wms.nibio.no/cgi-bin/ar5?'
KODE = {'31': 1, '32': 2, '33': 3}  # artreslag: barskog, lauvskog, blandingsskog
cache = {}
def spør(lon, lat):
    k = (round(lon, 4), round(lat, 4))
    if k in cache: return cache[k]
    e = 0.00015
    q = dict(SERVICE='WMS', VERSION='1.1.1', REQUEST='GetFeatureInfo', LAYERS='Treslag', QUERY_LAYERS='Treslag',
             SRS='EPSG:4326', BBOX=f"{lon-e},{lat-e},{lon+e},{lat+e}", WIDTH=3, HEIGHT=3, X=1, Y=1,
             INFO_FORMAT='application/vnd.ogc.gml', STYLES='')
    for forsøk in range(4):
        try:
            t = urllib.request.urlopen(URL + urllib.parse.urlencode(q), timeout=30).read().decode()
            m = re.search(r'<artreslag>(\d+)</artreslag>', t)
            v = KODE.get(m.group(1), 0) if m else 0
            cache[k] = v
            return v
        except Exception:
            time.sleep(1 + forsøk)
    return None
def main():
    inn, ut = sys.argv[1], sys.argv[2]
    kun = sys.argv[sys.argv.index('--kun') + 1] if '--kun' in sys.argv else None
    d = json.load(open(inn))
    mangler = 0
    for t in d:
        if kun and t['id'] != kun: continue
        with ThreadPoolExecutor(8) as ex:
            res = list(ex.map(lambda p: spør(p[0], p[1]), t['punkter']))
        for p, v in zip(t['punkter'], res):
            if v is None: mangler += 1; v = 0
            del p[5:]
            p.append(v)
        c = [r for r in res if r is not None]
        print(t['id'], len(c), 'bar', c.count(1), 'lauv', c.count(2), 'bland', c.count(3), 'åpent', c.count(0), flush=True)
    json.dump(d, open(ut, 'w'), separators=(',', ':'))
    print('feilet:', mangler)
main()
