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
printf 'User-agent: *\nAllow: /\nSitemap: https://skiglede.sandvold.as/sitemap.xml\n' > "$TMP/robots.txt"
printf '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>https://skiglede.sandvold.as/</loc></url>\n  <url><loc>https://skiglede.sandvold.as/app/</loc><changefreq>daily</changefreq></url>\n</urlset>\n' > "$TMP/sitemap.xml"
cd "$TMP"
git add -A
if git diff --cached --quiet; then echo "Ingen endringer"; exit 0; fi
git -c user.name="Claude" -c user.email="noreply@anthropic.com" commit -q -m "Nettversjon $(date -u +%Y-%m-%dT%H:%MZ)

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_013UuhDmuwqgBp5vasHvK5BG"
git push -q origin gh-pages
echo "Publisert: https://skiglede.sandvold.as/app/"
