This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## Retningslinjer for agenter

Kristoffer jobber med flere agenter (Claude og Antigravity/Gemini) i samme repo, samtidig med seg selv. Svar og kommentarer på norsk.

### Gren: alle jobber rett på `main`

- Ingen egne `dev`-grener (`claude-dev`, `gemini-dev` og lignende finnes ikke). Commit og push rett til `main`. Går noe i stykker, reverterer vi etterpå.
- Kortlevd gren bare for store eller risikable endringer. Merge og slett den samme dag.
- Når Kristoffer har sagt «bygg» eller «publiser»: merk versjonen med en tag (for eksempel `v1.1`).

### Parallelt arbeid

1. **Hent først:** `git pull --rebase --autostash origin main` før du begynner og igjen rett før du committer og pusher.
2. **Én agent per fil om gangen.** To agenter redigerer aldri samme fil samtidig. Er du usikker, hent og les siste commits, eller spør Kristoffer.
3. **Små, hyppige commits** med tydelig melding om hva og hvorfor. Push så snart en bit er ferdig.
4. **Ikke overskriv andres arbeid:** aldri `git push --force`, `git reset --hard` eller `git checkout .` på filer du ikke selv har endret. Ved konflikt: les begge sidene og slå dem sammen.
5. **Hold deg til oppgaven:** ikke formater om eller omstrukturer filer du ikke trenger å røre.
6. **Delte ting** (database, konfigurasjon, innloggingsoppsett, nye pakker): skriv det i commit-meldingen og si fra til Kristoffer, siden det kan kreve nytt bygg eller deploy.
7. **Utgivelser og alt som koster penger eller byggkreditter** (bygg, innsending til butikk, deploy): ikke start uten at Kristoffer sier ja.
8. **Hemmeligheter:** aldri lim inn, les opp eller commit nøkler, tokens, passord eller nøkkelfiler.
9. **Verifiser før du sier ferdig:** kjør tester/typesjekk som finnes, sjekk at `git status` er ren og at pushen gikk gjennom (`git ls-remote origin main` mot `git rev-parse HEAD`).

### Prosjektspesifikt (Skiglede)

- **Tester og kontroller:** `npm test`, `npm run kontroller` og `npx tsc --noEmit`.
- **Nettside og deploy:** GitHub Pages på grenen `gh-pages` (`https://skiglede.sandvold.as/app/`, publisert via `scripts/deploy_pages.sh`; `gh-pages` skal aldri slettes). Netlify bygger fra `main` (styrt av `netlify.toml`).
- **Skybygg og butikk:** EAS (`eas.json`, `app.json`) og GitHub Actions (`play.yml`, `asc.yml`) – kjøres kun når Kristoffer sier ja.
- **Delte filer/ressurser:** `db/schema.sql` (Neon), `docs/regelspesifikasjon.md`, `app.json`, `package.json`, `.github/workflows/*` og `src/data/omrader.sql` / `src/data/trails*.json`.
