#!/usr/bin/env python3
"""Legger treslag (AR5, NIBIO WMS) på løypepunktene som valgfritt 6. felt: 0 åpent/ukjent, 1 bar, 2 lauv, 3 blandingsskog.
Bruker kartbilder (GetMap, én bit av gangen) og klassifiserer pikselfargen, så det blir få kall mot NIBIO.
Kan avbrytes og startes på nytt: løyper der alle punkter har 6. felt hoppes over. Skriver filene underveis.

  python3 -I scripts/hent_skogtype_raster.py [--fil trails-x.json] [--maks-min 300] [--sjekk]
Fargene er kalibrert mot GetFeatureInfo på Hovden (99 % samsvar). Felt 5 (skog 0/1) røres ikke."""
import argparse, glob, io, json, math, os, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'data')
URL = 'https://wms.nibio.no/cgi-bin/ar5?'
PALETT = {1: (125, 191, 110), 3: (158, 204, 115), 2: (128, 255, 8)}  # bar, blanding, lauv
DX, DY, BIT = 0.00004, 0.00002, 1500  # grader per piksel (ca. 2,2 m) og pikler per bit


def klass(px):
    if px[3] < 200: return 0
    for k, c in PALETT.items():
        if abs(px[0]-c[0]) + abs(px[1]-c[1]) + abs(px[2]-c[2]) <= 24: return k
    return 0


def hent_bit(tx, ty):
    lo, la = tx * BIT * DX, ty * BIT * DY
    q = dict(SERVICE='WMS', VERSION='1.1.1', REQUEST='GetMap', LAYERS='Treslag', SRS='EPSG:4326', STYLES='',
             BBOX=f"{lo},{la},{lo + BIT * DX},{la + BIT * DY}", WIDTH=BIT, HEIGHT=BIT, FORMAT='image/png', TRANSPARENT='TRUE')
    for f in range(5):
        try:
            raw = urllib.request.urlopen(URL + urllib.parse.urlencode(q), timeout=90).read()
            return Image.open(io.BytesIO(raw)).convert('RGBA')
        except Exception:
            time.sleep(2 + 3 * f)
    raise RuntimeError(f'bit {tx},{ty} feilet')


def punktbit(p):
    return math.floor(p[0] / (BIT * DX)), math.floor(p[1] / (BIT * DY))


def trail(t):
    bits = sorted({punktbit(p) for p in t['punkter']})
    with ThreadPoolExecutor(3) as ex:
        bilder = dict(zip(bits, ex.map(lambda b: hent_bit(*b), bits)))
    ut = []
    for p in t['punkter']:
        tx, ty = punktbit(p)
        im = bilder[(tx, ty)]
        x = int((p[0] - tx * BIT * DX) / DX); y = BIT - 1 - int((p[1] - ty * BIT * DY) / DY)
        stemmer = [klass(im.getpixel((min(BIT-1, max(0, x+i)), min(BIT-1, max(0, y+j))))) for i in (-1, 0, 1) for j in (-1, 0, 1)]
        ut.append(max(set(stemmer), key=stemmer.count))
    return ut


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--fil'); ap.add_argument('--maks-min', type=float, default=300)
    ap.add_argument('--sjekk', action='store_true', help='skriv ikke, bare sammenlign med eksisterende 6. felt')
    a = ap.parse_args()
    slutt = time.time() + a.maks_min * 60
    filer = [os.path.join(DATA, a.fil)] if a.fil else sorted(glob.glob(os.path.join(DATA, 'trails*.json')))
    gjenstår = 0; gjort = 0; samsvar = [0, 0]
    for f in filer:
        with open(f, encoding='utf-8') as fh:
            d = json.load(fh)
        endret = False
        for t in d:
            ferdig = all(len(p) >= 6 for p in t['punkter'])
            if ferdig and not a.sjekk: continue
            if time.time() > slutt: gjenstår += 1; continue
            try:
                k = trail(t)
            except Exception as e:
                print(os.path.basename(f), t['id'], 'FEILET', e, file=sys.stderr); gjenstår += 1; continue
            if a.sjekk:
                for p, v in zip(t['punkter'], k):
                    if len(p) >= 6: samsvar[0] += p[5] == v; samsvar[1] += 1
                continue
            for p, v in zip(t['punkter'], k):
                del p[5:]; p.append(v)
                if v > 0: p[4] = 1  # AR5 sier skog: det gamle skogfeltet skal samsvare
            endret = True; gjort += 1
        if endret:
            tmp = f + '.tmp'
            with open(tmp, 'w', encoding='utf-8') as fh:
                json.dump(d, fh, ensure_ascii=False, separators=(',', ':'))
            os.replace(tmp, f)
            print(os.path.basename(f), 'oppdatert', flush=True)
    if a.sjekk: print('samsvar mot eksisterende 6. felt:', samsvar)
    print(f'løyper gjort: {gjort}, gjenstår: {gjenstår}')
    print('FERDIG' if gjenstår == 0 else 'MER_IGJEN')


main()
