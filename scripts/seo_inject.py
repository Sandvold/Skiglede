# Legger SEO-metatags inn i dist/index.html (og andre html-filer) uten å røre utseendet.
import sys, pathlib
URL = 'https://skiglede.sandvold.as/app/'
OG_IMG = 'https://skiglede.sandvold.as/og-image.png'
T = 'Åpne Skiglede – velg løype og få dagens smøretips'
D = 'Velg langrennsløype i kartet og få smøretips lag for lag med Swix hardvoks, klister og glider. Regnet ut fra vær, høyde, sol og snøforhold.'
LD = '{"@context":"https://schema.org","@type":"WebApplication","name":"Skiglede","url":"%s","description":"%s","applicationCategory":"SportsApplication","operatingSystem":"Web, iOS, Android","inLanguage":"nb-NO","offers":{"@type":"Offer","price":"0","priceCurrency":"NOK"}}' % (URL, D)
GA = "G-0CRMVVLLVF"
META = f'''<meta name="description" content="{D}"/><meta name="robots" content="index, follow, max-image-preview:large"/><link rel="canonical" href="{URL}"/><meta property="og:type" content="website"/><meta property="og:site_name" content="Skiglede"/><meta property="og:locale" content="nb_NO"/><meta property="og:title" content="{T}"/><meta property="og:description" content="{D}"/><meta property="og:url" content="{URL}"/><meta property="og:image" content="{OG_IMG}"/><meta property="og:image:width" content="1200"/><meta property="og:image:height" content="630"/><meta name="twitter:card" content="summary_large_image"/><meta name="twitter:image" content="{OG_IMG}"/><meta name="apple-itunes-app" content="app-id=6837495352"/><script type="application/ld+json">{LD}</script>'''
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
