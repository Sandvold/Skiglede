# App Privacy (App Store Connect) – svar for Skiglede 1.1
Grunnlag: public/personvern.html. Apple har ikke API for dette, så det fylles ut i App Store Connect → Appen → App Privacy.

**Spørsmål «Samler dere inn data?»: Ja.** Sporing («Tracking»): **Nei** (ingen reklame, ingen deling med datameglere; mobilappen har ingen analyse).

| Datatype (Apple) | Hva | Koblet til brukeren? | Brukes til |
|---|---|---|---|
| Contact Info → Name | Navn fra Google/Apple-innlogging | Ja | App Functionality |
| Contact Info → Email Address | E-post (eller Apples skjulte adresse) | Ja | App Functionality |
| Identifiers → User ID | Konto-ID (Neon) og RevenueCat-bruker-ID | Ja | App Functionality |
| Purchases → Purchase History | Abonnementsstatus (Pro/Premium) via RevenueCat | Ja | App Functionality |
| User Content → Other User Content | Smørelogg, ski, lager, steder | Ja (innlogget); anonymt med tilfeldig enhets-ID når ikke innlogget | App Functionality, Product Personalization |
| Identifiers → Device ID | Tilfeldig enhets-ID for anonym logg | Nei (ikke koblet til person) | App Functionality / Analytics |

**Ikke samlet inn:** Location (posisjon brukes kun på enheten og sendes ikke), Usage Data, Diagnostics, Browsing/Search History, Financial Info, Contacts, Photos.
Google Analytics brukes bare på nettsiden, ikke i appen.
