# Legger SEO-metatags inn i dist/index.html (og andre html-filer) uten å røre utseendet.
import sys, pathlib
URL = 'https://skiglede.sandvold.as/app/'
T = 'Skiglede – skismøring og smøretips for langrenn (Swix) ut fra vær og snø'
D = 'Skismøring for langrenn: se hva du bør smøre skiene med i dag, med Swix hardvoks, klister og glider. Smøretips for langrennsløyper over hele Norge, regnet ut fra vær og snø fra Meteorologisk institutt og NVE.'
LD = '{"@context":"https://schema.org","@type":"WebApplication","name":"Skiglede","url":"%s","description":"%s","applicationCategory":"SportsApplication","operatingSystem":"Web, iOS, Android","inLanguage":"nb-NO","offers":{"@type":"Offer","price":"0","priceCurrency":"NOK"}}' % (URL, D)
GA = "G-0CRMVVLLVF"
META = f'''<meta name="description" content="{D}"/><meta name="robots" content="index, follow, max-image-preview:large"/><link rel="canonical" href="{URL}"/><meta property="og:type" content="website"/><meta property="og:site_name" content="Skiglede"/><meta property="og:locale" content="nb_NO"/><meta property="og:title" content="{T}"/><meta property="og:description" content="{D}"/><meta property="og:url" content="{URL}"/><meta name="twitter:card" content="summary"/><meta name="apple-itunes-app" content="app-id=6837495352"/><script type="application/ld+json">{LD}</script>'''
NOSCRIPT = '<noscript><h1>Skiglede: smøretips for langrenn</h1><p>' + D + '</p></noscript>'
for f in [pathlib.Path(sys.argv[1]) / 'index.html']:
    h = f.read_text(encoding='utf-8')
    if 'og:site_name' in h:
        continue
    import re
    h = re.sub(r'<title>.*?</title>', f'<title>{T}</title>', h, count=1, flags=re.S) if '<title>' in h else h.replace('<head>', f'<head><title>{T}</title>', 1)
    h = h.replace('</head>', META + '</head>', 1)
    h = h.replace('<body>', '<body>' + NOSCRIPT, 1)
    h = h.replace('<html lang="en">', '<html lang="nb">', 1)
    f.write_text(h, encoding='utf-8')
    print('SEO:', f)
