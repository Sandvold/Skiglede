#!/usr/bin/env python3
"""Fyller scripts/omrade_sted.json (område-id -> kommune, fylke) fra Kartverkets kommuneinfo (ws.geonorge.no).
Bare manglende områder slås opp. Kjøres av bygg_seo_sider.py ved behov, og kan kjøres for hånd."""
import json, os, sys, urllib.request, concurrent.futures as cf
BASE = 'https://ep-wandering-breeze-b90blxb5.c-7.eu-central-1.aws.neon.tech/neondb'
AUTH = BASE.replace('ep-wandering-breeze-b90blxb5.', 'ep-wandering-breeze-b90blxb5.neonauth.') + '/auth/token/anonymous'
API = BASE.replace('ep-wandering-breeze-b90blxb5.', 'ep-wandering-breeze-b90blxb5.apirest.') + '/rest/v1'
FIL = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'omrade_sted.json')

def get(url, h=None, n=3):
    for i in range(n):
        try:
            return json.load(urllib.request.urlopen(urllib.request.Request(url, headers=h or {'Accept': 'application/json'}), timeout=30))
        except Exception:
            if i == n - 1: raise

def fyll(omr):
    kjent = json.load(open(FIL, encoding='utf-8')) if os.path.exists(FIL) else {}
    mangler = [o for o in omr if o['id'] not in kjent]
    def slå(o):
        try:
            r = get(f'https://ws.geonorge.no/kommuneinfo/v1/punkt?nord={o["lat"]}&ost={o["lon"]}&koordsys=4258')
            return o['id'], {'kommune': r.get('kommunenavn'), 'fylke': r.get('fylkesnavn')}
        except Exception as e:
            print('sted feilet', o['id'], e); return o['id'], None
    with cf.ThreadPoolExecutor(8) as ex:
        for i, v in ex.map(slå, mangler):
            if v and v['kommune']: kjent[i] = v
    json.dump(kjent, open(FIL, 'w', encoding='utf-8'), ensure_ascii=False, indent=0, sort_keys=True)
    return kjent

if __name__ == '__main__':
    tok = get(AUTH, {'Accept': 'application/json', 'Origin': 'https://sandvold.github.io'})['token']
    omr = get(f'{API}/omrade?select=id,lat,lon&limit=2000', {'Accept': 'application/json', 'Origin': 'https://sandvold.github.io', 'Authorization': 'Bearer ' + tok})
    k = fyll(omr); print(len(k), 'steder')
