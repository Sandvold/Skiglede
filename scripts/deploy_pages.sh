#!/usr/bin/env bash
# Publiserer nettversjonen til GitHub Pages (gren gh-pages, mappen app/): https://skiglede.sandvold.as/app/
# Roten (index.html) er forside og samtidig mellomside for innlogging (web/index.html). Kjør fra repoet: bash scripts/deploy_pages.sh
set -euo pipefail
cd "$(dirname "$0")/.."
REMOTE="$(git remote get-url origin)"
EXPO_BASE_URL=/app npx expo export -p web
python3 scripts/seo_inject.py dist
TMP="$(mktemp -d)"
git clone --quiet --branch gh-pages --single-branch "$REMOTE" "$TMP"
rm -rf "$TMP/app"
mkdir "$TMP/app"
cp -r dist/. "$TMP/app/"
touch "$TMP/.nojekyll"
cp web/index.html "$TMP/index.html"
cp web/besok.js "$TMP/besok.js"
[ -f web/og-image.png ] && cp web/og-image.png "$TMP/og-image.png"
# Korte lenker som teller klikk (/go/ios, /go/android) og /stats/ (sender videre til admin-siden i appen)
rm -rf "$TMP/go" "$TMP/fb" "$TMP/stats"
cp -r web/go "$TMP/go"
cp -r web/fb "$TMP/fb"
cp -r web/stats "$TMP/stats"
# Områdesidene (/omrade/, /fylke/, /smoring/, sitemap) lages daglig av .github/workflows/oppdater-seo.yml. Her bare om de mangler.
[ -d "$TMP/omrade" ] && [ -d "$TMP/fylke" ] && [ -d "$TMP/smoring" ] || python3 scripts/bygg_seo_sider.py "$TMP"
printf 'User-agent: *\nDisallow: /go/\nDisallow: /fb/\nDisallow: /stats/\nAllow: /\nSitemap: https://skiglede.sandvold.as/sitemap.xml\n' > "$TMP/robots.txt"
cd "$TMP"
git add -A
if git diff --cached --quiet; then echo "Ingen endringer"; exit 0; fi
git -c user.name="Claude" -c user.email="noreply@anthropic.com" commit -q -m "Nettversjon $(date -u +%Y-%m-%dT%H:%MZ)

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_013UuhDmuwqgBp5vasHvK5BG"
git push -q origin gh-pages
echo "Publisert: https://skiglede.sandvold.as/app/"
