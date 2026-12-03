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

## Parallelt arbeid (Claude og Antigravity jobber i samme repo)

Flere agenter og Kristoffer selv endrer dette prosjektet samtidig. Følg alltid dette:

1. **Hent først:** kjør `git pull --rebase --autostash` før du begynner og igjen rett før du committer. Ikke jobb videre på en gammel kopi.
2. **Små, ofte commits** med tydelig melding om hva som er endret og hvorfor. Commit og push (til `claude-dev`) så snart en bit er ferdig, så andre ser endringen.
3. **Ikke overskriv andres arbeid:** aldri `git push --force`, `git reset --hard` eller `git checkout .` på filer du ikke selv har endret. Ved konflikt: les begge sidene og slå dem sammen, ikke velg en side blindt.
4. **Hold deg til oppgaven din:** ikke formater om eller omstrukturer filer du ikke trenger å røre (det lager konflikter for den andre). Ikke endre samme fil som en annen agent jobber i uten å hente først.
5. **Si fra om delte ting:** endringer i datamodell/Neon-tabeller, hemmeligheter, GitHub Actions, regelfiler (`docs/`), og alt som krever nytt native bygg eller OTA, skal stå i commit-meldingen og nevnes for Kristoffer.
6. **Ingen nye bygg eller utgivelser uten at Kristoffer sier ja** (EAS-bygg, OTA til produksjon, innsending til App Store/Play).
7. **Hemmeligheter:** aldri lim inn eller commit nøkler, tokens eller passord. Se dem ikke og skriv dem ikke ut.
8. **Verifiser før du sier ferdig:** kjør tester/typesjekk, og sjekk at `git status` er ren og at push gikk gjennom (`git ls-remote origin claude-dev` mot `git rev-parse HEAD`).

## Gren: jobb i `claude-dev`, ikke direkte på `main`
- **Alt arbeid og alle pushes går til grenen `claude-dev`.** Aldri `git push` til `main`. Kristoffer slår `claude-dev` sammen med `main` selv (pull request eller merge) når han har sett over.
- Begynn med `git fetch origin && git switch claude-dev` (opprett den fra `origin/main` hvis den ikke finnes: `git switch -c claude-dev origin/main`). Hold den oppdatert med `git pull --rebase --autostash origin claude-dev`, og hent inn nytt fra `main` med `git merge origin/main` når det trengs.
- Alle agenter (Claude og Antigravity) deler `claude-dev`. Hent før du pusher, og push ofte, så ingen jobber på gammel kopi.
- Unntak: automatiske GitHub Actions-jobber som er satt opp til å committe til `main` (for eksempel vær og data) fortsetter som før. Endre ikke det uten å si fra til Kristoffer.
